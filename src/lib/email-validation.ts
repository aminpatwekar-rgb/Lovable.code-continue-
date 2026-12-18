const MAX_EMAIL_LENGTH = 254;
// Disjoint character classes prevent backtracking while checking basic email syntax.
const LINEAR_EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export function isValidEmail(value: string): boolean {
  return value.length > 0 && value.length <= MAX_EMAIL_LENGTH && LINEAR_EMAIL_RE.test(value);
}
