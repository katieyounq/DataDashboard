import { saveExport } from "./saveExport";
import Papa from "papaparse";
import { parseDataConfigCsvText, type DataConfigRowParsed } from "./dataConfigCsv";

export function editConfigCell(row: DataConfigRowParsed, column: number, value: string): DataConfigRowParsed {
  if (column < 2 || !row.columns || !row.headers) return row;
  const columns = [...row.columns];
  columns[column] = value;
  return parseDataConfigCsvText(Papa.unparse([row.headers, columns], { delimiter: "\t" }))[0] ?? row;
}

export function serializeConfig(rows: DataConfigRowParsed[]): string {
  if (!rows.length) return "";
  const headers = rows[0].headers ?? [];
  return Papa.unparse([headers, ...rows.map((row) => row.columns ?? [])], { delimiter: "\t", newline: "\r\n" }) + "\r\n";
}

export async function downloadConfig(rows: DataConfigRowParsed[]): Promise<string> {
  if (!rows.length) throw new Error("No configuration rows to save.");
  const name = `DataConfig-${new Date(rows[0].startTimeMs).toISOString().replace(/[:.]/g, "-")}.csv`;
  return saveExport(new Blob([serializeConfig(rows)], { type: "text/tab-separated-values;charset=utf-8" }), name);
}

export function representativeSensorRow(rows: DataConfigRowParsed[]): number {
  let best = 0, score = -1;
  rows.forEach((row, i) => {
    const count = row.headers?.reduce((sum, header, col) => sum + (/^[ABCD][1-6]$/i.test(header.trim()) && !!row.columns?.[col]?.trim() && row.columns[col].trim().toUpperCase() !== header.trim().toUpperCase() ? 1 : 0), 0) ?? 0;
    if (count > score) { best = i; score = count; }
  });
  return best;
}
