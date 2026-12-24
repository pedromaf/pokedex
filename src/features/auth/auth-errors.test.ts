import { describe, expect, it } from 'vitest';

import { authErrorMessageKey } from './auth-errors';

describe('authErrorMessageKey', () => {
  it('maps known Supabase error codes', () => {
    expect(authErrorMessageKey('invalid_credentials')).toBe('auth.errors.invalidCredentials');
    expect(authErrorMessageKey('email_exists')).toBe('auth.errors.userAlreadyExists');
  });

  it('falls back to a generic message', () => {
    expect(authErrorMessageKey('unexpected_failure')).toBe('auth.errors.generic');
    expect(authErrorMessageKey(undefined)).toBe('auth.errors.generic');
  });
});
