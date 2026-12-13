import type {
    Order,
} from "../../domain/entities/order.entity.js";
import type {
    OrderStatus
} from "../../domain/entities/order.entity.js";

export type CreateOrderResult =
    | {
        success: true;
        order: Order;
    }
    | {
        success: false;
        reason:
        | "ADDRESS_NOT_FOUND"
        | "CART_NOT_FOUND"
        | "CART_EMPTY"
        | "PRODUCT_NOT_AVAILABLE"
        | "INSUFFICIENT_STOCK";
    };

export type CancelOrderResult =
    | {
        success: true;
        order: Order;
    }
    | {
        success: false;
        reason:
        | "ORDER_NOT_FOUND"
        | "ORDER_CANNOT_BE_CANCELLED";
    };

export interface OrderRepository {
    create(
        userId: string,
        addressId: string,
    ): Promise<CreateOrderResult>;

    listByUserId(userId: string): Promise<Order[]>;

    findById(
        userId: string,
        orderId: string,
    ): Promise<Order | null>;

    cancel(
        userId: string,
        orderId: string,
    ): Promise<CancelOrderResult>;

    updateStatus(
        orderId: string,
        status: OrderStatus,
    ): Promise<
        | { success: true; order: Order }
        | {
            success: false;
            reason: "ORDER_NOT_FOUND" | "INVALID_STATUS_TRANSITION";
        }
    >;
}