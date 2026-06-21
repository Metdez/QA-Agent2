# Notifications System

## Overview

The notification system provides real-time alerts to users about events, status updates, and required actions. It supports markdown formatting, multi-language content, and user preferences for filtering.

**Key locations:**

- Core logic: `src/modules/notifications/`
- Database schema: `src/db/schema.ts`
- API endpoints: `src/app/api/notifications/`
- UI components: `src/components/Notifications/`

## Architecture

### Data Model

Three core tables:

| Table                     | Purpose                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| `notification`            | Stores individual notifications with type, severity, category, title, body, and optional metadata |
| `notification_preference` | User preferences: muted categories and minimum severity filter                                    |
| `notification_user_state` | Tracking: `lastSeenAt` for badge counts                                                           |

**Severity levels**: `INFO`, `WARNING`, `URGENT`
**Categories**: `REVIEW_REQUIRED`, `STATUS_UPDATE`, `PLATFORM_UPDATE`, `TIPS`

### Core Functions

**Single user notification:**

```typescript
await createNotification({
  userId: "user_123",
  organizationId: "uuid", // Organization UUID
  projectId: "uuid", // Project UUID
  type: "DOCUMENT_PROCESSED",
  severity: "INFO",
  category: "STATUS_UPDATE",
  title: "Document analysis completed",
  body: "Your blueprint has been processed.", // Markdown supported
  linkUrl: "/org/project/documents/123",
  source: "enlaye",
  meta: { documentId: "123" },
});
```

**Batch notifications (fanout):**

```typescript
await createNotificationFanout({
  recipients: ["user_1", "user_2"],
  payload: {
    /* same as above */
  },
});
```

**Broadcast to organization members:**

```typescript
await broadcastProjectUpdateByClerkMembers({
  organizationId: "uuid",
  projectId: "uuid",
  title: "Safety protocol updated",
  category: "PLATFORM_UPDATE",
  severity: "INFO",
});
```

**Common error patterns:**

```typescript
await notifyImportFailed({ userId, organizationId, projectId, reason, ... });
await notifyAutomationFailed({ userId, organizationId, projectId, automationName, ... });
await reportErrorAndNotify({ userId, organizationId, projectId, name, message, ... });
```

## Key Design Decisions

### 1. Markdown & Formatting

**Decision**: Support markdown in notification bodies via the existing `Markdown` component (uses `marked` + `DOMPurify`).

**Rationale**:

- ✅ Reuses existing infrastructure, no new dependencies
- ✅ Rich formatting for structured data (lists, tables, links)
- ✅ Backward compatible (plain text is valid markdown)

**Trade-off**: Complex markdown (tables, nested lists) may not render well in push notifications.

### 2. Multi-language Support

**Decision**: Translate at creation time using `next-intl/server`, then store the translated string in the database.

**Rationale**:

- ✅ Uses existing `next-intl` infrastructure
- ✅ Automatic locale detection from language selector cookie
- ✅ Performance: translation happens once, not on every view
- ✅ Historical accuracy: notification reflects the language at creation time
- ✅ No database changes needed

**Trade-off**: Notifications don't change language if user changes their preference after creation. For background jobs without request context, defaults to English.

**Implementation**: Use `getTranslations()` from `next-intl/server` in notification creation functions:

```typescript
const t = await getTranslations("notifications.content");
await createNotification({
  title: t("importCompleted"),
  body: t("importCompletedMessage", { count: 5 }),
});
```

Translation strings are in `src/messages/{en,es,fr}.json` under `notifications.content` key.

### 3. Preferences & User Control

**Decision**: Store muted categories and minimum severity threshold per user.

**Rationale**:

- ✅ Reduces notification fatigue
- ✅ Simple filtering logic
- ✅ No need for per-notification granularity

**Filtering**: Notifications filtered when queried, not when created. User can adjust preferences at any time.

## API Endpoints (Frontend)

| Method | Endpoint                           | Purpose                                              |
| ------ | ---------------------------------- | ---------------------------------------------------- |
| GET    | `/api/notifications`               | Fetch notification feed (paginated)                  |
| GET    | `/api/notifications/unread-count`  | Get unread count for badge                           |
| POST   | `/api/notifications/mark-read`     | Mark specific notifications as read                  |
| POST   | `/api/notifications/mark-all-read` | Mark all as read                                     |
| GET    | `/api/notifications/preferences`   | Get user preferences                                 |
| PUT    | `/api/notifications/preferences`   | Update preferences                                   |
| DELETE | `/api/notifications`               | Delete notifications (specific IDs or all read ones) |

## Integration Patterns

### When to Notify

- **Status changes**: Processing started/completed/failed
- **Action required**: Approvals, reviews, manual interventions
- **System events**: Errors, warnings, important milestones
- **Collaboration**: Mentions, assignments, approvals

### Choosing Category & Severity

| Category          | Use Case                              | Typical Severity    |
| ----------------- | ------------------------------------- | ------------------- |
| `REVIEW_REQUIRED` | Approval needed, manual interventions | `URGENT`            |
| `STATUS_UPDATE`   | Process completion, state changes     | `INFO` or `WARNING` |
| `PLATFORM_UPDATE` | System announcements, features        | `INFO`              |
| `TIPS`            | Helpful suggestions, best practices   | `INFO`              |

### Notification Metadata

Use the `meta` field to store cross-references and analytics:

```typescript
meta: {
  documentId: "doc_123",
  automationId: "auto_456",
  analytics: { source: "bulk_upload", batchId: "batch_321" }
}
```

## Best Practices

✅ **DO**

- Write clear, actionable titles
- Include a link to the relevant resource
- Use markdown for structured data (lists, file details)
- Use `**bold**` to highlight important values
- Keep severity levels meaningful (`URGENT` for truly critical items only)

❌ **DON'T**

- Hardcode English strings (use `getTranslations()`)
- Overuse formatting (reduces visual hierarchy)
- Include sensitive data in notification bodies
- Assume complex markdown renders perfectly in push notifications
- Create notifications without a relevant link

## Limitations & Future Work

**Current limitations**:

- Markdown rendering may be simplified in push notifications
- Locale is determined at creation time (not per-user stored preference)
- No support for per-notification type preferences (only category/severity filtering)
- No built-in rich media or embedded content

**Potential improvements**:

- Store user's preferred locale in database for background jobs
- Template system for common notification patterns
- Richer media support
- Analytics on notification engagement
