# Multi-Tenant White-Label Digital Signage CMS & Queue Platform

Commercial multi-tenant Digital Signage CMS + Web Player + Queue Management platform built with **Next.js (Pages Router)** on Vercel and **NestJS + Prisma + MySQL 8.0 + Socket.IO** on Railway.

## Key Capabilities
- **Multi-Tenant & Dynamic RBAC:** Tenant-isolated data (`TenantScopeGuard` + `AsyncLocalStorage`), database-driven roles & `PermissionRegistry` synced on boot, JWT access + httpOnly refresh token rotation, append-only `AuditLog`.
- **Screens, Device Pairing & Dynamic Layout Engine:** Screen & group management, video-wall data model, short-lived pairing codes -> SHA-256 `DeviceToken` auth, percentage-based drag-and-drop layout editor, editable DB templates, versioning & rollback.
- **Media Library & Extensible Widget Registry:** Magic-byte MIME sniffing, S3-compatible (`STORAGE_PROVIDER=s3`) + local disk drivers, 11+ pluggable widgets (`image`, `video`, `pdf`, `web`, `ticker`, `clock`, `rss`, `youtube`, `weather`, `text`, `html`) + 4 queue widgets (`queue-current`, `queue-counters`, `queue-waiting`, `queue-announcement`), SSRF guard, HTML sanitization, auto-generated schema forms.
- **Playlists, Scheduling & Emergency Override:** Timezone-aware pure schedule resolver, drag-and-drop playlists, approval workflows, instant expiring emergency overrides.
- **Paid Advertising & Proof-of-Play:** Advertisers, campaigns, creatives, conflict detection, rotation rules, SPV approval, idempotent batched Proof-of-Play, CSV exports, billing reports.
- **Offline-Ready Web Player (`/player`):** Service Worker + IndexedDB cache, Wake Lock, watchdog backoff, slot-boundary re-resolution, Socket.IO real-time updates, and backward-compatible `?client=...` queue display.
- **Monitoring & White-Label Branding:** Live screen status, offline threshold job, cooldown-deduplicated in-app/webhook/SMTP alerts, remote commands, per-tenant CSS variables, logo/favicon/login background.

## Documentation
- [Setup Guide](docs/SETUP_GUIDE.md)
- [Deployment Guide (Railway + Vercel)](docs/DEPLOYMENT_GUIDE.md)
- [How to Add a New Widget Type](docs/HOW_TO_ADD_WIDGET.md)
- [Web Player Kiosk Guide](docs/KIOSK_GUIDE.md)
- [Performance & Index Review](docs/PERFORMANCE_INDEX_REVIEW.md)
- [User Manual by Role](docs/USER_MANUAL.md)
- Swagger OpenAPI: `/api/docs` (when `NODE_ENV !== 'production'` or `ENABLE_SWAGGER=true`)
