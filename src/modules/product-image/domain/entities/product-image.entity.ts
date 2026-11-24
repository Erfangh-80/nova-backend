export interface ProductImage {
    id: string;
    productId: string;
    storageKey: string;
    altText: string | null;
    sortOrder: number;
    isPrimary: boolean;
    createdAt: Date;
}