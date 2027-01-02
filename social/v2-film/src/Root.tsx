import { Composition } from "remotion";
import { Film, FILM_FRAMES, FPS, H, W } from "./Composition";
import { Feature, FEATURES, featureFrames } from "./Feature";
import { Cover } from "./Cover";
import { PostCover, POST_COVERS } from "./PostCover";
import { Look, LOOK_FRAMES } from "./Look";
import { Quiz, QUIZZES, QUIZ_FRAMES } from "./Quiz";

// Vinterest20 is the announcement; each feature has a film of its own (Cellar, PodGlass, Courses, Matching, Questions).
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Vinterest20" component={Film} durationInFrames={FILM_FRAMES} fps={FPS} width={W} height={H} />
      <Composition id="Cover" component={Cover} durationInFrames={1} fps={FPS} width={W} height={H} />
      {Object.entries(FEATURES).map(([id, f]) => (
        <Composition key={id} id={id} component={Feature} defaultProps={f} durationInFrames={featureFrames(f)} fps={FPS} width={W} height={H} />
      ))}
      {Object.entries(POST_COVERS).map(([id, c]) => (
        <Composition key={id} id={id} component={PostCover} defaultProps={c} durationInFrames={1} fps={FPS} width={W} height={H} />
      ))}
      <Composition id="Look" component={Look} durationInFrames={LOOK_FRAMES} fps={FPS} width={W} height={H} />
      {Object.entries(QUIZZES).map(([id, z]) => (
        <Composition key={id} id={id} component={Quiz} defaultProps={z} durationInFrames={QUIZ_FRAMES} fps={FPS} width={W} height={H} />
      ))}
    </>
  );
};
