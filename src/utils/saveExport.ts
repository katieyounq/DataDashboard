interface DataFileHandle {
  createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void>; abort(): Promise<void> }>;
}
interface DataFolder {
  name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<DataFileHandle>;
}
type FolderWindow = Window & { showDirectoryPicker?: (options: { mode: string; id: string }) => Promise<DataFolder> };
let folder: DataFolder | null = null;
let sessionFileName: string | null = null;
export function setExportSession(name: string | null): void {
  if (name !== sessionFileName) folder = null;
  sessionFileName = name;
}
export async function chooseDataFolder(): Promise<string> {
  const picker = (window as FolderWindow).showDirectoryPicker;
  if (!picker) throw new Error('Choose a data folder in Chrome or Edge to save exports beside the session file.');
  const selected = await picker.call(window, { mode: 'readwrite', id: 'experiment-data' });
  if (sessionFileName?.toLowerCase().endsWith('.csv')) {
    try { await selected.getFileHandle(sessionFileName); }
    catch { throw new Error(`Select the folder containing ${sessionFileName}.`); }
  }
  folder = selected;
  return selected.name;
}

export async function saveExport(blob: Blob, filename: string): Promise<string> {
  if (!folder) await chooseDataFolder();
  if (!folder) throw new Error('No data folder selected.');
  // Never silently replace an existing file, including the source configuration.
  const dot = filename.lastIndexOf('.');
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  const ext = dot > 0 ? filename.slice(dot) : '';
  let candidate = filename;
  for (let suffix = 2; ; suffix++) {
    try { await folder.getFileHandle(candidate); candidate = `${stem} (${suffix})${ext}`; }
    catch (error) { if ((error as DOMException).name === 'NotFoundError') break; throw error; }
  }
  const handle = await folder.getFileHandle(candidate, { create: true });
  const stream = await handle.createWritable();
  try { await stream.write(blob); await stream.close(); }
  catch (error) { await stream.abort(); throw error; }
  return `${folder.name}/${candidate}`;
}

export function exportError(error: unknown): string {
  return (error as DOMException).name === 'AbortError' ? 'Save canceled. No export was written.' : error instanceof Error ? error.message : 'Could not save the export.';
}
