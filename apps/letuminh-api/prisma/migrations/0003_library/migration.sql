-- CreateTable
CREATE TABLE "lib_sections" (
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "intro" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lib_sections_pkey" PRIMARY KEY ("kind")
);

-- CreateTable
CREATE TABLE "lib_categories" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lib_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lib_entries" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "category_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "date" TEXT,
    "body" TEXT NOT NULL DEFAULT '',
    "data" JSONB NOT NULL DEFAULT '{}',
    "score_base" TEXT,
    "score" TEXT,
    "published_at" TIMESTAMPTZ(3),
    "created_by" UUID NOT NULL,
    "updated_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lib_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lib_revisions" (
    "id" UUID NOT NULL,
    "entry_id" UUID NOT NULL,
    "snapshot" JSONB NOT NULL,
    "actor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lib_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lib_categories_kind_display_order_idx" ON "lib_categories"("kind", "display_order");

-- CreateIndex
CREATE UNIQUE INDEX "lib_categories_kind_slug_key" ON "lib_categories"("kind", "slug");

-- CreateIndex
CREATE INDEX "lib_entries_kind_status_idx" ON "lib_entries"("kind", "status");

-- CreateIndex
CREATE INDEX "lib_entries_category_id_display_order_idx" ON "lib_entries"("category_id", "display_order");

-- CreateIndex
CREATE UNIQUE INDEX "lib_entries_kind_slug_key" ON "lib_entries"("kind", "slug");

-- CreateIndex
CREATE INDEX "lib_revisions_entry_id_created_at_idx" ON "lib_revisions"("entry_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "lib_entries" ADD CONSTRAINT "lib_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "lib_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lib_revisions" ADD CONSTRAINT "lib_revisions_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "lib_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Same as 0002: the API connects as the table owner; Supabase REST clients get nothing.
ALTER TABLE "lib_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lib_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lib_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lib_revisions" ENABLE ROW LEVEL SECURITY;
