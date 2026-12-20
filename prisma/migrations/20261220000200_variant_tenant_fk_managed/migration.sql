-- Tenant FK is now declared in schema.prisma (Variant.product), so Prisma manages it and
-- future migrations cannot drop it. The single-column productId FK is redundant.
-- DropForeignKey
ALTER TABLE "Variant" DROP CONSTRAINT "Variant_productId_fkey";
-- DropForeignKey
ALTER TABLE "Variant" DROP CONSTRAINT "Variant_shop_product_fkey";
-- AddForeignKey
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_shop_product_fkey" FOREIGN KEY ("shopId", "productId") REFERENCES "Product"("shopId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
