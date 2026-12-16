import { type Browser, type BrowserContextOptions, devices, expect, test } from "@playwright/test";
import { consentStorageState } from "../support/consent-state";
import { expectNoViolations } from "../support/month-income";
import {
  confirmedAccount,
  resetAuthAttempts,
  SIGNED_IN_LANDING,
  signIn,
} from "../support/organizers";

// Intent 261211: the landing page at "/" (FR1 to FR4, NFR1, NFR2). The default context has the
// cookie notice already accepted (playwright.config.ts); the runs "with the notice open" start
// from a context without it.
const NO_CONSENT = { cookies: [], origins: [] };
const DESKTOP = { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } };

test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function contextFor(
  browser: Browser,
  baseURL: string,
  options: BrowserContextOptions & { noticeOpen: boolean },
) {
  const { noticeOpen, ...rest } = options;
  return browser.newContext({
    ...rest,
    storageState: noticeOpen ? NO_CONSENT : consentStorageState(baseURL),
  });
}

test("o visitante recebe a página em /, sem redirecionamento, e os botões levam ao cadastro e à entrada (FR1.1, FR1.3)", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  expect(response?.request().redirectedFrom()).toBeNull();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("landing-page")).toBeVisible();
  // Intent 261214 (FR5.2): the broad message.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Seu dinheiro em ordem. Sozinho ou junto.",
  );
  // FR5.6: the label with its spaces, on the phone in the opening.
  await expect(page.getByTestId("landing-signup")).toHaveText("Criar conta grátis");

  await page.getByTestId("landing-signup").click();
  await expect(page).toHaveURL(/\/criar-conta$/);
  await page.goto("/");
  await page.getByTestId("landing-signin").click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/");
  // Intent 261214 (FR4.1): the links of the header are for wider screens; on the phone it is the
  // signature and the theme button.
  await expect(page.getByTestId("landing-header-signin")).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByTestId("landing-header-signup")).toHaveText("Criar conta grátis");
  await expect(page.getByTestId("landing-header-signup")).toHaveAttribute("href", "/criar-conta");
  await page.getByTestId("landing-header-signin").click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/");
  await page.getByTestId("landing-signup-bottom").click();
  await expect(page).toHaveURL(/\/criar-conta$/);
});

test("o simulador da abertura faz a conta da Divisão no navegador, em centavos (FR2.1)", async ({
  page,
}) => {
  await page.goto("/");
  const simulator = page.getByTestId("landing-simulator");
  await expect(simulator.getByTestId("simulator-share-higher")).toHaveText(/^R\$\s1\.181,82$/);
  await expect(simulator.getByTestId("simulator-share-lower")).toHaveText(/^R\$\s818,18$/);
  await expect(simulator.getByTestId("simulator-half-lower")).toHaveText(/^R\$\s1\.000,00$/);
  await expect(simulator.getByTestId("simulator-proportion-higher")).toHaveText("59,1% da conta");

  // Typed by the person: the parts change at once and add up to the bill, to the cent.
  await simulator.getByLabel("Renda de quem ganha menos").fill("3000");
  await simulator.getByLabel("Conta do mês").fill("1234,57");
  await expect(simulator.getByTestId("simulator-input-lower")).toHaveValue("3.000");
  await expect(simulator.getByTestId("simulator-share-higher")).toHaveText(/^R\$\s844,71$/);
  await expect(simulator.getByTestId("simulator-share-lower")).toHaveText(/^R\$\s389,86$/);
  await expect(simulator.getByTestId("simulator-proportion-lower")).toHaveText("31,6% da conta");

  // An empty field asks for it instead of showing a wrong split.
  await simulator.getByLabel("Conta do mês").fill("");
  await expect(simulator.getByTestId("simulator-message")).toHaveText("Falta a conta do mês.");
  await expect(simulator.getByTestId("simulator-result")).toHaveAttribute("aria-live", "polite");
});

test("quem entrou e abre / vai para o Painel (FR1.2)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account, SIGNED_IN_LANDING);
  await page.goto("/");
  await expect(page).toHaveURL(SIGNED_IN_LANDING);
  await expect(page.getByTestId("landing-page")).toHaveCount(0);
});

test("nenhum pedido sai da própria origem ao abrir / (NFR1)", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto("/");
  // The simulator computes in the page and sends nothing.
  await page.getByTestId("simulator-input-bill").fill("1500");
  await expect(page.getByTestId("simulator-share-higher")).toHaveText(/^R\$\s886,37$/);
  // Every lazy screenshot of the page loads, with its description (intent 261214, FR5.3).
  for (const screen of ["registro-rapido", "divisao", "fatura", "painel"]) {
    const image = page.getByTestId(`landing-screen-${screen}`);
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty("complete", true);
    expect(
      await image.evaluate((element: HTMLImageElement) => element.naturalWidth),
    ).toBeGreaterThan(0);
    await expect(image).toHaveAttribute("alt", /^Tela .{20,}/);
  }
  await page.getByTestId("landing-footer-terms").scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  expect(requested.length).toBeGreaterThan(0);
  const foreign = requested.filter((url) => !url.startsWith(origin) && !url.startsWith("data:"));
  expect(foreign).toEqual([]);
});

