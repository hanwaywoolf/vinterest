// A film a feature, for the posts that follow the 2.0 announcement: a title, then the feature's own screens stepping
// through one phone with a headline and a line each, then where to get it. Same look and clear areas as the
// announcement (Composition.tsx). PodGlass carries sound: a clip of an episode in the app's own voice.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { Background, clamp, FONT, inOut, out, Phone, PW, SAFE, Shot, spring, W } from "./Composition";

export type FeatureProps = {
  kick: string;
  title: string[];
  steps: { h: string[]; sub?: string; shot: string; then?: string; extra?: "levels" | "topics" }[];
  count?: number; // a figure in the title that counts up
  end: string[];
  endSub: string;
  step?: number; // frames a step holds
  audio?: string; // a file in public/
  wave?: boolean; // sound drawn behind the phone
};

const INTRO = 66;
const OUTRO = 112;
const stepOf = (f: FeatureProps) => f.step ?? 102;
export const featureFrames = (f: FeatureProps) => INTRO + f.steps.length * stepOf(f) + OUTRO;

export const FEATURES: Record<string, FeatureProps> = {
  Cellar: {
    kick: "New in Vinterest 2.0",
    title: ["Your", "cellar."],
    steps: [
      { h: ["Know what to", "open tonight."], sub: "It picks the bottle that's ready, and says why.", shot: "cellar-1" },
      { h: ["A bottle", "for dinner."], sub: "Tap a dish and it finds what goes with it.", shot: "cellar-2" },
      { h: ["Open these", "first."], sub: "See which bottles are near the end of their best years.", shot: "cellar-3" },
    ],
    end: ["Your cellar", "is in 2.0."],
    endSub: "Free for three wines. All of them with Pro.",
  },
  PodGlass: {
    kick: "New in Vinterest 2.0",
    title: ["PodGlass."],
    steps: [
      { h: ["Your week", "in wine."], sub: "A short episode made from the bottles you scanned and rated.", shot: "pod-1" },
      { h: ["Listen,", "or read it."], sub: "Three to four minutes, with the words if you'd rather.", shot: "pod-3" },
      { h: ["A new one", "every Monday."], sub: "Every episode you've made stays to play again.", shot: "pod-2" },
    ],
    end: ["PodGlass", "is in 2.0."],
    endSub: "A sample for everyone. Weekly with Pro.",
    step: 140,
    audio: "podglass-clip.mp3",
    wave: true,
  },
  Courses: {
    kick: "New in Vinterest 2.0",
    title: ["Country", "courses."],
    steps: [
      { h: ["Twelve wine", "countries."], sub: "France, Italy, Spain and nine more, a chapter a region.", shot: "course-1" },
      { h: ["Starts with", "your bottles."], sub: "Each chapter opens on the wines you've had from there.", shot: "course-2" },
      { h: ["The words", "on the label."], sub: "Places, rules and terms, in plain language.", shot: "course-3" },
      { h: ["Then", "prove it."], sub: "Questions on every chapter. Pro adds exams with a certificate.", shot: "course-4" },
    ],
    end: ["Country courses", "are in 2.0."],
    endSub: "The first chapter of each is free.",
    step: 96,
  },
  Matching: {
    kick: "Improved in Vinterest 2.0",
    title: ["Better", "matching."],
    steps: [
      { h: ["One wine,", "one match."], sub: "The same match from a label, a shelf or a wine list.", shot: "match-1" },
      { h: ["Read once,", "and kept."], sub: "A wine keeps its first reading, so its match doesn't drift.", shot: "match-2" },
      { h: ["One bad bottle", "won't sink", "a grape."], sub: "A grape counts for more as you rate more bottles of it.", shot: "match-3" },
    ],
    end: ["Better matching", "is in 2.0."],
    endSub: "Worked out from your own ratings. Nobody else's.",
    step: 110,
  },
  // The fuller film about the new questions, for a post of its own.
  QuestionsPromo: {
    kick: "How well do you know wine?",
    title: ["860 new", "questions."],
    count: 860,
    steps: [
      { h: ["Test what", "you know."], sub: "Grapes, places and how wine is made. Four answers, one right.", shot: "quiz-1" },
      { h: ["A fact with", "every answer."], sub: "So you learn something even when you're right.", shot: "quiz-1", then: "quiz-2" },
      { h: ["Five levels", "a topic."], extra: "levels", shot: "quiz-0" },
      { h: ["Nine topics."], extra: "topics", shot: "quiz-3" },
      { h: ["Never the same", "round twice."], sub: "Each round is new questions, and the ones you missed.", shot: "quiz-4" },
    ],
    end: ["860 new questions", "are in 2.0."],
    endSub: "Every level is free.",
    step: 108,
  },
  Questions: {
    kick: "New in Vinterest 2.0",
    title: ["860 new", "questions."],
    steps: [
      { h: ["Five levels", "a topic."], sub: "Finish the basics and the next level opens.", shot: "quiz-0" },
      { h: ["Nine topics,", "no repeats."], sub: "Red, white, rosé, sparkling, orange and sweet wines, regions, tasting and food.", shot: "quiz-1" },
      { h: ["A fact with", "every answer."], sub: "So you learn something even when you're right.", shot: "quiz-2" },
    ],
    end: ["860 new questions", "are in 2.0."],
    endSub: "Every level is free.",
  },
};

