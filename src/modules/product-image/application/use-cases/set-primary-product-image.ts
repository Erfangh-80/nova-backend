import type { ProductImageRepository } from "../ports/product-image.repository.js";

export function setPrimaryProductImage(repository: ProductImageRepository) {
    return (productId: string, imageId: string) =>
        repository.setPrimary(productId, imageId);
}