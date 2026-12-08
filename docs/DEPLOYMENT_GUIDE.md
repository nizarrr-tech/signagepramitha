# Production Deployment Guide (Railway + Vercel)

## 1. Backend on Railway
1. Create a Railway project with two services: **MySQL 8.0** and **NestJS Backend** (`Root Directory: backend`).
2. Verify `backend/railway.json` startCommand:
   `npx prisma migrate deploy && npx ts-node src/seed.ts; node dist/main`
   Healthcheck path: `/health`.
3. Set Railway Environment Variables (see `backend/.env.example`):
   - `NODE_ENV=production`
   - `DATABASE_URL` (auto-linked from Railway MySQL)
   - `ADMIN_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (strong 32+ char random secrets)
   - `CORS_ORIGINS=https://your-app.vercel.app,https://your-app-*.vercel.app`
   - `STORAGE_PROVIDER=s3` + `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` (e.g., Cloudflare R2 or AWS S3; Railway disk is ephemeral)
   - *(Optional multi-replica)* `REDIS_URL=redis://...`

## 2. Frontend on Vercel
1. Import the repository into Vercel with `Root Directory: frontend`.
2. Set Environment Variables (see `frontend/.env.example`):
   - `NEXT_PUBLIC_API_URL=https://<your-railway-domain>.up.railway.app`
   - `NEXT_PUBLIC_WS_URL=https://<your-railway-domain>.up.railway.app`
3. Socket.IO connects directly from browser/player to Railway (`NEXT_PUBLIC_WS_URL`). Cross-domain refresh tokens use `httpOnly; Secure; SameSite=None` cookies.
