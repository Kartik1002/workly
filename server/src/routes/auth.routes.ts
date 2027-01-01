// Routes under /auth. Most are public, and rate limited.

import { Router } from "express";

import * as authController from "../controllers/auth.controller.js";
import * as invitationsController from "../controllers/invitations.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { protectDemo } from "../middlewares/protect-demo.js";
import {
  limitEmailRequests,
  limitInvitationTokens,
  limitLinkTokens,
  limitLoginsByAccount,
  limitLoginsByIp,
  limitPasswordChanges,
} from "../middlewares/rate-limits.js";

export const authRouter = Router();

authRouter.post("/login", limitLoginsByIp, limitLoginsByAccount, authController.login);
authRouter.post("/logout", authController.logout);
authRouter.get("/me", authenticate, authController.me);
authRouter.patch("/me", authenticate, protectDemo, authController.updateMe);
authRouter.get("/options", authController.options);
authRouter.post("/change-password", authenticate, protectDemo, limitPasswordChanges, authController.changePassword);
authRouter.post("/password-reset/request", limitEmailRequests, authController.requestPasswordReset);
authRouter.post("/password-reset/complete", limitLinkTokens, authController.resetPassword);

authRouter.post("/sign-up", limitEmailRequests, authController.registerCompany);
authRouter.post("/sign-up/request", limitEmailRequests, authController.requestSignUp);
authRouter.post("/sign-up/preview", limitLinkTokens, authController.previewSignUp);
authRouter.post("/sign-up/complete", limitLinkTokens, authController.completeSignUp);

authRouter.post("/invitation/preview", limitInvitationTokens, invitationsController.previewInvitation);
authRouter.post("/invitation/accept", limitInvitationTokens, invitationsController.acceptInvitation);
