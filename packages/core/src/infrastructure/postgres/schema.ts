import { Kysely as KyselyClient, PostgresDialect, sql, type Generated, type Kysely } from "kysely";
import { Pool } from "pg";
import type { MemoryType } from "../../types.js";

export interface CrossAiDatabase {
  orgs: OrgTable;
  repos: RepoTable;
  source_artifacts: SourceArtifactTable;
  assets: AssetTable;
  asset_revisions: AssetRevisionTable;
  memory_items: MemoryItemTable;
  audit_events: AuditEventTable;
}

export interface OrgTable {
  id: string;
  name: string;
  created_at: Generated<Date>;
}

export interface RepoTable {
  id: string;
  org_id: string;
  name: string;
  created_at: Generated<Date>;
}

export interface SourceArtifactTable {
  id: string;
  repo_id: string;
  source_path: string;
  source_hash: string;
  body: string;
  frontmatter: Record<string, unknown>;
  ingested_at: Generated<Date>;
}

export interface AssetTable {
  id: string;
  repo_id: string;
  kind: string;
  canonical_id: string;
  active_revision_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface AssetRevisionTable {
  id: string;
  asset_id: string;
  revision: number;
  body: Record<string, unknown>;
  provenance: Record<string, unknown>;
  confidence: number;
  requires_review: boolean;
  created_at: Generated<Date>;
}

export interface MemoryItemTable {
  id: string;
  repo_id: string;
  type: MemoryType;
  title: string;
  body: string;
  topic_key: string | null;
  source: string;
  revision_count: number;
  duplicate_count: number;
  content_hash: string;
  deleted_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface AuditEventTable {
  id: Generated<string>;
  org_id: string | null;
  repo_id: string | null;
  actor_id: string | null;
  event_type: string;
  body: Record<string, unknown>;
  created_at: Generated<Date>;
}

export function createPostgresDb(connectionString: string): Kysely<CrossAiDatabase> {
  return new KyselyClient<CrossAiDatabase>({
    dialect: new PostgresDialect({
      pool: new Pool({ connectionString })
    })
  });
}

export async function migratePostgres(db: Kysely<CrossAiDatabase>): Promise<void> {
  await sql`create extension if not exists vector`.execute(db);
  await sql`create extension if not exists pgcrypto`.execute(db);

  await sql`
    create table if not exists orgs (
      id text primary key,
      name text not null,
      created_at timestamptz not null default now()
    )
  `.execute(db);

  await sql`
    create table if not exists repos (
      id text primary key,
      org_id text not null references orgs(id) on delete cascade,
      name text not null,
      created_at timestamptz not null default now(),
      unique (org_id, name)
    )
  `.execute(db);

  await sql`
    create table if not exists source_artifacts (
      id text primary key,
      repo_id text not null references repos(id) on delete cascade,
      source_path text not null,
      source_hash text not null,
      body text not null,
      frontmatter jsonb not null default '{}'::jsonb,
      ingested_at timestamptz not null default now(),
      unique (repo_id, source_hash)
    )
  `.execute(db);

  await sql`
    create table if not exists assets (
      id text primary key,
      repo_id text not null references repos(id) on delete cascade,
      kind text not null,
      canonical_id text not null,
      active_revision_id text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      unique (repo_id, canonical_id)
    )
  `.execute(db);

  await sql`
    create table if not exists asset_revisions (
      id text primary key,
      asset_id text not null references assets(id) on delete cascade,
      revision integer not null,
      body jsonb not null,
      provenance jsonb not null,
      confidence double precision not null,
      requires_review boolean not null default false,
      created_at timestamptz not null default now(),
      unique (asset_id, revision)
    )
  `.execute(db);

  await sql`
    create table if not exists memory_items (
      id text primary key,
      repo_id text not null,
      type text not null,
      title text not null,
      body text not null,
      topic_key text,
      source text not null,
      revision_count integer not null default 1,
      duplicate_count integer not null default 0,
      content_hash text not null,
      deleted_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )
  `.execute(db);

  await sql`
    create unique index if not exists memory_items_repo_topic_active_idx
    on memory_items (repo_id, topic_key)
    where topic_key is not null and deleted_at is null
  `.execute(db);

  await sql`
    create unique index if not exists memory_items_repo_hash_active_idx
    on memory_items (repo_id, content_hash)
    where deleted_at is null
  `.execute(db);

  await sql`
    create index if not exists memory_items_fts_idx
    on memory_items
    using gin (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(body, '') || ' ' || coalesce(topic_key, '')))
  `.execute(db);

  await sql`
    create index if not exists memory_items_repo_updated_idx
    on memory_items (repo_id, updated_at desc)
  `.execute(db);

  await sql`
    create table if not exists audit_events (
      id uuid primary key default gen_random_uuid(),
      org_id text,
      repo_id text,
      actor_id text,
      event_type text not null,
      body jsonb not null default '{}'::jsonb,
      created_at timestamptz not null default now()
    )
  `.execute(db);
}
