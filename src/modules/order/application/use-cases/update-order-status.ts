import type {
    OrderRepository,
} from "../ports/order.repository.js";

import type {
    OrderStatus,
} from "../../domain/entities/order.entity.js";

export function createUpdateOrderStatus(
    repository: OrderRepository,
) {
    return async (
        orderId: string,
        status: OrderStatus,
    ) => {
        return repository.updateStatus(orderId, status);
    };
}