import { z } from "zod";

export const addProductImageSchema = z.object({
    storageKey: z.string().trim().min(1).max(1000),
    altText: z.string().trim().max(500).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
}).strict();

export const updateProductImageSchema = z.object({
    altText: z.string().trim().max(500).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" },
);

export type AddProductImageInput = z.infer<typeof addProductImageSchema>;
export type UpdateProductImageInput = z.infer<typeof updateProductImageSchema>;