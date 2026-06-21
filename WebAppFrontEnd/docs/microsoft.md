- https://www.notion.so/enlaye/Implement-Microsoft-Authentication-2e390644d524807a95a3c22ef4be62c5?source=copy_link
- https://www.notion.so/enlaye/Implement-to-select-Sharepoint-site-drive-and-files-2e390644d524805d8d22f2a678c5c10d?source=copy_link

## Features

### OAuth Flow

User authenticates with Microsoft to grant Enlaye access to their SharePoint resources. The OAuth flow handles token exchange and storage without requiring user interaction after initial authorization.

**High-level flow:**

- User initiates authentication from the app
- Redirected to Microsoft login
- After consent, Microsoft redirects back with authorization code
- Backend exchanges code for access and refresh tokens
- Tokens stored in `microsoftSession` table
- User redirected to original destination

### Connect Your Files

Users can link Enlaye projects to specific SharePoint sites and drives, enabling file synchronization and browsing.

**Flow:**

1. **Browse available resources:**
   - User selects a project in the connect-projects page
   - App fetches available SharePoint sites (user must be authenticated)
   - For each selected site, app fetches available drives

2. **Link integrations:**
   - User selects one or more (site, drive) pairs (max 5 per project)
   - Each selection creates a `microsoftIntegration` record linking:
     - `projectId` → Enlaye project
     - `siteId` → SharePoint site ID
     - `driveId` → SharePoint drive ID
   - Integrations are saved via PUT endpoint (replaces all existing integrations for the project)

3. **Access files:**
   - When syncing or browsing files, app queries all integrations for the project
   - For each integration, recursively fetches all files from the drive
   - Files are returned with download URLs for direct access

**Key constraints:**

- Maximum 5 integrations per project
- Unique constraint on `(projectId, siteId, driveId)` combination
- User must have valid Microsoft session to browse sites/drives

---

## Sequence Diagrams

### OAuth Flow

```mermaid
sequenceDiagram
    participant User
    participant App as Browser
    participant Auth as NextJS API
    participant Microsoft as Microsoft OAuth
    participant DB as Database

    User->>App: Click "Connect Microsoft"
    App->>Auth: Generate auth URL with state
    Auth->>Microsoft: Redirect to OAuth authorize
    Microsoft->>User: Show login/consent screen
    User->>Microsoft: Authenticate & consent
    Microsoft->>Auth: Redirect with code
    Auth->>Microsoft: Exchange code for tokens
    Microsoft->>Auth: Return access_token & refresh_token
    Auth->>DB: Store tokens in microsoftSession
    Auth->>App: Redirect to original path
    App->>User: Show connected status
```

### Link project

```mermaid
sequenceDiagram
    participant User
    participant UI as Browser
    participant API as NextJS API
    participant Graph as Microsoft Graph API
    participant DB as Database

    User->>UI: Open connect-projects page
    UI->>API: GET /api/microsoft/sites
    API->>Graph: GET /sites?search=*
    Graph->>API: Return sites list
    API->>UI: Return sites

    User->>UI: Select site
    UI->>API: GET /api/microsoft/sites/{siteId}/drives
    API->>Graph: GET /sites/{siteId}/drives
    Graph->>API: Return drives list
    API->>UI: Return drives

    User->>UI: Select (site, drive) pairs
    User->>UI: Save integrations
    UI->>API: PUT /api/orgs/{orgId}/projects/{projectId}/integrations/microsoft
    Note over API,DB: Transaction: delete old + insert new
    API->>DB: Delete existing integrations for project
    API->>DB: Insert new microsoftIntegration records
    DB->>API: Confirm success
    API->>UI: Return updated integrations list
    UI->>User: Show success & updated list
```

### Connect Your Files

```mermaid
sequenceDiagram
    participant User
    participant UI as Browser
    participant API as NextJS API
    participant DB as Database
    participant Graph as Microsoft Graph API

    User->>UI: Request project files
    UI->>API: GET /api/orgs/{orgId}/projects/{projectId}/document/microsoft
    API->>API: Authenticate user
    API->>API: Get Microsoft token (refresh if needed)
    API->>DB: Query microsoftIntegration for projectId
    DB->>API: Return integrations list

    loop For each integration
        API->>Graph: GET /sites/{siteId}/drives/{driveId}/root/children
        Graph->>API: Return folder items
        API->>Graph: Recursively fetch subfolders
        Graph->>API: Return all files with download URLs
    end

    API->>API: Flatten all files from all integrations
    API->>UI: Return FileDownloadInfo[]
    UI->>User: Display files tree
```

---

## What Changed and Why

### 1. New Database Entities

| Entity                 | Role                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `microsoftSession`     | Stores OAuth tokens (access_token, refresh_token, expires_at) per user                                              |
| `microsoftIntegration` | Links projects to SharePoint (site + drive) combinations. Max 5 per project, unique on (projectId, siteId, driveId) |

### 2. New Document API Routes

| Method | Endpoint                                                        | Purpose                                                                                        |
| ------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/api/microsoft/sites`                                          | List SharePoint sites (requires valid Microsoft session).                                      |
| GET    | `/api/microsoft/sites/[siteId]/drives`                          | List drives for a site.                                                                        |
| GET    | `/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft` | List Microsoft integrations for the project.                                                   |
| PUT    | `/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft` | Set project's Microsoft integrations (body: `{ integrations: [{ siteId, driveId }] }`, max 5). |
| GET    | `/api/orgs/[orgId]/projects/[projectId]/document/microsoft`     | List all files from all connected SharePoint drives (for sync/browse).                         |

---
