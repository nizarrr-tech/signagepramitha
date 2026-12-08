# Local Development & Setup Guide

## Option A — Docker Compose (Recommended)
```bash
docker compose up -d
```
- MySQL 8.0 runs on `localhost:3306`
- Backend runs on `http://localhost:3001` (Swagger at `/api/docs`)
- Frontend CMS runs on `http://localhost:3000`
- Player runs at `http://localhost:3000/player` (or legacy `?client=PRAMITHA`)

## Option B — Local Node.js + MySQL
1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`.
2. Ensure MySQL 8.0 is running and create database `signage_antrian`.
3. Backend setup:
   ```bash
   cd backend
   npm install
   npx prisma migrate deploy
   npx ts-node src/seed.ts
   npm run start:dev
   ```
4. Frontend setup:
   ```bash
   cd frontend
   npm install --legacy-peer-deps
   npm run dev
   ```
5. Log in at `http://localhost:3000/login` using the seeded admin credentials (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`) and change the password immediately.
