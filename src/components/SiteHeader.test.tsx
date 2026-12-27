import { act, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => {
  type Listener = () => void;
  type User = { name?: string | null; email?: string | null; isDemo?: boolean };
  type SessionData = { user: User } | null;
  type Snapshot = { data: SessionData; status: "loading" | "authenticated" | "unauthenticated" };

  const listeners = new Set<Listener>();
  let snapshot: Snapshot = { data: null, status: "unauthenticated" };
  let nextSession: SessionData = null;
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const update = vi.fn(async () => {
    snapshot = { data: snapshot.data, status: "loading" };
    emit();
    await Promise.resolve();
    snapshot = nextSession
      ? { data: nextSession, status: "authenticated" }
      : { data: null, status: "unauthenticated" };
    emit();
    return snapshot.data;
  });
  return {
    pathname: { current: "/" },
    update,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    setSnapshot(value: Snapshot) {
      snapshot = value;
      emit();
    },
    setNextSession(value: SessionData) {
      nextSession = value;
    },
    reset() {
      listeners.clear();
      snapshot = { data: null, status: "unauthenticated" };
      nextSession = null;
      update.mockClear();
    },
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => auth.pathname.current,
}));

vi.mock("next-auth/react", async () => {
  const React = await import("react");
  return {
    useSession: () => {
      const snapshot = React.useSyncExternalStore(auth.subscribe, auth.getSnapshot, auth.getSnapshot);
      return { data: snapshot.data, status: snapshot.status, update: auth.update };
    },
    signOut: vi.fn(async () => undefined),
  };
});

import { SiteHeader } from "@/components/SiteHeader";

describe("SiteHeader", () => {
  beforeEach(() => {
    auth.reset();
    auth.pathname.current = "/";
  });

  it("гостю на главной показывает публичные ссылки и призывы войти/зарегистрироваться", () => {
    render(<SiteHeader />);

    expect(screen.getAllByRole("link", { name: "Войти" })[0]).toHaveAttribute("href", "/login");
    expect(screen.getAllByRole("link", { name: "Начать мониторинг" })[0]).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: "Статус-страницы" })).toHaveAttribute("href", "/status");
    expect(screen.queryByRole("link", { name: "Настройки" })).not.toBeInTheDocument();
    expect(auth.update).not.toHaveBeenCalled();
  });

  it("гостю на /status не показывает ссылку кабинета и не вызывает update без смены пути", () => {
    auth.pathname.current = "/status";
    render(<SiteHeader />);

    expect(screen.queryByRole("link", { name: "Мониторы" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Статус-страницы" })).toHaveAttribute("aria-current", "page");
    expect(auth.update).not.toHaveBeenCalled();
  });

  it("после смены пути перечитывает сессию и показывает навигацию кабинета", async () => {
    render(<SiteHeader />);
    expect(screen.queryByRole("link", { name: "Мониторы" })).not.toBeInTheDocument();

    auth.setNextSession({ user: { name: "Анна", email: "anna@example.com", isDemo: false } });
    act(() => {
      auth.pathname.current = "/app";
      auth.setSnapshot({ data: null, status: "unauthenticated" });
    });

    await waitFor(() => expect(auth.update).toHaveBeenCalledTimes(1));
    expect((await screen.findAllByRole("button", { name: "Выйти" })).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Анна/ })).toHaveAttribute("href", "/app");
    expect(screen.getByRole("link", { name: "Мониторы" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Инциденты" })).toHaveAttribute("href", "/app/incidents");
    expect(screen.getByRole("link", { name: "Настройки" })).toHaveAttribute("href", "/app/settings");
    expect(screen.queryByRole("link", { name: "Войти" })).not.toBeInTheDocument();
  });

  it("гостю при переходе между публичными страницами не зацикливает обновление сессии", async () => {
    render(<SiteHeader />);

    act(() => {
      auth.pathname.current = "/status";
      auth.setSnapshot({ data: null, status: "unauthenticated" });
    });

    await waitFor(() => expect(auth.update).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getAllByRole("link", { name: "Войти" })[0]).toBeInTheDocument());
    expect(auth.update).toHaveBeenCalledTimes(1);
  });

  it("открывает мобильное меню по кнопке и показывает в нём ссылки", async () => {
    const { fireEvent } = await import("@testing-library/react");
    render(<SiteHeader />);

    const toggle = screen.getByRole("button", { name: "Открыть меню" });
    fireEvent.click(toggle);

    expect(screen.getByRole("button", { name: "Закрыть меню" })).toHaveAttribute("aria-expanded", "true");
    const mobileNav = screen.getByRole("navigation", { name: "Мобильная навигация" });
    expect(within(mobileNav).getByRole("link", { name: "Статус-страницы" })).toHaveAttribute("href", "/status");
    expect(screen.getByRole("link", { name: "Регистрация" })).toHaveAttribute("href", "/register");
  });
});
