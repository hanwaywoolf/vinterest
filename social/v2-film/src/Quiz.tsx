// "Can you answer this?": one question a post, 15 seconds, silent. The question and its four answers, five seconds
// on a clock, the right answer lit and its fact, then where the app's own questions are. Words only, on the film's
// background, inside the platforms' clear area (SAFE). A new post is a new entry in QUIZZES.
// The questions are the checked ones in data/region-deep.json (`id` is the bank's), cut only to fit the screen and
// with the answers put in a new order. The end card points at Wine Basics' 860 questions, which are in the app
// today; it never says the region banks are.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Background, clamp, FONT, inOut, out, SAFE } from "./Composition";

export type QuizProps = { n: number; topic: string; id: string; q: string[]; opts: string[]; a: number; fact: string };

export const QUIZZES: Record<string, QuizProps> = {
  Quiz01: {
    n: 1,
    topic: "Bordeaux",
    id: "2-rzo5ie",
    q: ["Which grape is", "planted most", "in Bordeaux?"],
    opts: ["Cabernet Sauvignon", "Merlot", "Sémillon", "Petit Verdot"],
    a: 1,
    fact: "Merlot covers roughly two thirds of Bordeaux's red vineyards. It ripens earlier and suits the clay soils common across the region.",
  },
  Quiz02: {
    n: 2,
    topic: "Burgundy",
    id: "2-vqc68e",
    q: ["Which part of", "Burgundy is closer", "to Champagne than", "to the Côte d'Or?"],
    opts: ["Mâconnais", "Côte de Beaune", "Chablis", "Côte Chalonnaise"],
    a: 2,
    fact: "Chablis sits far to the north of the rest of Burgundy. Its cooler weather is why the whites are so crisp.",
  },
  Quiz03: {
    n: 3,
    topic: "Bordeaux",
    id: "1-hqptmn",
    q: ["What goes with", "a Left Bank", "red Bordeaux?"],
    opts: ["Fresh oysters", "Spicy noodle soup", "Lemon sorbet", "Roast lamb"],
    a: 3,
    fact: "The firm tannins and dark fruit of Cabernet-led Bordeaux suit the richness of roast lamb, a traditional pairing in the region.",
  },
  Quiz04: {
    n: 4,
    topic: "Bordeaux",
    id: "5-06l8yu",
    q: ["In which year was", "Mouton Rothschild", "promoted to", "First Growth?"],
    opts: ["1855", "1922", "1973", "1986"],
    a: 2,
    fact: "Mouton Rothschild was elevated from Second to First Growth in 1973, the only significant change to the 1855 ranking.",
  },
  Quiz05: {
    n: 5,
    topic: "Champagne",
    id: "1-1xe71e",
    q: ["Which Champagne", "is made only from", "black-skinned", "grapes?"],
    opts: ["Blanc de Noirs", "Blanc de Blancs", "Demi-Sec", "Extra Brut"],
    a: 0,
    fact: "Blanc de Noirs uses Pinot Noir, Pinot Meunier or both. The juice is pressed gently so it stays white, and the wine is often fuller and richer.",
  },
  Quiz06: {
    n: 6,
    topic: "Burgundy",
    id: "4-whdrxq",
    q: ["Which Burgundy", "appellation makes", "Sauvignon Blanc?"],
    opts: ["Irancy", "Vézelay", "Épineuil", "Saint-Bris"],
    a: 3,
    fact: "Saint-Bris, in the north near Chablis, is the only Burgundy appellation for Sauvignon Blanc.",
  },
  Quiz07: {
    n: 7,
    topic: "Champagne",
    id: "2-ceve2o",
    q: ["Which pink", "Champagne gets its", "shade from the", "grape skins?"],
    opts: ["Crémant rosé", "Rosé de saignée", "Demi-sec", "Blanc de Noirs"],
    a: 1,
    fact: "In the saignée method, skin contact tints the juice pink before it is drawn off. Most Champagne rosé is made by adding a little still red wine to the white blend.",
  },
};

const OPTS = 46; // the first answer arrives
const CLOCK = 84; // the clock starts
const SECS = 5;
const REVEAL = CLOCK + SECS * 30;
const END = REVEAL + 150; // five seconds with the fact
export const QUIZ_FRAMES = END + 96;
const GREEN = "#5fd08a";

