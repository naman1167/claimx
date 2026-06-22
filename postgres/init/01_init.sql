-- ClaimX PostgreSQL Initialization Script
-- Runs once on first container start via /docker-entrypoint-initdb.d/

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";  -- For future full-text search on claim descriptions

-- Grant privileges (user already created by POSTGRES_USER env var)
GRANT ALL PRIVILEGES ON DATABASE claimx_db TO claimx_user;

-- Performance indexes created after SQLAlchemy creates the tables (via alembic or create_all)
-- These are documented here for the DBA runbook:
--
-- CREATE INDEX CONCURRENTLY idx_claims_customer_status ON claims(customer_id, status);
-- CREATE INDEX CONCURRENTLY idx_claims_status ON claims(status);
-- CREATE INDEX CONCURRENTLY idx_claims_created_at ON claims(created_at DESC);
-- CREATE INDEX CONCURRENTLY idx_users_email ON users(email);
-- CREATE INDEX CONCURRENTLY idx_claim_docs_claim_id ON claim_documents(claim_id);
-- CREATE INDEX CONCURRENTLY idx_status_history_claim_id ON claim_status_history(claim_id);
