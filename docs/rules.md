Development Rules & Standards

1. Code Guidelines

Frontend (React/TS):

Strict TypeScript is mandatory. Do not use any.

Component logic should be separated from presentation where possible (Custom Hooks).

State Management: Keep state as local as possible. Use React Context only for global states (e.g., User Session, Theme).

Backend (Django/Python):

Follow PEP 8 standards. Use black for auto-formatting.

Enforce MVC: Views (Controllers) must only handle Request/Response parsing and routing. Put complex business logic into dedicated Service classes or Model methods.

2. Environment Variables

Never commit .env files.

Use .env.example to declare required keys (e.g., DATABASE_URL, JWT_SECRET, GOOGLE_CLIENT_ID).

3. Database Changes

Do not modify PostgreSQL directly.

Update schema.prisma first, then generate and run migrations: prisma migrate dev.

Commit the generated migration files so the rest of the team can sync their databases.