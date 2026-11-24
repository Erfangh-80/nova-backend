import type { ProductImageRepository } from "../ports/product-image.repository.js";

export function getProductImage(repository: ProductImageRepository) {
    return async (productId: string, imageId: string) => {
        const image = await repository.findById(productId, imageId);

        if (!image) {
            return {
                success: false as const,
                reason: "IMAGE_NOT_FOUND" as const,
            };
        }

        return {
            success: true as const,
            image,
        };
    };
}