# Vector Database

- Status: accepted
- Deciders: Konrad, Stamati
- Date: 2025-10-10

The current and future Enlaye features will still heavily rely on RAG based on project documentation.

## Context and Problem Statement

Our current RAG architecture has limitations for development of new features like hybrid search, graph representation, performance, and high costs of maintenance.
The current architecture relies on storing a faiss index and a Python pickle file in S3, and a lambda function for retrieval first loads the faiss index, finds if there are results above some similarity threshold, and if found loads the pickle mapping to map them to their metadata, that is then returned.

## Decision Drivers

- Ease of implementation of the desired features
  - hybrid search
  - filtering
  - versioned documents
  - more complex workflows like comparing whole files to each other
  - metadata storage
  - graph relationships
- Ease of migration, maintenance, operation
- Flexibility for future use-cases
- Vendor lock-in
- Popularity and community
- Performance
- Costs

## Considered Options

- Postgres
- Other vector databases
- S3 Vector
- ElasticSearch/Amazon OpenSearch

## Decision Outcome

Postgres with pg_vector on Neon, separate from the main app database.

### Positive Consequences

- Python services maintain ownership over vector data and schema
- Rich ecosystem of tools (pgvector, pg_search, Apache AGE)
- Decoupled from main application database, enabling future migration without app changes
- Zero vendor lock-in; fully open-source and self-hostable
- Familiar technology stack already in use across

### Negative Consequences

- Performance may not match specialized vector databases at very large scale
- Cost predictability depends on Neon's pricing model and our growth patterns
- May require future migration if specialized features or performance become critical

### Postgres

- Good, because it supports everything: hybrid search with pg_search (or [VectorChord-BM25](https://blog.vectorchord.ai/postgresql-full-text-search-fast-when-done-right-debunking-the-slow-myth) but unavailable on Neon) and pgvector, graphs with Apache AGE, and all other features are included directly with Postgres,
- Bad because it's less performant than separate specialized tools (but should be noticed at our scale)
- Good because we already have it and know how to use it,
- Good, because Neon is fairly cheap,
- Good, because completely open-source and can be deployed on-premise,
- Good, because open-source and can be self-hosted.

#### Links

- [Neon text search comparison](https://dev.to/neon-postgres/comparing-text-search-strategies-pgsearch-vs-tsvector-vs-external-engines-54f0)
- [pg_search neon docs](https://neon.com/docs/extensions/pg_search)
- [Python PGVector extension](https://github.com/pgvector/pgvector-python)
- [Postgres Hybrid search](https://jkatz05.com/post/postgres/hybrid-search-postgres-pgvector/)

### Other vector databases

- Good, because could be simpler, more optimized for data search.
- Bad, because we'd have to self host it or use expensive cloud-based options.
- Python code could have the ownership on document chunks database, and provide an API for the webapp to keep it normalized.
- Depends what is our backend architecture.
- This [article](https://medium.com/@soumitsr/a-broke-b-chs-guide-to-tech-start-up-choosing-vector-database-cloud-serverless-prices-3c1ad4c29ce7) lists options considering price.

### S3 Vector

Is mostly what we have now, but much better because no need to implement vector search ourselves.

- Good, because probably very high performance
- Good, because extremely cheap and scalable
- Good, because easy to setup and no maintenance
- Bad, vendor lock-in
- Bad, because higher latency
- Bad, because it lacks a lot of features we want (filtering, graphs, versioning). We can use it as a low-level vector storage component in a larger system.
- [AWS guide: S3 Vector with Python](https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-vectors-getting-started.html#s3-vectors-insert-vectors-tutorial)
- [Comparison with other vector databases](https://medium.com/@ajinkyachatufale/amazon-s3-vectors-just-killed-the-vector-database-market-cec4ce2347ee)

### OpenSearch

Hybrid search, filtering, versioning can work. They're not the most suited for most complex workflows. They can store metadata. No graphs.
Probably it's more suited for sites like e-commerce, being able to apply complex filtering to quickly get analytics out of them.

- [S3 Vector vs OpenSearch](https://repost.aws/articles/ARmPo1NUrfQuq4I5eFcJZMWA/thank-goodness-its-search-s3vectors-vs-opensearch-vector-database-not-a-fist-fight)
- [Optimizing vector search using Amazon S3 Vectors and Amazon OpenSearch Service](https://aws.amazon.com/blogs/big-data/optimizing-vector-search-using-amazon-s3-vectors-and-amazon-opensearch-service/): S3 Vector can be the low-level storage for vectors

## Comparison Matrix

| Decision Driver         | Postgres + pg_vector                     | Other Vector Databases                            | S3 Vector                                                        |
| ----------------------- | ---------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------- |
| Feature Implementation  | Simple                                   | Simplest                                          | Limited (no graphs, versioning); good for low-level storage only |
| Migration & Maintenance | Easy; already in use; can be self-hosted | More complicated, self-hosting or expensive cloud | Easy; AWS-managed; no maintenance                                |
| Flexibility for Future  | High; extensible with new extensions     | Varies - graphs would need other solutions        | Low; locked into S3 Vector stack                                 |
| Vendor Lock-in          | None; open-source                        | Low to medium;                                    | High;                                                            |
| Popularity & Community  | Excellent; large Postgres ecosystem      | Varies                                            | Growing; AWS-backed                                              |
| Performance             | Good; sufficient at planned scale        | Excellent; optimized for vectors                  | Excellent; very high-performance                                 |
| Costs                   | Moderate; predictable with Neon          | high if cloud-hosted                              | Very low; serverless & scalable                                  |
