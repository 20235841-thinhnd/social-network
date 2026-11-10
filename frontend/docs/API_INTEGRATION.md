# API Integration Guide

Circlo uses typed service modules under `src/services/api/`. Set `VITE_USE_MOCK_API=false` and `VITE_API_BASE_URL=https://your-api.example.com/api` to use a real backend. The Axios client in `apiClient.ts` adds `Authorization: Bearer <token>` and normalizes errors.

## Module index

| Module         | APIs                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------- |
| Authentication | Login, register, current user, forgot password                                                  |
| Posts          | Feed, create, update, delete, user posts                                                        |
| Engagement     | Like/unlike, comment, reply, follow/unfollow                                                    |
| Users          | Profile, profile update, search, followers, following                                           |
| Notifications  | Recent list, unread count, mark read, mark all read                                             |
| Messaging      | Conversations, message history, send message                                                    |
| Administration | Dashboard stats, users, posts, comments, reports, resource status, admin alerts, admin settings |

## Authentication

### Login

- **Method / endpoint:** `POST /auth/login`
- **Auth:** No
- **Body:** `{ "email": "user@example.com", "password": "secret" }`
- **Response:** `{ "token": "jwt", "user": { "id": "u1", "name": "Name", "username": "handle", "email": "user@example.com", "bio": "", "location": "", "role": "user", "followersCount": 0, "followingCount": 0, "isFollowing": false } }`
- **Errors:** `400` invalid input, `401` invalid credentials, `429` rate limited
- **Implementation:** `src/services/api/auth.api.ts` → `authApi.login()`
- **UI:** `src/hooks/useAuth.tsx` → `login()`; `src/pages/AuthPages.tsx` → `LoginPage`

### Register

- **Method / endpoint:** `POST /auth/register`
- **Auth:** No
- **Body:** `{ "name": "Name", "username": "handle", "email": "user@example.com", "password": "secret" }`
- **Response:** Same as Login
- **Errors:** `400` validation, `409` email/username exists
- **Implementation:** `src/services/api/auth.api.ts` → `authApi.register()`
- **UI:** `src/hooks/useAuth.tsx`; `RegisterPage`

### Current user

- **Method / endpoint:** `GET /auth/me`
- **Auth:** Bearer token
- **Response:** A `User` object
- **Errors:** `401` missing/expired token
- **Implementation:** `src/services/api/auth.api.ts` → `authApi.me()`
- **UI:** `src/hooks/useAuth.tsx` → `AuthProvider`

### Forgot password

- **Method / endpoint:** `POST /auth/forgot-password`
- **Auth:** No
- **Body:** `{ "email": "user@example.com" }`
- **Response:** `{ "message": "Reset instructions sent" }`
- **Errors:** `400`, `429`
- **Implementation:** `src/services/api/auth.api.ts` → `authApi.forgotPassword()`
- **UI:** `src/pages/AuthPages.tsx` → `ForgotPasswordPage`

## Posts and engagement

### Get news feed

- **Method / endpoint:** `GET /posts/feed?page=1&limit=10`
- **Auth:** Bearer token
- **Parameters:** `page` integer, `limit` integer
- **Response:** `{ "data": [{ "id": "p1", "content": "Post", "author": {}, "image": "url", "likesCount": 10, "commentsCount": 2, "isLiked": false, "comments": [], "createdAt": "ISO-8601" }], "meta": { "page": 1, "limit": 10, "total": 100, "hasMore": true } }`
- **Errors:** `401`, `500`
- **Implementation:** `src/services/api/posts.api.ts` → `postsApi.getNewsFeed()`
- **UI:** `src/hooks/useSocialQueries.ts` → `useNewsFeed()`; `src/pages/HomePage.tsx`

### Create, update, delete post

- **Methods / endpoints:** `POST /posts`, `PATCH /posts/:id`, `DELETE /posts/:id`
- **Auth:** Bearer token
- **Bodies:** Create `{ "content": "Text", "image": "url-or-data" }`; update `{ "content": "Text" }`
- **Responses:** Create/update returns `Post`; delete returns `{ "success": true }`
- **Errors:** `400`, `401`, `403`, `404`
- **Implementation:** `src/services/api/posts.api.ts` → `createPost()`, `updatePost()`, `deletePost()`
- **UI:** `usePostActions()`; `PostComposer.tsx`, `PostCard.tsx`

### Get user posts

