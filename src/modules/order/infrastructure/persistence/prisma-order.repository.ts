import { randomUUID } from "node:crypto";

import type { PrismaClient } from "../../../../generated/prisma/client.js";

import type {
    OrderRepository,
    CreateOrderResult,
    CancelOrderResult,
} from "../../application/ports/order.repository.js";

import type {
    Order,
    OrderAddress,
    OrderItem,
} from "../../domain/entities/order.entity.js";

import { withSerializableRetry } from "../../../../shared/infrastructure/persistence/with-serializable-retry.js";

type DatabaseClient = PrismaClient;

type OrderRecord = {
    id: string;
    orderNumber: string;
    userId: string;
    status: Order["status"];
    subtotal: { toString(): string };
    shippingCost: { toString(): string };
    total: { toString(): string };

    receiverName: string;
    receiverPhone: string;
    province: string;
    city: string;
    address: string;
    postalCode: string;
    unit: string | null;
    plaque: string | null;

    createdAt: Date;
    updatedAt: Date;
    cancelledAt: Date | null;

    items: Array<{
        id: string;
        productId: string | null;
        productName: string;
        productSlug: string;
        unitPrice: { toString(): string };
        quantity: number;
        lineTotal: { toString(): string };
    }>;
};

const orderInclude = {
    items: {
        orderBy: {
            createdAt: "asc" as const,
        },
    },
} as const;

const insufficientStockRollback = Symbol("INSUFFICIENT_STOCK");

function formatDecimal(value: { toString(): string }): string {
    const [whole, fraction = ""] = value.toString().split(".");

    return `${whole}.${fraction.padEnd(2, "0").slice(0, 2)}`;
}

function toOrder(record: OrderRecord): Order {
    const address: OrderAddress = {
        receiverName: record.receiverName,
        receiverPhone: record.receiverPhone,
        province: record.province,
        city: record.city,
        address: record.address,
        postalCode: record.postalCode,
        unit: record.unit,
        plaque: record.plaque,
    };

    const items: OrderItem[] = record.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        productSlug: item.productSlug,
        unitPrice: formatDecimal(item.unitPrice),
        quantity: item.quantity,
        lineTotal: formatDecimal(item.lineTotal),
    }));

    return {
        id: record.id,
        orderNumber: record.orderNumber,
        userId: record.userId,
        status: record.status,
        subtotal: formatDecimal(record.subtotal),
        shippingCost: formatDecimal(record.shippingCost),
        total: formatDecimal(record.total),
        address,
        items,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        cancelledAt: record.cancelledAt,
    };
}

function toCents(value: string): bigint {
    const [whole = "0", fraction = ""] = value.split(".");

    return (
        BigInt(whole) * 100n +
        BigInt((fraction + "00").slice(0, 2))
    );
}

function formatCents(cents: bigint): string {
    const isNegative = cents < 0n;
    const absoluteCents = isNegative ? -cents : cents;

    const whole = absoluteCents / 100n;
    const fraction = (absoluteCents % 100n)
        .toString()
        .padStart(2, "0");

    return `${isNegative ? "-" : ""}${whole}.${fraction}`;
}

function createOrderNumber(): string {
    return `NOVA-${Date.now()}-${randomUUID()
        .replaceAll("-", "")
        .slice(0, 8)
        .toUpperCase()}`;
}

