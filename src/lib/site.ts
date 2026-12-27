export const SITE_NAME = "Пульс";
export const SITE_TAGLINE = "Мониторинг доступности и Core Web Vitals";
export const SITE_DESCRIPTION =
  "«Пульс» следит за доступностью сайтов и Core Web Vitals: HTTP-проверки, история отклика, инциденты, публичные статус-страницы и алерты в Telegram.";

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://pulse.acollit.ru").replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getSiteUrl()}${normalized}`;
}
