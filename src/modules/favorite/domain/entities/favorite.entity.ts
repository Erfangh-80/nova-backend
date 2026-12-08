import type { Product } from "../../../products/domain/entities/product.entity.js";

export interface Favorite {
    id: string;
    userId: string;
    productId: string;
    createdAt: Date;
    product: Product;
}
