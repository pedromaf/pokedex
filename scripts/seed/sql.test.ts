import { describe, expect, it } from 'vitest';

import { insertStatements, sqlLiteral } from './sql.ts';

describe('sqlLiteral', () => {
  it('renders each value type', () => {
    expect(sqlLiteral(null)).toBe('null');
    expect(sqlLiteral(true)).toBe('true');
    expect(sqlLiteral(42)).toBe('42');
    expect(sqlLiteral("Farfetch'd")).toBe("'Farfetch''d'");
  });

  it('rejects non-finite numbers', () => {
    expect(() => sqlLiteral(Number.NaN)).toThrow();
  });
});

describe('insertStatements', () => {
  it('batches rows into insert statements', () => {
    const sql = insertStatements('public.t', [{ id: 1 }, { id: 2 }, { id: 3 }], 2);
    expect(sql).toBe('insert into public.t (id) values\n  (1),\n  (2);\n\ninsert into public.t (id) values\n  (3);\n');
  });

  it('rejects rows with mismatched columns', () => {
    expect(() => insertStatements('public.t', [{ id: 1 }, { name: 'x' }])).toThrow();
  });
});
