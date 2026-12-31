// Adds the signed-in person to Express's request type.

import type { Actor } from "./actor.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware. Read it with `getActor`. */
      actor?: Actor;
    }
  }
}
