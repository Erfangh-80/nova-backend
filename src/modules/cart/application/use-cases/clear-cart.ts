import type { CartRepository } from "../ports/cart.repository.js";

export const createClearCart = (repository: CartRepository) => {
    return (userId: string) => repository.clearCart(userId);
};