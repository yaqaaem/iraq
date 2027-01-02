export interface DevExportBundle {
  key: string;
  labelFa: string;
  targetPathFa: string;
  downloadName: string;
  url: string;
  exists: boolean;
  sizeBytes: number;
}

export interface DevExportStatus {
  version: string;
  buildNumber: number;
  builtAtFa: string;
  bundles: DevExportBundle[];
}

export function isProductionEmamHost(hostname?: string): boolean {
  const host =
    hostname !== undefined
      ? hostname
      : typeof window !== 'undefined'
        ? window.location.hostname
        : '';
  return /(^|\.)emam\.my$/i.test(host);
}

export async function fetchDevExportStatus(): Promise<DevExportStatus | null> {
  if (isProductionEmamHost()) return null;
  try {
    const res = await fetch('/api/dev-export/status', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.ok || !Array.isArray(data.bundles)) return null;
    const existingBundles = data.bundles.filter((b: DevExportBundle) => b && b.exists);
    if (existingBundles.length === 0) return null;
    return {
      version: String(data.version || ''),
      buildNumber: Number(data.buildNumber || 0),
      builtAtFa: String(data.builtAtFa || ''),
      bundles: existingBundles,
    };
  } catch {
    return null;
  }
}

export async function downloadDevExportBundle(bundle: DevExportBundle): Promise<boolean> {
  try {
    const res = await fetch(bundle.url, { cache: 'no-store' });
    if (!res.ok) return false;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = bundle.downloadName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return true;
  } catch {
    return false;
  }
}
