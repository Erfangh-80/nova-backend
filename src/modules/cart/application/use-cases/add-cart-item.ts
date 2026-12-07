import type { CartRepository } from "../ports/cart.repository.js";

interface Input {
    userId: string;
    productId: string;
    quantity: number;
}

export const createAddCartItem = (repository: CartRepository) => {
    return (input: Input) =>
        repository.addItem(
            input.userId,
            input.productId,
            input.quantity,
        );
};