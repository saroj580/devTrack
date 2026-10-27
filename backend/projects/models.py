import re
import secrets

from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


def generate_project_prefix(project_name: str) -> str:
    """
    Generate an uppercase project prefix (e.g., 'DevTrack' -> 'DT',
    'Mobile App' -> 'MA', 'Project' -> 'PRO').
    """
    if not project_name:
        return 'DT'

    # Case 1: CamelCase / multiple caps like DevTrack -> DT
    caps = [c for c in project_name if c.isupper()]
    if 2 <= len(caps) <= 5:
        return ''.join(caps)

    # Case 2: Multi-word names like "Dev Track" or "my-new-project"
    words = [w for w in re.split(r'[^a-zA-Z0-9]+', project_name) if w]
    if len(words) >= 2:
        return ''.join(w[0] for w in words).upper()[:5]

    # Case 3: Single word like "Devtrack" or "backend"
    if words:
        clean = re.sub(r'[^a-zA-Z0-9]', '', words[0]).upper()
        return clean[:3] if len(clean) >= 2 else 'DT'

    return 'DT'


class Project(models.Model):
    """
    Represents a software development project owned by a user
    with optional collaborative members.
    """

    name = models.CharField(max_length=200)
    title = models.CharField(max_length=200, blank=True, default='')
    description = models.TextField(blank=True, default='')
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='owned_projects',
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        through='ProjectMember',
        related_name='member_projects',
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at',)

    def save(self, *args, **kwargs):
        if not self.title and self.name:
            self.title = self.name
        elif not self.name and self.title:
            self.name = self.title
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name or self.title


class ProjectMember(models.Model):
    """
    Join model representing membership and role of a user in a project.
    """

    ROLE_ADMIN = 'ADMIN'
    ROLE_MEMBER = 'MEMBER'

    ROLE_CHOICES = (
        (ROLE_ADMIN, 'Admin'),
        (ROLE_MEMBER, 'Member'),
    )

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='memberships',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='project_memberships',
    )
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default=ROLE_MEMBER,
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('project', 'user')
        ordering = ('joined_at',)

    def __str__(self) -> str:
        return f'{self.user.username} ({self.role}) in {self.project.name}'


class Task(models.Model):
    """
    Represents a work item belonging to a project with lifecycle status,
    priority, and optional user assignment.
    """

    STATUS_BACKLOG = 'BACKLOG'
    STATUS_IN_PROGRESS = 'IN_PROGRESS'
    STATUS_REVIEW = 'REVIEW'
    STATUS_DONE = 'DONE'

    STATUS_CHOICES = (
        (STATUS_BACKLOG, 'Backlog'),
        (STATUS_IN_PROGRESS, 'In Progress'),
        (STATUS_REVIEW, 'Review'),
        (STATUS_DONE, 'Done'),
    )

    PRIORITY_LOW = 'LOW'
    PRIORITY_MEDIUM = 'MEDIUM'
    PRIORITY_HIGH = 'HIGH'

    PRIORITY_CHOICES = (
        (PRIORITY_LOW, 'Low'),
        (PRIORITY_MEDIUM, 'Medium'),
        (PRIORITY_HIGH, 'High'),
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_BACKLOG,
    )
    priority = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default=PRIORITY_MEDIUM,
    )
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='tasks',
    )
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tasks',
    )
    creator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_tasks',
    )
    due_date = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at',)

    @property
    def task_key(self) -> str:
        """
        Calculated unique human-friendly task identifier (e.g. DT-12, MA-4).
        """
        if not self.id:
            return ''
        prefix = 'DT'
        if self.project_id:
            try:
                if self.project and self.project.name:
                    prefix = generate_project_prefix(self.project.name)
            except (models.ObjectDoesNotExist, AttributeError):
                prefix = 'DT'
        return f'{prefix}-{self.id}'

    @property
    def branch_name(self) -> str:
        """
        Standardized Git branch name (e.g. 'feature/DT-12-task-slug').
        """
        if not self.id:
            return ''
        key = self.task_key
        slug = slugify(self.title)[:40].strip('-')
        return f'feature/{key}-{slug}' if slug else f'feature/{key}'

    @property
    def is_overdue(self) -> bool:
        """
        True if the task is past its due date and not marked as DONE.
        """
        if not self.due_date or self.status == self.STATUS_DONE:
            return False
        return timezone.now() > self.due_date

    @property
    def urgency_status(self) -> str | None:
        """
        Returns urgency classification: 'OVERDUE', 'DUE_TODAY', 'UPCOMING', or None.
        """
        if not self.due_date or self.status == self.STATUS_DONE:
            return None
        today = timezone.now().date()
        due_day = self.due_date.date()
        if due_day < today:
            return 'OVERDUE'
        if due_day == today:
            return 'DUE_TODAY'
        return 'UPCOMING'

    def __str__(self) -> str:
        return f'[{self.task_key or "NEW"}] {self.title} [{self.status}] ({self.project.name})'


