import { ImageResponse } from "next/og";

export const alt = "Place-U — College Placement Command Center";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          backgroundImage:
            "radial-gradient(circle at 82% 16%, rgba(234,88,12,0.16), transparent 46%), radial-gradient(circle at 18% 88%, rgba(113,113,122,0.12), transparent 50%)",
          padding: "64px",
          color: "#18181b",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              background: "#ea580c",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 800,
            }}
          >
            PU
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              Place-U
            </span>
            <span style={{ fontSize: "16px", color: "#52525b" }}>
              College Placement Command Center
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "880px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
            }}
          >
            Five coding platforms. One calm placement score.
          </div>
          <div style={{ fontSize: "24px", color: "#52525b", lineHeight: 1.4 }}>
            Auto-sync LeetCode, Codeforces, CodeChef, HackerRank & GitHub with 32 CS topics,
            SM-2 revisions, and 65 company benchmarks.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {["5 Platforms Synced", "65 Company Benchmarks", "32 CS Topics", "SM-2 Revisions"].map(
            (label) => (
              <div
                key={label}
                style={{
                  border: "1px solid rgba(234,88,12,0.35)",
                  background: "rgba(234,88,12,0.08)",
                  borderRadius: "999px",
                  padding: "10px 20px",
                  fontSize: "18px",
                  color: "#c2410c",
                  fontWeight: 600,
                }}
              >
                {label}
              </div>
            ),
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}
