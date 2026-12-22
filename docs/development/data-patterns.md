# Data Patterns

Conventions for how data is stored, tracked, and kept consistent across the application.

## Audit fields

Every content table carries four audit fields that track who created and last modified a record and when:

| Field       | Type                           | Set by                                                   |
| ----------- | ------------------------------ | -------------------------------------------------------- |
| `createdAt` | ISO timestamp string           | Drizzle `$defaultFn` on insert — never passed by callers |
| `createdBy` | User ID (FK → users)           | Repository, from the `userId` parameter                  |
| `updatedAt` | ISO timestamp string, nullable | Repository on update — null until first update           |
| `updatedBy` | User ID (FK → users), nullable | Repository, from the `userId` parameter on update        |

`createdBy` and `updatedBy` are always set server-side from the authenticated user's ID. Actions and API handlers pass `userId` down to the repository — they never set audit fields directly, and clients never supply them.

**`users` table:** `createdBy` is nullable. During self-registration there is no prior actor, so `createdBy` is set to `null`. If an admin creates a user on behalf of someone else, the admin's ID would be recorded. The null is semantically meaningful (self-registered), not a gap.

`updatedAt` is set on every update using `sql\`(datetime('now', 'localtime'))\``in the`.set()`call — the same format used for`createdAt`.

## Soft deletes

All content tables have `deletedAt` (nullable timestamp) and `deletedBy` (nullable user ID). The intent is to never hard-delete records — instead mark them deleted and filter them out of queries.

- Delete operations set `deletedAt` to the current timestamp and `deletedBy` to the acting user's ID
- All SELECT queries filter `WHERE deletedAt IS NULL` using `isNull(table.deletedAt)` in Drizzle
- Hard `DELETE` statements are not used

**Standard query patterns:**

```ts
// Always exclude soft-deleted records
.where(isNull(table.deletedAt))

// Optional include — used when an admin surface needs to show deleted records
.where(includeDeleted ? undefined : isNull(table.deletedAt))
```

`getUsers(logger, includeDeleted = false)` is the canonical example of the optional include pattern.

## Optimistic updates

There is no optimistic update pattern in use. All mutations are pessimistic — the UI waits for the server response before updating state. `useTransition` is used in some components (passkey login/registration) for loading indicators (`isPending`) only, not for early state updates.

This is intentional for now given the complexity of reconciling optimistic state with RSC rerendering. If optimistic updates are added in future they will need a clear pattern that works with the server action / RSC model.

## Server/client data sync

After a successful mutation, data is refreshed differently depending on context:

| Context              | Current behavior                                                                      |
| -------------------- | ------------------------------------------------------------------------------------- |
| Auth (login/logout)  | `navigate()` to a new route — forces a full page load which refetches from the server |
| Create Form Mutation | `navigate()` to the view route of the created resource                                |
| Update Form Mutation | `navigate()` to the view route of the updated resource                                |
