import type { CartRepository } from "../ports/cart.repository.js";

interface Input {
    userId: string;
    productId: string;
    quantity: number;
}

export const createUpdateCartItem = (repository: CartRepository) => {
    return (input: Input) =>
        repository.updateItem(
            input.userId,
            input.productId,
            input.quantity,
        );
};