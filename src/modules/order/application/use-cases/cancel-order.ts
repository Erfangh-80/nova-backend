import type {
    OrderRepository,
} from "../ports/order.repository.js";

export function createCancelOrder(
    repository: OrderRepository,
) {
    return async (
        userId: string,
        orderId: string,
    ) => {
        return repository.cancel(
            userId,
            orderId,
        );
    };
}