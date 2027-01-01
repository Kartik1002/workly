// API requests for the company's settings.

import { companySettingsSchema, trashPolicySchema, type UpdateCompanySettingsInput, type UpdateTrashPolicyInput } from "@workly/shared";

import { apiRequest } from "./api-client";

export function updateCompany(input: UpdateCompanySettingsInput) {
  return apiRequest("/settings/company", companySettingsSchema, { method: "PUT", body: input });
}

export function getTrashPolicy() {
  return apiRequest("/settings/trash", trashPolicySchema);
}

export function updateTrashPolicy(input: UpdateTrashPolicyInput) {
  return apiRequest("/settings/trash", trashPolicySchema, { method: "PUT", body: input });
}
