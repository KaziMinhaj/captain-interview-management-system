-- Fast substring search on the candidate list (NFR-PER-1).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "Candidate_name_trgm_idx" ON "Candidate" USING gin (lower("name") gin_trgm_ops);
CREATE INDEX "Candidate_email_trgm_idx" ON "Candidate" USING gin (lower("email") gin_trgm_ops);
CREATE INDEX "Candidate_phone_trgm_idx" ON "Candidate" USING gin ("phone" gin_trgm_ops);

-- Full-text search inside uploaded CVs (FR-LST-6). "text" is filled when a file is uploaded.
ALTER TABLE "Document" ADD COLUMN "searchVector" tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce("fileName", '') || ' ' || coalesce("text", ''))) STORED;
CREATE INDEX "Document_searchVector_idx" ON "Document" USING gin ("searchVector");
