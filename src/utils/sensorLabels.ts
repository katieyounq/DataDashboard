import type { DataConfigRowParsed } from "./dataConfigCsv";
import { representativeSensorRow } from "./configEditor";

export function displayWell(well: string): string {
  return well.replace(/^([ABCD])([1-6])$/i, (_, letter, number) => `${number}${letter.toUpperCase()}`);
}

export function buildSensorLabels(rows: readonly DataConfigRowParsed[]): Map<string, string> {
  const labels = new Map<string, string>();
  const preferred = rows[representativeSensorRow([...rows])];
  for (const letter of ['A', 'B', 'C', 'D']) for (let number = 1; number <= 6; number++) {
    const header = `${letter}${number}`;
    const candidates = preferred ? [preferred, ...rows.filter((r) => r !== preferred)] : [...rows];
    for (const row of candidates) {
      const index = row.headers?.findIndex((h) => h.trim().toUpperCase() === header) ?? -1;
      const value = index < 0 ? '' : row.columns?.[index]?.trim();
      if (value && value.toUpperCase() !== header) { labels.set(`${number}${letter}`, value); break; }
    }
  }
  return labels;
}

export function formatSensorText(text: string, labels: ReadonlyMap<string, string>): string {
  return text.replace(/(?<![A-Za-z0-9])([1-6][A-D])(?![A-Za-z0-9])/g, (slot) => labels.has(slot) ? `${slot} ${labels.get(slot)}` : slot);
}
