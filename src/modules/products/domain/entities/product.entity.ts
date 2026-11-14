export type ProductStatus = "DRAFT" | "PUBLISHED";

export interface Product {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    price: string;
    stock: number;
    status: ProductStatus;
    isActive: boolean;
    categoryId: string;
    createdAt: Date;
    updatedAt: Date;
}