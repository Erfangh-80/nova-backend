import type {
    OrderRepository,
} from "../ports/order.repository.js";

export function createGetOrder(
    repository: OrderRepository,
) {
    return async (
        userId: string,
        orderId: string,
    ) => {
        return repository.findById(
            userId,
            orderId,
        );
    };
}