export const STRANGE_BALL_SLUG = 'lastrange-ball';
export const DEFAULT_BALL_SLUG = 'poke-ball';

export function defaultBallId(balls: readonly { id: number; slug: string }[]): number | null {
  return balls.find((ball) => ball.slug === DEFAULT_BALL_SLUG)?.id ?? null;
}

export function ballLabelIsHisuian(ball: { slug: string; isHisuian: boolean }): boolean {
  return ball.isHisuian && ball.slug !== STRANGE_BALL_SLUG;
}

export type GameBallRules = {
  gameBalls: ReadonlyMap<number, ReadonlySet<number>>;
  substituteBalls: ReadonlyMap<number, number>;
};

export function ballsForGame<T extends { id: number }>(
  balls: readonly T[],
  rules: GameBallRules,
  versionGroupId: number | null,
  keepId: number | null = null,
): T[] {
  const allowed = versionGroupId === null ? undefined : rules.gameBalls.get(versionGroupId);
  if (!allowed) return [...balls];
  return balls.filter((ball) => allowed.has(ball.id) || ball.id === keepId);
}

export function displayedBallId(
  ballId: number | null,
  rules: GameBallRules,
  versionGroupId: number | null,
): number | null {
  if (ballId === null || versionGroupId === null) return ballId;
  const allowed = rules.gameBalls.get(versionGroupId);
  if (!allowed || allowed.has(ballId)) return ballId;
  return rules.substituteBalls.get(versionGroupId) ?? ballId;
}
