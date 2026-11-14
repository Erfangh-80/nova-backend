import { Category } from "../../../../generated/prisma/client.js";

export interface CreateCategoryData {
    name: string;
    slug: string;
    description?: string | null;
    parentId?: string | null;
}

export type UpdateCategoryData = Partial<CreateCategoryData>;

export interface ListCategoriesQuery {
    page: number;
    limit: number;
    search?: string;
    parentId?: string | null;
    sort: "newest" | "name_asc" | "name_desc";
}

export interface ListCategoriesResult {
    items: Category[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export type CreateCategoryResult =
    | { success: true; category: Category }
    | {
        success: false;
        reason: "SLUG_ALREADY_EXISTS" | "PARENT_NOT_FOUND";
    };

export type UpdateCategoryResult =
    | { success: true; category: Category }
    | {
        success: false;
        reason:
        | "CATEGORY_NOT_FOUND"
        | "SLUG_ALREADY_EXISTS"
        | "PARENT_NOT_FOUND"
        | "CIRCULAR_REFERENCE";
    };

export type DeleteCategoryResult =
    | { success: true }
    | {
        success: false;
        reason:
        | "CATEGORY_NOT_FOUND"
        | "CATEGORY_HAS_PRODUCTS"
        | "CATEGORY_HAS_CHILDREN";
    };

export interface CategoryRepository {
    create(data: CreateCategoryData): Promise<CreateCategoryResult>;
    findById(id: string): Promise<Category | null>;
    findBySlug(slug: string): Promise<Category | null>;
    list(query: ListCategoriesQuery): Promise<ListCategoriesResult>;
    update(
        id: string,
        data: UpdateCategoryData,
    ): Promise<UpdateCategoryResult>;
    delete(id: string): Promise<DeleteCategoryResult>;
}