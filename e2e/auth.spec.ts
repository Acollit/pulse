import { expect, test } from "@playwright/test";

import {
  DEMO_EMAIL,
  DEMO_PASSWORD,
  loginAsDemo,
  loginWithCredentials,
  logout,
  uniqueAccount,
} from "./helpers";

test.describe("Аутентификация и доступ", () => {
  test("регистрация создаёт аккаунт, открывает пустой кабинет и позволяет выйти", async ({ page }) => {
    const account = uniqueAccount("register");

    await page.goto("/register");
    await page.getByLabel("Имя").fill(account.name);
    await page.getByLabel("Email").fill(account.email);

    // Клиентская валидация: несовпадение паролей не отправляет форму.
    await page.getByLabel("Пароль", { exact: true }).fill(account.password);
    await page.getByLabel("Повторите пароль").fill("another123");
    await page.getByRole("button", { name: "Создать аккаунт" }).click();
    await expect(page.getByText("Пароли не совпадают")).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);

    await page.getByLabel("Повторите пароль").fill(account.password);
    await page.getByRole("button", { name: "Создать аккаунт" }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(account.name);
    await expect(page.getByRole("heading", { name: "Мои мониторы" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Пока ни одного монитора" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Добавить первый монитор" })).toBeVisible();

    await logout(page);
  });

  test("неверный пароль показывает ошибку, демо-вход пускает в аккаунт только для чтения", async ({ page }) => {
    await loginWithCredentials(page, DEMO_EMAIL, "wrong-password-123");
    await expect(page.getByRole("alert").filter({ hasText: "Неверный email или пароль" })).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Пароль", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Войти", exact: true }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Демо-мониторы" })).toBeVisible();
    await expect(page.getByText("Демо-режим «Пульса»")).toBeVisible();
    await expect(page.getByText("Режим просмотра: создание, проверки и настройки недоступны")).toBeVisible();
    await expect(page.getByRole("link", { name: "Добавить монитор" })).toHaveCount(0);
    await logout(page);
  });

  test("демо-аккаунт только для чтения: мониторы, настройки и сброс демо-данных", async ({ page }) => {
    await loginAsDemo(page);

    // Создание монитора недоступно: редирект обратно в кабинет.
    await page.goto("/app/monitors/new");
    await expect(page).toHaveURL(/\/app$/);

    // Детальная страница демо-монитора открывается, но без кнопок действий и редактирования.
    await page.getByRole("link", { name: "Демо-магазин", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/monitors\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 2, name: "Демо-магазин" })).toBeVisible();
    await expect(page.getByText(/Демо-монитор доступен только для просмотра/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Проверить сейчас" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Редактировать" })).toHaveCount(0);

    // Редактирование демо-монитора тоже уводит обратно на страницу монитора.
    const monitorUrl = page.url();
    await page.goto(`${monitorUrl}/edit`);
    await expect(page).toHaveURL(monitorUrl);

    // Настройки: профиль только для чтения, Telegram не подключить, сброс демо-данных работает.
    await page.goto("/app/settings");
    await expect(page.getByText("Демо-аккаунт только для чтения — профиль изменить нельзя.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить имя" })).toHaveCount(0);
    await expect(page.getByText("Демо-аккаунт только для чтения: Telegram нельзя подключить")).toBeVisible();
    await expect(page.getByRole("button", { name: "Подключить Telegram" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Журнал доставок" })).toBeVisible();

    await page.getByRole("button", { name: "Сбросить демо-данные" }).click();
    await expect(page.getByText("Демо-данные сброшены к исходному набору.")).toBeVisible();

    await logout(page);
  });

  test("защищённые страницы перенаправляют гостя на вход", async ({ page }) => {
    // Layout кабинета перехватывает гостя раньше страницы, поэтому next всегда ведёт в /app.
    for (const path of ["/app", "/app/incidents", "/app/settings", "/app/monitors/new"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
    }

    await page.goto("/app/settings");
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Пароль", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Войти", exact: true }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Демо-мониторы" })).toBeVisible();
    await logout(page);
  });

  test("открытый редирект через параметр next не уводит на чужой сайт", async ({ page }) => {
    await page.goto("/login?next=https://evil.example/phish");
    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Пароль", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Войти", exact: true }).click();

    await expect(page).toHaveURL(/\/app$/);
    await logout(page);
  });
});
