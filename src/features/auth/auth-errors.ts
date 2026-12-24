import { type ParseKeys } from 'i18next';

const messages: Record<string, ParseKeys> = {
  invalid_credentials: 'auth.errors.invalidCredentials',
  user_already_exists: 'auth.errors.userAlreadyExists',
  email_exists: 'auth.errors.userAlreadyExists',
  weak_password: 'auth.errors.weakPassword',
  validation_failed: 'auth.errors.invalidEmail',
  email_address_invalid: 'auth.errors.invalidEmail',
  email_not_confirmed: 'auth.errors.emailNotConfirmed',
  over_request_rate_limit: 'auth.errors.rateLimited',
  over_email_send_rate_limit: 'auth.errors.rateLimited',
};

export function authErrorMessageKey(code: string | undefined): ParseKeys {
  return (code && messages[code]) || 'auth.errors.generic';
}
