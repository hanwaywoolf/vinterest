// The Instagram cover for the 2.0 announcement: 1080 x 1920, with everything that matters inside the middle
// 1080 x 1080, since the profile grid shows only that part (and the 4:5 grid a little more).
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Background, FONT, Phone, Shot } from "./Composition";

export const Cover: React.FC = () => (
  <AbsoluteFill style={{ fontFamily: FONT, color: "#fff" }}>
    <Background lit />
    {/* Two phones behind the words, turned away and dimmed: the new Home and the cellar. */}
    <AbsoluteFill style={{ perspective: 2400 }}>
      <div style={{ position: "absolute", left: 560, top: 620, opacity: 0.5, filter: "blur(2px)", transform: "rotateY(-30deg) rotateX(6deg) scale(1.05)" }}>
        <Phone>
          <Shot name="home-after" />
        </Phone>
      </div>
      <div style={{ position: "absolute", left: 800, top: 760, opacity: 0.3, filter: "blur(5px)", transform: "rotateY(-38deg) rotateX(6deg) scale(.95)" }}>
        <Phone>
          <Shot name="cellar-1" />
        </Phone>
      </div>
    </AbsoluteFill>
    <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(11,7,8,.62) 0%, rgba(11,7,8,.3) 52%, rgba(11,7,8,0) 78%)" }} />
    <div style={{ position: "absolute", left: 90, right: 90, top: 420, height: 1080, display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <Img src={staticFile("logo.png")} style={{ height: 66, width: "auto", alignSelf: "flex-start", filter: "brightness(0) invert(1)" }} />
      <div style={{ fontSize: 470, lineHeight: 0.86, fontWeight: 200, letterSpacing: "-0.06em", marginLeft: -20, marginTop: 44 }}>2.0</div>
      <div style={{ fontSize: 128, lineHeight: 1, fontWeight: 200, letterSpacing: "-0.04em", marginTop: 6 }}>is here.</div>
      <div style={{ width: 220, height: 3, background: "#fff", marginTop: 46 }} />
      <div style={{ fontSize: 30, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", marginTop: 40, lineHeight: 1.6 }}>
        A whole new look
        <br />
        and five new things to try
      </div>
    </div>
  </AbsoluteFill>
);