const Rise: React.FC<{ a: number; from: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ a, from, children, style }) => (
  <div
    style={{
      opacity: interpolate(a, [from, from + 12], [0, 1], clamp),
      translate: `0px ${interpolate(a, [from, from + 20], [46, 0], { ...clamp, easing: out })}px`,
      ...style,
    }}
  >
    {children}
  </div>
);

// Headline lines that rise a word at a time from behind their own line.
const Lines: React.FC<{ lines: string[]; a: number; size: number }> = ({ lines, a, size }) => {
  let n = 0;
  return (
    <div style={{ fontSize: size, lineHeight: 0.98, fontWeight: 200, letterSpacing: "-0.04em" }}>
      {lines.map((line, li) => (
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
                  translate: `0px ${interpolate(a, [1 + j * 2.5, 17 + j * 2.5], [size, 0], { ...clamp, easing: out })}px`,
                }}
              >
                {word}{" "}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const LEVELS = ["Basics", "Beyond", "Confident", "Advanced", "Expert"];
const TOPICS = ["Red grapes", "White grapes", "Rosé", "Sparkling", "Orange", "Sweet & fortified", "Regions", "Tasting", "Food pairing"];

// The five levels lighting up one after another, and the nine topics arriving as outlined cells.
const Extra: React.FC<{ kind: "levels" | "topics"; a: number }> = ({ kind, a }) =>
  kind === "levels" ? (
    <div style={{ display: "flex", gap: 10, marginTop: 44, maxWidth: 800 }}>
      {LEVELS.map((l, i) => {
        const on = interpolate(a, [14 + i * 11, 26 + i * 11], [0, 1], { ...clamp, easing: out });
        return (
          <div key={l} style={{ flex: 1 }}>
            <div style={{ height: 12, background: "rgba(255,255,255,.22)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, background: "#fff", transformOrigin: "0 50%", scale: `${on} 1` }} />
            </div>
            <div style={{ fontSize: 19, fontWeight: 500, letterSpacing: "0.04em", whiteSpace: "nowrap", textTransform: "uppercase", marginTop: 16, opacity: 0.45 + 0.55 * on }}>
              {i + 1} {l}
            </div>
          </div>
        );
      })}
    </div>
  ) : (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 11, marginTop: 28, maxWidth: 820 }}>
      {TOPICS.map((t, i) => (
        <div
          key={t}
          style={{
            fontSize: 23,
            fontWeight: 500,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            padding: "12px 18px",
            boxShadow: "inset 0 0 0 2px rgba(255,255,255,.85)",
            background: "rgba(11,7,8,.3)",
            opacity: interpolate(a, [10 + i * 4, 20 + i * 4], [0, 1], clamp),
            translate: `0px ${interpolate(a, [10 + i * 4, 24 + i * 4], [30, 0], { ...clamp, easing: out })}px`,
          }}
        >
          {t}
        </div>
      ))}
    </div>
  );

export const Feature: React.FC<FeatureProps> = (f) => {
  const frame = useCurrentFrame();
  const STEP = stepOf(f);
  const n = f.steps.length;
  const END = INTRO + n * STEP;
  const startOf = (k: number) => INTRO + k * STEP;
  // Where the row of phones is.
  let p = 0;
  for (let k = 1; k < n; k++) p += interpolate(frame, [startOf(k) - 6, startOf(k) + 16], [0, 1], { ...clamp, easing: spring });
  const arrive = interpolate(frame, [INTRO - 22, INTRO + 16], [0, 1], { ...clamp, easing: spring });
  const away = interpolate(frame, [END - 4, END + 26], [0, 1], { ...clamp, easing: inOut });
  const titleGone = interpolate(frame, [INTRO - 16, INTRO], [0, 1], { ...clamp, easing: inOut });
  const k = Math.max(0, Math.min(n - 1, Math.floor((frame - INTRO + 4) / STEP)));
  const head = interpolate(frame, [INTRO, INTRO + 14, END - 6, END + 6], [0, 1, 1, 0], clamp);
  const e = frame - END;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: "#fff" }}>
      <Background lit />
      {f.audio ? <Audio src={staticFile(f.audio)} /> : null}
      {f.wave ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 1060,
            height: 460,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 15,
            opacity: interpolate(frame, [INTRO, INTRO + 20, END - 10, END + 10], [0, 1, 1, 0], clamp),
          }}
        >
          {Array.from({ length: 46 }).map((_, i) => {
            const v = Math.abs(Math.sin(frame * 0.17 + i * 0.61)) * 0.55 + Math.abs(Math.sin(frame * 0.1 + i * 1.37)) * 0.45;
            return <div key={i} style={{ width: 8, borderRadius: 4, background: "#fff", height: 30 + v * (0.35 + 0.65 * Math.sin((i / 45) * Math.PI)) * 400, opacity: 0.5 + 0.5 * v }} />;
          })}
        </div>
      ) : null}
      {/* The phones */}
      <AbsoluteFill style={{ perspective: 2400 }}>
        {f.steps.map((s, i) => {
          const d = i - p;
          const far = Math.abs(d);
          if (far > 2.4) return null;
          const local = frame - startOf(i);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: (W - SAFE.right + SAFE.left) / 2 - PW / 2 + 10,
                top: 700,
                zIndex: 10 - Math.round(far * 2),
                opacity: (1 - Math.min(1, far) * 0.5) * (1 - away * 0.78),
                filter: `blur(${Math.min(1.4, far) * 2.6 + away * 10}px)`,
                transform: `translate3d(${d * 470}px, ${interpolate(arrive, [0, 1], [1500, 0]) + Math.sin(frame * 0.035) * 7 + away * 120}px, ${-far * 320 - away * 500}px) rotateX(${
                  interpolate(arrive, [0, 1], [30, 4])
                }deg) rotateY(${Math.max(-48, Math.min(48, -d * 38)) + Math.sin(frame * 0.02) * 4}deg)`,
              }}
            >
              <Phone sheen={i === k ? (local - 4) / 26 : -1}>
                <Shot name={s.shot} style={{ translate: `0px ${interpolate(local, [0, STEP + 20], [0, -18], clamp)}px` }} />
                {s.then ? <Shot name={s.then} style={{ opacity: interpolate(local, [STEP * 0.34, STEP * 0.34 + 10], [0, 1], clamp) }} /> : null}
              </Phone>
            </div>
          );
        })}
      </AbsoluteFill>
      {/* Label, count and ticks */}
      <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right, top: SAFE.top + 22, opacity: head }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase" }}>
          <span>{f.title.join(" ").replace(/\.$/, "")}</span>
          <span>
            0{k + 1} / 0{n}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          {f.steps.map((_, i) => (
            <div key={i} style={{ flex: 1, height: 3, background: "rgba(255,255,255,.22)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, background: "#fff", transformOrigin: "0 50%", scale: `${interpolate(frame, [startOf(i), startOf(i) + STEP], [0, 1], clamp)} 1` }} />
            </div>
          ))}
        </div>
      </div>
      {/* A headline and a line a step */}
      {f.steps.map((s, i) => {
        const a = frame - startOf(i);
        const stop = startOf(i) + STEP;
        if (a < -4 || frame > stop + 1) return null;
        const gone = interpolate(frame, [stop - 9, stop - 1], [0, 1], { ...clamp, easing: inOut });
        return (
          <div key={i} style={{ position: "absolute", left: SAFE.left, right: SAFE.right - 30, top: SAFE.top + 104, opacity: 1 - gone, translate: `0px ${-40 * gone}px` }}>
            <Lines lines={s.h} a={a} size={s.h.length > 2 ? 92 : 112} />
            {s.sub ? (
              <Rise a={a} from={10} style={{ marginTop: 20, fontSize: 37, lineHeight: 1.28, fontWeight: 300, maxWidth: 800, color: "rgba(255,255,255,.92)" }}>
                {s.sub}
              </Rise>
            ) : null}
            {s.extra ? <Extra kind={s.extra} a={a} /> : null}
          </div>
        );
      })}
      {/* The title */}
      {frame < INTRO + 2 ? (
        <AbsoluteFill
          style={{ justifyContent: "center", paddingLeft: SAFE.left, paddingRight: SAFE.right, paddingBottom: 200, opacity: 1 - titleGone, transform: `scale(${1 + titleGone * 0.5})`, transformOrigin: "30% 50%", filter: `blur(${titleGone * 12}px)` }}
        >
          <Rise a={frame} from={3} style={{ fontSize: 27, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 26 }}>
            {f.kick}
          </Rise>
          <Lines
            lines={f.count ? f.title.map((l) => l.replace(String(f.count), String(Math.round(interpolate(frame, [10, 40], [0, f.count as number], { ...clamp, easing: out }))))) : f.title}
            a={frame - 8}
            size={176}
          />
          <div style={{ width: 220, height: 3, background: "#fff", marginTop: 50, transformOrigin: "0 50%", scale: `${interpolate(frame, [24, 46], [0, 1], { ...clamp, easing: out })} 1` }} />
        </AbsoluteFill>
      ) : null}
      {/* Where to get it */}
      {e >= 0 ? (
        <AbsoluteFill style={{ justifyContent: "center", paddingLeft: SAFE.left, paddingRight: SAFE.right, paddingBottom: 200 }}>
          <Rise a={e} from={8}>
            <Img src={staticFile("logo.png")} style={{ height: 64, width: "auto", filter: "brightness(0) invert(1)" }} />
          </Rise>
          <div style={{ marginTop: 56 }}>
            <Lines lines={f.end} a={e - 14} size={f.end.some((l) => l.length > 14) ? 100 : 128} />
          </div>
          <Rise a={e} from={26} style={{ fontSize: 40, fontWeight: 300, lineHeight: 1.3, marginTop: 40, color: "rgba(255,255,255,.92)" }}>
            {f.endSub}
          </Rise>
          <Rise a={e} from={34} style={{ alignSelf: "flex-start", marginTop: 52, fontSize: 30, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", padding: "26px 36px", boxShadow: "0 0 0 2px #fff" }}>
            vinterest.app/get
          </Rise>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
