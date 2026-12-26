import { expect, test } from "@playwright/test";

// Intent 261214, U5 (FR10.1, NFR5): the logo of the emails is a PNG served by the site itself,
// without a session (a mail client never has one), at 2x: 360x96, shown at 180x48. The size is read
// from the PNG header (the IHDR chunk), never by comparing pixels.
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngSize(bytes: Buffer): { width: number; height: number } {
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString("latin1")).toBe("IHDR");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test("o logotipo dos emails responde sem sessão, em PNG de 360 × 96 (FR10.1)", async ({
  request,
}) => {
  const response = await request.get("/email/logo.png", { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  expect(response.headers()["cache-control"]).toContain("max-age=");
  expect(pngSize(await response.body())).toEqual({ width: 360, height: 96 });
});

test("o logotipo não depende do cookie de sessão nem do tema (NFR5)", async ({ browser }) => {
  // A clean context, as a mail client: no consent, no theme, no session.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const response = await context.request.get("/email/logo.png", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(pngSize(await response.body())).toEqual({ width: 360, height: 96 });
  } finally {
    await context.close();
  }
});
