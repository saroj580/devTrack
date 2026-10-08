Product Requirements Document (PRD)

1. Project Overview

DevTrack is a collaborative developer task management platform. It serves as a centralized hub where development teams can create projects, assign tasks, track progress through distinct states, and collaborate contextually via comments.

2. Core Objectives

Provide a seamless, fast, and intuitive UI for task management.

Ensure strict data integrity and secure authentication.

Enable real-time or near real-time collaboration among team members.

3. Core Features

Authentication & Authorization: Secure login/registration via JWT and bcrypt. Google OAuth integration.

Project Workspace: Ability to create, edit, and delete projects. Add/remove team members with specific roles (Admin/Member).

Task Management: Full CRUD for tasks. Fields include Title, Description, Status (Backlog, In Progress, Review, Done), Priority, Assignee, and Due Date.

Collaboration: Task-specific comment threads.

Dashboard: Visual Kanban board for task tracking and progress overview.

4. Technical Constraints

Architecture: Strict MVC (Model-View-Controller) pattern.

Frontend: React, Vite, TypeScript, Tailwind CSS, shadcn/ui.

Backend: Python, Django (REST Framework).

Database: PostgreSQL (NeonDB) with Django ORM.

Infrastructure: GitHub Actions for CI/CD.