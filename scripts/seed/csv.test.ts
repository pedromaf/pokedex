import { describe, expect, it } from 'vitest';

import { parseCsv } from './csv.ts';

describe('parseCsv', () => {
  it('maps rows to header keys', () => {
    expect(parseCsv('id,name\n1,bulbasaur\n2,ivysaur\n')).toEqual([
      { id: '1', name: 'bulbasaur' },
      { id: '2', name: 'ivysaur' },
    ]);
  });

  it('handles quoted fields with commas and escaped quotes', () => {
    expect(parseCsv('id,name\n31,"Let’s Go, Pikachu!"\n1,"say ""hi"""')).toEqual([
      { id: '31', name: 'Let’s Go, Pikachu!' },
      { id: '1', name: 'say "hi"' },
    ]);
  });

  it('keeps empty fields and handles CRLF', () => {
    expect(parseCsv('a,b,c\r\n1,,3\r\n')).toEqual([{ a: '1', b: '', c: '3' }]);
  });
});
