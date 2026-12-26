import { type SqlRow } from './sql.ts';

export type BallGamesConfig = {
  sets: Record<string, string[]>;
  versionGroups: Record<string, { balls: string; substitute?: string }>;
};

export type BallGames = {
  gameBalls: SqlRow[];
  substitutes: { versionGroupId: number; ballId: number }[];
};

export function buildBallGames(config: BallGamesConfig, versionGroups: SqlRow[], balls: SqlRow[]): BallGames {
  const ballIds = new Map(balls.map((ball) => [String(ball.slug), Number(ball.id)]));
  const groupIds = new Map(versionGroups.map((group) => [String(group.slug), Number(group.id)]));
  const ballId = (slug: string) => {
    const id = ballIds.get(slug);
    if (id === undefined) throw new Error(`Unknown ball ${slug}`);
    return id;
  };

  const gameBalls: SqlRow[] = [];
  const substitutes: BallGames['substitutes'] = [];
  for (const [groupSlug, rule] of Object.entries(config.versionGroups)) {
    const versionGroupId = groupIds.get(groupSlug);
    if (versionGroupId === undefined) throw new Error(`Unknown version group ${groupSlug}`);
    const set = config.sets[rule.balls];
    if (!set) throw new Error(`Unknown ball set ${rule.balls}`);
    for (const slug of new Set(set))
      gameBalls.push({ version_group_id: versionGroupId, ball_id: ballId(slug) });
    if (rule.substitute) substitutes.push({ versionGroupId, ballId: ballId(rule.substitute) });
  }
  return { gameBalls, substitutes };
}
