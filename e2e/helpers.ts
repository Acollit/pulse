import { expect, type Page } from "@playwright/test";

export const DEMO_EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@pulse.local";
export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "demo12345";

/** Уникальные email/имя для каждого прогона, чтобы e2e можно было запускать повторно. */
export function uniqueAccount(prefix = "e2e") {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
  return {
    name: `E2E ${stamp}`,
    email: `${prefix}-${stamp}@example.com`,
    password: "testpass123",
  };
}

/** Вход через форму /login (Credentials + серверный action). Возврат идёт на `next` (по умолчанию /app). */
export async function loginWithCredentials(page: Page, email: string, password: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
}

/** Вход в демо-аккаунт одной кнопкой со страницы входа. */
export async function loginAsDemo(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Войти в демо-аккаунт" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Демо-мониторы" })).toBeVisible();
}

/** Выход через кнопку в шапке (десктопный пункт «Выйти»). */
export async function logout(page: Page) {
  const header = page.locator("header");
  const logoutButton = header.getByRole("button", { name: "Выйти" }).filter({ visible: true }).first();
  await expect(logoutButton).toBeVisible();
  await logoutButton.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(header.getByRole("link", { name: "Войти" }).first()).toBeVisible();
}

/** Регистрирует новый аккаунт через форму и ждёт кабинет. */
export async function registerAccount(page: Page, account: { name: string; email: string; password: string }) {
  await page.goto("/register");
  await page.getByLabel("Имя").fill(account.name);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Пароль", { exact: true }).fill(account.password);
  await page.getByLabel("Повторите пароль").fill(account.password);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Создаёт монитор через форму /app/monitors/new и возвращает id из URL страницы монитора. */
export async function createMonitor(
  page: Page,
  input: {
    name: string;
    url: string;
    intervalMin?: number;
    failureThreshold?: number;
    isPublic?: boolean;
    perfEnabled?: boolean;
  },
): Promise<string> {
  await page.goto("/app/monitors/new");
  await page.getByLabel("Название").fill(input.name);
  await page.getByLabel("URL для проверки").fill(input.url);
  await page.locator("#monitor-interval").selectOption(String(input.intervalMin ?? 15));
  await page.locator("#monitor-threshold").selectOption(String(input.failureThreshold ?? 2));
  if (input.isPublic) {
    await page.getByRole("checkbox", { name: /Публичная статус-страница/ }).check();
  }
  if (input.perfEnabled === false) {
    await page.getByRole("checkbox", { name: /Измерять Core Web Vitals/ }).uncheck();
  }
  await page.getByRole("button", { name: "Создать монитор" }).click();
  await expect(page).toHaveURL(/\/app\/monitors\/[0-9a-f-]{36}$/);
  const id = new URL(page.url()).pathname.split("/").pop();
  if (!id) throw new Error("Не удалось определить id монитора из URL");
  return id;
}
