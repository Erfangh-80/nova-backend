import type { CartEntity } from "../../domain/entities/cart.entity.js";

export type CartResult =
    | {
        success: true;
        cart: CartEntity;
    }
    | {
        success: false;
        reason:
        | "PRODUCT_NOT_AVAILABLE"
        | "INSUFFICIENT_STOCK"
        | "CART_NOT_FOUND"
        | "ITEM_NOT_FOUND";
    };

export interface CartRepository {
    getCart(userId: string): Promise<CartEntity>;

    addItem(
        userId: string,
        productId: string,
        quantity: number,
    ): Promise<CartResult>;

    updateItem(
        userId: string,
        productId: string,
        quantity: number,
    ): Promise<CartResult>;

    removeItem(
        userId: string,
        productId: string,
    ): Promise<CartResult>;

    clearCart(userId: string): Promise<CartEntity>;
}