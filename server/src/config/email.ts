// Which addresses never get email, whatever asks for it.

/**
 * Companies of the sample data. The people are made up, but some of these domains belong to real companies, which must
 * not get mail from Workly.
 */
const SAMPLE_DOMAINS = ["northbeam.com", "southgate.com", "kaveritechworks.com"];
/** Endings that are reserved for examples and tests, so nothing can ever arrive there. */
const RESERVED_ENDINGS = [".example", ".test", ".invalid", ".localhost"];

export function canReceiveEmail(address: string): boolean {
  const domain = address.slice(address.lastIndexOf("@") + 1).toLowerCase();
  return !SAMPLE_DOMAINS.includes(domain) && !RESERVED_ENDINGS.some((ending) => `.${domain}`.endsWith(ending));
}
