-- Supabase exposes the public schema over its REST API. With RLS on and no policies, anon/authenticated
-- clients get nothing; the API connects as the table owner, which RLS does not restrict.
ALTER TABLE "cms_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_blocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_contents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
