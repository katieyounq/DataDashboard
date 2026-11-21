import type { DataRow } from "./csvParser";

export interface LossResult {
  eventCounter: number;
  /** Mean ADC across all points in this event (sum / count). */
  avgOutput: number;
  avgHigh: number;
  avgLow: number;
  loss: number;
  heartbeatMagnitude: number;
  nHigh: number;
  nLow: number;
  nTotal: number;
}

/** Percentage bands: the calculation already multiplies the ratio by 100. */
export const LOSS_COLOR_BANDS = [
  { min: 50, color: "#991b1b", text: "#ffffff" },
  { min: 55, color: "#dc2626", text: "#ffffff" },
  { min: 60, color: "#ea580c", text: "#000000" },
  { min: 65, color: "#f59e0b", text: "#000000" },
  { min: 70, color: "#facc15", text: "#000000" },
  { min: 75, color: "#d9ed22", text: "#000000" },
  { min: 80, color: "#a3e635", text: "#000000" },
  { min: 85, color: "#65c943", text: "#000000" },
  { min: 90, color: "#22c55e", text: "#000000" },
  { min: 95, color: "#16a34a", text: "#000000" },
  { min: 100, color: "#087f3e", text: "#ffffff" },
] as const;
function lossBand(value: number) {
  return LOSS_COLOR_BANDS[Math.max(0, Math.min(10, Math.floor((value - 50) / 5)))];
}
export function lossHeatmapColor(lossPct: number): string {
  return Number.isFinite(lossPct) ? lossBand(lossPct).color : "#ffffff";
}
export function lossHeatmapTextColor(lossPct: number): string {
  return Number.isFinite(lossPct) ? lossBand(lossPct).text : "#000000";
}

/**
 * Compute loss for a single ADC channel within one event.
 *
 * Loss = (Avg_high − Avg_low) / heartbeatMagnitude × 100
 *
 * where Avg_high is the mean ADC value when dacForce > 0,
 * and Avg_low is the mean ADC value when dacForce == 0.
 */
export function computeEventLoss(
  points: DataRow[],
  col: keyof DataRow,
  heartbeatMagnitude: number
): LossResult | null {
  if (points.length === 0 || heartbeatMagnitude <= 0) return null;

  let sumHigh = 0;
  let nHigh = 0;
  let sumLow = 0;
  let nLow = 0;

  for (const p of points) {
    const val = p[col] as number;
    if (!Number.isFinite(val)) continue;
    if (p.dacForce > 0) {
      sumHigh += val;
      nHigh++;
    } else {
      sumLow += val;
      nLow++;
    }
  }

  if (nHigh === 0 || nLow === 0) return null;

  const avgHigh = sumHigh / nHigh;
  const avgLow = sumLow / nLow;
  const nTotal = nHigh + nLow;
  const avgOutput = (sumHigh + sumLow) / nTotal;
  const loss = ((avgHigh - avgLow) / heartbeatMagnitude) * 100;

  return {
    eventCounter: points[0].eventCounter,
    avgOutput,
    avgHigh,
    avgLow,
    loss,
    heartbeatMagnitude,
    nHigh,
    nLow,
    nTotal,
  };
}

/**
 * Derive heartbeat magnitude from actual dacForce values in the data:
 * uses the mean non-zero dacForce value within the event.
 */
function deriveDacForceMagnitude(points: DataRow[]): number | null {
  let sum = 0;
  let n = 0;
  for (const p of points) {
    if (p.dacForce > 0) {
      sum += p.dacForce;
      n++;
    }
  }
  return n > 0 ? sum / n : null;
}

/**
 * Compute loss for each event for a given ADC token's data points.
 *
 * @param adcPoints  All data points for one ADC token (e.g. ADC01)
 * @param col        The data column to read (e.g. "col6")
 * @param getHeartbeat  Function to resolve heartbeat magnitude for an event counter;
 *                      if it returns null, the actual dacForce voltage is used as fallback.
 * @returns Array of LossResult per event, sorted by event counter
 */
export function computeLossPerEvent(
  adcPoints: DataRow[],
  col: keyof DataRow,
  getHeartbeat: (eventCounter: number) => number | null
): LossResult[] {
  const byEvent = new Map<number, DataRow[]>();
  for (const p of adcPoints) {
    if (!byEvent.has(p.eventCounter)) byEvent.set(p.eventCounter, []);
    byEvent.get(p.eventCounter)!.push(p);
  }

  const results: LossResult[] = [];
  for (const [ec, pts] of byEvent) {
    let hb = getHeartbeat(ec);
    if (hb === null || hb <= 0) {
      hb = deriveDacForceMagnitude(pts);
    }
    if (hb === null || hb <= 0) continue;
    const r = computeEventLoss(pts, col, hb);
    if (r) results.push(r);
  }

  results.sort((a, b) => a.eventCounter - b.eventCounter);
  return results;
}
