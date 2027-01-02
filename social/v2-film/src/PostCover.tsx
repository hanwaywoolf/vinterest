// A post's cover: 1080 x 1920 with everything that matters inside the middle 1080 x 1080, which is what Instagram's
// profile grid and TikTok's profile tiles keep of it. Two lines of words over two dimmed phones, as the 2.0 cover is.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Background, FONT, Phone, Shot } from "./Composition";

export type PostCoverProps = { kick: string; lines: string[]; foot: string[]; shots: [string, string] };

export const POST_COVERS: Record<string, PostCoverProps> = {
  CoverQuestions: { kick: "Think, don't drink", lines: ["31 dry", "days.", "860", "questions."], foot: ["New in Vinterest 2.0", "Every level is free"], shots: ["quiz-1", "quiz-0"] },
};

export const PostCover: React.FC<PostCoverProps> = ({ kick, lines, foot, shots }) => (
  <AbsoluteFill style={{ fontFamily: FONT, color: "#fff" }}>
    <Background lit />
    <AbsoluteFill style={{ perspective: 2400 }}>
      <div style={{ position: "absolute", left: 600, top: 620, opacity: 0.5, filter: "blur(2px)", transform: "rotateY(-30deg) rotateX(6deg) scale(1.05)" }}>
        <Phone>
          <Shot name={shots[0]} />
        </Phone>
      </div>
      <div style={{ position: "absolute", left: 830, top: 760, opacity: 0.3, filter: "blur(5px)", transform: "rotateY(-38deg) rotateX(6deg) scale(.95)" }}>
        <Phone>
          <Shot name={shots[1]} />
        </Phone>
      </div>
    </AbsoluteFill>
    <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(11,7,8,.66) 0%, rgba(11,7,8,.36) 56%, rgba(11,7,8,0) 84%)" }} />
    <div style={{ position: "absolute", left: 90, right: 90, top: 420, height: 1080, display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <Img src={staticFile("logo.png")} style={{ height: 60, width: "auto", alignSelf: "flex-start", filter: "brightness(0) invert(1)" }} />
      <div style={{ fontSize: 30, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", marginTop: 44 }}>{kick}</div>
      <div style={{ fontSize: 168, lineHeight: 0.95, fontWeight: 200, letterSpacing: "-0.045em", marginTop: 26, marginLeft: -8 }}>
        {lines.map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>
      <div style={{ width: 220, height: 3, background: "#fff", marginTop: 44 }} />
      <div style={{ fontSize: 30, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", marginTop: 36, lineHeight: 1.6 }}>
        {foot.map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>
    </div>
  </AbsoluteFill>
);
