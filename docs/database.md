Database Design

We use PostgreSQL as our database, modeled and accessed via Prisma (schema.prisma).

Core Entities & Relationships

1. User

id: UUID (Primary Key)

email: String (Unique)

passwordHash: String

name: String

createdAt: DateTime

Relations: Has many Projects (as owner), Tasks (as assignee/creator), and Comments.

2. Project

id: UUID (Primary Key)

name: String

description: String?

ownerId: UUID (Foreign Key -> User)

createdAt: DateTime

Relations: Has many Tasks, Has many ProjectMembers.

3. ProjectMember (Join Table)

id: UUID (Primary Key)

userId: UUID (Foreign Key -> User)

projectId: UUID (Foreign Key -> Project)

role: Enum (ADMIN, MEMBER)

4. Task

id: UUID (Primary Key)

projectId: UUID (Foreign Key -> Project)

title: String

description: Text?

status: Enum (BACKLOG, IN_PROGRESS, REVIEW, DONE)

priority: Enum (LOW, MEDIUM, HIGH)

assigneeId: UUID? (Foreign Key -> User)

creatorId: UUID (Foreign Key -> User)

Relations: Has many Comments.

5. Comment

id: UUID (Primary Key)

taskId: UUID (Foreign Key -> Task)

authorId: UUID (Foreign Key -> User)

content: Text

