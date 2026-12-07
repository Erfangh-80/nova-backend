import { z } from "zod";

const addressFields = {
    title: z.string().trim().min(1).max(100),
    receiverName: z.string().trim().min(2).max(150),
    receiverPhone: z.string().regex(/^09\d{9}$/),
    province: z.string().trim().min(1).max(100),
    city: z.string().trim().min(1).max(100),
    address: z.string().trim().min(5).max(1000),
    postalCode: z.string().regex(/^\d{10}$/),
    unit: z.string().trim().max(30).nullable().optional(),
    plaque: z.string().trim().max(30).nullable().optional(),
    isDefault: z.boolean().optional(),
};

export const createAddressSchema = z.object({
    ...addressFields,
}).strict();

export const updateAddressSchema = z.object({
    title: z.string().trim().min(1).max(100).optional(),
    receiverName: z.string().trim().min(2).max(150).optional(),
    receiverPhone: z.string().regex(/^09\d{9}$/).optional(),
    province: z.string().trim().min(1).max(100).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    address: z.string().trim().min(5).max(1000).optional(),
    postalCode: z.string().regex(/^\d{10}$/).optional(),
    unit: z.string().trim().max(30).nullable().optional(),
    plaque: z.string().trim().max(30).nullable().optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field is required" },
);