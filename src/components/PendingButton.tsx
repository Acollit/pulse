"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { useHydrated } from "@/lib/use-hydrated";

interface PendingButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children: ReactNode;
  pendingLabel?: string;
}

/**
 * Кнопка отправки формы, которая показывает состояние ожидания через useFormStatus.
 * До гидратации остаётся неактивной: иначе ранний клик может уйти нативным POST раньше,
 * чем React перехватит action и выполнит клиентский redirect.
 */
export function PendingButton({ children, pendingLabel = "Сохраняем…", ...props }: PendingButtonProps) {
  const { pending } = useFormStatus();
  const hydrated = useHydrated();
  return (
    <button
      type="submit"
      {...props}
      disabled={pending || !hydrated || props.disabled}
      aria-busy={pending}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