class Comment(models.Model):
    """
    Represents discussion and contextual feedback attached to a task.
    """

    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='comments',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='task_comments',
    )
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('created_at',)

    def __str__(self) -> str:
        return f'Comment by {self.author.username} on {self.task.title}'


class Subtask(models.Model):
    """
    A checklist item (subtask / acceptance criterion) belonging to a task.
    """

    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='subtasks',
    )
    title = models.CharField(max_length=200)
    is_completed = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('position', 'id')

    def __str__(self) -> str:
        return f'[{"x" if self.is_completed else " "}] {self.title}'


class ProjectInvitation(models.Model):
    """
    Represents an invitation to join a project sent via email,
    allowing both registered and unregistered users to join.
    """

    STATUS_PENDING = 'PENDING'
    STATUS_ACCEPTED = 'ACCEPTED'
    STATUS_REVOKED = 'REVOKED'
    STATUS_EXPIRED = 'EXPIRED'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_ACCEPTED, 'Accepted'),
        (STATUS_REVOKED, 'Revoked'),
        (STATUS_EXPIRED, 'Expired'),
    )

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='invitations',
    )
    inviter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_invitations',
    )
    email = models.EmailField()
    role = models.CharField(
        max_length=20,
        choices=ProjectMember.ROLE_CHOICES,
        default=ProjectMember.ROLE_MEMBER,
    )
    token = models.CharField(max_length=64, unique=True, db_index=True)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ('-created_at',)

    @classmethod
    def create_or_refresh(cls, project: Project, inviter, email: str, role: str):
        normalized_email = email.strip().lower()
        token = secrets.token_urlsafe(32)
        expires_at = timezone.now() + timezone.timedelta(days=7)

        existing = cls.objects.filter(
            project=project,
            email__iexact=normalized_email,
            status=cls.STATUS_PENDING,
        ).first()

        if existing:
            existing.token = token
            existing.role = role
            existing.inviter = inviter
            existing.expires_at = expires_at
            existing.save()
            return existing

        return cls.objects.create(
            project=project,
            inviter=inviter,
            email=normalized_email,
            role=role,
            token=token,
            expires_at=expires_at,
        )

    @property
    def is_valid(self) -> bool:
        return self.status == self.STATUS_PENDING and timezone.now() < self.expires_at

    def __str__(self) -> str:
        return f'Invite for {self.email} to {self.project.name} ({self.status})'


class ActivityLog(models.Model):
    """
    Audit trail entry recording a change to a task (status, priority, assignee,
    due date) or a new comment, with who made it and the old/new values.
    """

    ACTION_CREATED = 'CREATED'
    ACTION_STATUS_CHANGED = 'STATUS_CHANGED'
    ACTION_PRIORITY_CHANGED = 'PRIORITY_CHANGED'
    ACTION_ASSIGNED = 'ASSIGNED'
    ACTION_DUE_DATE_CHANGED = 'DUE_DATE_CHANGED'
    ACTION_COMMENTED = 'COMMENTED'

    ACTION_CHOICES = (
        (ACTION_CREATED, 'Created'),
        (ACTION_STATUS_CHANGED, 'Status changed'),
        (ACTION_PRIORITY_CHANGED, 'Priority changed'),
        (ACTION_ASSIGNED, 'Assignee changed'),
        (ACTION_DUE_DATE_CHANGED, 'Due date changed'),
        (ACTION_COMMENTED, 'Commented'),
    )

    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='activity_logs',
    )
    # Kept when the actor's account is deleted so the history stays intact
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='task_activity',
    )
    action = models.CharField(max_length=30, choices=ACTION_CHOICES)
    old_value = models.CharField(max_length=255, blank=True, default='')
    new_value = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at', '-id')
        indexes = (models.Index(fields=['task', '-created_at']),)

    def __str__(self) -> str:
        return f'{self.action} on {self.task_id} by {self.actor_id}'
