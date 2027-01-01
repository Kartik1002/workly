// Routes under /auth. Most are public, and rate limited.

import { Router } from "express";

import * as authController from "../controllers/auth.controller.js";
import * as invitationsController from "../controllers/invitations.controller.js";
import * as oauthController from "../controllers/oauth.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import {
  limitEmailRequests,
  limitInvitationTokens,
  limitLinkTokens,
  limitLoginsByAccount,
  limitLoginsByIp,
  limitOAuthStarts,
  limitPasswordChanges,
} from "../middlewares/rate-limits.js";

export const authRouter = Router();

authRouter.post("/login", limitLoginsByIp, limitLoginsByAccount, authController.login);
authRouter.post("/logout", authController.logout);
authRouter.get("/me", authenticate, authController.me);
authRouter.patch("/me", authenticate, authController.updateMe);
authRouter.get("/options", authController.options);
authRouter.post("/change-password", authenticate, limitPasswordChanges, authController.changePassword);
authRouter.post("/password-reset/request", limitEmailRequests, authController.requestPasswordReset);
authRouter.post("/password-reset/complete", limitLinkTokens, authController.resetPassword);

authRouter.post("/sign-up/request", limitEmailRequests, authController.requestSignUp);
authRouter.post("/sign-up/preview", limitLinkTokens, authController.previewSignUp);
authRouter.post("/sign-up/complete", limitLinkTokens, authController.completeSignUp);

authRouter.get("/oauth/providers", oauthController.listProviders);
authRouter.post("/oauth/:provider/start", limitOAuthStarts, oauthController.start);
// Its address is registered at each provider. It answers with a redirect.
authRouter.get("/oauth/:provider/callback", limitOAuthStarts, oauthController.callback);

authRouter.get("/sign-in-methods", authenticate, oauthController.signInMethods);
authRouter.post("/sign-in-methods/:provider", authenticate, limitPasswordChanges, oauthController.connect);
authRouter.delete("/sign-in-methods/:provider", authenticate, oauthController.disconnect);

authRouter.post("/invitation/preview", limitInvitationTokens, invitationsController.previewInvitation);
authRouter.post("/invitation/accept", limitInvitationTokens, invitationsController.acceptInvitation);
