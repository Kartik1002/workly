// Converts estimates between the hours people type and the minutes that are stored.

/** Estimates are typed in hours and stored in whole minutes. Null when nothing was entered. */
export function hoursToMinutes(hours: string): number | null {
  return hours.trim() === "" ? null : Math.round(Number(hours) * 60);
}

export function minutesToHours(minutes: number | null): string {
  return minutes === null ? "" : String(Math.round((minutes / 60) * 100) / 100);
}

export function formatEffort(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(" ");
}
