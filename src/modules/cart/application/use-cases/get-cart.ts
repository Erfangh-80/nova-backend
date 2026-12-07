import type { CartRepository } from "../ports/cart.repository.js";

export const createGetCart = (repository: CartRepository) => {
    return (userId: string) => repository.getCart(userId);
};