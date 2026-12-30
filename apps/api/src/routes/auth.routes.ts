import { Router } from "express";

import * as authController from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { limitLoginsByAccount, limitLoginsByIp, limitPasswordChanges } from "../middlewares/rate-limits.js";

export const authRouter = Router();

authRouter.post("/login", limitLoginsByIp, limitLoginsByAccount, authController.login);
authRouter.post("/logout", authController.logout);
authRouter.get("/me", authenticate, authController.me);
authRouter.post("/change-password", authenticate, limitPasswordChanges, authController.changePassword);
