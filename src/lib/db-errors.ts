/** Проверяет, что ошибка — нарушение уникальности PostgreSQL (SQLSTATE 23505). */
export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (candidate.code === "23505") return true;
  return Boolean(candidate.cause && isUniqueViolation(candidate.cause));
}
