import type { Connection } from '../../domain/transfer';
import type { BoxRenames, SessionMove } from '../../domain/transfer-session';
import type { TransferSession } from '../backend/api';
import { toMoves, toRenames } from '../backend/parse';
import { type LocalContext } from './context';
import { RuleError, rule } from './errors';
import { gameInfo } from './games';
import { readPokemonRows } from './pokemon-rules';
import { placeholders, type Sql } from './sql';
import { placePokemon } from './storage';

type SessionRow = { save_id: string; storage_id: string; moves: string; renames: string; revision: number };

const HOME_PLATFORMS = new Set(['switch', 'mobile']);

function toSession(row: SessionRow): TransferSession {
  return {
    saveId: row.save_id,
    storageId: row.storage_id,
    moves: toMoves(JSON.parse(row.moves)),
    renames: toRenames(JSON.parse(row.renames)),
    revision: row.revision,
  };
}

async function readSession(sql: Sql): Promise<SessionRow | null> {
  return sql.first<SessionRow>('SELECT save_id, storage_id, moves, renames, revision FROM transfer_sessions');
}

export async function currentSession(context: LocalContext): Promise<TransferSession | null> {
  const row = await readSession(context.db);
  return row ? toSession(row) : null;
}

export function startSession(
  context: LocalContext,
  saveId: string,
  kind: Connection,
): Promise<TransferSession> {
  return context.db.transaction(async (tx) => {
    if (await readSession(tx)) rule('A transfer session is already open', 'session_active');
    const save = await tx.first<{ game_id: number }>('SELECT game_id FROM saves WHERE id = ?', [saveId]);
    if (!save) rule(`Save ${saveId} not found`, null, 'P0002');
    const game = await gameInfo(tx, save.game_id);
    if ((kind === 'home') !== HOME_PLATFORMS.has(game.platform)) {
      rule('This game does not connect to that storage', 'wrong_connection');
    }
    const storage = await tx.first<{ id: string }>(
      'SELECT id FROM storages WHERE kind = ? AND save_id IS NULL',
      [kind],
    );
    if (!storage) rule(`Storage ${kind} not found`, null, 'P0002');
    const now = context.now();
    await tx.run(
      `INSERT INTO transfer_sessions (id, save_id, storage_id, created_at, updated_at) VALUES (1, ?, ?, ?, ?)`,
      [saveId, storage.id, now, now],
    );
    const created = await readSession(tx);
    if (!created) rule('A transfer session is already open', 'session_active');
    return toSession(created);
  });
}

export function updateSession(
  context: LocalContext,
  moves: SessionMove[],
  renames: BoxRenames,
  revision: number,
): Promise<void> {
  return context.db.transaction(async (tx) => {
    const session = await readSession(tx);
    if (!session) rule('No transfer session is open', 'no_session', 'P0002');
    if (session.revision !== revision) rule('The transfer session changed elsewhere', 'session_stale');
    await tx.run('UPDATE transfer_sessions SET moves = ?, renames = ?, revision = ?, updated_at = ?', [
      JSON.stringify(moves),
      JSON.stringify(renames),
      revision + 1,
      context.now(),
    ]);
  });
}

async function sessionBoxes(sql: Sql, session: SessionRow): Promise<Set<string>> {
  const rows = await sql.all<{ id: string }>(
    `SELECT b.id FROM boxes b JOIN storages s ON s.id = b.storage_id WHERE s.id = ? OR s.save_id = ?`,
    [session.storage_id, session.save_id],
  );
  return new Set(rows.map((row) => row.id));
}

export function commitSession(context: LocalContext, revision: number): Promise<void> {
  return context.db.transaction(async (tx) => {
    const session = await readSession(tx);
    if (!session) rule('No transfer session is open', 'no_session', 'P0002');
    if (session.revision !== revision) rule('The transfer session changed elsewhere', 'session_stale');

    const rawMoves: unknown = JSON.parse(session.moves);
    const moves = toMoves(rawMoves);
    const renames = toRenames(JSON.parse(session.renames));
    const boxes = await sessionBoxes(tx, session);
    const allBoxes = new Set((await tx.all<{ id: string }>('SELECT id FROM boxes')).map((box) => box.id));
    if (
      (Array.isArray(rawMoves) && rawMoves.length !== moves.length) ||
      moves.some((move) => !boxes.has(move.to.box) || !boxes.has(move.from.box)) ||
      Object.keys(renames).some((boxId) => allBoxes.has(boxId) && !boxes.has(boxId))
    ) {
      rule('The session moves Pokémon outside its storages', 'session_invalid', '22023');
    }

    const rows = await readPokemonRows(
      tx,
      moves.map((move) => move.id),
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    const matched = moves.filter((move) => {
      const row = byId.get(move.id);
      return row?.box_id === move.from.box && row.slot_index === move.from.slot;
    });
    const movingIds = new Set(moves.map((move) => move.id));
    const blocked =
      moves.length > 0 &&
      (
        await tx.all<{ id: string; box_id: string; slot_index: number }>(
          `SELECT id, box_id, slot_index FROM owned_pokemon WHERE box_id IN (${placeholders(boxes.size)})`,
          [...boxes],
        )
      ).some(
        (row) =>
          !movingIds.has(row.id) &&
          moves.some((move) => move.to.box === row.box_id && move.to.slot === row.slot_index),
      );
    if (matched.length !== moves.length || blocked) {
      rule('The boxes changed since the session started', 'session_conflict');
    }

    for (const [boxId, name] of Object.entries(renames)) {
      const trimmed = name?.trim() ?? '';
      await tx.run('UPDATE boxes SET name = ? WHERE id = ?', [trimmed === '' ? null : trimmed, boxId]);
    }
    if (moves.length > 0) {
      try {
        await placePokemon(
          tx,
          context,
          moves.map((move) => ({ id: move.id, box: move.to.box, slot: move.to.slot })),
          { bypassLocks: true },
        );
      } catch (error) {
        if (error instanceof RuleError && error.hint === 'slot_occupied') {
          rule('The session puts two Pokémon in one slot', 'session_conflict');
        }
        throw error;
      }
    }
    await tx.run('DELETE FROM transfer_sessions');
  });
}

export async function cancelSession(context: LocalContext): Promise<void> {
  await context.db.run('DELETE FROM transfer_sessions');
}
