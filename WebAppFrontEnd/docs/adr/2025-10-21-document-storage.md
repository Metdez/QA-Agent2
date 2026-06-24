# Document storage

- Status: in-review
- Deciders: Konrad, Stamati, Talha
- Date: 2025-10-21

## Context and Problem Statement

How should imported files from integrations and tagged documents be represented in S3 and the database?

This ADR defines the database schema and S3 structure for document storage, focusing on deduplication, versioning, and multi-source file support.

## Key Considerations

### Common

- How they appear in the file tree and document management?
  - Files from integrations: file tree is merged with Enlaye tree. Duplicates can occur, folders are merged, files of same name from multiple sources are allowed (as defined in PRD)
  - Tagged documents: can be filtered and grouped by tags in the UI
- How the document selector should behave in regards to those files across all features?
  - Integrations: no difference with normal project files, but for now allow selection only from one source at a time
  - Tagged documents: selection includes them with appropriate metadata for context
- Migration from the current structure: the new version has to be implemented followed by migration scripts (files, chats)

### Integrations

- What's the lifecycle of imported files, in regards to:
  - versioning
    - new files under the same path are imported if changed, as new versions
    - is importing all (old) versions of documents interesting? Yes.
  - synchronization
    - the file tree will reflect the exact updated structure every time
    - files that have disappeared will be still stored, but not available for selection
  - integration removal/disconnection?
    - the files are kept, but the tree disappears. If connected again, the files will be instantly available again through deduplication
      - how to communicate on file retention and for how long we can keep them before deleting them?
- What's the lifecycle of existing messages, chat sessions, when documents get deleted?
  - Messages and their document references are persisted
  - Documents disappear from the selector but remain accessible via chat history
  - A future "garbage collector" will clean up Files that have no DocumentVersions pointing to them

**Note:** User-level permissions for integration files are handled by the integration module. See [File Permissions ADR](2025-10-24-file-permissions.md).

## Database model

```mermaid
erDiagram
    USER["User"] {}
    ORG["Organization"] {}
    P["Project"] {}
    TAG["Tag"] {}
    DOC["Document"] {}
    CHAT_MESSAGE["Chat message"] {}
    SECTION["Section"] {}
    SUBCHUNK["Subchunk"] {}
    DOC_V["Document Version"] {
      text path
    }
    INTEGRATION["Integrated Project"] {}
    FILE["File"] {
        string checksum
        text aws_job_id
        document_status status
    }

    ORG ||--o{ DOC : "has"
    P ||..o{ TAG: "defines"
    ORG ||..o{ TAG: "defines"
    ORG ||--o{ P : "has"
    USER ||..o{ DOC: "has"
    P ||..o{ DOC : "has"
    TAG ||..o{ DOC : "has"
    INTEGRATION ||..o{ DOC : "has"
    DOC ||--o{ DOC_V: "has"
    DOC_V }|..|| FILE: "is"
    USER ||--o{ DOC_V: "uploads"
    CHAT_MESSAGE }o..|{ DOC_V: "query uses"
    CHAT_MESSAGE }o..o{ SUBCHUNK: "answer uses"
    FILE ||--|{ SECTION: "has"
    SECTION ||--|{ SUBCHUNK: "has"
    P ||--o{ INTEGRATION: "has"
```