export const Quiz: React.FC<QuizProps> = (z) => {
  const frame = useCurrentFrame();
  const left = Math.max(0, Math.ceil((REVEAL - frame) / 30));
  const shown = interpolate(frame, [REVEAL, REVEAL + 10], [0, 1], clamp);
  const gone = interpolate(frame, [END - 10, END + 4], [0, 1], { ...clamp, easing: inOut });
  const e = frame - END;
  const size = z.q.length > 3 ? 78 : 92;
  let w = 0;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: "#fff" }}>
      <Background lit />
      <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: SAFE.top + 22, opacity: 1 - gone, translate: `0px ${-40 * gone}px` }}>
        {/* The series, and which question this is. There from the first frame: it's what stops the scroll. */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase" }}>
          <span>Can you answer this?</span>
          <span>{z.topic}</span>
        </div>
        <div style={{ height: 3, background: "rgba(255,255,255,.22)", marginTop: 20, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, background: "#fff", transformOrigin: "0 50%", scale: `${interpolate(frame, [CLOCK, REVEAL], [1, 0], clamp)} 1` }} />
        </div>
        {/* The question */}
        <div style={{ fontSize: size, lineHeight: 1.04, fontWeight: 200, letterSpacing: "-0.035em", marginTop: 52 }}>
          {z.q.map((line, li) => (
            <div key={li} style={{ overflow: "hidden", paddingBottom: 30, marginBottom: -30 }}>
              {line.split(" ").map((word) => {
                const j = w++;
                return (
                  <span
                    key={j}
                    style={{
                      display: "inline-block",
                      whiteSpace: "pre",
                                            // Whole and readable on the first frame, which is the post's still; it only settles a little.
                      translate: `0px ${interpolate(frame, [j * 1.2, j * 1.2 + 14], [14, 0], { ...clamp, easing: out })}px`,
                    }}
                  >
                    {word}{" "}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        {/* The answers, as the app's quiz draws them: rows between hairlines, a letter each. */}
        <div style={{ marginTop: 50, borderTop: "2px solid rgba(255,255,255,.28)" }}>
          {z.opts.map((o, i) => {
            const a = frame - (OPTS + i * 7);
            const right = i === z.a;
            return (
              <div
                key={o}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 30,
                  height: 112,
                  padding: "0 26px",
                  borderBottom: "2px solid rgba(255,255,255,.28)",
                  borderLeft: `6px solid ${right ? `rgba(95,208,138,${shown})` : "rgba(255,255,255,0)"}`,
                  background: right ? `rgba(95,208,138,${0.2 * shown})` : "transparent",
                  opacity: interpolate(a, [0, 10], [0, 1], clamp) * (right ? 1 : 1 - 0.62 * shown),
                  translate: `${interpolate(a, [0, 16], [60, 0], { ...clamp, easing: out })}px 0px`,
                }}
              >
                <span style={{ fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", width: 30, color: right && shown > 0.5 ? GREEN : "rgba(255,255,255,.7)" }}>{"ABCD"[i]}</span>
                <span style={{ fontSize: 46, fontWeight: 300, letterSpacing: "-0.01em" }}>{o}</span>
              </div>
            );
          })}
        </div>
        {/* The clock, then the fact in its place */}
        <div style={{ position: "relative", marginTop: 40, height: 300 }}>
          <div style={{ position: "absolute", left: 0, top: 0, display: "flex", alignItems: "baseline", gap: 24, opacity: interpolate(frame, [CLOCK - 8, CLOCK, REVEAL - 4, REVEAL + 4], [0, 1, 1, 0], clamp) }}>
            <span style={{ fontSize: 150, lineHeight: 1, fontWeight: 200, letterSpacing: "-0.04em", width: 110 }}>{left || 1}</span>
            <span style={{ fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase" }}>Pick one before it runs out</span>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, opacity: interpolate(frame, [REVEAL + 8, REVEAL + 20], [0, 1], clamp), translate: `0px ${interpolate(frame, [REVEAL + 8, REVEAL + 28], [40, 0], { ...clamp, easing: out })}px` }}>
            <div style={{ fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", color: GREEN }}>
              {"ABCD"[z.a]} · {z.opts[z.a]}
            </div>
            <div style={{ fontSize: 37, lineHeight: 1.3, fontWeight: 300, marginTop: 18, color: "rgba(255,255,255,.94)" }}>{z.fact}</div>
          </div>
        </div>
      </div>
      {/* Where the app's own questions are */}
      {e >= 0 ? (
        <AbsoluteFill style={{ justifyContent: "center", paddingLeft: SAFE.left, paddingRight: SAFE.right, paddingBottom: 200, opacity: interpolate(e, [0, 12], [0, 1], clamp) }}>
          <Img src={staticFile("logo.png")} style={{ height: 64, width: "auto", alignSelf: "flex-start", filter: "brightness(0) invert(1)" }} />
          <div style={{ fontSize: 120, lineHeight: 1, fontWeight: 200, letterSpacing: "-0.04em", marginTop: 56, translate: `0px ${interpolate(e, [0, 22], [50, 0], { ...clamp, easing: out })}px` }}>
            Did you
            <br />
            get it?
          </div>
          <div style={{ fontSize: 40, fontWeight: 300, lineHeight: 1.3, marginTop: 40, color: "rgba(255,255,255,.92)" }}>860 new questions in the app. Every level is free.</div>
          <div style={{ alignSelf: "flex-start", marginTop: 52, fontSize: 30, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", padding: "26px 36px", boxShadow: "0 0 0 2px #fff" }}>vinterest.app/get</div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
