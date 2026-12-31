// The Vinterest 2.0 announcement film: about 27 seconds, 1080 x 1920, silent.
// The old look (black with one dull crimson glow) under "Vinterest 2.0", then the phone arrives showing Home as it
// was and a bright edge wipes it to Home as it is, the colours of the drinker's own wines flooding the frame with it.
// Five highlights then pass through the phone as a row turning in space, and it ends on where to get it.
// Everything that matters sits clear of what TikTok and Instagram draw over a post (SAFE). The screens are the app's
// own (public/shots, from scripts/tour-shots.mjs). Render: npx remotion render Vinterest20 out/vinterest-2.0.mp4
import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { loadFont } from "@remotion/fonts";

export const W = 1080;
export const H = 1920;
export const FPS = 30;
// What the platforms cover: their top bar, the button column on the right, the caption at the foot.
export const SAFE = { top: 220, bottom: 420, left: 72, right: 150 };
export const FONT = "Poppins";
[200, 300, 400, 500].forEach((weight) => {
  loadFont({ family: FONT, url: staticFile(`fonts/poppins-latin-${weight}-normal.woff2`), weight: String(weight) });
});

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
export const spring = Easing.spring({ damping: 16, mass: 0.9 });

// The film's beats, in frames.
const LOOK = 72; // the phone arrives
const WIPE = 138; // the old Home is wiped away
const STEP = 90; // a highlight: three seconds, long enough to read its screen
const FIRST = 222; // the first highlight
const END = FIRST + STEP * 5; // the end card
const TOTAL = END + 126;

const PARTS: { kick: string; h: string[]; sub: string; shot: string; then?: string }[] = [
  { kick: "Redesigned", h: ["A whole", "new look."], sub: "In colours taken from the wines you choose.", shot: "home-after" },
  { kick: "New", h: ["Your", "cellar."], sub: "Know which bottle to open tonight.", shot: "cellar-1", then: "cellar-2" },
  { kick: "New", h: ["PodGlass."], sub: "A weekly episode about your own wines.", shot: "pod-1" },
  { kick: "New", h: ["Country", "courses."], sub: "Twelve wine countries, a region at a time.", shot: "course-1", then: "course-2" },
  { kick: "Improved", h: ["Better", "matching."], sub: "One wine, one match. Label, shelf or list.", shot: "match-1" },
  { kick: "New", h: ["860 new", "questions."], sub: "Five levels in every Wine Basics topic.", shot: "quiz-1" },
];
// When each part takes the middle.
const startOf = (k: number) => (k === 0 ? LOOK : FIRST + (k - 1) * STEP);
const endOf = (k: number) => (k === PARTS.length - 1 ? END : startOf(k + 1));

// The colours: the old look's one dull glow, then the drinker's own four once the wipe has passed.
const FIELDS: [string, number, number, number, number][] = [
  ["209,28,64", 0.95, 1500, 0.16, 0.14],
  ["106,35,130", 0.9, 1500, 0.9, 0.56],
  ["247,174,63", 0.72, 1050, 0.92, 0.03],
  ["255,124,154", 0.4, 1000, 0.02, 0.68],
  ["106,35,130", 0.55, 1300, 0.4, 1.02],
];
export const Background: React.FC<{ lit?: boolean }> = ({ lit }) => {
  const frame = useCurrentFrame();
  // `lit`: the colours are there from the first frame (the feature films), not brought in by the wipe.
  const bloom = lit ? 1 : interpolate(frame, [WIPE, WIPE + 34], [0, 1], { ...clamp, easing: out });
  return (
    <AbsoluteFill style={{ background: "#0B0708" }}>
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse 85% 42% at 50% 2%, rgba(139,26,47,.55), transparent 72%)",
          opacity: 1 - bloom,
        }}
      />
      {FIELDS.map(([c, a, size, x, y], i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: size,
            height: size,
            marginLeft: -size / 2,
            marginTop: -size / 2,
            background: `radial-gradient(closest-side, rgba(${c},${a}), rgba(${c},0))`,
            opacity: bloom,
            transform: `translate(${interpolate(bloom, [0, 1], [W * 0.5, x * W]) + Math.sin(frame * 0.012 + i * 1.7) * 70}px, ${
              interpolate(bloom, [0, 1], [H * 0.55, y * H]) + Math.cos(frame * 0.01 + i * 2.3) * 90
            }px) scale(${interpolate(bloom, [0, 1], [0.2, 1]) * (1 + Math.sin(frame * 0.014 + i) * 0.07)})`,
          }}
        />
      ))}
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(11,7,8,0) 55%, rgba(11,7,8,.7))" }} />
    </AbsoluteFill>
  );
};

