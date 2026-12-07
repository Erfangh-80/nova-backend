import { z } from "zod";

export const addFavoriteSchema = z.object({
    productId: z.string().uuid(),
}).strict();

export type AddFavoriteInput = z.infer<typeof addFavoriteSchema>;