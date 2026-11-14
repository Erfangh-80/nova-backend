import type {
    ProductRepository,
    UpdateProductData,
} from "../ports/product.repository.js";

export type UpdateProductUseCaseResult =
    | Awaited<ReturnType<ProductRepository["update"]>>
    | {
        success: false;
        reason: "INVALID_PRICE" | "INVALID_STOCK";
    };

export function updateProduct(repository: ProductRepository) {
    return async (
        id: string,
        data: UpdateProductData,
    ): Promise<UpdateProductUseCaseResult> => {
        if (
            data.price !== undefined &&
            (!Number.isFinite(Number(data.price)) ||
                Number(data.price) <= 0)
        ) {
            return {
                success: false,
                reason: "INVALID_PRICE",
            };
        }

        if (
            data.stock !== undefined &&
            (!Number.isInteger(data.stock) || data.stock < 0)
        ) {
            return {
                success: false,
                reason: "INVALID_STOCK",
            };
        }

        return repository.update(id, data);
    };
}