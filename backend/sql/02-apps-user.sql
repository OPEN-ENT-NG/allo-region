-- The application connects as "apps" while migrations run as the migration user (dedicated job), as in collect and communities.
-- Default privileges cover the objects created by later migrations. Without an "apps" role (local development), nothing is granted.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'apps') THEN
    GRANT USAGE ON SCHEMA alloregion TO "apps";
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA alloregion TO "apps";
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA alloregion TO "apps";
    GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA alloregion TO "apps";
    ALTER DEFAULT PRIVILEGES IN SCHEMA alloregion GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO "apps";
    ALTER DEFAULT PRIVILEGES IN SCHEMA alloregion GRANT EXECUTE ON FUNCTIONS TO "apps";
    ALTER DEFAULT PRIVILEGES IN SCHEMA alloregion GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO "apps";
  END IF;
END $$;
