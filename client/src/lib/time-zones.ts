// Names of time zones, as this device knows them.

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** Browsers use different names for a few places, so the current one is added if this browser does not list it. */
export function listTimeZones(current: string): string[] {
  return [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", current])].sort();
}
