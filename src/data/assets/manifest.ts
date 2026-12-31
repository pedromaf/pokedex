import pack from './pack-manifest.json';

export type AssetBucket = 'sprites' | 'cries';

export type FormAssets = {
  sprite?: string;
  shiny?: string;
  cry?: string;
  cryLegacy?: string;
};

export type AssetManifest = {
  version: string;
  sources: { sprites: string; cries: string };
  forms: Record<string, FormAssets>;
  balls: Record<string, string>;
  megaStones: Record<string, string>;
  covers: Record<string, string>;
  marks: Record<string, string>;
  pokedata: { common: string; species: string; source: string };
};

export const assetManifest: AssetManifest = pack;
