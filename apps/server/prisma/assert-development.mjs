// Stops commands that must never touch production: `migrate dev` can offer to reset the database, and the seed
// inserts sample data. DATABASE_BRANCH is written by scripts/use-neon-branch.mjs.
const branch = process.env.DATABASE_BRANCH;

if (!branch || branch === "production" || process.env.NODE_ENV === "production") {
  console.error(
    `Refusing to run against ${branch ? `branch "${branch}"` : "an unnamed database"}.\n` +
      'Use a development branch: "neon checkout dev", then "npm run db:use-branch" from the repository root.',
  );
  process.exit(1);
}

console.log(`Database branch: ${branch}`);
