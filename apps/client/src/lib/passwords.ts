// Generates first passwords in the browser.

/** A first password that nobody can guess: 96 random bits as 16 characters. */
export function generatePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_");
}
