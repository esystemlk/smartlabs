export interface UpdateSettings {
  /** Newest version on the store. Older apps see the optional popup. */
  latestVersion?: string;
  /** Oldest version that may still be used. Older apps are locked until they update. */
  minVersion?: string;
}

function isOlder(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  }
  return false;
}

export function updateNeeded(settings: UpdateSettings, current: string): 'required' | 'optional' | null {
  if (settings.minVersion && isOlder(current, settings.minVersion)) return 'required';
  if (settings.latestVersion && isOlder(current, settings.latestVersion)) return 'optional';
  return null;
}
