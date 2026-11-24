import type {
    AddProductImageData,
    ProductImageRepository,
} from "../ports/product-image.repository.js";

export function addProductImage(repository: ProductImageRepository) {
    return (data: AddProductImageData) => repository.add(data);
}