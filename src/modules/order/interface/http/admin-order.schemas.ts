import { z } from "zod";

export const updateOrderStatusSchema = z.object({
    status: z.enum([
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
    ]),
}).strict();

export const adminOrderIdSchema = z.object({
    orderId: z.string().uuid(),
});