- **Method / endpoint:** `GET /users/:id/posts`
- **Auth:** Bearer token
- **Response:** `Post[]`
- **Errors:** `401`, `404`
- **Implementation:** `src/services/api/posts.api.ts` → `getUserPosts()`
- **UI:** `useUserPosts()`; `ProfilePage`

### Like/unlike post

- **Method / endpoint:** `POST /posts/:id/like`
- **Auth:** Bearer token
- **Body:** None; endpoint toggles the current user's like
- **Response:** Updated `Post`
- **Errors:** `401`, `404`
- **Implementation:** `src/services/api/likes.api.ts` → `likesApi.toggle()`
- **UI:** `usePostActions()`; `PostCard`

### Comment or reply

- **Method / endpoint:** `POST /posts/:id/comments`
- **Auth:** Bearer token
- **Body:** `{ "content": "Comment", "parentId": "optional-comment-id" }`
- **Response:** Created `Comment`
- **Errors:** `400`, `401`, `404`
- **Implementation:** `src/services/api/comments.api.ts` → `commentsApi.create()`
- **UI:** `usePostActions()`; `PostCard`

## Users and follows

### Get/update user

- **Methods / endpoints:** `GET /users/:id`, `PATCH /users/me`
- **Auth:** Bearer token
- **Update body:** `{ "name": "", "username": "", "bio": "", "location": "", "avatar": "", "cover": "" }`
- **Response:** `User`
- **Errors:** `400`, `401`, `404`, `409`
- **Implementation:** `src/services/api/users.api.ts` → `getUser()`, `updateProfile()`
- **UI:** `useUser()`, `ProfilePage`, `EditProfilePage`

### Search users

- **Method / endpoint:** `GET /users/search?q=query`
- **Auth:** Bearer token
- **Response:** `User[]`
- **Errors:** `401`
- **Implementation:** `src/services/api/users.api.ts` → `search()`
- **UI:** `useSearchUsers()`; `SearchPage`

### Followers/following

- **Method / endpoints:** `GET /users/:id/followers`, `GET /users/:id/following`, `POST /users/:id/follow`
- **Auth:** Bearer token
- **Response:** Lists return `User[]`; toggle returns updated `User`
- **Errors:** `401`, `404`
- **Implementation:** `users.api.ts` → `connections()`; `follows.api.ts` → `toggle()`
- **UI:** `useConnections()`, `useFollow()`; `ProfilePage`, `SearchPage`

## Notifications

### List notifications

- **Module:** Notifications
- **Method / endpoint:** `GET /notifications?limit=7&page=1`
- **Auth:** Bearer token with authenticated user context
- **Parameters:** `limit` positive integer, `page` positive integer
- **Body:** None
- **Response:** `{ "data": [{ "id": "n1", "actor": { "id": "u2", "name": "Name", "avatar": "url" }, "type": "POST_LIKE", "message": "liked your post", "createdAt": "ISO-8601", "read": false, "targetUrl": "/?post=p1" }], "meta": { "page": 1, "limit": 7, "total": 15, "hasMore": true } }`
- **Types:** `POST_LIKE`, `POST_COMMENT`, `COMMENT_REPLY`, `NEW_FOLLOWER`, `SYSTEM`
- **Errors:** `400` invalid pagination, `401` unauthenticated, `500`
- **Implementation:** `src/services/api/notifications.api.ts` → `notificationsApi.list()`
- **UI:** `useNotifications()`; `NotificationPopup`, `NotificationsPage`

### Get unread notification count

- **Module:** Notifications
- **Method / endpoint:** `GET /notifications/unread-count`
- **Auth:** Bearer token
- **Parameters/body:** None
- **Response:** `{ "count": 3 }`
- **Errors:** `401`, `500`
- **Implementation:** `src/services/api/notifications.api.ts` → `notificationsApi.unreadCount()`
- **UI:** `useUnreadNotificationCount()`; `NotificationBell`, `NotificationPopup`, `UserLayout`

### Mark notification read

- **Module:** Notifications
- **Method / endpoint:** `PATCH /notifications/:id/read`
- **Auth:** Bearer token; notification must belong to the authenticated user
- **Parameters:** `id` notification ID
- **Body:** None
- **Response:** Updated `Notification`
- **Errors:** `401`, `403`, `404`
- **Implementation:** `src/services/api/notifications.api.ts` → `notificationsApi.markRead()`
- **UI:** `useNotificationActions()`; `NotificationItem` consumers

### Mark all notifications read

