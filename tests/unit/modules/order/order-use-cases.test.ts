import { describe, expect, it, vi } from "vitest";

import type {
    OrderRepository,
} from "../../../../src/modules/order/application/ports/order.repository.js";

import type {
    Order,
} from "../../../../src/modules/order/domain/entities/order.entity.js";

import {
    createCreateOrder,
} from "../../../../src/modules/order/application/use-cases/create-order.js";

import {
    createListOrders,
} from "../../../../src/modules/order/application/use-cases/list-orders.js";

import {
    createGetOrder,
} from "../../../../src/modules/order/application/use-cases/get-order.js";

import {
    createCancelOrder,
} from "../../../../src/modules/order/application/use-cases/cancel-order.js";

import {
    createUpdateOrderStatus,
} from "../../../../src/modules/order/application/use-cases/update-order-status.js";

const order: Order = {
    id: "order-1",
    orderNumber: "NOVA-123",
    userId: "user-1",
    status: "PENDING",
    subtotal: "2000.00",
    shippingCost: "0.00",
    total: "2000.00",
    address: {
        receiverName: "Test User",
        receiverPhone: "09120000000",
        province: "Tehran",
        city: "Tehran",
        address: "Test address",
        postalCode: "1234567890",
        unit: null,
        plaque: null,
    },
    items: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    cancelledAt: null,
};

function createRepository(): OrderRepository {
    return {
        create: vi.fn().mockResolvedValue({
            success: true,
            order,
        }),
        listByUserId: vi.fn().mockResolvedValue([order]),
        findById: vi.fn().mockResolvedValue(order),
        updateStatus: vi.fn().mockResolvedValue({
            success: true,
            order: {
                ...order,
                status: "CONFIRMED",
            },
        }),
        cancel: vi.fn().mockResolvedValue({
            success: true,
            order: {
                ...order,
                status: "CANCELLED",
            },
        }),
    };
}

describe("Order Use Cases", () => {
    it("creates an order from the user's cart", async () => {
        const repository = createRepository();
        const createOrder = createCreateOrder(repository);

        const result = await createOrder({
            userId: "user-1",
            addressId: "address-1",
        });

        expect(repository.create).toHaveBeenCalledWith(
            "user-1",
            "address-1",
        );

        expect(result).toEqual({
            success: true,
            order,
        });
    });

    it("returns an error when the cart is empty", async () => {
        const repository = createRepository();

        vi.mocked(repository.create).mockResolvedValue({
            success: false,
            reason: "CART_EMPTY",
        });

        const createOrder = createCreateOrder(repository);

        await expect(
            createOrder({
                userId: "user-1",
                addressId: "address-1",
            }),
        ).resolves.toEqual({
            success: false,
            reason: "CART_EMPTY",
        });
    });

    it("propagates repository errors when creating an order", async () => {
        const repository = createRepository();
        const error = new Error("Database error");

        vi.mocked(repository.create).mockRejectedValue(error);

        const createOrder = createCreateOrder(repository);

        await expect(
            createOrder({
                userId: "user-1",
                addressId: "address-1",
            }),
        ).rejects.toBe(error);
    });

    it("lists orders for the authenticated user", async () => {
        const repository = createRepository();
        const listOrders = createListOrders(repository);

        const result = await listOrders("user-1");

        expect(repository.listByUserId).toHaveBeenCalledWith("user-1");
        expect(result).toEqual([order]);
    });

    it("gets an order by user and order ID", async () => {
        const repository = createRepository();
        const getOrder = createGetOrder(repository);

        const result = await getOrder("user-1", "order-1");

        expect(repository.findById).toHaveBeenCalledWith(
            "user-1",
            "order-1",
        );

        expect(result).toEqual(order);
    });

    it("returns null when the order does not belong to the user", async () => {
        const repository = createRepository();

        vi.mocked(repository.findById).mockResolvedValue(null);

        const getOrder = createGetOrder(repository);

        await expect(
            getOrder("user-2", "order-1"),
        ).resolves.toBeNull();
    });

    it("cancels an order", async () => {
        const repository = createRepository();
        const cancelOrder = createCancelOrder(repository);

        const result = await cancelOrder("user-1", "order-1");

        expect(repository.cancel).toHaveBeenCalledWith(
            "user-1",
            "order-1",
        );

        expect(result).toMatchObject({
            success: true,
            order: {
                status: "CANCELLED",
            },
        });
    });

    it("returns an error when an order cannot be cancelled", async () => {
        const repository = createRepository();

        vi.mocked(repository.cancel).mockResolvedValue({
            success: false,
            reason: "ORDER_CANNOT_BE_CANCELLED",
        });

        const cancelOrder = createCancelOrder(repository);

        await expect(
            cancelOrder("user-1", "order-1"),
        ).resolves.toEqual({
            success: false,
            reason: "ORDER_CANNOT_BE_CANCELLED",
        });
    });

    it("updates order status", async () => {
        const repository = createRepository();
        const updateStatus = createUpdateOrderStatus(repository);

        const result = await updateStatus(
            "order-1",
            "CONFIRMED",
        );

        expect(repository.updateStatus).toHaveBeenCalledWith(
            "order-1",
            "CONFIRMED",
        );

        expect(result).toMatchObject({
            success: true,
            order: {
                status: "CONFIRMED",
            },
        });
    });

    it("returns an error for an invalid status transition", async () => {
        const repository = createRepository();

        vi.mocked(repository.updateStatus).mockResolvedValue({
            success: false,
            reason: "INVALID_STATUS_TRANSITION",
        });

        const updateStatus = createUpdateOrderStatus(repository);

        await expect(
            updateStatus("order-1", "DELIVERED"),
        ).resolves.toEqual({
            success: false,
            reason: "INVALID_STATUS_TRANSITION",
        });
    });
});