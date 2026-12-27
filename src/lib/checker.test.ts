// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { checkHttpUrl } from "@/lib/checker";

let server: Server;
let baseUrl = "";
let slowUrl = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    const url = req.url ?? "/";
    if (url === "/ok") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<html><body>Оплата прошла успешно</body></html>");
      return;
    }
    if (url === "/redirect") {
      res.writeHead(302, { location: "/ok" });
      res.end();
      return;
    }
    if (url === "/loop") {
      res.writeHead(302, { location: "/loop" });
      res.end();
      return;
    }
    if (url === "/error") {
      res.writeHead(503, { "content-type": "text/plain" });
      res.end("Service Unavailable");
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;

  // Медленный сервер живёт на отдельном порту и отвечает дольше таймаута.
  const slow = createServer((_req, res) => {
    setTimeout(() => {
      res.writeHead(200);
      res.end("late");
    }, 1500);
  });
  await new Promise<void>((resolve) => slow.listen(0, "127.0.0.1", resolve));
  slowServers.push(slow);
  slowUrl = `http://127.0.0.1:${(slow.address() as AddressInfo).port}/`;
});

const slowServers: Server[] = [];

afterAll(async () => {
  await Promise.all(
    [server, ...slowServers].map(
      (item) =>
        new Promise<void>((resolve) => {
          item.closeAllConnections?.();
          item.close(() => resolve());
        }),
    ),
  );
});

describe("checkHttpUrl", () => {
  it("отклоняет неподдерживаемую схему до сетевых запросов", async () => {
    const outcome = await checkHttpUrl("ftp://example.com/file", { timeoutMs: 1000, allowPrivate: true });
    expect(outcome).toMatchObject({ ok: false, errorCode: "invalid_url", statusCode: null, responseMs: null });
  });

  it("блокирует приватные адреса, когда allowPrivate выключен", async () => {
    const outcome = await checkHttpUrl(`${baseUrl}/ok`, { timeoutMs: 2000, allowPrivate: false });
    expect(outcome.ok).toBe(false);
    expect(outcome.errorCode).toBe("blocked");
    expect(outcome.error).toContain("локальную или приватную сеть");
  });

  it("блокирует localhost по имени хоста (DNS указывает на петлевой адрес)", async () => {
    const port = new URL(baseUrl).port;
    const outcome = await checkHttpUrl(`http://localhost:${port}/ok`, { timeoutMs: 2000, allowPrivate: false });
    expect(outcome).toMatchObject({ ok: false, errorCode: "blocked" });
  });

  it("возвращает успех с кодом 200 и временем ответа для доступного URL", async () => {
    const outcome = await checkHttpUrl(`${baseUrl}/ok`, { timeoutMs: 5000, allowPrivate: true });
    expect(outcome.ok).toBe(true);
    expect(outcome.statusCode).toBe(200);
    expect(outcome.errorCode).toBe("none");
    expect(outcome.error).toBeNull();
    expect(outcome.responseMs).toBeGreaterThanOrEqual(1);
  });

  it("идёт по редиректу и проверяет итоговую страницу", async () => {
    const outcome = await checkHttpUrl(`${baseUrl}/redirect`, { timeoutMs: 5000, allowPrivate: true });
    expect(outcome).toMatchObject({ ok: true, statusCode: 200 });
  });

  it("ограничивает число редиректов и не зацикливается", async () => {
    const outcome = await checkHttpUrl(`${baseUrl}/loop`, { timeoutMs: 5000, allowPrivate: true, maxRedirects: 3 });
    expect(outcome.ok).toBe(false);
    expect(outcome.errorCode).toBe("redirect");
    expect(outcome.error).toContain("больше 3");
  });

  it("считает HTTP 5xx сбойной проверкой и сохраняет код ответа", async () => {
    const outcome = await checkHttpUrl(`${baseUrl}/error`, { timeoutMs: 5000, allowPrivate: true });
    expect(outcome).toMatchObject({ ok: false, errorCode: "http_status", statusCode: 503 });
    expect(outcome.error).toContain("HTTP 503");
  });

  it("ищет ключевую фразу без учёта регистра и сообщает, если её нет", async () => {
    const found = await checkHttpUrl(`${baseUrl}/ok`, {
      timeoutMs: 5000,
      allowPrivate: true,
      keyword: "ОПЛАТА ПРОШЛА",
    });
    expect(found.ok).toBe(true);

    const missing = await checkHttpUrl(`${baseUrl}/ok`, {
      timeoutMs: 5000,
      allowPrivate: true,
      keyword: "корзина пуста",
    });
    expect(missing).toMatchObject({ ok: false, errorCode: "keyword", statusCode: 200 });
    expect(missing.error).toContain("корзина пуста");
  });

  it("прерывает проверку по таймауту", async () => {
    const outcome = await checkHttpUrl(slowUrl, { timeoutMs: 150, allowPrivate: true });
    expect(outcome.ok).toBe(false);
    expect(outcome.errorCode).toBe("timeout");
    expect(outcome.error).toContain("150");
  });

  it("сообщает о сетевой ошибке, если соединение отклонено", async () => {
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
    const port = (probe.address() as AddressInfo).port;
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    const outcome = await checkHttpUrl(`http://127.0.0.1:${port}/`, { timeoutMs: 3000, allowPrivate: true });
    expect(outcome.ok).toBe(false);
    expect(outcome.errorCode).toBe("network");
    expect(outcome.error).toBeTruthy();
  });
});
