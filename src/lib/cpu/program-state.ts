/**
 * Tracks whether the editor source matches the program currently loaded in RAM.
 * Pure helpers so the stale-program rules can be unit tested.
 */
export type CpuAssemblySync = 'ready' | 'modified' | 'error';

export function cpuAssemblySync(
  source: string,
  assembledSource: string | null,
  errorCount: number,
): CpuAssemblySync {
  if (errorCount > 0) return 'error';
  if (assembledSource === null || source !== assembledSource) return 'modified';
  return 'ready';
}

export function cpuCanExecute(sync: CpuAssemblySync): boolean {
  return sync === 'ready';
}
