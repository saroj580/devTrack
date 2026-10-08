# 📋 DevTrack Task Breakdown & Assignment

This document outlines the GitHub Issues workflow for our 3-developer team. It maps our locked-in stack (React + Django + NeonDB) to the MVC (Model-View-Controller) pattern—where Django Models manage data (Model), Django REST Framework Views handle logic (Controller), and React renders the UI (View). It also enforces our Git branching strategy and GitHub Actions CI/CD pipeline.

## 👥 Team Alignment & Branching Strategy

*   **Member 1 (Lead):** Architecture, Backend (Controllers/APIs), CI/CD Pipeline. Manages code reviews and merges PRs into `develop` and `main`. 
*   **Member 2:** Authentication (JWT), Frontend Integration, Core UI Components.
*   **Member 3:** Project/Task logic, Django Models, Kanban Frontend implementation.

**Workflow Rule:** Every task below must be created as a GitHub Issue (e.g., `#12`). The assigned developer creates a branch (`feature/12-task-name`), writes the code, and opens a Pull Request against the `develop` branch. The **GitHub Actions CI pipeline** will automatically run tests and linting on the PR before the Lead can merge it.

---

## 🏗️ Phase 1: Infrastructure & Scaffolding (Week 1)
*Focus: Setting up the monorepo, CI/CD pipeline, and base MVC structures.*

### Issue #1: Initialize Monorepo & GitHub Actions CI
*   **Assignee:** Member 1 (Lead)
*   **Branch:** `chore/1-init-monorepo`
*   **MVC Layer:** Infrastructure
*   **Description:** 
    *   Initialize Git repository with `/frontend` and `/backend` directories.
    *   Write `.github/workflows/ci.yml` to trigger on PRs to `develop`/`main`.
    *   Configure CI to run backend checks (`ruff`, `pytest`) and frontend checks (`eslint`, `vitest`) in parallel.
    *   Configure NeonDB PostgreSQL connection environment variables.

### Issue #2: Django Setup & Custom User Model
*   **Assignee:** Member 1 (Lead)
*   **Branch:** `feature/2-django-setup`
*   **MVC Layer:** Model & Controller (Django `models.py` & settings)
*   **Description:** 
    *   Initialize Django project and `users` app.
    *   Create a custom `User` model inheriting from `AbstractUser`.
    *   Configure Django REST Framework (DRF) and CORS headers to accept requests from the React frontend.

### Issue #3: React Scaffolding & UI Foundation
*   **Assignee:** Member 2
*   **Branch:** `chore/3-react-setup`
*   **MVC Layer:** View (React)
*   **Description:** 
    *   Initialize Vite + React + TypeScript.
    *   Install Tailwind CSS and configure the `shadcn/ui` registry.
    *   Set up base routing using `react-router-dom`.

---

## 🔐 Phase 2: Authentication & Core Models (Week 2)
*Focus: Securing the app and mapping the database schema (The "Model" in MVC).*

### Issue #4: Implement JWT Auth API
*   **Assignee:** Member 2
*   **Branch:** `feature/4-jwt-api`
*   **MVC Layer:** Controller (DRF Views)
*   **Description:** 
    *   Install and configure `djangorestframework-simplejwt`.
    *   Create REST endpoints for `/api/token/` (login), `/api/token/refresh/`, and `/api/register/`.
    *   Write backend unit tests to verify token generation.

### Issue #5: Frontend Login & Registration UI
*   **Assignee:** Member 2
*   **Branch:** `feature/5-auth-ui`
*   **MVC Layer:** View (React)
*   **Description:** 
    *   Build Login and Registration forms.
    *   Implement Axios interceptors to automatically attach the JWT access token to API requests.
    *   Setup React Context (or Zustand) to manage the authenticated user's state securely.

### Issue #6: Database Models (Projects, Tasks, Comments)
*   **Assignee:** Member 3
*   **Branch:** `feature/6-core-models`
*   **MVC Layer:** Model (Django `models.py`)
*   **Description:** 
    *   Create `Project` model (title, description, owner).
    *   Create `Task` model (title, status choices [Backlog, In Progress, Review, Done], priority, assignee, project foreign key).
    *   Create `Comment` model linked to Tasks.
    *   Generate and apply NeonDB migrations.

---

## ⚙️ Phase 3: Project & Task APIs (Week 3)
*Focus: Building the Controllers (APIs) and Views for core application logic.*

### Issue #7: Projects CRUD API & Dashboard
*   **Assignee:** Member 3
*   **Branch:** `feature/7-project-crud`
*   **MVC Layer:** Controller & View
*   **Description:** 
    *   **Backend:** Write DRF ModelViewSets for Projects. Ensure users can only fetch projects they own or belong to.
    *   **Frontend:** Build the Project Dashboard UI to list active projects and create new ones via a modal.

### Issue #8: Tasks API & Assignment Logic
*   **Assignee:** Member 1 (Lead)
*   **Branch:** `feature/8-tasks-api`
*   **MVC Layer:** Controller (DRF Views)
*   **Description:** 
    *   Write DRF ViewSets for Tasks.
    *   Add validation logic: Tasks can only be assigned to users who are members of the parent Project.
    *   Write `pytest` cases for assignment permissions.

### Issue #9: Task Details & Comments UI
*   **Assignee:** Member 2
*   **Branch:** `feature/9-task-ui`
*   **MVC Layer:** View (React)
*   **Description:** 
    *   Build a responsive modal/page to display full task details.
    *   Integrate a comment thread component allowing users to post real-time updates.

---

## 🚀 Phase 4: Collaboration Hub & Deployment (Week 4)
*Focus: Interactive frontend features and production rollout.*

### Issue #10: Kanban Board Drag-and-Drop
*   **Assignee:** Member 3
*   **Branch:** `feature/10-kanban-board`
*   **MVC Layer:** View (React)
*   **Description:** 
    *   Implement `dnd-kit` to create an interactive Kanban board for Projects.
    *   On card drop, trigger a `PATCH` request to the Django API to automatically update the task's status in NeonDB.

### Issue #11: Deployment & Production Hookup
*   **Assignee:** Member 1 (Lead)
*   **Branch:** `chore/11-deployment`
*   **MVC Layer:** Infrastructure
*   **Description:** 
    *   Connect the GitHub `main` branch to Vercel (Frontend).
    *   Connect the GitHub `main` branch to Render (Backend).
    *   Ensure the CI/CD pipeline blocks deployment if any `vitest` or `pytest` checks fail.