// Converts estimates between the hours people type and the minutes that are stored.

/** Estimates are typed in hours and stored in whole minutes. Null when nothing was entered. */
export function hoursToMinutes(hours: string): number | null {
  return hours.trim() === "" ? null : Math.round(Number(hours) * 60);
}

export function minutesToHours(minutes: number | null): string {
  return minutes === null ? "" : String(Math.round((minutes / 60) * 100) / 100);
}
