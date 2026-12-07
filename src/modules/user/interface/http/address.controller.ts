import type { Request, Response, NextFunction } from "express";

import {
    createAddressSchema,
    updateAddressSchema,
} from "./address.schemas.js";

// type AddressService = {
//     create: (userId: string, data: any) => Promise<any>;
//     list: (userId: string) => Promise<any[]>;
//     get: (userId: string, addressId: string) => Promise<any>;
//     update: (userId: string, addressId: string, data: any) => Promise<any>;
//     delete: (userId: string, addressId: string) => Promise<boolean>;
//     setDefault: (userId: string, addressId: string) => Promise<any>;
// };

import { createManageAddresses } from "../../application/use-cases/manage-addresses.js";

type AddressService = ReturnType<typeof createManageAddresses>;

function getParam(value: string | string[] | undefined): string {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value[0] ?? "";
    return "";
}

export function createAddressController(
    service: AddressService,
) {
    return {
        create: async (req: Request, res: Response, next: NextFunction) => {
            const parsed = createAddressSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: parsed.error.flatten(),
                    },
                });
                return;
            }

            try {
                const result = await service.create(
                    req.auth!.id,
                    parsed.data,
                );

                res.status(201).json({ data: result });
            } catch (error) {
                next(error);
            }
        },

        list: async (req: Request, res: Response, next: NextFunction) => {
            try {
                const result = await service.list(req.auth!.id);
                res.status(200).json({ data: result });
            } catch (error) {
                next(error);
            }
        },

        get: async (req: Request, res: Response, next: NextFunction) => {
            try {
                const result = await service.get(
                    req.auth!.id,
                    getParam(req.params.addressId),
                );

                if (!result) {
                    res.status(404).json({
                        error: { code: "ADDRESS_NOT_FOUND" },
                    });
                    return;
                }

                res.status(200).json({ data: result });
            } catch (error) {
                next(error);
            }
        },

        update: async (req: Request, res: Response, next: NextFunction) => {
            const parsed = updateAddressSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: parsed.error.flatten(),
                    },
                });
                return;
            }

            try {
                const result = await service.update(
                    req.auth!.id,
                    getParam(req.params.addressId),
                    parsed.data,
                );

                if (!result) {
                    res.status(404).json({
                        error: { code: "ADDRESS_NOT_FOUND" },
                    });
                    return;
                }

                res.status(200).json({ data: result });
            } catch (error) {
                next(error);
            }
        },

        delete: async (req: Request, res: Response, next: NextFunction) => {
            try {
                const deleted = await service.delete(
                    req.auth!.id,
                    getParam(req.params.addressId),
                );

                if (!deleted) {
                    res.status(404).json({
                        error: { code: "ADDRESS_NOT_FOUND" },
                    });
                    return;
                }

                res.status(200).json({
                    data: {
                        id: getParam(req.params.addressId),
                        deleted: true,
                    },
                });
            } catch (error) {
                next(error);
            }
        },

        setDefault: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            try {
                const result = await service.setDefault(
                    req.auth!.id,
                    getParam(req.params.addressId),
                );

                if (!result) {
                    res.status(404).json({
                        error: { code: "ADDRESS_NOT_FOUND" },
                    });
                    return;
                }

                res.status(200).json({ data: result });
            } catch (error) {
                next(error);
            }
        },
    };
}