// The opening: the name and the number, which the camera then pushes through.
const Title: React.FC = () => {
  const frame = useCurrentFrame();
  const leave = interpolate(frame, [LOOK - 16, LOOK + 2], [0, 1], { ...clamp, easing: inOut });
  if (frame > LOOK + 4) return null;
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        paddingLeft: SAFE.left,
        paddingRight: SAFE.right,
        paddingBottom: 200,
        fontFamily: FONT,
        color: "#fff",
        opacity: 1 - leave,
        transform: `scale(${1 + leave * 0.9})`,
        transformOrigin: "30% 52%",
        filter: `blur(${leave * 14}px)`,
      }}
    >
      <div
        style={{
          fontSize: 46,
          fontWeight: 300,
          opacity: interpolate(frame, [4, 18], [0, 1], clamp),
          translate: `0px ${interpolate(frame, [4, 22], [30, 0], { ...clamp, easing: out })}px`,
        }}
      >
        Introducing…
      </div>
      <div
        style={{
          fontSize: 158,
          lineHeight: 0.95,
          fontWeight: 200,
          letterSpacing: "-0.045em",
          marginTop: 14,
          opacity: interpolate(frame, [12, 26], [0, 1], clamp),
          translate: `0px ${interpolate(frame, [12, 34], [50, 0], { ...clamp, easing: out })}px`,
        }}
      >
        Vinterest
      </div>
      <div
        style={{
          fontSize: 400,
          lineHeight: 0.84,
          fontWeight: 200,
          letterSpacing: "-0.06em",
          marginLeft: -16,
          opacity: interpolate(frame, [22, 34], [0, 1], clamp),
          scale: String(interpolate(frame, [22, 50], [1.5, 1], { ...clamp, easing: spring })),
          transformOrigin: "0% 60%",
          filter: `blur(${interpolate(frame, [22, 38], [22, 0], clamp)}px)`,
        }}
      >
        2.0
      </div>
      <div
        style={{
          width: 220,
          height: 3,
          background: "#fff",
          marginTop: 44,
          transformOrigin: "0 50%",
          scale: `${interpolate(frame, [38, 62], [0, 1], { ...clamp, easing: out })} 1`,
        }}
      />
    </AbsoluteFill>
  );
};

// A drawn phone: bezel, screen, island, the time and the home indicator.
export const PW = 500;
const PH = Math.round((PW - 28) * (932 / 430)) + 28;
export const Phone: React.FC<{ children: React.ReactNode; glow?: number; sheen?: number }> = ({ children, glow = 0.4, sheen = -1 }) => (
  <div
    style={{
      width: PW,
      height: PH,
      boxSizing: "border-box",
      padding: 14,
      borderRadius: 86,
      background: "#141216",
      boxShadow: `inset 0 0 0 2px #3a383d, 0 0 0 2px rgba(255,255,255,.34), 0 60px 140px rgba(0,0,0,.62), 0 0 170px rgba(106,35,130,${glow})`,
    }}
  >
    <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 73, overflow: "hidden", background: "#000" }}>
      {children}
      {sheen >= 0 && sheen <= 1 ? (
        <div
          style={{
            position: "absolute",
            top: "-10%",
            bottom: "-10%",
            width: "46%",
            left: `${-60 + sheen * 180}%`,
            background: "linear-gradient(100deg, transparent, rgba(255,255,255,.17), transparent)",
          }}
        />
      ) : null}
      <div style={{ position: "absolute", left: 52, top: 22, fontFamily: FONT, fontSize: 19, fontWeight: 500, color: "#fff" }}>9:41</div>
      <div style={{ position: "absolute", left: "50%", top: 15, width: 140, height: 40, marginLeft: -70, borderRadius: 20, background: "#000" }} />
      <div style={{ position: "absolute", left: "50%", bottom: 10, width: 160, height: 6, marginLeft: -80, borderRadius: 3, background: "rgba(255,255,255,.9)" }} />
    </div>
  </div>
);
export const Shot: React.FC<{ name: string; style?: React.CSSProperties }> = ({ name, style }) => (
  <Img src={staticFile(`shots/${name}.jpg`)} style={{ position: "absolute", left: 0, top: 0, width: "102%", height: "auto", ...style }} />
);