test("o axe não encontra violação em /, nos temas claro e escuro, com a faixa aberta e fechada, no celular e no computador (NFR2, FR3.2)", async ({
  browser,
  baseURL,
}) => {
  for (const colorScheme of ["light", "dark"] as const) {
    for (const [device, options] of [
      ["Pixel 7", devices["Pixel 7"]],
      ["1280 px", DESKTOP],
    ] as const) {
      for (const noticeOpen of [true, false]) {
        const context = await contextFor(browser, baseURL!, {
          ...options,
          colorScheme,
          noticeOpen,
        });
        const page = await context.newPage();
        await page.goto("/");
        await expect(page.getByTestId("cookie-notice")).toHaveCount(noticeOpen ? 1 : 0);
        await expectNoViolations(
          page,
          `/ ${colorScheme} ${device} faixa ${noticeOpen ? "aberta" : "fechada"}`,
        );
        await context.close();
      }
    }
  }
});

test("não há rolagem horizontal em 360, 1280 e 1920 px, e as colunas seguem a largura (FR3.1; intent 261214, FR5.4, NFR7)", async ({
  browser,
  baseURL,
}) => {
  for (const [width, options] of [
    [360, devices["Pixel 7"]],
    [1280, DESKTOP],
    [1920, DESKTOP],
  ] as const) {
    const context = await contextFor(browser, baseURL!, {
      ...options,
      viewport: { width, height: 900 },
      noticeOpen: true,
    });
    const page = await context.newPage();
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${width} px`).toBeLessThanOrEqual(0);
    const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    const mascot = (await page.getByTestId("landing-hero-mascot").boundingBox())!;
    const bandText = (await page.getByTestId("landing-split-text").boundingBox())!;
    const simulator = (await page.getByTestId("landing-simulator").boundingBox())!;
    if (width >= 1280) {
      // Two columns: the kitten on the right of the title, on about 40% of the width, and the
      // band's text beside the simulator.
      expect(mascot.x, `${width} px`).toBeGreaterThan(title.x + title.width - 1);
      expect(mascot.y).toBeLessThan(title.y + title.height);
      expect(mascot.width / Math.min(width, 1200)).toBeGreaterThan(0.3);
      expect(simulator.x).toBeGreaterThan(bandText.x + bandText.width - 1);
      expect(simulator.y).toBeLessThan(bandText.y + bandText.height);
      // The three features side by side.
      const columns = await Promise.all(
        ["registro-rapido", "divisao-pela-renda", "cartoes-compartilhados"].map(
          async (id) => (await page.getByTestId(`landing-feature-${id}`).boundingBox())!,
        ),
      );
      expect(columns[1]!.x).toBeGreaterThan(columns[0]!.x + columns[0]!.width - 1);
      expect(columns[2]!.x).toBeGreaterThan(columns[1]!.x + columns[1]!.width - 1);
      expect(Math.abs(columns[2]!.y - columns[0]!.y)).toBeLessThan(2);
    } else {
      // One column: the kitten below the title, the simulator below the band's text.
      expect(mascot.y, `${width} px`).toBeGreaterThan(title.y + title.height - 1);
      expect(simulator.y).toBeGreaterThan(bandText.y + bandText.height - 1);
      expect(simulator.width).toBeLessThanOrEqual(width);
    }
    await context.close();
  }
});

test("com 'reduzir movimento' a gatinha fica parada, e sem ele o rabo mexe (intent 261214, FR9.1, NFR4)", async ({
  browser,
  baseURL,
}) => {
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    const context = await contextFor(browser, baseURL!, {
      ...devices["Pixel 7"],
      reducedMotion,
      noticeOpen: false,
    });
    const page = await context.newPage();
    await page.goto("/");
    const mascot = page.getByTestId("landing-hero-mascot").getByTestId("brand-mascot");
    await expect(mascot).toHaveAttribute("data-pose", "lying");
    const animations = await mascot.evaluate((svg) =>
      [...svg.querySelectorAll(".mascot-tail, .mascot-blink")].map(
        (part) => getComputedStyle(part).animationName,
      ),
    );
    expect(animations.length, reducedMotion).toBeGreaterThan(1);
    if (reducedMotion === "reduce") expect(animations.every((name) => name === "none")).toBe(true);
    else expect(animations).toContain("mascot-tail");
    await context.close();
  }
});

test("título, descrição, imagem de compartilhamento e favicon (FR4.1 a FR4.3)", async ({
  page,
  request,
}) => {
  await page.goto("/");
  // Intent 261214 (FR5.2): the broad message, with the split by income in the description.
  await expect(page).toHaveTitle("Orçabeto · Seu dinheiro em ordem. Sozinho ou junto.");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /dividam as contas pela renda de cada um/,
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Orçabeto · Seu dinheiro em ordem. Sozinho ou junto.",
  );
  await expect(page.locator('meta[property="og:image:alt"]').first()).toHaveAttribute(
    "content",
    /^Orçabeto, com a gatinha da marca deitada: seu dinheiro em ordem, sozinho ou junto/,
  );
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(ogImage).toMatch(/^https?:\/\/.+\/opengraph-image/);
  const image = await request.get(new URL(ogImage!).pathname + new URL(ogImage!).search);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
  // Intent 261214 (FR11.1): 1200 x 630, cream, with something drawn where the kitten lies.
  const share = await page.evaluate(
    async (address) => {
      const picture = new Image();
      picture.src = address;
      await picture.decode();
      const canvas = document.createElement("canvas");
      canvas.width = picture.naturalWidth;
      canvas.height = picture.naturalHeight;
      const pixels = canvas.getContext("2d")!;
      pixels.drawImage(picture, 0, 0);
      const colorsIn = (x: number, y: number, width: number, height: number) => {
        const { data } = pixels.getImageData(x, y, width, height);
        const colors = new Set<string>();
        for (let i = 0; i < data.length; i += 4) colors.add([...data.slice(i, i + 3)].join(","));
        return colors;
      };
      return {
        size: [picture.naturalWidth, picture.naturalHeight],
        corner: [...colorsIn(0, 0, 8, 8)],
        caramel: colorsIn(750, 60, 380, 230).has("231,160,100"),
      };
    },
    new URL(ogImage!).pathname + new URL(ogImage!).search,
  );
  expect(share).toEqual({ size: [1200, 630], corner: ["251,245,236"], caramel: true });

  // Intent 261214 (FR3.1): the icon of the home screen and the one for who does not read SVG.
  for (const [selector, size] of [
    ['link[rel="apple-touch-icon"]', "180x180"],
    ['link[rel="icon"][type="image/png"]', "512x512"],
  ] as const) {
    const link = page.locator(selector);
    await expect(link).toHaveAttribute("sizes", size);
    const png = await request.get((await link.getAttribute("href"))!);
    expect(png.headers()["content-type"]).toContain("image/png");
  }

  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(icon).toBeTruthy();
  const favicon = await request.get(icon!);
  expect(favicon.status()).toBe(200);
  expect(favicon.headers()["content-type"]).toContain("image/svg+xml");
  // FR4.2: on every page, not only on the landing page.
  await page.goto("/entrar");
  await expect(page.locator('link[rel="icon"]')).not.toHaveCount(0);
});

test("robots.txt bloqueia tudo fora da produção e sitemap.xml lista as cinco páginas (FR4.4)", async ({
  request,
  baseURL,
}) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const text = await robots.text();
  expect(text).toMatch(/User-Agent: \*/i);
  expect(text).toMatch(/Disallow: \/\s*$/m);
  expect(text).not.toMatch(/^Allow:/m);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  const origin = new URL(baseURL!).origin;
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  expect(locs).toEqual([
    `${origin}/`,
    `${origin}/entrar`,
    `${origin}/criar-conta`,
    `${origin}/termos-de-uso`,
    `${origin}/politica-de-privacidade`,
  ]);
});

test("a página diz grátis durante o lançamento e os dados financeiros guardados no Brasil (intent 261213, FR5.1, FR5.2)", async ({
  page,
}) => {
  await page.goto("/");
  // Intent 261214 (FR5.5): the two guarantees under the opening's actions, and the sentence of
  // intent 261213 next to the last call to action.
  await expect(page.getByTestId("landing-guarantees").getByRole("listitem")).toHaveText([
    "Grátis durante o lançamento",
    "Dados guardados no Brasil",
  ]);
  await expect(page.getByTestId("landing-microcopy")).toHaveText(
    "Grátis durante o lançamento. Sem cartão de crédito.",
  );
  await expect(page.getByTestId("landing-privacy")).toContainText(
    "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo.",
  );
  await page.getByTestId("landing-faq-custo-question").click();
  await expect(page.getByTestId("landing-faq-custo-answer")).toContainText(
    "Se um dia houver um plano pago, você fica sabendo antes, e nada muda sem o seu aceite.",
  );
  await page.getByTestId("landing-faq-seguranca-question").click();
  await expect(page.getByTestId("landing-faq-seguranca-answer")).toContainText(
    "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo.",
  );
  for (const selector of [
    'meta[name="description"]',
    'meta[property="og:description"]',
    'meta[property="og:image:alt"]',
  ]) {
    await expect(page.locator(selector).first(), selector).toHaveAttribute(
      "content",
      /Grátis durante o lançamento.*dados financeiros guardados no Brasil/,
    );
  }
});

test("o Perfil tem o link Enviar sugestão ou relatar problema, por email (intent 261213, FR6)", async ({
  page,
}) => {
  const account = await confirmedAccount("Dora");
  await signIn(page, account, SIGNED_IN_LANDING);
  await page.goto("/perfil");
  const link = page.getByTestId("profile-feedback");
  await expect(link).toHaveText("Enviar sugestão ou relatar problema");
  await expect(link).toHaveAttribute(
    "href",
    "mailto:contato@orcabeto.com.br?subject=Sugest%C3%A3o%20ou%20problema%20no%20Or%C3%A7abeto",
  );
  await expectNoViolations(page, "/perfil com o link de sugestão");
});
