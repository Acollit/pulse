import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { createMonitor, registerAccount, uniqueAccount } from "./helpers";

const HEALTH_URL = "http://127.0.0.1:3000/api/health";
const DEAD_URL = "http://127.0.0.1:9/";

async function checkNow(page: Page) {
  await page.getByRole("button", { name: "Проверить сейчас" }).click();
}

test.describe("Мониторинг из кабинета", () => {
  test("монитор доступного сайта: ручная проверка, публичная статус-страница, пауза и удаление", async ({
    page,
    context,
  }) => {
    const account = uniqueAccount("health");
    const monitorName = `E2E Health ${Date.now()}`;
    await registerAccount(page, account);

    await createMonitor(page, {
      name: monitorName,
      url: HEALTH_URL,
      intervalMin: 5,
      failureThreshold: 2,
      isPublic: true,
      perfEnabled: false,
    });

    await expect(page.getByRole("heading", { level: 2, name: monitorName })).toBeVisible();
    await expect(page.getByText("Ожидает").first()).toBeVisible();
    // CWV отключены — кнопки замера нет.
    await expect(page.getByRole("button", { name: "Измерить Core Web Vitals" })).toHaveCount(0);

    await checkNow(page);
    await expect(page.getByText(/Проверка успешна: HTTP 200/)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Статус — «Работает»/)).toBeVisible();
    await expect(page.getByText("Работает").first()).toBeVisible();

    // Публичная страница доступна гостю и показывает тот же отчёт.
    const publicLink = page.locator('a[href^="/status/"]').first();
    await expect(publicLink).toBeVisible();
    const publicHref = await publicLink.getAttribute("href");
    expect(publicHref).toMatch(/^\/status\/e2e-health-\d+$/);

    const guest = await context.browser()!.newContext();
    const guestPage = await guest.newPage();
    try {
      const response = await guestPage.goto(publicHref!);
      expect(response?.status()).toBe(200);
      await expect(guestPage.getByRole("heading", { level: 1, name: monitorName })).toBeVisible();
      await expect(guestPage.getByText("Работает").first()).toBeVisible();
      await expect(guestPage.getByText("Доступность за 60 дней")).toBeVisible();
      await expect(guestPage.getByRole("button", { name: "Проверить сейчас" })).toHaveCount(0);
    } finally {
      await guest.close();
    }

    // Пауза останавливает ручные проверки, возобновление возвращает кнопку.
    await page.getByRole("button", { name: "Поставить на паузу" }).click();
    await expect(page.getByText(/Монитор поставлен на паузу/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Проверить сейчас" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Возобновить" })).toBeVisible();

    await page.getByRole("button", { name: "Возобновить" }).click();
    await expect(page.getByText(/Монитор возобновлён/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Проверить сейчас" })).toBeEnabled();

    // Удаление с подтверждением возвращает в кабинет с пустым списком.
    await page.getByRole("button", { name: "Удалить", exact: true }).click();
    await expect(page.getByText("Удалить монитор и всю его историю?")).toBeVisible();
    await page.getByRole("button", { name: "Да, удалить" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Пока ни одного монитора" })).toBeVisible();

    // После удаления публичная страница отдаёт 404.
    expect(await statusForGuest(context, publicHref!)).toBe(404);
  });

  test("сбой и восстановление: порог 1 открывает инцидент, успешная проверка закрывает его", async ({ page }) => {
    const account = uniqueAccount("incident");
    const monitorName = `E2E Incident ${Date.now()}`;
    await registerAccount(page, account);

    const id = await createMonitor(page, {
      name: monitorName,
      url: DEAD_URL,
      intervalMin: 15,
      failureThreshold: 1,
      isPublic: false,
      perfEnabled: false,
    });

    // Монитор скрыт из публичного каталога.
    await expect(page.getByText(/Статус-страница скрыта/)).toBeVisible();

    await checkNow(page);
    const failureNotice = page.getByRole("alert").filter({ hasText: /Проверка не прошла/ });
    await expect(failureNotice).toBeVisible({ timeout: 30_000 });
    await expect(failureNotice).toContainText("создан инцидент");
    await expect(page.getByText(/Идёт инцидент:/)).toBeVisible();

    // Инцидент виден в общем журнале как активный.
    await page.goto("/app/incidents");
    await expect(page.getByRole("heading", { name: "Инциденты", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Активные инциденты" })).toBeVisible();
    const activeItem = page.locator("ol li").filter({ hasText: monitorName });
    await expect(activeItem).toHaveCount(1);
    await expect(activeItem).toContainText("идёт сейчас");
    await expect(activeItem).not.toContainText("демо");

    // Исправляем URL на рабочий и запускаем проверку — инцидент закрывается.
    await page.goto(`/app/monitors/${id}/edit`);
    await expect(page.getByRole("heading", { name: `Редактирование: ${monitorName}` })).toBeVisible();
    await page.getByLabel("URL для проверки").fill(HEALTH_URL);
    await page.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect(page).toHaveURL(new RegExp(`/app/monitors/${id}$`));

    await checkNow(page);
    await expect(page.getByText(/Проверка успешна: HTTP 200/)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Идёт инцидент:/)).toHaveCount(0);
    await expect(page.getByText("Работает").first()).toBeVisible();

    await page.goto("/app/incidents");
    await expect(page.getByRole("heading", { name: "Активные инциденты" })).toHaveCount(0);
    const resolvedItem = page.locator("ol li").filter({ hasText: monitorName });
    await expect(resolvedItem).toHaveCount(1);
    await expect(resolvedItem).toContainText("восстановлен");
    await expect(resolvedItem).toContainText("Сеть / DNS / TLS");
  });

  test("форма монитора показывает ошибки клиентской валидации до отправки", async ({ page }) => {
    const account = uniqueAccount("validation");
    await registerAccount(page, account);
    await page.goto("/app/monitors/new");

    await page.getByLabel("Название").fill("A");
    await page.getByLabel("URL для проверки").fill("ftp://example.com/file");
    await page.getByRole("button", { name: "Создать монитор" }).click();
    await expect(page.getByText("Название должно быть не короче 2 символов")).toBeVisible();
    await expect(page.getByText("Поддерживаются только http:// и https://")).toBeVisible();
    await expect(page).toHaveURL(/\/app\/monitors\/new$/);
  });
});

async function statusForGuest(context: BrowserContext, href: string): Promise<number> {
  const guest = await context.browser()!.newContext();
  const page = await guest.newPage();
  try {
    const response = await page.goto(href);
    return response?.status() ?? 0;
  } finally {
    await guest.close();
  }
}
