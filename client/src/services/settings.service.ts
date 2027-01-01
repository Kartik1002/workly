// API requests for the company's settings.

import { trashPolicySchema, type UpdateTrashPolicyInput } from "@workly/shared";

import { apiRequest } from "./api-client";

export function getTrashPolicy() {
  return apiRequest("/settings/trash", trashPolicySchema);
}

export function updateTrashPolicy(input: UpdateTrashPolicyInput) {
  return apiRequest("/settings/trash", trashPolicySchema, { method: "PUT", body: input });
}
