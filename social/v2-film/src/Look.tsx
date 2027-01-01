// The new look, as a post of its own: ten seconds, silent. One phone holds Home as it was; a bright edge wipes it to
// Home as it is and the drinker's own shades flood the frame with it (the announcement's opening move, by itself),
// then a question to answer in the comments. Same clear areas as the other films (SAFE).
import React from "react";
import { AbsoluteFill, Img, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Background, clamp, FONT, inOut, out, Phone, PW, SAFE, Shot, W } from "./Composition";

const WIPE = 75; // the edge starts across
const BG_WIPE = 138; // when Background (not lit) lets its colours in, on its own clock
const END = 216;
export const LOOK_FRAMES = END + 90;

const Head: React.FC<{ kick: string; lines: string[]; sub?: string; a: number; gone: number; still?: boolean }> = ({ kick, lines, sub, a, gone, still }) => (
  <div style={{ position: "absolute", left: SAFE.left, right: SAFE.right - 30, top: SAFE.top + 22, opacity: 1 - gone, translate: `0px ${-40 * gone}px` }}>
    <div style={{ fontSize: 25, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", opacity: still ? 1 : interpolate(a, [0, 10], [0, 1], clamp) }}>{kick}</div>
    <div style={{ height: 3, background: "rgba(255,255,255,.22)", marginTop: 20 }} />
    <div style={{ fontSize: 118, lineHeight: 0.98, fontWeight: 200, letterSpacing: "-0.04em", marginTop: 56 }}>
      {lines.map((l, i) => (
        <div key={l} style={{ overflow: "hidden", paddingBottom: 40, marginBottom: -40 }}>
          <div style={{ translate: `0px ${still ? interpolate(a, [i * 3, i * 3 + 14], [16, 0], { ...clamp, easing: out }) : interpolate(a, [2 + i * 4, 20 + i * 4], [118, 0], { ...clamp, easing: out })}px` }}>{l}</div>
        </div>
      ))}
    </div>
    {sub ? (
      <div style={{ marginTop: 20, fontSize: 37, lineHeight: 1.28, fontWeight: 300, maxWidth: 800, color: "rgba(255,255,255,.92)", opacity: interpolate(a, [14, 26], [0, 1], clamp) }}>{sub}</div>
    ) : null}
  </div>
);

export const Look: React.FC = () => {
  const frame = useCurrentFrame();
  const wipe = interpolate(frame, [WIPE, WIPE + 28], [0, 1], { ...clamp, easing: inOut });
  const away = interpolate(frame, [END - 4, END + 26], [0, 1], { ...clamp, easing: inOut });
  const e = frame - END;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: "#fff" }}>
      <Sequence from={WIPE - BG_WIPE} layout="none">
        <Background />
      </Sequence>
      <AbsoluteFill style={{ perspective: 2400 }}>
        <div
          style={{
            position: "absolute",
            left: (W - SAFE.right + SAFE.left) / 2 - PW / 2 + 10,
            top: 690,
            opacity: 1 - away * 0.78,
            filter: `blur(${away * 10}px)`,
            transform: `translate3d(0px, ${Math.sin(frame * 0.035) * 7 + away * 120}px, ${-away * 500}px) rotateX(4deg) rotateY(${
              interpolate(frame, [0, WIPE, WIPE + 40], [-16, -10, 5], { ...clamp, easing: inOut }) + Math.sin(frame * 0.02) * 3
            }deg)`,
          }}
        >
          <Phone sheen={(frame - WIPE - 30) / 26}>
            <Shot name="home-before" />
            <Shot name="home-after" style={{ clipPath: `inset(0 0 0 ${(1 - wipe) * 100}%)` }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, width: 6, marginLeft: -3, left: `${(1 - wipe) * 100}%`, background: "#fff", boxShadow: "0 0 44px 12px rgba(255,255,255,.8)", opacity: wipe > 0.01 && wipe < 0.99 ? 1 : 0 }} />
          </Phone>
        </div>
      </AbsoluteFill>
      {frame < WIPE + 12 ? <Head still kick="Yesterday" lines={["Same app.", "Same wines."]} a={frame} gone={interpolate(frame, [WIPE, WIPE + 10], [0, 1], { ...clamp, easing: inOut })} /> : null}
      {frame >= WIPE + 8 && frame < END + 8 ? (
        <Head kick="Today" lines={["A whole", "new look."]} sub="In shades taken from the wines you choose." a={frame - WIPE - 8} gone={interpolate(frame, [END - 8, END + 4], [0, 1], { ...clamp, easing: inOut })} />
      ) : null}
      {e >= 0 ? (
        <AbsoluteFill style={{ justifyContent: "center", paddingLeft: SAFE.left, paddingRight: SAFE.right, paddingBottom: 200, opacity: interpolate(e, [4, 16], [0, 1], clamp) }}>
          <Img src={staticFile("logo.png")} style={{ height: 64, width: "auto", alignSelf: "flex-start", filter: "brightness(0) invert(1)" }} />
          <div style={{ fontSize: 128, lineHeight: 1, fontWeight: 200, letterSpacing: "-0.04em", marginTop: 56, translate: `0px ${interpolate(e, [4, 26], [50, 0], { ...clamp, easing: out })}px` }}>
            What shade
            <br />
            is yours?
          </div>
          <div style={{ fontSize: 40, fontWeight: 300, lineHeight: 1.3, marginTop: 40, color: "rgba(255,255,255,.92)" }}>Vinterest 2.0. Free on iPhone and Android.</div>
          <div style={{ alignSelf: "flex-start", marginTop: 52, fontSize: 30, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", padding: "26px 36px", boxShadow: "0 0 0 2px #fff" }}>vinterest.app/get</div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
