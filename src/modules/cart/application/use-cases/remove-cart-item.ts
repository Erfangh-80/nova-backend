import type { CartRepository } from "../ports/cart.repository.js";

interface Input {
    userId: string;
    productId: string;
}

export const createRemoveCartItem = (repository: CartRepository) => {
    return (input: Input) =>
        repository.removeItem(input.userId, input.productId);
};