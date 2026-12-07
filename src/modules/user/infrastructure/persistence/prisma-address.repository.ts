import type { PrismaClient } from "../../../../generated/prisma/client.js";

import type {
    AddressRepository,
} from "../../application/ports/address.repository.js";

export function createPrismaAddressRepository(
    prisma: PrismaClient,
): AddressRepository {
    return {
        async create(userId, data) {
            return prisma.$transaction(async (tx) => {
                const count = await tx.address.count({
                    where: { userId },
                });

                const shouldBeDefault =
                    data.isDefault === true || count === 0;

                if (shouldBeDefault) {
                    await tx.address.updateMany({
                        where: {
                            userId,
                            isDefault: true,
                        },
                        data: { isDefault: false },
                    });
                }

                return tx.address.create({
                    data: {
                        ...data,
                        userId,
                        isDefault: shouldBeDefault,
                    },
                });
            });
        },

        async list(userId) {
            return prisma.address.findMany({
                where: { userId },
                orderBy: [
                    { isDefault: "desc" },
                    { createdAt: "desc" },
                ],
            });
        },

        async findById(userId, addressId) {
            return prisma.address.findFirst({
                where: {
                    id: addressId,
                    userId,
                },
            });
        },

        async update(userId, addressId, data) {
            return prisma.$transaction(async (tx) => {
                const current = await tx.address.findFirst({
                    where: {
                        id: addressId,
                        userId,
                    },
                });

                if (!current) {
                    return null;
                }

                const shouldBeDefault =
                    data.isDefault === true;

                if (shouldBeDefault) {
                    await tx.address.updateMany({
                        where: {
                            userId,
                            isDefault: true,
                        },
                        data: { isDefault: false },
                    });
                }

                return tx.address.update({
                    where: { id: addressId },
                    data: {
                        ...data,
                        ...(shouldBeDefault
                            ? { isDefault: true }
                            : {}),
                    },
                });
            });
        },

        async delete(userId, addressId) {
            return prisma.$transaction(async (tx) => {
                const current = await tx.address.findFirst({
                    where: {
                        id: addressId,
                        userId,
                    },
                });

                if (!current) {
                    return false;
                }

                await tx.address.delete({
                    where: { id: addressId },
                });

                if (current.isDefault) {
                    const replacement = await tx.address.findFirst({
                        where: { userId },
                        orderBy: [
                            { createdAt: "asc" },
                            { id: "asc" },
                        ],
                    });

                    if (replacement) {
                        await tx.address.update({
                            where: { id: replacement.id },
                            data: { isDefault: true },
                        });
                    }
                }

                return true;
            });
        },

        async setDefault(userId, addressId) {
            return prisma.$transaction(async (tx) => {
                const target = await tx.address.findFirst({
                    where: {
                        id: addressId,
                        userId,
                    },
                });

                if (!target) {
                    return null;
                }

                await tx.address.updateMany({
                    where: {
                        userId,
                        isDefault: true,
                    },
                    data: { isDefault: false },
                });

                return tx.address.update({
                    where: { id: addressId },
                    data: { isDefault: true },
                });
            });
        },
    };
}