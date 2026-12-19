# Interview Management System

Requirements: [docs/SRS.md](docs/SRS.md). Stack: Next.js, PostgreSQL, Prisma, hosted on Vercel.

## Local setup

```powershell
npm install
copy .env.example .env      # then set SEED_ADMIN_PASSWORD
docker compose up -d        # local Postgres (Docker Desktop must be running)
npx prisma migrate deploy   # apply migrations
npm run db:seed             # sources, rejection reasons, default pipeline, admin user
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
