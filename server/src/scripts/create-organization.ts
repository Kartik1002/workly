/**
 * Creates a company and its first administrator. For installations without the sign-up page, which needs email.
 *
 *   npm run org:create
 *
 * It asks questions instead of taking arguments, because npm on Windows damages arguments that contain spaces.
 */
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";

import { companyNameSchema, emailSchema, timeZoneSchema } from "@workly/shared";
import { z } from "zod";

import { prisma } from "../database/prisma.js";
import { createCompany, syncPermissions } from "../services/organization.service.js";
import { hashPassword } from "../services/password.service.js";

const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();

/** Repeats the question until the answer is valid. */
async function ask(question: string, schema: z.ZodType<string>): Promise<string> {
  for (;;) {
    process.stdout.write(`${question}: `);
    const line = await lines.next();
    if (line.done) throw new Error("Cancelled. Nothing was created.");
    const answer = schema.safeParse(line.value);
    if (answer.success) return answer.data;
    console.log(answer.error.issues[0]?.message);
  }
}

try {
  const name = await ask("Company name", companyNameSchema);
  const timeZone = await ask("Time zone, such as Asia/Kolkata or Europe/Berlin", timeZoneSchema);
  const adminName = await ask("Administrator's full name", z.string().trim().min(2).max(120));
  const email = await ask("Administrator's email", emailSchema);

  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    throw new Error("This email address is already in use. Nothing was created.");
  }

  const password = randomBytes(12).toString("base64url");
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(
    async (tx) => {
      await syncPermissions(tx);
      await createCompany(tx, { companyName: name, timeZone, name: adminName, email, passwordHash });
    },
    { maxWait: 15_000, timeout: 30_000 },
  );

  console.log(`\nCreated "${name}". ${email} can sign in with this password, which is shown only once:\n\n  ${password}\n`);
  console.log("Change it in Settings after signing in.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await lines.return?.();
  await prisma.$disconnect();
}
