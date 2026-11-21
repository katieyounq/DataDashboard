import type { DataRow } from "./csvParser";

/** Magnitude is a display transform; recorded samples are never mutated. */
export function absoluteCurrentRows(points: DataRow[], column: keyof DataRow): DataRow[] {
  return points.map((point) => ({ ...point, [column]: Math.abs(point[column] as number) }));
}

export function formatCurrent(value: number): string {
  return Number.isFinite(value) ? value.toExponential(2) : "—";
}

/** Fit magnitude data tightly while retaining a nonnegative lower bound. */
export function currentDisplayRange(values: Iterable<number>): { min: number; max: number } {
  let min = Infinity, max = -Infinity;
  for (const value of values) if (Number.isFinite(value)) { min = Math.min(min, value); max = Math.max(max, value); }
  if (!Number.isFinite(min)) return { min: 0, max: 1e-12 };
  const padding = (max - min) * 0.05 || Math.max(max * 0.05, 1e-15);
  return { min: Math.max(0, min - padding), max: max + padding };
}
