# Performance & Database Index Review

## 1. Proof-of-Play Reporting & Idempotent Ingestion
- **Table:** `ProofOfPlay`
- **Indexes:**
  - `UNIQUE INDEX ProofOfPlay_eventId_key (eventId)` -> O(1) lookup & duplicate rejection on batch ingestion (`POST /api/ads/proof-of-play/batch`).
  - `INDEX ProofOfPlay_tenantId_playedAt_idx (tenantId, playedAt)` -> Covers tenant-scoped date-range billing queries (`GET /api/ads/reports/billing?from=...&to=...`).
  - `INDEX ProofOfPlay_placementId_playedAt_idx (placementId, playedAt)` -> Covers per-placement playback verification.
  - `INDEX ProofOfPlay_screenId_playedAt_idx (screenId, playedAt)` -> Covers per-screen monitoring PoP viewer.
- **Expected EXPLAIN plan:** `type: range` on `ProofOfPlay_tenantId_playedAt_idx` using `tenantId = ? AND playedAt BETWEEN ? AND ?` (no full table scan).

## 2. Ad Schedule Resolution & Conflict Queries
- **Table:** `AdPlacement`
- **Indexes:**
  - `INDEX AdPlacement_tenantId_status_approvalStatus_idx (tenantId, status, approvalStatus)` -> Used by `ScreensService.getDeviceBootstrap` (`status='active' AND approvalStatus='PUBLISHED'`).
  - `INDEX AdPlacement_startDate_endDate_idx (startDate, endDate)` -> Used by `AdsStatusJob.runStatusTransitions` daily transitions.
- **Expected EXPLAIN plan:** `type: ref` on `AdPlacement_tenantId_status_approvalStatus_idx`.

## 3. Monitoring Dashboard & Offline Detection
- **Table:** `Screen`
- **Indexes:**
  - `INDEX Screen_tenantId_idx (tenantId)`
  - `INDEX Screen_groupId_idx (groupId)`
  - `INDEX Screen_status_idx (status)` -> Used by `MonitoringJob.detectOfflineScreens` (`status IN ('ONLINE', 'IDLE')`).
- **Expected EXPLAIN plan:** `type: range` on `Screen_status_idx` / `Screen_tenantId_idx`.

## 4. Audit Log & Pagination
- **Table:** `AuditLog`
- **Indexes:** `(tenantId)`, `(userId)`, `(action)`, `(createdAt)` -> Every list endpoint enforces `PaginationDto` (`default limit = 20, max = 100`).
- **Caching:** `WidgetCache` stores external RSS & Weather responses keyed by `(tenantId, widgetKey, cacheKey)` with `expiresAt` index.
