import { ImageResponse } from "next/og";

export const alt = "Пульс — мониторинг доступности сайтов и Core Web Vitals";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background:
            "radial-gradient(900px 520px at 92% -8%, rgba(22,163,106,0.58), transparent 62%), radial-gradient(680px 420px at 0% 108%, rgba(37,99,235,0.3), transparent 64%), linear-gradient(180deg, #06111f 0%, #0a1a2c 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: "#0b7a5c",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-0.02em" }}>ПУЛЬС</div>
            <div style={{ fontSize: "15px", letterSpacing: "0.24em", color: "#6ee7b7" }}>
              UPTIME · CORE WEB VITALS · TELEGRAM
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: "72px",
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.035em",
            }}
          >
            <div>Пульс сайта —</div>
            <div style={{ color: "#6ee7b7" }}>видно, когда упал и почему медленно</div>
          </div>
          <div style={{ fontSize: "28px", color: "#cbd5e1", lineHeight: 1.4 }}>
            HTTP-проверки · инциденты · LCP, INP, CLS · публичные статус-страницы
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", fontSize: "22px", color: "#e0f2fe" }}>
          {["Умный порог сбоев", "Алерты без дублей", "Статус-страницы 60 дней"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                borderRadius: "999px",
                padding: "12px 24px",
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.16)",
              }}
            >
              {label}
            </div>
          ))}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: "999px",
              padding: "12px 24px",
              background: "rgba(22,163,106,0.25)",
              border: "1px solid rgba(110,231,183,0.45)",
              color: "#a7f3d0",
            }}
          >
            pulse.acollit.ru
          </div>
        </div>
      </div>
    ),
    size,
  );
}
