-- Mini Product CMS — migration khởi tạo (Postgres ≥ 13).
-- Sinh tự động từ prisma/cms.prisma bằng: prisma migrate diff --from-empty --to-schema-datamodel
-- Tương thích bảng CMS của Musica, không có FK tới bảng users.

-- CreateTable
CREATE TABLE "cms_pages" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "meta_description" TEXT,
    "og_image_key" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "owner_type" TEXT,
    "owner_id" UUID,
    "created_by" UUID NOT NULL,
    "updated_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cms_blocks" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "block_key" TEXT NOT NULL,
    "block_type" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "icon" TEXT,
    "group_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cms_contents" (
    "id" UUID NOT NULL,
    "block_id" UUID NOT NULL,
    "content_type" TEXT NOT NULL,
    "content" JSONB NOT NULL DEFAULT '{}',
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_contents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cms_audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "diff" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cms_pages_slug_key" ON "cms_pages"("slug");

-- CreateIndex
CREATE INDEX "cms_pages_status_idx" ON "cms_pages"("status");

-- CreateIndex
CREATE INDEX "cms_pages_owner_type_owner_id_idx" ON "cms_pages"("owner_type", "owner_id");

-- CreateIndex
CREATE INDEX "cms_blocks_page_id_display_order_idx" ON "cms_blocks"("page_id", "display_order");

-- CreateIndex
CREATE INDEX "cms_blocks_page_id_is_visible_idx" ON "cms_blocks"("page_id", "is_visible");

-- CreateIndex
CREATE UNIQUE INDEX "cms_blocks_page_id_block_key_key" ON "cms_blocks"("page_id", "block_key");

-- CreateIndex
CREATE INDEX "cms_contents_block_id_display_order_idx" ON "cms_contents"("block_id", "display_order");

-- CreateIndex
CREATE INDEX "cms_contents_content_type_idx" ON "cms_contents"("content_type");

-- CreateIndex
CREATE INDEX "cms_audit_logs_entity_type_entity_id_created_at_idx" ON "cms_audit_logs"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "cms_audit_logs_actor_id_created_at_idx" ON "cms_audit_logs"("actor_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "cms_blocks" ADD CONSTRAINT "cms_blocks_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "cms_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cms_contents" ADD CONSTRAINT "cms_contents_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "cms_blocks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

