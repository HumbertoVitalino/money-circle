// Intent 261214: the theme of the device in jsdom, which has no matchMedia. `set` changes it while
// the page is open, as when the phone turns dark in the evening.
import { vi } from "vitest";

export function fakeDeviceTheme(dark = false) {
  const listeners = new Set<() => void>();
  const state = { dark };
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("dark") ? state.dark : !state.dark;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    listeners,
    set(next: boolean) {
      state.dark = next;
      for (const listener of listeners) listener();
    },
  };
}
