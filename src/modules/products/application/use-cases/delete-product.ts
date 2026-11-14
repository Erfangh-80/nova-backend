import type { ProductRepository } from "../ports/product.repository.js";

export function deleteProduct(repository: ProductRepository) {
    return async (id: string) => {
        const deleted = await repository.delete(id);

        return deleted
            ? {
                success: true as const,
            }
            : {
                success: false as const,
                reason: "PRODUCT_NOT_FOUND" as const,
            };
    };
}