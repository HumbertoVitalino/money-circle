// U7 (F4.1, BR21.20): the email typed on T1 reaches T2 through this tab's sessionStorage, never
// the URL (where it would land in logs and history). It is read once and removed.
export const RECOVERY_PATH = "/recuperar-senha";
const KEY = "orcabeto:recovery-email";

export function rememberRecoveryEmail(email: string): void {
  try {
    if (email.trim()) sessionStorage.setItem(KEY, email.trim());
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: T2 just opens empty.
  }
}

export function takeRecoveryEmail(): string {
  try {
    const value = sessionStorage.getItem(KEY) ?? "";
    sessionStorage.removeItem(KEY);
    return value;
  } catch {
    return "";
  }
}
