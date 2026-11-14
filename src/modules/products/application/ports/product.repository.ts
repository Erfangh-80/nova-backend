import type {
    Product,
    ProductStatus,
} from "../../domain/entities/product.entity.js";

export interface CreateProductData {
    name: string;
    slug: string;
    description?: string;
    price: string;
    stock: number;
    status: ProductStatus;
    isActive: boolean;
    categoryId: string;
}

export type UpdateProductData = Partial<CreateProductData>;

export interface ListProductsQuery {
    page: number;
    limit: number;
    search?: string;
    categoryId?: string;
    status?: ProductStatus;
    isActive?: boolean;
    sort: "newest" | "price_asc" | "price_desc";
}

export interface ListProductsResult {
    items: Product[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export type CreateProductResult =
    | {
        success: true;
        product: Product;
    }
    | {
        success: false;
        reason: "SLUG_ALREADY_EXISTS" | "CATEGORY_NOT_FOUND";
    };

export type UpdateProductResult =
    | {
        success: true;
        product: Product;
    }
    | {
        success: false;
        reason:
        | "PRODUCT_NOT_FOUND"
        | "SLUG_ALREADY_EXISTS"
        | "CATEGORY_NOT_FOUND";
    };

export interface ProductRepository {
    create(data: CreateProductData): Promise<CreateProductResult>;

    findById(id: string): Promise<Product | null>;

    list(query: ListProductsQuery): Promise<ListProductsResult>;

    update(
        id: string,
        data: UpdateProductData,
    ): Promise<UpdateProductResult>;

    delete(id: string): Promise<boolean>;
}
