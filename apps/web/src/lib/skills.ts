/** Turns "React, TypeScript, react" into ["React", "TypeScript"]. */
export function parseSkills(input: string): string[] {
  const skills = new Map<string, string>();
  for (const part of input.split(",")) {
    const skill = part.trim();
    if (skill && !skills.has(skill.toLowerCase())) skills.set(skill.toLowerCase(), skill);
  }
  return [...skills.values()];
}
