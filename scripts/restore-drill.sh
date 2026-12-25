#!/usr/bin/env bash
# Requires PostgreSQL server tools and pgvector. Run as an unprivileged user.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
work=$(mktemp -d /tmp/ewap-restore.XXXXXXXX)
cleanup() {
  if [[ -f "$work/data/postmaster.pid" ]]; then
    pg_ctl -D "$work/data" -m fast -w stop >/dev/null || return 1
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
unset PGSERVICE PGHOSTADDR PGOPTIONS
export PGHOST="$work" PGPORT=5432 PGUSER=drill PGDATABASE=postgres
initdb -D "$work/data" -U drill --auth-local=trust --auth-host=reject --locale=C -E UTF8 >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses=''" -w start >/dev/null
createdb fixture
createdb recovered
sql() { psql -X -qAt -v ON_ERROR_STOP=1 -d "$@"; }
for migration in api/prisma/migrations/*/migration.sql; do
  sql fixture -f "$migration" >/dev/null
done
sql fixture <<'SQL'
INSERT INTO "Organization" (id,name,"updatedAt") VALUES ('org','Recovery test',now());
INSERT INTO "KnowledgeDocument" (id,"organizationId",title,content,"contentHash","updatedAt")
VALUES ('doc','org','Runbook','Restart worker','test',now());
INSERT INTO "KnowledgeChunk" (id,"documentId","organizationId","chunkIndex",content,"contentHash",embedding)
VALUES ('chunk','doc','org',0,'Restart worker','test',array_fill(1::real,ARRAY[768])::vector);
SQL
pg_dump -Fc -f "$work/fixture.dump" fixture
pg_restore --exit-on-error --single-transaction -d recovered "$work/fixture.dump"
sql recovered <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM "KnowledgeChunk" c JOIN "KnowledgeDocument" d ON c."documentId"=d.id
    JOIN "Organization" o ON o.id=d."organizationId"
    WHERE o.name='Recovery test' AND c.content='Restart worker'
      AND c.embedding <-> array_fill(1::real,ARRAY[768])::vector = 0
  ) THEN RAISE EXCEPTION 'Restored runbook or embedding mismatch'; END IF;
  BEGIN
    UPDATE "KnowledgeChunk" SET "organizationId"='wrong' WHERE id='chunk';
    RAISE EXCEPTION 'Tenant foreign key missing';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
SELECT 'Restore passed on PostgreSQL ' || current_setting('server_version') ||
       ' with ' || count(*) || ' application tables' FROM pg_tables WHERE schemaname='public';
SQL
