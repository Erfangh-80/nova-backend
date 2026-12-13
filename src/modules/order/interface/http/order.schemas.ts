import { z } from "zod";

export const createOrderSchema = z.object({
    addressId: z.string().uuid(),
}).strict();

export const orderIdSchema = z.object({
    orderId: z.string().uuid(),
});