import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Sabbath Voice — The Word. The Message. The Voice.";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(120deg, #18233e 0%, #342b4e 55%, #9a4d2e 100%)",
          color: "#fffdf8",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 22,
              background: "linear-gradient(135deg, #18233e, #342b4e, #e9a93b)",
              border: "3px solid rgba(233,169,59,.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 38,
              fontWeight: 700,
            }}
          >
            SV
          </div>
          <div style={{ fontSize: 28, letterSpacing: 6, color: "#e9a93b", fontWeight: 600 }}>ZIMBABWE · ADVENTIST SERMONS</div>
        </div>
        <div style={{ fontSize: 76, fontWeight: 700, marginTop: 44, lineHeight: 1.08 }}>
          The Word. The Message.
        </div>
        <div style={{ fontSize: 76, fontWeight: 700, color: "#e9a93b", lineHeight: 1.08 }}>
          The Voice.
        </div>
        <div style={{ fontSize: 30, marginTop: 36, color: "rgba(255,253,248,.8)", fontFamily: "sans-serif" }}>
          Sermons, Sabbath School studies and ministry audio in English, chiShona and isiNdebele.
        </div>
      </div>
    ),
    size,
  );
}
