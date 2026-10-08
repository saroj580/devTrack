System Architecture

DevTrack follows a strict Model-View-Controller (MVC) architectural pattern, distributed across our modern tech stack.

1. The MVC Breakdown

Model (Data Layer - Backend): PostgreSQL database managed via Prisma. Prisma handles the data schema definition, type-safe queries, and migrations. It encapsulates the application's data structure and business rules.

View (Presentation Layer - Frontend): React + Vite + Tailwind + shadcn/ui. The frontend is entirely responsible for the UI. It maintains client-side state, renders data received from the controller, and captures user inputs.

Controller (Logic Layer - Backend): Django (with Django REST Framework). The Django API receives HTTP requests from the View, processes the business logic, interacts with the Model (Prisma) to read/write data, and returns JSON responses back to the View.

2. CI/CD Pipeline (GitHub Actions)

To protect the main branch and ensure code quality from all team members, we utilize GitHub Actions.

Workflow Triggers

Pull Requests: Any PR opened against main or develop triggers the CI Pipeline.

Pushes: Any direct push/merge to main triggers the CD Pipeline.

CI Pipeline (Integration & Testing)

Frontend Job: Checks out code -> Installs dependencies (npm install) -> Runs Linter (eslint) -> Runs Frontend Tests.

Backend Job: Checks out code -> Sets up Python -> Installs dependencies (requirements.txt) -> Runs Linter (flake8/black) -> Runs PyTest.
Note: A PR cannot be merged by the Lead unless all CI jobs pass.

CD Pipeline (Deployment)

Build & Deploy: Upon successful merge to main, the frontend builds via Vite and deploys to the CDN/Hosting provider (e.g., Vercel). The backend containerizes and deploys to the cloud provider (e.g., AWS/Render).