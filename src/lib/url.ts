export type UrlCheckResult = { ok: true; url: string } | { ok: false; error: string };

const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Приводит URL к каноническому виду: добавляет https://, убирает hash и логин/пароль. */
export function normalizeMonitorUrl(input: string): UrlCheckResult {
  let raw = input.trim();
  if (!raw) return { ok: false, error: "Укажите URL сайта" };
  if (raw.length > 2048) return { ok: false, error: "URL слишком длинный (максимум 2048 символов)" };
  if (/\s/.test(raw)) return { ok: false, error: "URL не должен содержать пробелы" };
  if (!SCHEME_RE.test(raw)) raw = `https://${raw}`;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: "Некорректный URL. Пример: https://example.com" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Поддерживаются только http:// и https://" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "URL не должен содержать логин или пароль" };
  }
  if (!parsed.hostname) return { ok: false, error: "В URL не указан домен" };

  parsed.hash = "";
  return { ok: true, url: parsed.toString() };
}

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    octets.push(value);
  }
  return octets;
}

function isPrivateIpv4(octets: number[]): boolean {
  const [a, b, c] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 169 && b === 254) return true; // link-local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true; // 6to4 relay anycast
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast, reserved, broadcast
  return false;
}

function parseIpv6Hextets(ip: string): number[] | null {
  let value = ip.toLowerCase();
  const zoneIndex = value.indexOf("%");
  if (zoneIndex >= 0) value = value.slice(0, zoneIndex);
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    if (lastColon < 0) return null;
    const octets = parseIpv4(value.slice(lastColon + 1));
    if (!octets) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    value = `${value.slice(0, lastColon + 1)}${high}:${low}`;
  }
  const doubleColon = value.indexOf("::");
  if (doubleColon !== value.lastIndexOf("::")) return null;

  const parseGroups = (part: string): number[] | null => {
    if (part === "") return [];
    const groups: number[] = [];
    for (const group of part.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
      groups.push(parseInt(group, 16));
    }
    return groups;
  };

  if (doubleColon >= 0) {
    const left = parseGroups(value.slice(0, doubleColon));
    const right = parseGroups(value.slice(doubleColon + 2));
    if (!left || !right) return null;
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    return [...left, ...Array<number>(missing).fill(0), ...right];
  }
  const groups = parseGroups(value);
  return groups && groups.length === 8 ? groups : null;
}

function isPrivateIpv6(ip: string): boolean {
  const h = parseIpv6Hextets(ip);
  if (!h) return true;
  const allZeroPrefix = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0;

  // :: и ::1
  if (allZeroPrefix && h[5] === 0 && h[6] === 0 && (h[7] === 0 || h[7] === 1)) return true;
  // IPv4-mapped ::ffff:0:0/96
  if (allZeroPrefix && h[5] === 0xffff) {
    return isPrivateIpv4([h[6] >> 8, h[6] & 0xff, h[7] >> 8, h[7] & 0xff]);
  }
  // Устаревшие IPv4-compatible ::/96
  if (allZeroPrefix && h[5] === 0) return true;
  if ((h[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
  if ((h[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((h[0] & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local
  if ((h[0] & 0xff00) === 0xff00) return true; // multicast
  if (h[0] === 0x2001 && h[1] === 0x0db8) return true; // documentation
  return false;
}

export function isIpLiteral(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "");
  return host.includes(":") || parseIpv4(host) !== null;
}

/** Возвращает true для приватных, петлевых, служебных и многоадресных адресов (IPv4 и IPv6). */
export function isPrivateIp(ip: string): boolean {
  const value = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!value) return true;
  if (value.includes(":")) return isPrivateIpv6(value);
  const octets = parseIpv4(value);
  if (!octets) return true;
  return isPrivateIpv4(octets);
}

/** Локальные имена, односоставные хосты и IP-литералы из приватных диапазонов. */
export function isLocalHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return true;
  }
  if (isIpLiteral(host)) return isPrivateIp(host);
  if (!host.includes(".")) return true;
  return false;
}

export interface UrlValidationOptions {
  allowPrivate: boolean;
}

/** Серверная проверка URL перед сохранением: синтаксис + запрет локальных адресов. */
export function validateMonitorUrl(input: string, options: UrlValidationOptions): UrlCheckResult {
  const normalized = normalizeMonitorUrl(input);
  if (!normalized.ok) return normalized;
  const host = new URL(normalized.url).hostname;
  if (!options.allowPrivate && isLocalHostname(host)) {
    return {
      ok: false,
      error: "Нельзя проверять localhost и приватные адреса: мониторинг обращается только к публичным сайтам.",
    };
  }
  return normalized;
}

export function allowPrivateTargets(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ALLOW_PRIVATE_TARGETS === "true";
}
