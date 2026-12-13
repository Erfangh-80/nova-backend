export type OrderStatus =
    | "PENDING"
    | "CONFIRMED"
    | "PROCESSING"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED";

export interface OrderAddress {
    receiverName: string;
    receiverPhone: string;
    province: string;
    city: string;
    address: string;
    postalCode: string;
    unit: string | null;
    plaque: string | null;
}

export interface OrderItem {
    id: string;
    productId: string | null;
    productName: string;
    productSlug: string;
    unitPrice: string;
    quantity: number;
    lineTotal: string;
}

export interface Order {
    id: string;
    orderNumber: string;
    userId: string;
    status: OrderStatus;
    subtotal: string;
    shippingCost: string;
    total: string;
    address: OrderAddress;
    items: OrderItem[];
    createdAt: Date;
    updatedAt: Date;
    cancelledAt: Date | null;
}