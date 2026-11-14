import { z } from "zod";

const slugSchema = z
    .string()
    .trim()
    .min(1)
    .max(180)
    .regex(
        /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u,
        "Invalid slug",
    )
    .transform((value) => value.toLowerCase());

const priceSchema = z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .refine(
        (value) => /^\d{1,12}(?:\.\d{1,2})?$/.test(value),
        "Invalid price format",
    )
    .refine(
        (value) => Number(value) > 0,
        "Price must be greater than zero",
    );

const productFields = {
    name: z.string().trim().min(1).max(180),

    slug: slugSchema,

    description: z.string().trim().max(5000).optional(),

    price: priceSchema,

    stock: z
        .number()
        .int()
        .min(0)
        .max(2_147_483_647)
        .default(0),

    status: z
        .enum(["DRAFT", "PUBLISHED"])
        .default("DRAFT"),

    isActive: z.boolean().default(true),

    categoryId: z.string().uuid(),
};

export const createProductSchema = z
    .object(productFields)
    .strict();

export const updateProductSchema = z
    .object({
        name: productFields.name.optional(),

        slug: productFields.slug.optional(),

        description: productFields.description,

        price: productFields.price.optional(),

        stock: z
            .number()
            .int()
            .min(0)
            .max(2_147_483_647)
            .optional(),

        status: z
            .enum(["DRAFT", "PUBLISHED"])
            .optional(),

        isActive: z.boolean().optional(),

        categoryId: z.string().uuid().optional(),
    })
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        {
            message: "At least one field is required",
        },
    );

export const listProductsQuerySchema = z
    .object({
        page: z.coerce.number().int().min(1).default(1),

        limit: z.coerce.number().int().min(1).max(100).default(20),

        search: z.string().trim().min(1).max(100).optional(),

        categoryId: z.string().uuid().optional(),

        sort: z
            .enum(["newest", "price_asc", "price_desc"])
            .default("newest"),
    })
    .strict();

export type CreateProductInput = z.infer<
    typeof createProductSchema
>;

export type UpdateProductInput = z.infer<
    typeof updateProductSchema
>;

export type ListProductsQueryInput = z.infer<
    typeof listProductsQuerySchema
>;