import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

import { createPrismaUserRepository } from "../../infrastructure/persistence/prisma-user.repository.js";

import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";
import { activeUserMiddleware } from "../../../auth/interface/http/active-user.middleware.js";

import { createGetCurrentUser } from "../../../user/application/use-cases/get-current-user.js";
import { createUpdateProfile } from "../../../user/application/use-cases/update-profile.js";

import { createUserController } from "./user.controller.js";

const router = Router();

const userRepository = createPrismaUserRepository(prisma);

const getCurrentUser = createGetCurrentUser(userRepository);

const updateProfile = createUpdateProfile(userRepository);

const userController = createUserController(
    getCurrentUser,
    updateProfile,
);

router.get(
    "/me",
    authMiddleware,
    activeUserMiddleware,
    userController.me,
);

router.patch(
    "/me",
    authMiddleware,
    activeUserMiddleware,
    userController.updateProfile,
);

export { router as userRoutes };