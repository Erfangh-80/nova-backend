export interface Address {
    id: string;
    userId: string;
    title: string;
    receiverName: string;
    receiverPhone: string;
    province: string;
    city: string;
    address: string;
    postalCode: string;
    unit: string | null;
    plaque: string | null;
    isDefault: boolean;
    createdAt: Date;
    updatedAt: Date;
}