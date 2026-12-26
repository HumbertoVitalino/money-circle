// Account domain: sign-up and sign-in field rules (BR1.1–BR1.3). Pure TypeScript, also used
// by the forms in the browser for validation when leaving a field.

export type RegistrationField = "email" | "password" | "displayName";

export interface FieldProblem {
  field: RegistrationField;
  reason: string;
}

export const DISPLAY_NAME_MAX = 60;
export const PASSWORD_MIN = 8;
const EMAIL_MAX = 254;

// "@" with text before it and a domain with a dot after it (BR1.1).
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** BR1.1 */
export function validateEmail(email: string): FieldProblem | null {
  const value = normalizeEmail(email);
  if (value.length === 0 || value.length > EMAIL_MAX || !EMAIL.test(value)) {
    return { field: "email", reason: "email.invalid" };
  }
  return null;
}

/** BR1.2: at least 8 characters, with at least one letter and one number. */
export function validatePassword(password: string): FieldProblem | null {
  if (password.length < PASSWORD_MIN || !/\p{L}/u.test(password) || !/\p{N}/u.test(password)) {
    return { field: "password", reason: "password.weak" };
  }
  return null;
}

/** BR1.3: trimmed at both ends; 1 to 60 visible characters. */
export function normalizeDisplayName(name: string): string {
  return name.trim();
}

export function validateDisplayName(name: string): FieldProblem | null {
  const value = normalizeDisplayName(name);
  if (value.length === 0) return { field: "displayName", reason: "displayName.required" };
  if ([...value].length > DISPLAY_NAME_MAX)
    return { field: "displayName", reason: "displayName.tooLong" };
  return null;
}

export interface Registration {
  email: string;
  password: string;
  displayName: string;
}

/** All problems of a sign-up form, in field order. */
export function validateRegistration(input: Registration): FieldProblem[] {
  return [
    validateEmail(input.email),
    validatePassword(input.password),
    validateDisplayName(input.displayName),
  ].filter((problem): problem is FieldProblem => problem !== null);
}

/**
 * Display name for the profile at activation. It was validated at sign-up; if the stored value
 * is missing or invalid, the local part of the email is used so the activation never blocks.
 */
export function displayNameForActivation(
  storedName: string | null | undefined,
  email: string,
): string {
  const candidate = normalizeDisplayName(storedName ?? "");
  if (validateDisplayName(candidate) === null) return candidate;
  const fallback = normalizeDisplayName(normalizeEmail(email).split("@")[0] ?? "");
  const chars = [...fallback].slice(0, DISPLAY_NAME_MAX).join("").trim();
  return chars.length > 0 ? chars : "Você";
}
