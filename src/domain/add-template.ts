import { canOriginateIn, type OriginAvailability } from './origin-availability';
import { type DexNumbers, originDexOptions, type OriginPokedex } from './origin';

export type TemplateGender = 'male' | 'female';

export type AddTemplate = {
  level: number | null;
  ballId: number | null;
  gender: TemplateGender | null;
  originGameId: number | null;
  originPokedexId: number | null;
  originDexNational: boolean;
  otName: string | null;
  otId: string | null;
};

export type TemplateDetails = Partial<AddTemplate>;

export type TemplateTarget = {
  form: { id: number; speciesId: number; regional: boolean; gender: TemplateGender | null };
  genderRate: number;
  saveGame: { id: number; versionGroupId: number } | null;
  games: readonly { id: number; versionGroupId: number; offeredAsOrigin: boolean }[];
  pokedexes: readonly OriginPokedex[];
  dexNumbers: DexNumbers;
  availability: OriginAvailability;
};

export function templateFrom(details: TemplateDetails): AddTemplate {
  return {
    level: details.level ?? null,
    ballId: details.ballId ?? null,
    gender: details.gender ?? null,
    originGameId: details.originGameId ?? null,
    originPokedexId: details.originPokedexId ?? null,
    originDexNational: details.originDexNational ?? false,
    otName: details.otName ?? null,
    otId: details.otId ?? null,
  };
}

export function templateDetails(template: AddTemplate, target: TemplateTarget): TemplateDetails {
  const { form, saveGame } = target;
  const choosesGender = form.gender === null && target.genderRate > 0 && target.genderRate < 8;
  const details: TemplateDetails = {
    ...(template.level !== null ? { level: template.level } : {}),
    ...(template.ballId !== null ? { ballId: template.ballId } : {}),
    ...(choosesGender && template.gender !== null ? { gender: template.gender } : {}),
  };
  const dexFor = (versionGroupId: number) =>
    originDexOptions(target.pokedexes, target.dexNumbers, versionGroupId, form.speciesId);

  if (saveGame) {
    const options = dexFor(saveGame.versionGroupId);
    const dex = options.find((option) => option.id === template.originPokedexId) ?? options[0];
    return { ...details, originGameId: saveGame.id, originPokedexId: dex?.id ?? null };
  }

  const game = target.games.find((candidate) => candidate.id === template.originGameId);
  const originOk =
    game !== undefined &&
    game.offeredAsOrigin &&
    canOriginateIn(form, game.versionGroupId, target.availability);
  const owner = {
    ...(template.otName !== null ? { otName: template.otName } : {}),
    ...(template.otId !== null ? { otId: template.otId } : {}),
  };
  if (!originOk) return { ...details, ...owner };
  const options = dexFor(game.versionGroupId);
  const dex = template.originDexNational
    ? undefined
    : (options.find((option) => option.id === template.originPokedexId) ?? options[0]);
  return {
    ...details,
    ...owner,
    originGameId: game.id,
    originPokedexId: dex?.id ?? null,
    originDexNational: dex === undefined,
  };
}
