"""
Signals that record the task activity / audit timeline automatically, so every
code path that saves a Task or Comment is tracked without extra view logic.

The acting user for updates is attached by TaskSerializer.update() as
``instance._activity_actor``; creations use the task creator / comment author.
"""

from django.contrib.auth import get_user_model
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver

from .models import ActivityLog, Comment, Task

# Task field -> activity action recorded when that field changes
TRACKED_TASK_FIELDS = (
    ('status', ActivityLog.ACTION_STATUS_CHANGED),
    ('priority', ActivityLog.ACTION_PRIORITY_CHANGED),
    ('assignee_id', ActivityLog.ACTION_ASSIGNED),
    ('due_date', ActivityLog.ACTION_DUE_DATE_CHANGED),
)

MAX_VALUE_LENGTH = 255


def _display_value(field: str, value) -> str:
    """Human-readable value stored on the log so history survives later renames or deletions."""
    if value is None or value == '':
        return ''
    if field == 'status':
        return dict(Task.STATUS_CHOICES).get(value, value)
    if field == 'priority':
        return dict(Task.PRIORITY_CHOICES).get(value, value)
    if field == 'assignee_id':
        user = get_user_model().objects.filter(pk=value).only('username').first()
        return user.username if user else ''
    if field == 'due_date':
        return value.isoformat()
    return str(value)[:MAX_VALUE_LENGTH]


@receiver(pre_save, sender=Task)
def capture_previous_task_values(sender, instance: Task, raw=False, **kwargs):
    """Snapshot tracked fields before an update so post_save can diff them."""
    if raw or instance.pk is None:
        instance._previous_values = None
        return
    instance._previous_values = (
        Task.objects.filter(pk=instance.pk)
        .values(*(field for field, _ in TRACKED_TASK_FIELDS))
        .first()
    )


@receiver(post_save, sender=Task)
def record_task_activity(sender, instance: Task, created: bool, raw=False, **kwargs):
    if raw:
        return

    actor = getattr(instance, '_activity_actor', None)

    if created:
        entries = [
            ActivityLog(
                task=instance,
                actor_id=actor.id if actor else instance.creator_id,
                action=ActivityLog.ACTION_CREATED,
                new_value=instance.title[:MAX_VALUE_LENGTH],
            )
        ]
        if instance.assignee_id:
            entries.append(
                ActivityLog(
                    task=instance,
                    actor_id=actor.id if actor else instance.creator_id,
                    action=ActivityLog.ACTION_ASSIGNED,
                    new_value=_display_value('assignee_id', instance.assignee_id),
                )
            )
        ActivityLog.objects.bulk_create(entries)
        return

    previous = getattr(instance, '_previous_values', None)
    if not previous:
        return

    entries = []
    for field, action in TRACKED_TASK_FIELDS:
        old_value = previous[field]
        new_value = getattr(instance, field)
        if old_value != new_value:
            entries.append(
                ActivityLog(
                    task=instance,
                    actor=actor,
                    action=action,
                    old_value=_display_value(field, old_value),
                    new_value=_display_value(field, new_value),
                )
            )
    if entries:
        ActivityLog.objects.bulk_create(entries)


@receiver(post_save, sender=Comment)
def record_comment_activity(sender, instance: Comment, created: bool, raw=False, **kwargs):
    if raw or not created:
        return
    ActivityLog.objects.create(
        task_id=instance.task_id,
        actor_id=instance.author_id,
        action=ActivityLog.ACTION_COMMENTED,
        new_value=instance.content[:MAX_VALUE_LENGTH],
    )
