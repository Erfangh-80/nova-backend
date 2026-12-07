import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";
import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";

import { argon2PasswordHasher } from "../../../auth/infrastructure/security/argon2-password-hasher.js";

import { createPrismaUserSecurityRepository } from "../../infrastructure/persistence/prisma-user-security.repository.js";
import { nodemailerEmailSender } from "../../infrastructure/email/nodemailer-email-sender.js";

import { createChangePassword } from "../../application/use-cases/change-password.js";
import { createRequestEmailVerification } from "../../application/use-cases/request-email-verification.js";
import { createVerifyEmail } from "../../application/use-cases/verify-email.js";

import { createUserSecurityController } from "./user-security.controller.js";

const router = Router();

const repository = createPrismaUserSecurityRepository(prisma);

const changePassword = createChangePassword(
    repository,
    argon2PasswordHasher,
);

const requestEmailVerification = createRequestEmailVerification(
    repository,
    nodemailerEmailSender,
);

const verifyEmail = createVerifyEmail(repository);

const controller = createUserSecurityController(
    changePassword,
    requestEmailVerification,
    verifyEmail,
);

router.patch(
    "/me/password",
    authMiddleware,
    controller.changePassword,
);

router.post(
    "/me/email-verification",
    authMiddleware,
    controller.requestEmailVerification,
);

// این endpoint عمومی است؛ اعتبارسنجی با توکن انجام می‌شود.
router.post(
    "/email-verification/verify",
    controller.verifyEmail,
);

export { router as userSecurityRoutes };