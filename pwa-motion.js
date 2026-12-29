/* Motion (Carey, 26 Dec 2026: the scan story and quizzes moved, the screens people open every day
   stood still). One small kit every screen takes:
   - a tab or screen fades in (v-tab, set by pwa-app.jsx);
   - the blocks of a page rise in one after another on first paint ([data-rise] on their parent);
   - a rating circle pops ([data-pop]), a bar grows from the left ([data-grow]);
   - anything tappable gives under the finger ([data-tap], added by _h to every element with onClick);
   - a figure counts up (CountUp in pwa-components.jsx reads Motion.on());
   - the phone ticks on a rating saved, a quiz answer, a switch flipped (Motion.tick -> Platform.haptic).
   Nothing here holds a transform or opacity once it has played (no forwards fill), so no screen's
   stacking or measured layout changes. Reduced motion, and the tests (window.VINTEREST_MOTION =
   'off', helpers.stubNetwork, unless they pass { motion: 'real' }), get every screen still. */
const Motion = {
  on(){
    if(typeof window==='undefined'||window.VINTEREST_MOTION==='off') return false;
    try{ return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return true; }
  },
  RISE_STEP: 0.05, RISE_MAX: 8,
  css(){
    if(!this.on()) return '';
    let rise='';
    for(let i=2;i<=this.RISE_MAX;i++) rise+=`[data-rise]>*:nth-child(${i}){animation-delay:${((i-1)*this.RISE_STEP).toFixed(2)}s}`;
    return `@keyframes vTab{from{opacity:0}}
.v-tab{animation:vTab .2s ease-out}
@keyframes vRise{from{opacity:0;transform:translateY(14px)}}
[data-rise]>*{animation:vRise .42s cubic-bezier(.2,.8,.3,1) backwards;animation-delay:${(this.RISE_MAX*this.RISE_STEP).toFixed(2)}s}
[data-rise]>*:first-child{animation-delay:0s}${rise}
@keyframes vPop{from{transform:scale(.55);opacity:0}}
[data-pop]{animation:vPop .42s cubic-bezier(.3,1.5,.5,1) backwards;animation-delay:.12s}
@keyframes vGrow{from{transform:scaleX(0)}}
[data-grow]{transform-origin:left center;animation:vGrow .7s cubic-bezier(.2,.8,.3,1) backwards;animation-delay:.1s}
[data-tap="1"]{transition:transform .12s ease-out,opacity .12s ease-out}
[data-tap="1"]:active:not(:has([data-tap="1"]:active)){transform:scale(.975);opacity:.82}`;
  },
  // What _h asks of every element with an onClick: does it give under the finger? Never a sheet, a
  // backdrop or a layer laid over the screen, which would shrink the whole page under a tap.
  taps(props){
    if(!props||typeof props.onClick!=='function'||props['data-tap']===false) return false;
    if(props['data-sheet']||props.role==='dialog'||props.role==='slider') return false;
    const s=props.style; if(s&&(s.position==='absolute'||s.position==='fixed')&&(s.inset===0||s.inset==='0'||(s.top===0&&s.bottom===0))) return false;
    return true;
  },
  // A tick from the phone itself (the apps only; nothing on the web): 'light' for a tap that
  // changes something, 'good' for something saved or answered right, 'bad' for a miss.
  tick(kind){ try{ if(this.on()&&typeof Platform!=='undefined'&&Platform.haptic) Platform.haptic(kind||'light'); }catch(e){} },
};
