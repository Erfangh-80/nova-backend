import { prisma } from "../src/config/prisma/prisma.js";

async function main(): Promise<void> {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

    if (!email) {
        throw new Error(
            "ADMIN_EMAIL environment variable is required.",
        );
    }

    const user = await prisma.user.findUnique({
        where: {
            email,
        },
        select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
        },
    });

    if (!user) {
        throw new Error(
            `User with email ${email} does not exist. Register the user first.`,
        );
    }

    if (!user.isActive) {
        throw new Error(
            "Cannot promote an inactive account.",
        );
    }

    if (user.role === "ADMIN") {
        console.log("User is already an administrator.");
        return;
    }

    const updatedUser = await prisma.user.update({
        where: {
            id: user.id,
        },
        data: {
            role: "ADMIN",
        },
        select: {
            id: true,
            email: true,
            role: true,
        },
    });

    console.log("Administrator role assigned successfully.");
    console.log(updatedUser);
}

main()
    .catch((error: unknown) => {
        console.error("Failed to promote administrator:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });