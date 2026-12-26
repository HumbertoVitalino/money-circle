import { describe, expect, it } from "vitest";
import { dynamic, GET } from "./route";

// Intent 261214, U5 (FR10.1, NFR5): the logo of the emails, drawn by next/og from the one source of
// the drawing. The size is read from the PNG header, never compared pixel by pixel; the end-to-end
// test (e2e/u5-emails/email-logo.spec.ts) checks the same address served by the built site.
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(bytes.subarray(12, 16).toString("latin1")).toBe("IHDR");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("GET /email/logo.png", () => {
  it("draws a PNG of 360 x 96, twice the size the emails show", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(pngSize(Buffer.from(await response.arrayBuffer()))).toEqual({ width: 360, height: 96 });
  });

  it("is generated at build time and cached for a long time, without `immutable`", async () => {
    expect(dynamic).toBe("force-static");
    const cache = (await GET()).headers.get("cache-control") ?? "";
    expect(cache).toContain("public");
    expect(cache).toMatch(/max-age=\d{7,}/);
    expect(cache).not.toContain("immutable");
  });
});
