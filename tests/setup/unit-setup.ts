import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Component tests run in jsdom; unmount whatever a test rendered so tests stay independent.
afterEach(async () => {
  if (typeof document !== "undefined") {
    const { cleanup } = await import("@testing-library/react");
    cleanup();
  }
});
