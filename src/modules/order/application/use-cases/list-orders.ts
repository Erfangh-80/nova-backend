import type {
    OrderRepository,
} from "../ports/order.repository.js";

export function createListOrders(
    repository: OrderRepository,
) {
    return async (userId: string) => {
        return repository.listByUserId(userId);
    };
}