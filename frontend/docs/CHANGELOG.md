# Changelog

## User/admin separation and notification update

### Files created

- `src/layouts/UserLayout.tsx`
- `src/layouts/AdminLayout.tsx`
- `src/components/notifications/NotificationBell.tsx`
- `src/components/notifications/NotificationPopup.tsx`
- `src/components/notifications/NotificationItem.tsx`
- `src/components/notifications/NotificationBadge.tsx`
- `src/components/admin/AdminNotificationBell.tsx`
- `src/pages/AdminManagementPages.tsx`
- `src/pages/ConnectionsPage.tsx`

### Files modified

- `src/routes/index.tsx`
- `src/pages/NotificationsPage.tsx`
- `src/pages/ProfilePages.tsx`
- `src/hooks/useSocialQueries.ts`
- `src/services/api/notifications.api.ts`
- `src/services/api/admin.api.ts`
- `src/services/mock/db.ts`
- `src/services/mock/mockApi.ts`
- `src/types/index.ts`
- `docs/API_INTEGRATION.md`
- `docs/API_REPLACEMENT_MAP.md`
- `docs/CHANGELOG.md`

### Existing components and architecture reused

- Existing Axios client, bearer-token interceptor, `AuthProvider`, route conventions, React Query client, UI primitives, profile pages, notification page, and admin dashboard.
- The existing `AppLayout` implementation was evolved and renamed to `UserLayout`; user styling and navigation behavior were preserved.

### Features implemented

- Separate user and admin layouts with independent menus and responsive headers.
- Role-gated nested admin routes for dashboard, users, posts, comments, reports, and settings.
- Reusable notification bell, badge, popup, and item components with outside-click handling, relative time, loading/empty/error states, navigation, and read actions.
- Dedicated notification unread-count endpoint integration.
- Separate admin alert channel for reports, reported content, and suspicious activity.
- API-driven admin resource tables, status updates, and settings.
- Dedicated followers and following routes while retaining the existing profile connection popup.

### Mock data and API changes

- User notification types now match `POST_LIKE`, `POST_COMMENT`, `COMMENT_REPLY`, `NEW_FOLLOWER`, and `SYSTEM`.
- Added paginated notification responses, unread counts, navigation targets, admin alerts, admin management records, and admin settings under `src/services/mock/`.
- All new mock behavior remains behind existing service abstractions.

### Remaining work and limitations

- NestJS must enforce JWT ownership for user notifications and `ADMIN` authorization for every `/admin/*` endpoint; frontend guards are not a security boundary.
- Mock state remains in memory and resets on refresh.
- Notification and admin alert real-time delivery requires future WebSocket integration.

## Implemented

- Responsive authentication, feed, profile, edit profile, search, notifications, messaging, settings, admin, and not-found pages.
- JWT-ready authentication context with protected and admin routes.
- Typed mock/real API switch controlled by `VITE_USE_MOCK_API` and `VITE_API_BASE_URL`.
- React Query caching, mutations, pagination, loading/empty/error states, and cache invalidation.
- Text/image posts, editing, destructive confirmation, likes, comments, replies, follows, profile media uploads, unread notifications, and message sending.
- Reusable buttons, inputs, cards, avatars, modals, page headers, and state components.

## Files created

- `src/types/index.ts`, `src/constants/config.ts`
- `src/services/api/*`, `src/services/mock/*`
- `src/hooks/*`, `src/components/*`, `src/layouts/*`, `src/pages/*`, `src/routes/index.tsx`
- `docs/API_INTEGRATION.md`, `docs/API_REPLACEMENT_MAP.md`, `docs/CHANGELOG.md`

## Files modified

- `src/App.tsx`, `src/main.tsx`, `src/index.css`, `package.json`, `pnpm-lock.yaml`

## Mock data locations

- Data: `src/services/mock/db.ts`
- Stateful behavior: `src/services/mock/mockApi.ts`

## Remaining backend work

- Implement the documented endpoints, set the two Vite environment variables, and replace upload data URLs with multipart/object-storage URLs.
- Add refresh-token rotation, password reset confirmation, server-side authorization, report detail/user-management endpoints, and WebSocket subscriptions.

## Known limitations

- Mock changes are in-memory and reset after a browser refresh.
- Mock login accepts any non-empty password and defaults unknown emails to the demo account.
- Settings are UI-local until a preferences endpoint is supplied.
- Messaging is polling/cache-invalidation ready but not yet connected to WebSockets.
