import { VoxelPalette } from './palette';
import { VoxelAssetDoc, VoxelMaterialKind } from './types';

const STORAGE_KEY = 'voxelforge_saved_assets_v1';

interface SavedPayload {
  version: number;
  savedAt: number;
  customPalette: Array<{ id: number; hex: string; material: VoxelMaterialKind }>;
  assets: VoxelAssetDoc[];
}

export function saveAssetsToStorage(assets: VoxelAssetDoc[], palette: VoxelPalette): number | null {
  try {
    const payload: SavedPayload = {
      version: 1,
      savedAt: Date.now(),
      customPalette: palette.exportCustom(),
      assets,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return payload.savedAt;
  } catch {
    return null;
  }
}

export function loadAssetsFromStorage(palette: VoxelPalette): { assets: VoxelAssetDoc[]; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedPayload;
    if (!parsed || !Array.isArray(parsed.assets) || parsed.assets.length === 0) return null;
    if (Array.isArray(parsed.customPalette)) {
      for (const c of parsed.customPalette) {
        if (c && typeof c.id === 'number' && c.id >= 64 && c.id < 256) {
          palette.register(c.id, c.hex.toUpperCase(), c.hex, c.material);
        }
      }
    }
    return { assets: parsed.assets, savedAt: parsed.savedAt ?? Date.now() };
  } catch {
    return null;
  }
}

export function clearSavedAssets(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
