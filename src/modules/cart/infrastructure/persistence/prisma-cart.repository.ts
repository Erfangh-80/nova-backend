import type { PrismaClient } from "../../../../generated/prisma/client.js";
import type {
    CartRepository,
    CartResult,
} from "../../application/ports/cart.repository.js";
import type {
    CartEntity,
    CartItemEntity,
} from "../../domain/entities/cart.entity.js";
import { withSerializableRetry } from "../../../../shared/infrastructure/persistence/with-serializable-retry.js";

type CartRecord = {
    id: string;
    items: Array<{
        id: string;
        productId: string;
        quantity: number;
        product: {
            id: string;
            name: string;
            slug: string;
            price: { toString(): string };
            stock: number;
        };
    }>;
};

type DatabaseClient = Pick<PrismaClient, "cart" | "cartItem" | "product" | "$transaction">;

const toCents = (value: string): bigint => {
    const [whole = "0", fraction = ""] = value.split(".");

    return BigInt(whole) * 100n + BigInt((fraction + "00").slice(0, 2));
};

const formatCents = (value: bigint): string => {
    const whole = value / 100n;
    const fraction = (value % 100n).toString().padStart(2, "0");

    return `${whole}.${fraction}`;
};

const mapCart = (record: CartRecord | null): CartEntity => {
    if (!record) {
        return {
            id: null,
            items: [],
            totalQuantity: 0,
            totalPrice: "0.00",
        };
    }

    let totalQuantity = 0;
    let totalPrice = 0n;

    const items: CartItemEntity[] = record.items.map((item) => {
        const unitPrice = item.product.price.toString();
        const lineTotalCents = toCents(unitPrice) * BigInt(item.quantity);

        totalQuantity += item.quantity;
        totalPrice += lineTotalCents;

        return {
            id: item.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice,
            lineTotal: formatCents(lineTotalCents),
            product: {
                id: item.product.id,
                name: item.product.name,
                slug: item.product.slug,
                price: unitPrice,
                stock: item.product.stock,
            },
        };
    });

    return {
        id: record.id,
        items,
        totalQuantity,
        totalPrice: formatCents(totalPrice),
    };
};

const cartInclude = {
    items: {
        include: {
            product: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    price: true,
                    stock: true,
                },
            },
        },
    },
} as const;

export class PrismaCartRepository implements CartRepository {
    constructor(private readonly db: DatabaseClient) { }

    async getCart(userId: string): Promise<CartEntity> {
        const cart = await this.db.cart.findUnique({
            where: { userId },
            include: cartInclude,
        });

        return mapCart(cart as CartRecord | null);
    }

    async addItem(
        userId: string,
        productId: string,
        quantity: number,
    ): Promise<CartResult> {
        return withSerializableRetry(() =>
            this.db.$transaction(
                async (tx) => {
                    const product = await tx.product.findFirst({
                        where: {
                            id: productId,
                            isActive: true,
                            status: "PUBLISHED",
                        },
                        select: {
                            id: true,
                            stock: true,
                        },
                    });

                    if (!product) {
                        return {
                            success: false,
                            reason: "PRODUCT_NOT_AVAILABLE",
                        };
                    }

                    const cart = await tx.cart.upsert({
                        where: { userId },
                        create: { userId },
                        update: {},
                        select: { id: true },
                    });

                    const existingItem = await tx.cartItem.findUnique({
                        where: {
                            cartId_productId: {
                                cartId: cart.id,
                                productId,
                            },
                        },
                        select: {
                            quantity: true,
                        },
                    });

                    const nextQuantity = (existingItem?.quantity ?? 0) + quantity;

                    if (nextQuantity > product.stock) {
                        return {
                            success: false,
                            reason: "INSUFFICIENT_STOCK",
                        };
                    }

                    await tx.cartItem.upsert({
                        where: {
                            cartId_productId: {
                                cartId: cart.id,
                                productId,
                            },
                        },
                        create: {
                            cartId: cart.id,
                            productId,
                            quantity,
                        },
                        update: {
                            quantity: {
                                increment: quantity,
                            },
                        },
                    });

                    const updatedCart = await tx.cart.findUnique({
                        where: { id: cart.id },
                        include: cartInclude,
                    });

                    return {
                        success: true,
                        cart: mapCart(updatedCart as CartRecord | null),
                    };
                },
                {
                    isolationLevel: "Serializable",
                },
            )
        );
    }

    async updateItem(
        userId: string,
        productId: string,
        quantity: number,
    ): Promise<CartResult> {
        return withSerializableRetry(() =>
            this.db.$transaction(
                async (tx) => {
                    const cart = await tx.cart.findUnique({
                        where: { userId },
                        select: { id: true },
                    });

                    if (!cart) {
                        return {
                            success: false,
                            reason: "CART_NOT_FOUND",
                        };
                    }

                    const item = await tx.cartItem.findUnique({
                        where: {
                            cartId_productId: {
                                cartId: cart.id,
                                productId,
                            },
                        },
                        select: { id: true },
                    });

                    if (!item) {
                        return {
                            success: false,
                            reason: "ITEM_NOT_FOUND",
                        };
                    }

                    const product = await tx.product.findFirst({
                        where: {
                            id: productId,
                            isActive: true,
                            status: "PUBLISHED",
                        },
                        select: {
                            stock: true,
                        },
                    });

                    if (!product) {
                        return {
                            success: false,
                            reason: "PRODUCT_NOT_AVAILABLE",
                        };
                    }

                    if (quantity > product.stock) {
                        return {
                            success: false,
                            reason: "INSUFFICIENT_STOCK",
                        };
                    }

                    await tx.cartItem.update({
                        where: { id: item.id },
                        data: { quantity },
                    });

                    const updatedCart = await tx.cart.findUnique({
                        where: { id: cart.id },
                        include: cartInclude,
                    });

                    return {
                        success: true,
                        cart: mapCart(updatedCart as CartRecord | null),
                    };
                },
                {
                    isolationLevel: "Serializable",
                },
            )
        )
    }

    async removeItem(
        userId: string,
        productId: string,
    ): Promise<CartResult> {
        return this.db.$transaction(async (tx) => {
            const cart = await tx.cart.findUnique({
                where: { userId },
                select: { id: true },
            });

            if (!cart) {
                return {
                    success: false,
                    reason: "CART_NOT_FOUND",
                };
            }

            const item = await tx.cartItem.findUnique({
                where: {
                    cartId_productId: {
                        cartId: cart.id,
                        productId,
                    },
                },
                select: { id: true },
            });

            if (!item) {
                return {
                    success: false,
                    reason: "ITEM_NOT_FOUND",
                };
            }

            await tx.cartItem.delete({
                where: { id: item.id },
            });

            const updatedCart = await tx.cart.findUnique({
                where: { id: cart.id },
                include: cartInclude,
            });

            return {
                success: true,
                cart: mapCart(updatedCart as CartRecord | null),
            };
        });
    }

    async clearCart(userId: string): Promise<CartEntity> {
        return this.db.$transaction(async (tx) => {
            const cart = await tx.cart.findUnique({
                where: { userId },
                select: { id: true },
            });

            if (!cart) {
                return mapCart(null);
            }

            await tx.cartItem.deleteMany({
                where: { cartId: cart.id },
            });

            const updatedCart = await tx.cart.findUnique({
                where: { id: cart.id },
                include: cartInclude,
            });

            return mapCart(updatedCart as CartRecord | null);
        });
    }
}