export function createPrismaOrderRepository(
    db: DatabaseClient,
): OrderRepository {
    return {
        async create(
            userId: string,
            addressId: string,
        ): Promise<CreateOrderResult> {
            try {
                return await withSerializableRetry(() =>
                    db.$transaction(
                        async (tx): Promise<CreateOrderResult> => {
                            const address = await tx.address.findFirst({
                                where: {
                                    id: addressId,
                                    userId,
                                },
                            });

                            if (!address) {
                                return {
                                    success: false,
                                    reason: "ADDRESS_NOT_FOUND",
                                };
                            }

                            const cart = await tx.cart.findUnique({
                                where: { userId },
                                include: {
                                    items: {
                                        include: {
                                            product: true,
                                        },
                                    },
                                },
                            });

                            if (!cart) {
                                return {
                                    success: false,
                                    reason: "CART_NOT_FOUND",
                                };
                            }

                            if (cart.items.length === 0) {
                                return {
                                    success: false,
                                    reason: "CART_EMPTY",
                                };
                            }

                            let subtotalCents = 0n;

                            const orderItems: Array<{
                                productId: string;
                                productName: string;
                                productSlug: string;
                                unitPrice: string;
                                quantity: number;
                                lineTotal: string;
                            }> = [];

                            for (const item of cart.items) {
                                const product = await tx.product.findFirst({
                                    where: {
                                        id: item.productId,
                                        isActive: true,
                                        status: "PUBLISHED",
                                    },
                                    select: {
                                        id: true,
                                        name: true,
                                        slug: true,
                                        price: true,
                                        stock: true,
                                    },
                                });

                                if (!product) {
                                    return {
                                        success: false,
                                        reason: "PRODUCT_NOT_AVAILABLE",
                                    };
                                }

                                if (product.stock < item.quantity) {
                                    return {
                                        success: false,
                                        reason: "INSUFFICIENT_STOCK",
                                    };
                                }

                                const unitPrice = formatDecimal(product.price);

                                const lineTotalCents =
                                    toCents(unitPrice) *
                                    BigInt(item.quantity);

                                subtotalCents += lineTotalCents;

                                orderItems.push({
                                    productId: product.id,
                                    productName: product.name,
                                    productSlug: product.slug,
                                    unitPrice,
                                    quantity: item.quantity,
                                    lineTotal: formatCents(lineTotalCents),
                                });
                            }

                            // Decrease inventory only after all products are validated.
                            for (const item of cart.items) {
                                const updated = await tx.product.updateMany({
                                    where: {
                                        id: item.productId,
                                        isActive: true,
                                        status: "PUBLISHED",
                                        stock: {
                                            gte: item.quantity,
                                        },
                                    },
                                    data: {
                                        stock: {
                                            decrement: item.quantity,
                                        },
                                    },
                                });

                                if (updated.count !== 1) {
                                    throw insufficientStockRollback;
                                }
                            }

                            const subtotal = formatCents(subtotalCents);
                            const shippingCost = "0.00";
                            const total = formatCents(subtotalCents);

                            const order = await tx.order.create({
                                data: {
                                    orderNumber: createOrderNumber(),
                                    userId,
                                    status: "PENDING",
                                    subtotal,
                                    shippingCost,
                                    total,

                                    receiverName: address.receiverName,
                                    receiverPhone: address.receiverPhone,
                                    province: address.province,
                                    city: address.city,
                                    address: address.address,
                                    postalCode: address.postalCode,
                                    unit: address.unit,
                                    plaque: address.plaque,

                                    items: {
                                        create: orderItems.map((item) => ({
                                            productId: item.productId,
                                            productName: item.productName,
                                            productSlug: item.productSlug,
                                            unitPrice: item.unitPrice,
                                            quantity: item.quantity,
                                            lineTotal: item.lineTotal,
                                        })),
                                    },
                                },
                                include: orderInclude,
                            });

                            await tx.cartItem.deleteMany({
                                where: {
                                    cartId: cart.id,
                                },
                            });

                            return {
                                success: true,
                                order: toOrder(order as unknown as OrderRecord),
                            };
                        },
                        {
                            isolationLevel: "Serializable",
                        },
                    )
                )
            } catch (error) {
                if (error === insufficientStockRollback) {
                    return {
                        success: false,
                        reason: "INSUFFICIENT_STOCK",
                    };
                }

                throw error;
            }
        },

        async listByUserId(userId: string): Promise<Order[]> {
            const orders = await db.order.findMany({
                where: { userId },
                include: orderInclude,
                orderBy: {
                    createdAt: "desc",
                },
            });

            return orders.map((order) =>
                toOrder(order as unknown as OrderRecord),
            );
        },

        async findById(
            userId: string,
            orderId: string,
        ): Promise<Order | null> {
            const order = await db.order.findFirst({
                where: {
                    id: orderId,
                    userId,
                },
                include: orderInclude,
            });

            if (!order) {
                return null;
            }

            return toOrder(order as unknown as OrderRecord);
        },

        async updateStatus(
            orderId,
            nextStatus,
        ) {
            return db.$transaction(async (tx) => {
                const order = await tx.order.findUnique({
                    where: { id: orderId },
                });

                if (!order) {
                    return {
                        success: false,
                        reason: "ORDER_NOT_FOUND",
                    } as const;
                }

                const allowedTransitions = {
                    PENDING: ["CONFIRMED"],
                    CONFIRMED: ["PROCESSING"],
                    PROCESSING: ["SHIPPED"],
                    SHIPPED: ["DELIVERED"],
                    DELIVERED: [],
                    CANCELLED: [],
                } as const;

                const allowed = allowedTransitions[order.status] as readonly string[];

                if (!allowed.includes(nextStatus)) {
                    return {
                        success: false,
                        reason: "INVALID_STATUS_TRANSITION",
                    } as const;
                }

                const updated = await tx.order.updateMany({
                    where: {
                        id: orderId,
                        status: order.status,
                    },
                    data: {
                        status: nextStatus,
                    },
                });

                if (updated.count !== 1) {
                    return {
                        success: false,
                        reason: "INVALID_STATUS_TRANSITION",
                    } as const;
                }

                const updatedOrder = await tx.order.findUnique({
                    where: { id: orderId },
                    include: orderInclude,
                });

                if (!updatedOrder) {
                    return {
                        success: false,
                        reason: "ORDER_NOT_FOUND",
                    } as const;
                }

                return {
                    success: true,
                    order: toOrder(updatedOrder as unknown as OrderRecord),
                } as const;
            });
        },

        async cancel(
            userId: string,
            orderId: string,
        ): Promise<CancelOrderResult> {
            return withSerializableRetry(() =>
                db.$transaction(
                    async (tx): Promise<CancelOrderResult> => {
                        const order = await tx.order.findFirst({
                            where: {
                                id: orderId,
                                userId,
                            },
                            include: orderInclude,
                        });

                        if (!order) {
                            return {
                                success: false,
                                reason: "ORDER_NOT_FOUND",
                            };
                        }

                        if (order.status !== "PENDING") {
                            return {
                                success: false,
                                reason: "ORDER_CANNOT_BE_CANCELLED",
                            };
                        }

                        const updated = await tx.order.updateMany({
                            where: {
                                id: orderId,
                                userId,
                                status: "PENDING",
                            },
                            data: {
                                status: "CANCELLED",
                                cancelledAt: new Date(),
                            },
                        });

                        if (updated.count !== 1) {
                            return {
                                success: false,
                                reason: "ORDER_CANNOT_BE_CANCELLED",
                            };
                        }

                        for (const item of order.items) {
                            if (!item.productId) {
                                continue;
                            }

                            await tx.product.updateMany({
                                where: {
                                    id: item.productId,
                                },
                                data: {
                                    stock: {
                                        increment: item.quantity,
                                    },
                                },
                            });
                        }

                        const cancelledOrder = await tx.order.findUnique({
                            where: {
                                id: orderId,
                            },
                            include: orderInclude,
                        });

                        if (!cancelledOrder) {
                            return {
                                success: false,
                                reason: "ORDER_NOT_FOUND",
                            };
                        }

                        return {
                            success: true,
                            order: toOrder(
                                cancelledOrder as unknown as OrderRecord,
                            ),
                        };
                    },
                    {
                        isolationLevel: "Serializable",
                    },
                )
            )
        },
    };
}