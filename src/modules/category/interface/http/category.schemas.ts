import { z } from "zod";

const slugSchema = z
    .string()
    .trim()
    .min(1)
    .max(180)
    .regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u, "Invalid slug")
    .transform((value) => value.toLowerCase());

const categoryFields = {
    name: z.string().trim().min(1).max(180),
    slug: slugSchema,
    description: z.string().trim().max(5000).nullable().optional(),
    parentId: z.string().uuid().nullable().optional(),
};

export const createCategorySchema = z
    .object(categoryFields)
    .strict();

export const updateCategorySchema = z
    .object({
        name: categoryFields.name.optional(),
        slug: categoryFields.slug.optional(),
        description: categoryFields.description,
        parentId: categoryFields.parentId,
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required",
    });

export const listCategoriesQuerySchema = z
    .object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        search: z.string().trim().min(1).max(100).optional(),
        parentId: z.union([z.string().uuid(), z.literal("null")]).optional(),
        sort: z
            .enum(["newest", "name_asc", "name_desc"])
            .default("newest"),
    })
    .strict()
    .transform((data) => ({
        ...data,
        parentId:
            data.parentId === "null" ? null : data.parentId,
    }));

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesInput = z.infer<typeof listCategoriesQuerySchema>;