// What each Neon branch has besides its database: a private bucket for attachments. Applied with `neon deploy`.

import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  auth: false,
  // Task attachments. Private: every read needs a signed link, which only the API can create.
  buckets: {
    attachments: {},
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // "dev" is the long-lived development database. Other new branches are temporary.
      return branch.name === "dev" ? {} : { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
