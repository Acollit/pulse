"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * true только после гидратации на клиенте (на сервере и в SSR-разметке — false).
 * Позволяет неактивировать кнопки до того, как React повесит обработчики.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
