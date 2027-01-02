import { rule } from './errors';
import { type Sql } from './sql';

export async function checkTrainerIdOwner(
  sql: Sql,
  trainerId: string | null,
  trainerName: string | null,
  subject: 'trainer' | 'ot',
  skipPokemonId: string | null = null,
): Promise<void> {
  if (trainerId === null || trainerName === null) return;
  const name = trainerName.trim();
  const other = await sql.first<{ name: string }>(
    `SELECT name FROM (
       SELECT trim(trainer_name) AS name FROM saves WHERE trainer_id = ?
       UNION ALL
       SELECT trim(ot_name) FROM owned_pokemon WHERE ot_id = ? AND ot_name IS NOT NULL AND id IS NOT ?
     ) WHERE name <> ? LIMIT 1`,
    [trainerId, trainerId, skipPokemonId, name],
  );
  if (!other) return;
  const label = subject === 'trainer' ? 'trainer ID' : 'OT ID';
  rule(`The ${label} ${trainerId} already belongs to ${other.name}`, 'trainer_id_taken', '23514');
}
