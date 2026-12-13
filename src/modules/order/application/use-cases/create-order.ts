import type {
    OrderRepository,
} from "../ports/order.repository.js";

export interface CreateOrderInput {
    userId: string;
    addressId: string;
}

export function createCreateOrder(
    repository: OrderRepository,
) {
    return async (input: CreateOrderInput) => {
        return repository.create(
            input.userId,
            input.addressId,
        );
    };
}