- **Module:** Notifications
- **Method / endpoint:** `PATCH /notifications/read-all`
- **Auth:** Bearer token
- **Parameters/body:** None
- **Response:** `{ "success": true }`
- **Errors:** `401`, `500`
- **Implementation:** `src/services/api/notifications.api.ts` → `notificationsApi.markAllRead()`
- **UI:** `NotificationPopup`, `NotificationsPage`

## Messaging

- **Methods / endpoints:** `GET /conversations`, `POST /conversations/:id/messages`
- **Auth:** Bearer token
- **Send body:** `{ "content": "Message" }`
- **Responses:** `Conversation[]`; created `Message`
- **Errors:** `400`, `401`, `404`
- **Implementation:** `src/services/api/messages.api.ts` → `list()`, `send()`
- **UI:** `useConversations()`, `useSendMessage()`; `MessagesPage`
- **WebSocket path (future):** Subscribe to `conversation.message.created` and invalidate `['conversations']`.

## Administration

All `/admin/*` endpoints require a valid JWT with the NestJS `ADMIN` role. The frontend route guard is a UX boundary only; NestJS guards and authorization policies must enforce access server-side.

### Dashboard statistics

- **Module:** Administration
- **Method / endpoint:** `GET /admin/stats`
- **Auth:** Bearer token, `ADMIN`
- **Parameters/body:** None
- **Response:** `{ "users": 4, "posts": 12, "reports": 7, "activeToday": 1284 }`
- **Errors:** `401`, `403`, `500`
- **Implementation:** `src/services/api/admin.api.ts` → `adminApi.stats()`
- **UI:** `useAdminStats()`; `AdminPage`

### Management resources

- **Module:** Administration
- **Method / endpoints:** `GET /admin/users`, `GET /admin/posts`, `GET /admin/comments`, `GET /admin/reports`
- **Auth:** Bearer token, `ADMIN`
- **Parameters/body:** None
- **Response:** `[{ "id": "record-id", "primary": "Display value", "secondary": "Details", "status": "Active", "createdAt": "ISO-8601" }]`
- **Errors:** `401`, `403`, `500`
- **Implementation:** `src/services/api/admin.api.ts` → `adminApi.resource()`
- **UI:** `useAdminResource()`; `AdminManagementPage`

### Update management status

- **Module:** Administration
- **Method / endpoint:** `PATCH /admin/:resource/:id`
- **Auth:** Bearer token, `ADMIN`
- **Parameters:** `resource` is `users`, `posts`, `comments`, or `reports`; `id` is the record ID
- **Body:** `{ "status": "Suspended|Hidden|Resolved" }`
- **Response:** Updated `AdminResourceRecord`
- **Errors:** `400`, `401`, `403`, `404`
- **Implementation:** `src/services/api/admin.api.ts` → `adminApi.updateResourceStatus()`
- **UI:** `useAdminResourceAction()`; `AdminManagementPage`

### Admin alerts

- **Module:** Administration notifications
- **Methods / endpoints:** `GET /admin/alerts?limit=7&page=1`, `GET /admin/alerts/unread-count`, `PATCH /admin/alerts/:id/read`, `PATCH /admin/alerts/read-all`
- **Auth:** Bearer token, `ADMIN`
- **Parameters:** List accepts `limit` and `page`; mark-one accepts alert `id`
- **Body:** None
- **Responses:** Paginated `AdminAlert[]`, `{ "count": 2 }`, updated `AdminAlert`, or `{ "success": true }`
- **Types:** `NEW_REPORT`, `REPORTED_POST`, `SUSPICIOUS_ACTIVITY`
- **Errors:** `400`, `401`, `403`, `404`
- **Implementation:** `src/services/api/admin.api.ts` → `alerts()`, `alertUnreadCount()`, `markAlertRead()`, `markAllAlertsRead()`
- **UI:** admin alert hooks; `AdminNotificationBell`

### Admin settings

- **Module:** Administration
- **Methods / endpoints:** `GET /admin/settings`, `PATCH /admin/settings`
- **Auth:** Bearer token, `ADMIN`
- **Parameters:** None
- **Body:** `{ "requireReportReview": true, "suspiciousActivityAlerts": true, "maintenanceMode": false }`
- **Response:** Updated admin settings object
- **Errors:** `400`, `401`, `403`
- **Implementation:** `src/services/api/admin.api.ts` → `settings()`, `updateSettings()`
- **UI:** admin settings hooks; `AdminSettingsPage`

## Standard errors

All endpoints should return `{ "message": "Human-readable error" }` for non-2xx responses. `src/services/api/apiClient.ts` converts Axios failures to `{ message, status }`.