// Where the row of phones is: 0 while the look is shown, then a step a highlight.
const useRow = () => {
  const frame = useCurrentFrame();
  let p = 0;
  for (let k = 1; k < PARTS.length; k++) {
    p += interpolate(frame, [startOf(k) - 6, startOf(k) + 16], [0, 1], { ...clamp, easing: spring });
  }
  return p;
};

const Phones: React.FC = () => {
  const frame = useCurrentFrame();
  const p = useRow();
  // The first phone's arrival: up from below, turning to face.
  const arrive = interpolate(frame, [LOOK - 4, LOOK + 34], [0, 1], { ...clamp, easing: spring });
  const wipe = interpolate(frame, [WIPE, WIPE + 28], [0, 1], { ...clamp, easing: inOut });
  // The end: the row falls back and dims behind the last words.
  const away = interpolate(frame, [END - 4, END + 26], [0, 1], { ...clamp, easing: inOut });
  if (frame < LOOK - 6) return null;
  return (
    <AbsoluteFill style={{ perspective: 2400 }}>
      {PARTS.map((part, i) => {
        const d = i - p;
        const far = Math.abs(d);
        if (far > 2.4) return null;
        const shown = i === 0 ? 1 : interpolate(frame, [FIRST - 26, FIRST - 4], [0, 1], clamp);
        const turn = i === 0 && frame < FIRST ? interpolate(frame, [LOOK, WIPE, WIPE + 40], [-20, -12, 5], { ...clamp, easing: inOut }) : 0;
        const k = Math.round(p);
        const local = frame - startOf(i);
        return (
          <div
            key={part.shot}
            style={{
              position: "absolute",
              left: (W - SAFE.right + SAFE.left) / 2 - PW / 2 + 10,
              top: 690,
              zIndex: 10 - Math.round(far * 2),
              opacity: shown * (1 - Math.min(1, far) * 0.5) * (1 - away * 0.78),
              filter: `blur(${Math.min(1.4, far) * 2.6 + away * 10}px)`,
              transform: `translate3d(${d * 470}px, ${interpolate(arrive, [0, 1], [1500, 0]) + Math.sin(frame * 0.035) * 7 + away * 120}px, ${-far * 320 - away * 500}px) rotateX(${
                interpolate(arrive, [0, 1], [30, 4])
              }deg) rotateY(${Math.max(-48, Math.min(48, -d * 38)) + turn + Math.sin(frame * 0.02) * 3}deg)`,
            }}
          >
            <Phone glow={0.4} sheen={i === k ? (local - 4) / 26 : -1}>
              {i === 0 ? (
                <>
                  <Shot name="home-before" />
                  <Shot name="home-after" style={{ clipPath: `inset(0 0 0 ${(1 - wipe) * 100}%)` }} />
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      width: 6,
                      marginLeft: -3,
                      left: `${(1 - wipe) * 100}%`,
                      background: "#fff",
                      boxShadow: "0 0 44px 12px rgba(255,255,255,.8)",
                      opacity: wipe > 0.01 && wipe < 0.99 ? 1 : 0,
                    }}
                  />
                </>
              ) : (
                <>
                  <Shot name={part.shot} style={{ translate: `0px ${interpolate(local, [0, STEP + 20], [0, -18], clamp)}px` }} />
                  {part.then ? <Shot name={part.then} style={{ opacity: interpolate(local, [STEP * 0.5, STEP * 0.5 + 12], [0, 1], clamp) }} /> : null}
                </>
              )}
            </Phone>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// The words over the phone: a label and a count, six ticks, then the headline a word at a time and its line.
const Words: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame < LOOK - 2 || frame > END + 12) return null;
  const k = PARTS.reduce((at, _, i) => (frame >= startOf(i) - 4 ? i : at), 0);
  const all = interpolate(frame, [LOOK, LOOK + 14, END - 6, END + 6], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: "#fff" }}>
      <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: SAFE.top + 22, opacity: all }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase" }}>
          <span>{PARTS[k].kick}</span>
          <span>
            0{k + 1} / 0{PARTS.length}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          {PARTS.map((_, i) => (
            <div key={i} style={{ flex: 1, height: 3, background: "rgba(255,255,255,.22)", position: "relative", overflow: "hidden" }}>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "#fff",
                  transformOrigin: "0 50%",
                  scale: `${interpolate(frame, [startOf(i), endOf(i)], [0, 1], clamp)} 1`,
                }}
              />
            </div>
          ))}
        </div>
      </div>
      {PARTS.map((part, i) => {
        const a = frame - startOf(i);
        const gone = interpolate(frame, [endOf(i) - 9, endOf(i) - 1], [0, 1], { ...clamp, easing: inOut });
        if (a < -4 || frame > endOf(i) + 1) return null;
        let n = 0;
        return (
          <div
            key={part.shot}
            style={{ position: "absolute", left: SAFE.left, right: SAFE.right - 30, top: SAFE.top + 104, opacity: 1 - gone, translate: `0px ${-40 * gone}px` }}
          >
            <div style={{ fontSize: 118, lineHeight: 0.98, fontWeight: 200, letterSpacing: "-0.04em" }}>
              {part.h.map((line, li) => (
                <div key={li} style={{ overflow: "hidden", paddingBottom: 40, marginBottom: -40 }}>
                  {line.split(" ").map((word) => {
                    const j = n++;
                    return (
                      <span
                        key={j}
                        style={{
                          display: "inline-block",
                          whiteSpace: "pre",
                          opacity: interpolate(a, [1 + j * 2.5, 9 + j * 2.5], [0, 1], clamp),
                          translate: `0px ${interpolate(a, [1 + j * 2.5, 17 + j * 2.5], [110, 0], { ...clamp, easing: out })}px`,
                        }}
                      >
                        {word}{" "}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
            <div
              style={{
                marginTop: 20,
                fontSize: 37,
                lineHeight: 1.28,
                fontWeight: 300,
                maxWidth: 800,
                color: "rgba(255,255,255,.92)",
                opacity: interpolate(a, [10, 22], [0, 1], clamp),
                translate: `0px ${interpolate(a, [10, 26], [24, 0], { ...clamp, easing: out })}px`,
              }}
            >
              {part.sub}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Where to get it.
const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const a = frame - END;
  if (a < 0) return null;
  const rise = (from: number) => ({
    opacity: interpolate(a, [from, from + 14], [0, 1], clamp),
    translate: `0px ${interpolate(a, [from, from + 22], [50, 0], { ...clamp, easing: out })}px`,
  });
  return (
    <AbsoluteFill
      style={{ justifyContent: "center", paddingLeft: SAFE.left, paddingRight: SAFE.right, paddingBottom: 200, fontFamily: FONT, color: "#fff" }}
    >
      <Img src={staticFile("logo.png")} style={{ height: 64, width: "auto", alignSelf: "flex-start", filter: "brightness(0) invert(1)", ...rise(8) }} />
      <div style={{ fontSize: 156, lineHeight: 0.95, fontWeight: 200, letterSpacing: "-0.045em", marginTop: 56, ...rise(14) }}>
        2.0 is
        <br />
        here.
      </div>
      <div style={{ fontSize: 40, fontWeight: 300, lineHeight: 1.3, marginTop: 40, color: "rgba(255,255,255,.92)", ...rise(22) }}>Free on iPhone and Android.</div>
      <div
        style={{
          alignSelf: "flex-start",
          marginTop: 52,
          fontSize: 30,
          fontWeight: 500,
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          padding: "26px 36px",
          boxShadow: "0 0 0 2px #fff",
          ...rise(30),
        }}
      >
        vinterest.app/get
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill>
    <Background />
    <Phones />
    <Words />
    <Title />
    <EndCard />
  </AbsoluteFill>
);

export const FILM_FRAMES = TOTAL;
