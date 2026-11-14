import type { ProductRepository } from "../ports/product.repository.js";

export function getProduct(repository: ProductRepository) {
    return async (id: string) => {
        const product = await repository.findById(id);

        return product
            ? {
                success: true as const,
                product,
            }
            : {
                success: false as const,
                reason: "PRODUCT_NOT_FOUND" as const,
            };
    };
}