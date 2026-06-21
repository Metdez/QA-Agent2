# Autodesk (formerly Autodesk Construction Cloud, ACC) – File sync context

> **Rebranding note**
> Effective March 24, 2026 Autodesk Construction Cloud (ACC) is rebranding to Autodesk.
> This document uses **Autodesk** for the product name, but some APIs, database fields and code still use the historical **ACC** naming (e.g. `accHubId`, `accProjectId`).

## Features

### OAuth Flow

The user authenticates with Autodesk to give Enlaye access to their Autodesk resources (hubs, projects).
The OAuth flow handles the authorization code exchange and token storage without any further interaction after the first consent.

**High‑level flow:**

- The user starts authentication from the app
- The user is redirected to the Autodesk login / consent page
- After consent, Autodesk redirects back with an authorization code
- The backend exchanges the code for access and refresh tokens
- Tokens are stored in the `autodeskSession` table
- The user is redirected back to the original destination

### Connect Your Files (Autodesk)

Users can link an Enlaye project to an Autodesk project (hub + project), which enables browsing and syncing files.

**Flow:**

1. **Browse available resources:**
   - The user selects a project on the `connect-projects` page
   - The app fetches hubs and then Autodesk projects (requires an authenticated Autodesk session)
   - Projects are listed via the Autodesk (ACC) Data Management / BIM360 APIs

2. **Link the integration:**
   - The user selects an Autodesk project (hub + project)
   - An `autodeskIntegration` record is created or replaced, linking:
     - `projectId` → Enlaye project
     - `accHubId` → Autodesk hub ID
     - `accProjectId` → Autodesk project ID
   - The integration is saved via `PUT` (replacing any existing integration for the project)
   - `DELETE` removes the link for the project

3. **Access and sync files:**
   - To list files: the app calls the `document/autodesk` API
   - The backend loads the project integration and, via the Autodesk (ACC) Data Management API (top folders → recursion), collects all files with their version URNs
   - To sync: the app sends the selected files list to `document/autodesk/sync`
   - The backend obtains signed download URLs (Data Management), downloads the files and uploads them to S3 via the existing pipeline (`initUpload` → PUT → `completeUpload` / `syncExternalFilesToS3`)

**Constraints:**

- A single Autodesk integration per Enlaye project (PUT replaces the existing one)
- Uniqueness constraint on `(projectId, accProjectId, accHubId)`
- A valid Autodesk session is required to list hubs/projects and access files

---

## Sequence Diagrams

### OAuth Flow

```mermaid
sequenceDiagram
    participant User
    participant App as Browser
    participant Auth as NextJS API
    participant Autodesk as Autodesk OAuth
    participant DB as Database

    User->>App: Click "Connect Autodesk"
    App->>Auth: Generate auth URL with state
    Auth->>Autodesk: Redirect to OAuth authorize
    Autodesk->>User: Show login/consent screen
    User->>Autodesk: Authenticate & consent
    Autodesk->>Auth: Redirect with code
    Auth->>Autodesk: Exchange code for tokens
    Autodesk->>Auth: Return access_token & refresh_token
    Auth->>DB: Store tokens in autodeskSession
    Auth->>App: Redirect to original path
    App->>User: Show connected status
```

### Link project

```mermaid
sequenceDiagram
    participant User
    participant UI as Browser
    participant API as NextJS API
    participant Forma as Autodesk / Data Management API (formerly ACC)
    participant DB as Database

    User->>UI: Open connect-projects page
    UI->>API: GET /api/acc/projects
    API->>API: Get Autodesk token (refresh if needed)
    API->>Forma: List hubs, then listProjectsInAccount per hub
    Forma->>API: Return projects (id, hubId, name…)
    API->>UI: Return projects

    User->>UI: Select ACC project
    UI->>API: PUT /api/orgs/{orgId}/projects/{projectId}/integrations/autodesk
    Note over API,DB: Transaction: delete existing + insert new
    API->>DB: Delete existing autodeskIntegration for project
    API->>DB: Insert autodeskIntegration (projectId, accHubId, accProjectId)
    DB->>API: Confirm success
    API->>UI: Return integration
    UI->>User: Show success & linked project
```

### List files & sync to S3

```mermaid
sequenceDiagram
    participant User
    participant UI as Browser
    participant API as NextJS API
    participant DB as Database
    participant Forma as Autodesk Data Management API (formerly ACC)
    participant S3 as S3

    User->>UI: Request project files (browse)
    UI->>API: GET /api/orgs/{orgId}/projects/{projectId}/document/autodesk
    API->>API: Authenticate user, get Autodesk token (refresh if needed)
    API->>DB: findAutodeskIntegration(projectId)
    DB->>API: Return integration (accHubId, accProjectId)

    API->>Forma: getTopFolders then collectFilesRecursive
    Forma->>API: Return AccFile[] (id, versionId, name, path)
    API->>UI: Return files

    User->>UI: Select files to sync
    UI->>API: POST /api/orgs/{orgId}/projects/{projectId}/document/autodesk/sync
    API->>DB: findAutodeskIntegration(projectId)
    API->>Forma: getVersionDownloadUrl per file
    Forma->>API: Signed download URLs
    API->>API: importFiles → syncExternalFilesToS3 (initUpload, fetch, PUT, completeUpload)
    API->>S3: Upload file contents
    API->>UI: Return successCount & errors
    UI->>User: Show sync result
```

---

## What Changed and Why

### 1. Database entities (Autodesk / ACC)

| Entity                | Role                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `autodeskSession`     | Stores OAuth tokens (access_token, refresh_token, expires_at) per user                                                                      |
| `autodeskIntegration` | Links an Enlaye project to an Autodesk project: `(projectId, accHubId, accProjectId)`. One integration per project, unique on this triplet. |

### 2. API routes (Autodesk / documents)

| Method | Endpoint                                                        | Purpose                                                                                                                |
| ------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/acc/projects`                                             | List Autodesk projects (hubs then projects per account). Requires a valid Autodesk session.                            |
| POST   | `/api/acc/has-project-access`                                   | Check whether the current Autodesk user has access to a given project. Returns `{ hasAccess: boolean }`.               |
| GET    | `/api/orgs/[orgId]/integrations/autodesk`                       | List all Autodesk integrations configured for the organization (used by the connect‑projects UI).                      |
| GET    | `/api/orgs/[orgId]/projects/[projectId]/integrations/autodesk`  | Get the Autodesk integration for a given project.                                                                      |
| PUT    | `/api/orgs/[orgId]/projects/[projectId]/integrations/autodesk`  | Link an Enlaye project to an Autodesk project (body: `{ accProjectId, accHubId }`). Replaces any existing integration. |
| DELETE | `/api/orgs/[orgId]/projects/[projectId]/integrations/autodesk`  | Remove the Autodesk link for the project.                                                                              |
| GET    | `/api/orgs/[orgId]/projects/[projectId]/document/autodesk`      | List all files from the connected Autodesk project (for browsing / selection).                                         |
| POST   | `/api/orgs/[orgId]/projects/[projectId]/document/autodesk/sync` | Sync a list of Autodesk files to S3 (body: `{ files: AccFile[] }`).                                                    |

### 3. Backend sync flow

- **List files:** `collectAccFiles(token, hubId, accProjectId)` → top folders → `collectFilesRecursive` → `AccFile[]` (id, versionId, name, path).
- **Sync to S3:** for each file: `getVersionDownloadUrl` → `syncExternalFilesToS3` (`initUpload`, fetch `downloadUrl`, PUT to `uploadUrl`, `completeUpload`). Reuses the existing documents pipeline (`addedFile`, Lambda processing, etc.).

---
