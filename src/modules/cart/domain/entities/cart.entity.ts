export interface CartProduct {
    id: string;
    name: string;
    slug: string;
    price: string;
    stock: number;
}

export interface CartItemEntity {
    id: string;
    productId: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
    product: CartProduct;
}

export interface CartEntity {
    id: string | null;
    items: CartItemEntity[];
    totalQuantity: number;
    totalPrice: string;
}