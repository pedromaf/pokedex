export class RuleError extends Error {
  readonly hint: string | null;
  readonly code: string;

  constructor(message: string, hint: string | null = null, code = 'P0001') {
    super(message);
    this.name = 'RuleError';
    this.hint = hint;
    this.code = code;
  }
}

export function rule(message: string, hint: string | null = null, code = 'P0001'): never {
  throw new RuleError(message, hint, code);
}
