// Finds "@Name" in comments, for suggestions while typing and for showing them.

export interface Mentionable {
  id: string;
  name: string;
}

/** The unfinished "@name" just before the cursor, or null. The "@" must start a word, so email addresses do not count. */
export function findMentionQuery(text: string, cursor: number): { start: number; query: string } | null {
  const match = /(?:^|\s)@([^@\n]{0,40})$/.exec(text.slice(0, cursor));
  const query = match?.[1];
  return query === undefined ? null : { start: cursor - query.length - 1, query };
}

/** People whose name, or a later part of it, starts with the query. */
export function matchPeople<Person extends Mentionable>(people: Person[], query: string): Person[] {
  const text = query.toLowerCase();
  return people.filter(({ name }) => ` ${name.toLowerCase()}`.includes(` ${text}`));
}

/** Splits a comment so that real mentions can be highlighted. Longer names first: "@Ann Lee" is not "@Ann". */
export function splitMentions(text: string, mentions: Mentionable[]): { text: string; mention?: Mentionable }[] {
  const byName = [...mentions].sort((a, b) => b.name.length - a.name.length);
  const parts: { text: string; mention?: Mentionable }[] = [];
  let plain = "";
  for (let index = 0; index < text.length; ) {
    const mention = text[index] === "@" ? byName.find(({ name }) => text.startsWith(name, index + 1)) : undefined;
    if (!mention) {
      plain += text[index];
      index++;
      continue;
    }
    if (plain) parts.push({ text: plain });
    plain = "";
    parts.push({ text: `@${mention.name}`, mention });
    index += mention.name.length + 1;
  }
  if (plain) parts.push({ text: plain });
  return parts;
}
