import { describe, expect, it, vi } from "vitest";

import type { CartRepository } from "../../../../src/modules/cart/application/ports/cart.repository.js";

import { createAddCartItem } from "../../../../src/modules/cart/application/use-cases/add-cart-item.js";
import { createGetCart } from "../../../../src/modules/cart/application/use-cases/get-cart.js";
import { createUpdateCartItem } from "../../../../src/modules/cart/application/use-cases/update-cart-item.js";
import { createRemoveCartItem } from "../../../../src/modules/cart/application/use-cases/remove-cart-item.js";
import { createClearCart } from "../../../../src/modules/cart/application/use-cases/clear-cart.js";

const emptyCart = {
    id: "cart-1",
    items: [],
    totalQuantity: 0,
    totalPrice: "0.00",
};

const createRepository = () => {
    const repository: CartRepository = {
        getCart: vi.fn().mockResolvedValue(emptyCart),
        addItem: vi.fn().mockResolvedValue({
            success: true,
            cart: emptyCart,
        }),
        updateItem: vi.fn().mockResolvedValue({
            success: true,
            cart: emptyCart,
        }),
        removeItem: vi.fn().mockResolvedValue({
            success: true,
            cart: emptyCart,
        }),
        clearCart: vi.fn().mockResolvedValue(emptyCart),
    };

    return repository;
};

describe("Cart use cases", () => {
    it("adds a product to the cart", async () => {
        const repository = createRepository();
        const addItem = createAddCartItem(repository);

        const result = await addItem({
            userId: "user-1",
            productId: "product-1",
            quantity: 2,
        });

        expect(repository.addItem).toHaveBeenCalledWith(
            "user-1",
            "product-1",
            2,
        );

        expect(result.success).toBe(true);
    });

    it("gets the authenticated user's cart", async () => {
        const repository = createRepository();
        const getCart = createGetCart(repository);

        const result = await getCart("user-1");

        expect(repository.getCart).toHaveBeenCalledWith("user-1");
        expect(result).toEqual(emptyCart);
    });

    it("updates cart item quantity", async () => {
        const repository = createRepository();
        const updateItem = createUpdateCartItem(repository);

        await updateItem({
            userId: "user-1",
            productId: "product-1",
            quantity: 3,
        });

        expect(repository.updateItem).toHaveBeenCalledWith(
            "user-1",
            "product-1",
            3,
        );
    });

    it("removes a product from the cart", async () => {
        const repository = createRepository();
        const removeItem = createRemoveCartItem(repository);

        await removeItem({
            userId: "user-1",
            productId: "product-1",
        });

        expect(repository.removeItem).toHaveBeenCalledWith(
            "user-1",
            "product-1",
        );
    });

    it("clears the authenticated user's cart", async () => {
        const repository = createRepository();
        const clearCart = createClearCart(repository);

        const result = await clearCart("user-1");

        expect(repository.clearCart).toHaveBeenCalledWith("user-1");
        expect(result).toEqual(emptyCart);
    });

    it("returns repository errors when adding an unavailable product", async () => {
        const repository = createRepository();

        vi.mocked(repository.addItem).mockResolvedValue({
            success: false,
            reason: "PRODUCT_NOT_AVAILABLE",
        });

        const addItem = createAddCartItem(repository);

        const result = await addItem({
            userId: "user-1",
            productId: "product-1",
            quantity: 1,
        });

        expect(result).toEqual({
            success: false,
            reason: "PRODUCT_NOT_AVAILABLE",
        });
    });

    it("returns insufficient stock errors", async () => {
        const repository = createRepository();

        vi.mocked(repository.addItem).mockResolvedValue({
            success: false,
            reason: "INSUFFICIENT_STOCK",
        });

        const addItem = createAddCartItem(repository);

        const result = await addItem({
            userId: "user-1",
            productId: "product-1",
            quantity: 100,
        });

        expect(result).toEqual({
            success: false,
            reason: "INSUFFICIENT_STOCK",
        });
    });
});