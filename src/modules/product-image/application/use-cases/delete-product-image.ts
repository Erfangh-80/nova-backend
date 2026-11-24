import type { ProductImageRepository } from "../ports/product-image.repository.js";

export function deleteProductImage(repository: ProductImageRepository) {
    return (productId: string, imageId: string) =>
        repository.delete(productId, imageId);
}
