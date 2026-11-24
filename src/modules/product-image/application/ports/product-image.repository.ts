import type { ProductImage } from "../../domain/entities/product-image.entity.js";

export interface AddProductImageData {
    productId: string;
    storageKey: string;
    altText?: string | null;
    sortOrder?: number;
}

export interface UpdateProductImageData {
    altText?: string | null;
    sortOrder?: number;
}

export type ProductImageFailure =
    | "PRODUCT_NOT_FOUND"
    | "IMAGE_NOT_FOUND";

export type AddProductImageResult =
    | { success: true; image: ProductImage }
    | { success: false; reason: "PRODUCT_NOT_FOUND" };

export type UpdateProductImageResult =
    | { success: true; image: ProductImage }
    | { success: false; reason: "IMAGE_NOT_FOUND" };

export type SetPrimaryProductImageResult =
    | { success: true; image: ProductImage }
    | { success: false; reason: "IMAGE_NOT_FOUND" };

export type DeleteProductImageResult =
    | { success: true }
    | { success: false; reason: "IMAGE_NOT_FOUND" };

export interface ProductImageRepository {
    add(data: AddProductImageData): Promise<AddProductImageResult>;

    findById(
        productId: string,
        imageId: string,
    ): Promise<ProductImage | null>;

    listByProductId(productId: string): Promise<ProductImage[]>;

    update(
        productId: string,
        imageId: string,
        data: UpdateProductImageData,
    ): Promise<UpdateProductImageResult>;

    setPrimary(
        productId: string,
        imageId: string,
    ): Promise<SetPrimaryProductImageResult>;

    delete(
        productId: string,
        imageId: string,
    ): Promise<DeleteProductImageResult>;
}
