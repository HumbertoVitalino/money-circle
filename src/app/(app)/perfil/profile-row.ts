// A row of the list of the Perfil (intent 261214, U4): the whole width answers, 56 px tall. It lives
// outside the client modules because the screen, drawn on the server, uses it too: a plain value
// imported from a "use client" file reaches the server as a reference, not as the string.
export const PROFILE_ROW =
  "flex min-h-14 w-full items-center justify-between gap-3 text-left type-body text-foreground underline-offset-4 hover:underline";