See [Mermaid docs](https://docs.mermaidchart.com/mermaid-oss/syntax/entityRelationshipDiagram.html#relationship-syntax) to learn how to read this diagram.

### Key Design Decisions

**Document vs File Separation:**
The File entity decouples logical documents from physical files. Multiple DocumentVersions can point to a single File (identified by checksum), enabling deduplication when:

- The same file is uploaded multiple times
- Files are imported from multiple integrations
- Files exist in multiple organizational scopes

**Document Ownership (Mutually Exclusive):**
Each document has exactly ONE owner, identified by a foreign key:

- `project_id` - Project document
- `integration_id` - Imported from integration
- `org_id` - Organization-wide document
- `user_id` - Personal document (still organization-scoped)

Application logic must enforce that exactly one of these FKs is set.

**Versioning:**

- Messages reference specific DocumentVersions, preserving context even when documents are updated
- Current version is determined by the latest `created_at` timestamp on DocumentVersion (alternative: add `is_current` boolean flag for explicit tracking)
- Old versions remain accessible via chat history

**Lifecycle and Deletion:**

- DocumentVersion and File have independent lifecycles
- Deleting a Document does not immediately delete its DocumentVersions or Files
- A future garbage collector will clean up orphaned Files that have zero DocumentVersions pointing to them
- This allows chat messages to maintain references to old versions indefinitely

## S3 Key Structure

```
{org}/{fileId}/{filename}
```

Files are stored by their unique `fileId` (from the File entity), not by document or version. This supports deduplication: multiple documents/versions can reference the same S3 object via the same `fileId`.

## Pros and Cons

### Advantages

**✅ Storage Efficiency**

- Deduplication via checksum saves storage costs and processing time
- Perfect for integrations that may import duplicate files
- Textract/processing jobs run once per unique file content
- S3 storage is minimized when same file appears in multiple contexts

**✅ Flexibility**

- Clean separation between logical (Document) and physical (File) layers
- Multiple ownership models supported without duplication
- Easy to extend with new ownership types
- Same file can be attached to multiple documents without re-upload

**✅ Audit Trail and Versioning**

- Complete history of document versions with upload metadata
- Chat messages permanently linked to exact content versions
- Can track "who uploaded what when" for compliance
- Version history survives document deletion

**✅ Integration-Friendly**

- Natural fit for importing files from multiple sources
- Deduplication handles files appearing across integrations
- Can track file origin via document ownership

### Disadvantages

**❌ Query Complexity**

- Finding user-accessible documents requires checking multiple ownership types
- Queries must check: `project_id IN (user projects) OR user_id = X OR org_id = X OR integration_id IN (user integrations)`
- Potentially slow without careful indexing
- Risk of missing edge cases in access control logic

**❌ Ownership Enforcement**

- Multiple nullable FKs with no database-level mutual exclusivity
- Application must enforce exactly-one-owner rule
- Easy to introduce bugs with invalid ownership states
- Cannot use database constraints to prevent malformed data

**❌ No Explicit "Current Version"**

- Must query `MAX(created_at)` or similar to find current version
- Risk of ambiguity if versions created in quick succession
- Alternative: add `is_current` flag (adds update complexity)

**❌ Cascade and Orphan Management**

- Complex deletion semantics across three entities
- Requires background garbage collection for orphaned Files
- Storage costs for abandoned files until GC runs

**❌ Tag/Ownership Overlap**

- Documents can have both an owner FK and be associated with Tags
- Potential confusion: is a tag-based category different from ownership?
- Need clear rules for when to use ownership vs tags

## Considered Options

### Alternative: Single Ownership Column

Use a polymorphic pattern with `owner_type` (enum) and `owner_id` instead of multiple nullable FKs.

**Pros:**

- Enforces mutual exclusivity at database level (impossible to have multiple owners)
- Simpler access control queries: `WHERE owner_type = 'project' AND owner_id IN (user_projects)`
- Better indexing: single composite index `(owner_type, owner_id)` vs multiple nullable FK indexes
- Easier schema evolution: adding new owner types requires no migration

**Cons:**

- No foreign key constraints = no referential integrity enforcement
- Requires database triggers or application logic for cascade deletes (must manually delete documents when owner deleted)
- More complex joins requiring CASE statements or UNIONs
- Less type-safe in TypeScript (owner_id is just a UUID)

**Decision:** Stick with multiple FKs primarily because **cascade deletion behavior is critical**. When a project, org, user, or integration is deleted, all associated documents and document versions must be deleted automatically. With FKs, this is `ON DELETE CASCADE`. With polymorphic, this requires writing and maintaining triggers for each owner type, which is error-prone and harder to maintain.

### Alternative: No File Deduplication

Store files directly in DocumentVersion without separate File entity.

**Pros:** Simpler schema, fewer joins
**Cons:** storage waste, big re-processing costs, no deduplication benefit
**Decision:** Keep File entity for deduplication benefits

## Decision Outcome

**Accepted** with the following implementation notes:

1. **Ownership enforcement:** Add application-level validation that exactly one owner FK is set
2. **Current version:** Start with `MAX(created_at)` approach, add `is_current` flag if ambiguity issues arise
3. **Garbage collection:** Implement as background job in future iteration
4. **Indexing:** Add indexes on all owner FK columns and common query patterns
5. **Tags vs ownership:** See [product discussion](../product-message-subcontracts-vs-tags.md) for resolution on tag-based categorization

## Consequences

- Must implement careful access control logic checking all ownership types
- Need monitoring for orphaned Files
- Query performance depends on proper indexing strategy
- Future flexibility in ownership models comes at cost of query complexity
