Git & Team Workflow

To ensure code stability and smooth collaboration, we strictly adhere to a Feature Branching model.

1. Branch Architecture

main: PROTECTED. Represents production-ready code. Only the Team Lead can merge into this branch.

develop: PROTECTED. The main integration branch. All completed features are merged here for testing before release.

feature/<name>: Created by developers for new features (e.g., feature/kanban-board).

bugfix/<name>: Created by developers for bug fixes (e.g., bugfix/login-crash).

2. Developer Workflow (For Team Members)

Sync: Always start by pulling the latest integration branch: git checkout develop && git pull origin develop.

Branch Out: Create your task branch: git checkout -b feature/your-task-name.

Develop: Write code, run local tests, and commit frequently using conventional commits (feat: ..., fix: ...).

Push: Push to the remote repository: git push origin feature/your-task-name.

Pull Request (PR): Open a PR from your feature branch into develop.

Assign the Team Lead as the reviewer.

Ensure GitHub Actions CI checks pass. If they fail, fix the issues and push again.

3. Lead Workflow (For the Project Manager)

Review: Review incoming PRs against develop. Check code quality, MVC adherence, and test coverage.

Merge: Squash and Merge approved PRs into develop.

Release: Periodically open a PR from develop to main to trigger the deployment pipeline.