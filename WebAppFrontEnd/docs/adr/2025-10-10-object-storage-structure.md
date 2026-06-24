# Object storage structure (S3)

- Status: accepted
- Deciders: Konrad, Stamati
- Date: 2025-10-15

## Context and Problem Statement

What do we actually want to store as files/objects?

- Project documents
  - with subcontracts
  - with files imported from integrations
- Organization/User documents
- Other assets like pictures, voice recordings

## Decision Drivers

- Feasibility and ease of implementation and maintenance
  - Versioning - we want to access past versions of a file
  - Moving and renaming files
  - File deduplication - handling the same file uploaded to multiple projects or accidentally uploaded multiple times
  - Hybrid search
  - Integrations - we want to store files from other sources, and show that explicitly in the web app
  - File metadata storage and querying
- Ease of implementation and operation
- Infrastructure costs

## Considered Options

- S3 file-tree source of truth. S3 Versioning.
- DB mapping of files. S3 versioning.
- DB mapping of files. Custom versioning.

## Decision Outcome

Chosen option: "DB mapping of files. Custom versioning.", because it provides the most flexibility and control while meeting all critical requirements. It enables file renaming without breaking version history, supports file deduplication at the DB level, allows explicit version tracking with detailed metadata, and optimizes infrastructure costs through selective versioning.

### Positive Consequences

- Full control over version management with explicit, queryable version numbers
- File renaming becomes a simple DB operation without affecting S3 keys or version history
- File deduplication possible at DB level (multiple file records can reference the same S3 object)
- Detailed metadata tracking per version (upload time, user, processing status, etc.)
- FileId-based S3 keys prevent conflicts and enable atomic operations
- Optimized infrastructure costs through selective versioning (only version what's needed)
- Better suited for hybrid search and integration metadata storage

### Negative Consequences

- Slightly more implementation complexity compared to relying on S3 native features
- Need to implement custom cleanup/retention policies
- Follow-up decision required: migration plan from current architecture

## Pros and Cons of the Options

### S3 file-tree source of truth. S3 Versioning.

S3 key structure: `{orgId}/{projectId}/{filepath}`

Example: `org_123/proj_456/contracts/subcontractor-agreement.pdf`

- Bad, because we can't rename files without breaking version history
- Bad with S3 Vector, because versioning doesn't work
- Bad, because we still need to track them in the database for metadata and search
- Bad, because we can't isolate multiple instances of the same file (for example, for accidental concurrent uploads)
- Bad, because file deduplication is impossible (same file in different paths are separate objects)
- Bad, because S3 versioning applies to entire bucket, increasing costs for all objects

### DB mapping of files. Custom versioning.

S3 key structure: `{orgId}/{projectId}/{fileId}/v{version}/{filename}`

Example: `org_123/proj_456/file_789/v1/subcontractor-agreement.pdf`

- Good, because we have total ownership on how versions are managed
- Good, because renaming files is just a DB operation (S3 keys remain stable)
- Good, because file deduplication is possible at the DB level (multiple file records can reference the same S3 object)
- Good, because we can track detailed metadata per version (upload time, user, processing status, etc.)
- Good, because fileId-based keys prevent conflicts and allow for atomic operations
- Good, because version numbers are explicit and queryable
- Bad, because slightly more complexity, but the DB is well-suited to maintain data consistency

### DB mapping of files. S3 versioning.

S3 key structure: `{orgId}/{projectId}/{fileId}/{filename}` (S3 handles versions internally)

Example: `org_123/proj_456/file_789/subcontractor-agreement.pdf`

- Good, because S3 handles version storage automatically
- Good, because renaming files is just a DB operation
- Bad, because S3 versioning applies to entire bucket (all files versioned even if not needed)
- Bad, because version history is more opaque (harder to query and display to users)
- Bad, because increased S3 costs for versioning all objects
- Bad, because cannot selectively disable versioning for specific files
- Bad, because we rely a lot more on AWS S3 specifics

## Summary Comparison

| Decision Driver         | S3 file-tree + S3 Versioning | DB mapping + Custom versioning  | DB mapping + S3 versioning |
| ----------------------- | ---------------------------- | ------------------------------- | -------------------------- |
| **Versioning**          | Automatic but opaque         | Full control, explicit versions | Automatic but opaque       |
| **Renaming files**      | Breaks version history       | Easy (DB only)                  | Easy (DB only)             |
| **File deduplication**  | Impossible                   | Possible at DB level            | Impossible                 |
| **Metadata & querying** | Requires DB anyway           | Full tracking per version       | Harder to query versions   |
| **Integrations**        | Path-based only              | Flexible metadata               | Flexible metadata          |
| **Implementation**      | Simple initially             | More complex but maintainable   | More complex               |
