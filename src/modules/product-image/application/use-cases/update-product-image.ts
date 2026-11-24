import type {
    ProductImageRepository,
    UpdateProductImageData,
} from "../ports/product-image.repository.js";

export function updateProductImage(repository: ProductImageRepository) {
    return (
        productId: string,
        imageId: string,
        data: UpdateProductImageData,
    ) => repository.update(productId, imageId, data);
}