# User Manual Outline (By Role)

## 1. Super Admin (`tenantId = null`)
- Manage all tenants (`/api/tenants`), create global or tenant users, manage system/tenant roles & permissions (`/roles`), configure global defaults (`/settings`), and monitor all screens.

## 2. Tenant Admin (`Admin`)
- **Screens & Pairing (`/screens`):** Create screens/groups, configure resolutions/orientations/timezones, enter 6-digit player pairing codes, revoke/re-pair tokens, bulk-assign layouts.
- **Users & Roles (`/users`, `/roles`):** Create users, assign custom roles, restrict users to specific screens/groups, reset passwords.
- **Settings (`/settings`):** Configure white-label branding (app name, logo, favicon, login background, colors), language (`id`/`en`), timezone, date formats, thresholds, and SMTP/webhook alerts.
- **Audit (`/audit`):** Inspect append-only audit trail with before/after JSON diffs.

## 3. Editor (`Editor`)
- **Media Library (`/media`):** Upload images/videos/PDFs via drag-and-drop, organize folders/tags, inspect media usage.
- **Dynamic Layouts (`/layouts`):** Clone templates or build percentage-based layouts with drag-and-drop zones, bind playlists, and save versions/rollbacks.
- **Playlists & Scheduling (`/playlists`):** Build ordered widget playlists, configure per-item/per-playlist date/day/time-slot schedules, preview timelines, and submit drafts for review.

## 4. Supervisor (`Supervisor/SPV`)
- Review and approve/reject pending Layouts, Playlists, and Paid Ad Placements (`ads.publish`, `content.publish`, `layout.publish`, `playlist.publish`).
- Trigger and deactivate Emergency Overrides (`/emergency`).
- Manage queue operations and view billing/audit reports.

## 5. Operator (`Operator`)
- Operate queue counters on `/operator` (`Next +1`, `Repeat`, `Manual`, rename counter/loket) with live Socket.IO synchronization to player screens.

## 6. Monitor (`Monitor`)
- Read-only access to `/monitoring` (live online/offline screen statuses, currently playing widgets, alert history, Proof-of-Play logs, player error logs) respecting per-user screen/group access.
