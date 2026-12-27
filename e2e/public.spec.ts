import { expect, test } from "@playwright/test";

test.describe("Публичные страницы", () => {
  test("главная показывает оффер, живой демо-срез и блоки возможностей", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Пульс сайта");
    await expect(page.getByText("Uptime + Core Web Vitals в одном пульсе")).toBeVisible();
    await expect(page.getByText("Демо-стенд · данные из базы")).toBeVisible();
    await expect(page.locator('a[href="/status/demo-shop"]').first()).toContainText("Демо-магазин");
    await expect(page.locator('a[href="/status/demo-api"]').first()).toContainText("Демо-API");
    await expect(page.locator("#features")).toContainText("Защита от SSRF");
    await expect(page.getByRole("link", { name: "Открыть статус-страницы" })).toBeVisible();
  });

  test("каталог /status показывает публичные мониторы и фильтруется по демо", async ({ page }) => {
    await page.goto("/status");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Статус-страницы сайтов");
    await expect(page.locator('a[href="/status/demo-shop"]').first()).toBeVisible();
    await expect(page.locator('a[href="/status/demo-blog"]').first()).toBeVisible();
    await expect(page.locator('a[href="/status/demo-api"]').first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Только демо/ })).toBeVisible();

    await page.goto("/status?filter=demo");
    await expect(page.locator('a[href="/status/demo-shop"]').first()).toBeVisible();
    await expect(page.locator('a[href="/status/demo-api"]').first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText("e2e-");
  });

  test("страница демо-магазина показывает аптайм, CWV и закрытый инцидент", async ({ page }) => {
    await page.goto("/status/demo-shop");

    await expect(page.getByRole("heading", { level: 1, name: "Демо-магазин" })).toBeVisible();
    await expect(page.getByText("Демо · синтетические данные")).toBeVisible();
    await expect(page.getByText("Демо-история")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Core Web Vitals" })).toBeVisible();
    await expect(page.getByText("Демо-замер")).toBeVisible();
    await expect(page.getByText("LCP", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Превышен таймаут 10000 мс").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Инциденты" })).toBeVisible();
  });

  test("демо-API на публичной странице показан недоступным с активным инцидентом", async ({ page }) => {
    await page.goto("/status/demo-api");

    await expect(page.getByRole("heading", { level: 1, name: "Демо-API" })).toBeVisible();
    await expect(page.getByText("Недоступен").first()).toBeVisible();
    await expect(page.getByText(/Идёт инцидент: Сайт ответил HTTP 503/)).toBeVisible();
    await expect(page.getByText("Замеры отключены в настройках монитора.")).toBeVisible();
    // Для API замеры CWV отключены, поэтому панели с метриками нет.
    await expect(page.getByRole("heading", { name: "Core Web Vitals" })).toHaveCount(0);
  });

  test("несуществующая статус-страница отдаёт 404", async ({ page }) => {
    const response = await page.goto("/status/definitely-missing-monitor");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
  });

  test("служебные файлы: robots, sitemap, health, OG и иконка", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain("Disallow: /app");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain("/status");
    expect(sitemapText).not.toContain("/app/");

    const health = await request.get("/api/health");
    expect(health.ok()).toBe(true);
    const healthJson = (await health.json()) as {
      status: string;
      service: string;
      database: string;
      capabilities: Record<string, boolean>;
    };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.service).toBe("pulse-monitor");
    expect(healthJson.database).toBe("up");
    expect(healthJson.capabilities).toHaveProperty("telegram");
    expect(healthJson.capabilities).toHaveProperty("pagespeed");
    expect(healthJson.capabilities).toHaveProperty("cron");

    const og = await request.get("/opengraph-image");
    expect(og.ok()).toBe(true);
    expect(og.headers()["content-type"]).toContain("image/png");

    const icon = await request.get("/icon");
    expect(icon.ok()).toBe(true);
    expect(icon.headers()["content-type"]).toContain("image/png");
  });

  test("cron-эндпоинты защищены секретом", async ({ request }) => {
    const secret = process.env.CRON_SECRET ?? "e2e-cron-secret";
    const denied = await request.get("/api/cron/check");
    expect(denied.status()).toBe(401);

    const allowed = await request.get("/api/cron/check", { headers: { authorization: `Bearer ${secret}` } });
    expect(allowed.ok()).toBe(true);
    const json = (await allowed.json()) as { ok: boolean; processed: number; up: number; failed: number };
    expect(json.ok).toBe(true);
    expect(typeof json.processed).toBe("number");
    expect(typeof json.up).toBe("number");
    expect(typeof json.failed).toBe("number");

    // Без PAGESPEED_API_KEY плановые замеры честно пропускаются, а не падают.
    const perf = await request.get("/api/cron/performance", { headers: { "x-cron-secret": secret } });
    expect(perf.ok()).toBe(true);
    const perfJson = (await perf.json()) as { ok: boolean; processed: number; skipped?: string };
    expect(perfJson.ok).toBe(true);
    expect(typeof perfJson.processed).toBe("number");

    const perfDenied = await request.get("/api/cron/performance", { headers: { "x-cron-secret": "wrong" } });
    expect(perfDenied.status()).toBe(401);
  });

  test("telegram webhook отклоняет запрос без корректного секрета", async ({ request }) => {
    const response = await request.post("/api/telegram/webhook", {
      headers: { "x-telegram-bot-api-secret-token": "wrong" },
      data: { update_id: 1, message: { text: "/start", chat: { id: 1 } } },
    });
    // Либо вебхук не настроен (503), либо секрет не совпал (401) — в обоих случаях запрос не обрабатывается.
    expect([401, 503]).toContain(response.status());
  });
});
