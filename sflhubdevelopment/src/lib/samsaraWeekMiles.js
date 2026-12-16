import { normalizeUnitNumber } from "@/lib/motiveWeekMiles";

const METERS_PER_MILE = 1609.344;

/**
 * Samsara uses the calendar date in this offset and ignores the clock time.
 * Central time, no daylight saving, so a schedule week stays on the same dates.
 */
export const FLEET_DATE_OFFSET = "-06:00";

export function samsaraReportDate(isoDate) {
  return `${isoDate}T00:00:00${FLEET_DATE_OFFSET}`;
}

/** Weekly miles per schedule unit from Samsara fuel-energy distance. */
export function milesByUnitFromFuelReports(reports) {
  /** @type {Record<string, number>} */
  const metersByUnit = {};

  for (const report of reports ?? []) {
    const unitKey = normalizeUnitNumber(report?.vehicle?.name);
    if (!unitKey) continue;
    const meters = Number(report?.distanceTraveledMeters);
    if (!Number.isFinite(meters) || meters <= 0) continue;
    metersByUnit[unitKey] = (metersByUnit[unitKey] ?? 0) + meters;
  }

  /** @type {Record<string, number>} */
  const milesByUnit = {};
  for (const [unitKey, meters] of Object.entries(metersByUnit)) {
    const miles = Math.round(meters / METERS_PER_MILE);
    if (miles > 0) milesByUnit[unitKey] = miles;
  }
  return milesByUnit;
}
