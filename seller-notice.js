/* Vinny's notices (docs/seller.md "Vinny's notices"): when something the rep had to wait for finishes (a list read,
   a prospect built, the pitches written, a catalogue loaded), Vinny says so in one line that pops up wherever the
   rep now is, then goes by itself or is dismissed. The same lines are kept at the head of Ask Vinny for the visit.
   In memory only: nothing is written to the device. The words for every notice are here, so they stay one voice,
   and never say what a call cost. */
const SellerNotice={
  MS:9000,        // how long a notice stays up before it goes by itself
  WARN_MS:14000,  // one that says something didn't work stays longer
  KEEP:12,        // how many the chat keeps for the visit
  _n:0, _all:[],
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-notice')); }catch(e){} },
  /* say(text,{go,label,warn}): `go` is a tab the notice links to. Resolves to the notice. */
  say(text,opt={}){ const t=String(text||'').trim(); if(!t) return null;
    const n={id:++this._n,text:t,go:opt.go||null,label:opt.label||null,warn:!!opt.warn,stay:!!opt.stay,at:Date.now(),up:true};
    this._all=[...this._all,n].slice(-this.KEEP); this._tell(); return n; },
  dismiss(id){ let hit=false; this._all=this._all.map(n=>n.id===id&&n.up?(hit=true,{...n,up:false}):n); if(hit) this._tell(); },
  clear(){ if(!this._all.length) return; this._all=[]; this._tell(); },
  /* Up now, newest last (three at most), and everything said this visit. */
  up(){ return this._all.filter(n=>n.up).slice(-3); },
  list(){ return this._all; },
  ms(n){ return n.warn?this.WARN_MS:this.MS; },
  _venue(){ try{ return SellerMatch.venue().name||'this prospect'; }catch(e){ return 'this prospect'; } },
  _n2(n,one,many){ return `${n} ${n===1?one:(many||one+'s')}`; },
  _why(e,fallback){ return (e&&e.message)||fallback; },
  /* The words, one per process. Each is safe to call with whatever the process returned. */
  read(name,r){ if(!r) return; const bits=[this._n2(r.wines,'wine')]; if(r.glass) bits.push(`${r.glass} by the glass`); if(r.dishes) bits.push(this._n2(r.dishes,'dish','dishes')); if(r.cocktails) bits.push(this._n2(r.cocktails,'cocktail'));
    const bad=(r.failed||[]).length; this.say(`I've read ${name||'their'}${name?"'s":''} lists: ${bits.join(', ')}.${bad?` ${this._n2(bad,'part')} couldn't be read.`:''} Check them, then build the brief.`,{warn:!!bad}); },
  readFailed(e){ this.say(this._why(e,"The files couldn't be read just now."),{warn:true}); },
  _left(rep){ const a=[]; if(rep&&rep.unreadWines) a.push(`${rep.unreadWines} of ${rep.wines} wines`); if(rep&&rep.unreadDishes) a.push(`${rep.unreadDishes} of ${rep.dishes} dishes`); return a.join(' and '); },
  built(name,rep){ const l=this._left(rep); if(l) this.say(`${name||'The prospect'} is in, but I couldn't finish reading ${l}. Finish the reading from the Brief before you rely on the pairings.`,{go:'brief',label:'Open the brief',warn:true});
    else this.say(`${name||'The prospect'} is read and scored. I'm writing the pitches now.`,{go:'brief',label:'Open the brief'}); },
  added(name,what,n,bad){ this.say(`${n} more from the ${what} ${n===1?'is':'are'} in for ${name||'this prospect'}${bad?`, but ${bad} part${bad===1?'':'s'} of the file couldn't be read`:''}.`,{go:'lists',label:'Open their lists',warn:!!bad}); },
    finished(name,rep){ const l=this._left(rep); if(l) this.say(`I still couldn't read ${l} for ${name||'this prospect'}. Try again in a few minutes.`,{go:'brief',label:'Open the brief',warn:true});
    else this.say(`${name||'The prospect'}'s list and menu are read in full now. The scores and pairings have moved with it.`,{go:'brief',label:'Open the brief'}); },
  /* A prospect built while the rep was elsewhere: the notice opens it, and the brief is written then. */
  ready(name,id,rep){ const l=this._left(rep); this.say(`${name||'The prospect'} is ready: ${this._n2((rep&&rep.wines)||0,'wine')} read${rep&&rep.dishes?` and ${this._n2(rep.dishes,'dish','dishes')} paired`:''}.${l?` I couldn't finish ${l}; finish the reading from the Brief.`:''} Open it and I'll write the brief.`,{go:'open:'+id,label:'Open '+(name||'it'),warn:!!l,stay:true}); },
  buildFailed(e){ this.say(this._why(e,"The prospect couldn't be built just now."),{warn:true}); },
  brief(r){ const rep=(r&&r.report)||{}; let left=0; try{ left=SellerVinny.missing().bottles.length; }catch(e){}
    this.say(`The pitches for ${this._venue()} are written: ${rep.bottles||0} of ${Math.max(rep.asked||0,(rep.bottles||0)+left)||rep.bottles||0} bottles.${left?` ${this._n2(left,'bottle')} still to write.`:''}`,{go:'shortlist',label:'See the shortlist',warn:!!left}); },
  briefFailed(e){ this.say(this._why(e,"I couldn't write the pitches just now. Try again in a minute."),{go:'brief',label:'Open the brief',warn:true}); },
  bar(r){ if(!r) return; this.say(`One thing to say is written for ${this._n2(r.written,'spirit')} at ${this._venue()}.`,{go:'brief',label:'Open the brief'}); },
  barFailed(e){ this.say(this._why(e,"I couldn't write the spirits' lines just now."),{warn:true}); },
  dna(){ this.say(`My read of how ${this._venue()} buys is ready.`,{go:'brief',label:'Read it'}); },
  dnaFailed(e){ this.say(this._why(e,'I could not read this list just now.'),{warn:true}); },
  story(i){ this.say(`My background on ${(i&&[i.producer,i.name].filter(Boolean).join(' '))||'that wine'} is written.`,{go:'practise',label:'Open Practise'}); },
  storyFailed(e){ this.say(this._why(e,'That background could not be written just now.'),{warn:true}); },
  catalogue(name,n){ this.say(`The ${name} catalogue is loaded: ${this._n2(n,'listing')}.`,{go:'catalogue',label:'Open the catalogue'}); },
  catalogueFailed(name,e){ this.say(`The ${name} catalogue couldn't be loaded: ${this._why(e,'try again in a minute')}`,{warn:true}); },
};
