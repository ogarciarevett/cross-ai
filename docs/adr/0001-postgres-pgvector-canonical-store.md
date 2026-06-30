# ADR 0001: PostgreSQL + pgvector as the canonical store

## Status

Accepted.

## Decision

Cross-AI uses PostgreSQL as the canonical enterprise store and pgvector as the default semantic-memory index.

PostgreSQL owns durable records, config revisions, memory items, provenance, audit events, RBAC-ready tenancy, JSONB metadata, FTS, and transactions. pgvector is installed in the same database for self-host v1 semantic retrieval. Dedicated vector/search systems are optional adapters, not the source of truth.

## Why this fits Cross-AI

- Agent config is relational and auditable: orgs, repos, profiles, assets, revisions, assignments, tokens, and audit events need ACID writes and rollback semantics.
- Memory is hybrid: exact topic keys, duplicate detection, soft delete, FTS, provenance citations, and semantic search must work together.
- Self-hosting must stay simple: one database is easier for companies to clone, run, back up, and secure.
- TOON is the agent context format, not the database. Markdown is accepted as input and preserved as provenance, but typed JSONB/relational rows are canonical.

## Market Read

- PostgreSQL JSONB and GIN indexes cover structured, flexible asset bodies and metadata without giving up relational constraints.
- PostgreSQL full-text search covers the default memory search path without an external service.
- pgvector provides vector columns and ANN indexes inside Postgres, which is enough for early enterprise agent memory.
- Qdrant, Weaviate, and Milvus remain good candidates when semantic-memory scale or vector-specific operations outgrow Postgres. They should be implemented behind a search adapter while Postgres keeps canonical records.
- SQLite/libSQL is useful for local/offline clients, but it is not the enterprise source of truth for this cloud hub.

## Implementation Defaults

- Docker self-host runs Postgres with the `vector` extension.
- Kysely owns typed SQL access.
- Memory repository supports topic-key upsert, content-hash dedupe, soft delete, FTS search, and future vector search.
- External vector DBs can mirror memory embeddings by `memory_items.id`; they never own the canonical memory body.

## References

- [PostgreSQL JSON Types](https://www.postgresql.org/docs/current/datatype-json.html)
- [PostgreSQL Full Text Search Indexes](https://www.postgresql.org/docs/current/textsearch-indexes.html)
- [pgvector README](https://github.com/pgvector/pgvector)
- [Qdrant Filtering](https://qdrant.tech/documentation/concepts/filtering/)
- [Weaviate Hybrid Search](https://weaviate.io/developers/weaviate/search/hybrid)
- [Milvus Filtered Search](https://milvus.io/docs/filtered-search.md)
