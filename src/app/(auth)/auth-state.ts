// Initial state of the sign-up and sign-in forms (shared by the client forms and the tests).
import type { AuthFormState } from "./auth-handlers";

export type { AuthFormState };

export const INITIAL_AUTH_STATE: AuthFormState = { status: "idle", values: { email: "" } };

export type AuthAction = (previous: AuthFormState, form: FormData) => Promise<AuthFormState>;
