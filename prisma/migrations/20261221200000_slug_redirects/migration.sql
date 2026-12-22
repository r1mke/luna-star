-- CreateEnum
CREATE TYPE "SlugKind" AS ENUM ('PRODUCT', 'CATEGORY');

-- CreateTable
CREATE TABLE "SlugRedirect" (
    "kind" "SlugKind" NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "productId" TEXT,
    "categoryId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SlugRedirect_pkey" PRIMARY KEY ("kind","slug"),
    -- Hand-written: the target matches the kind.
    CONSTRAINT "SlugRedirect_target_check" CHECK (
        ("kind" = 'PRODUCT') = ("productId" IS NOT NULL)
        AND ("kind" = 'CATEGORY') = ("categoryId" IS NOT NULL)
    )
);

-- CreateIndex
CREATE INDEX "SlugRedirect_productId_idx" ON "SlugRedirect"("productId");

-- CreateIndex
CREATE INDEX "SlugRedirect_categoryId_idx" ON "SlugRedirect"("categoryId");

-- AddForeignKey
ALTER TABLE "SlugRedirect" ADD CONSTRAINT "SlugRedirect_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugRedirect" ADD CONSTRAINT "SlugRedirect_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
