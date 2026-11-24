import type { ProductImageRepository } from "../ports/product-image.repository.js";

export function listProductImages(repository: ProductImageRepository) {
    return (productId: string) => repository.listByProductId(productId);
}