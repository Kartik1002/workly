// Skills and departments of a company.

import { type DepartmentInput, ERROR_CODES, type NamedItem, type Skill, type SkillInput } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";
import { isUniqueViolation } from "../utils/prisma-errors.js";

const SKILL_FIELDS = { id: true, name: true, _count: { select: { users: true } } } satisfies Prisma.SkillSelect;

function toSkill({ _count, ...skill }: Prisma.SkillGetPayload<{ select: typeof SKILL_FIELDS }>): Skill {
  return { ...skill, userCount: _count.users };
}

function skillNotFound(): AppError {
  return new AppError(404, ERROR_CODES.NOT_FOUND, "Skill not found.");
}

/** Names ignore letter case in the database, so "react" is refused when "React" exists. */
async function refuseDuplicateName<T>(label: string, action: Promise<T>): Promise<T> {
  try {
    return await action;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    throw new AppError(409, ERROR_CODES.CONFLICT, `This ${label} already exists.`, {
      cause: error,
      details: [{ path: "name", message: `This ${label} already exists` }],
    });
  }
}

export async function listSkills(actor: Actor): Promise<Skill[]> {
  const skills = await prisma.skill.findMany({
    where: { organizationId: actor.organizationId },
    select: SKILL_FIELDS,
    orderBy: { name: "asc" },
  });
  return skills.map(toSkill);
}

export async function createSkill(actor: Actor, { name }: SkillInput): Promise<Skill> {
  const data = { name, organizationId: actor.organizationId };
  return toSkill(await refuseDuplicateName("skill", prisma.skill.create({ data, select: SKILL_FIELDS })));
}

export async function renameSkill(actor: Actor, skillId: string, { name }: SkillInput): Promise<Skill> {
  const where = { id: skillId, organizationId: actor.organizationId };
  const [skill] = await refuseDuplicateName(
    "skill",
    prisma.skill.updateManyAndReturn({ where, data: { name }, select: { id: true, name: true } }),
  );
  if (!skill) throw skillNotFound();
  return { ...skill, userCount: await prisma.userSkill.count({ where: { skillId } }) };
}

/** Only for unused skills. The foreign key would refuse as well, but could not say how many people have it. */
export function deleteSkill(actor: Actor, skillId: string): Promise<void> {
  return prisma.$transaction(async (tx) => {
    // The lock makes someone who is adding this skill to a person wait until it is gone, or still there.
    const skills = await tx.$queryRaw<unknown[]>`
      SELECT 1 FROM skills
      WHERE id = ${skillId}::uuid AND organization_id = ${actor.organizationId}::uuid
      FOR UPDATE`;
    if (skills.length === 0) throw skillNotFound();

    const userCount = await tx.userSkill.count({ where: { skillId } });
    if (userCount > 0) {
      const people = userCount === 1 ? "1 person has" : `${userCount} people have`;
      throw new AppError(409, ERROR_CODES.CONFLICT, `${people} this skill. Remove it from them first.`);
    }
    await tx.skill.delete({ where: { id: skillId } });
  });
}

export function listDepartments(actor: Actor): Promise<NamedItem[]> {
  return prisma.department.findMany({
    where: { organizationId: actor.organizationId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export function createDepartment(actor: Actor, { name }: DepartmentInput): Promise<NamedItem> {
  const data = { name, organizationId: actor.organizationId };
  return refuseDuplicateName("department", prisma.department.create({ data, select: { id: true, name: true } }));
}
