/**
 * Creates a company and its first administrator. There is no public sign-up.
 *
 *   npm run org:create -w @workly/api -- --name "Acme" --admin-name "Ana Silva" --admin-email ana@acme.com
 *
 * The password is read from INITIAL_ADMIN_PASSWORD, because command arguments are visible to other programs.
 */
import { parseArgs } from "node:util";

import { emailSchema, newPasswordSchema } from "@workly/shared";
import { z } from "zod";

import { prisma } from "../database/prisma.js";
import { createOrganization } from "../services/organization.service.js";
import { hashPassword } from "../services/password.service.js";

const inputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  "admin-name": z.string().trim().min(2).max(120),
  "admin-email": emailSchema,
  password: newPasswordSchema,
});

const { values } = parseArgs({
  options: { name: { type: "string" }, "admin-name": { type: "string" }, "admin-email": { type: "string" } },
});
const input = inputSchema.safeParse({ ...values, password: process.env.INITIAL_ADMIN_PASSWORD });

if (!input.success) {
  console.error(z.prettifyError(input.error));
  process.exit(1);
}

const { name, "admin-name": adminName, "admin-email": email, password } = input.data;
const passwordHash = await hashPassword(password);

try {
  await prisma.$transaction(async (tx) => {
    const { organizationId, roleIds } = await createOrganization(tx, name);
    await tx.user.create({
      data: {
        organizationId,
        roleId: roleIds.ADMIN,
        email,
        name: adminName,
        jobTitle: "Administrator",
        joinedAt: new Date(new Date().toISOString().slice(0, 10)),
        passwordHash,
      },
    });
  }, { timeout: 30_000 });
  console.log(`Created "${name}". ${email} can now sign in.`);
} finally {
  await prisma.$disconnect();
}
