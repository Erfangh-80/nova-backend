import type {
    CreateProductData,
    ProductRepository,
} from "../ports/product.repository.js";

export type CreateProductUseCaseResult =
    | Awaited<ReturnType<ProductRepository["create"]>>
    | {
        success: false;
        reason: "INVALID_PRICE" | "INVALID_STOCK";
    };

export function createProduct(repository: ProductRepository) {
    return async (
        data: CreateProductData,
    ): Promise<CreateProductUseCaseResult> => {
        if (
            !Number.isFinite(Number(data.price)) ||
            Number(data.price) <= 0
        ) {
            return {
                success: false,
                reason: "INVALID_PRICE",
            };
        }

        if (!Number.isInteger(data.stock) || data.stock < 0) {
            return {
                success: false,
                reason: "INVALID_STOCK",
            };
        }

        return repository.create(data);
    };
}