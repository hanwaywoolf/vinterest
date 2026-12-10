/* Podglass (docs/seller.md "Podglass"): the brief to listen to, a bottle at a time, for the drive to the meeting.

   Each bottle is a short running order of the pitch's key points: what it is, the opening it answers, the one thing to
   say, why it sells, how it shows at the table, its best dish, the first thing a buyer says back, then the one thing to
   say once more, since hearing it twice is what makes it stick. Every sentence is the brief's own or the engine's own
   line (`about`, an opening's fact); nothing is assembled here beyond a spoken label ("Why it sells.") and the figures,
   so only a bottle with a written pitch can be played. It is said by the voice the Worker has (`TeamVoice.speak`, the
   same /tts as Teams, a line a call so each is cached and can be skipped), else the phone's own voice. The player is
   one queue: a bottle, or every written bottle on the shortlist in order. Nothing is kept on the device. */
const SellerPod={
  VOICE:1, WPM:150, DISHES:1, OBJECTIONS:1, MAX:580,
  can(B){ return B.shortlist.filter(f=>f.pitch.written&&f.pitch.say); },
  /* One bottle's running order: [{k, label, text}], each text one thing to hear and short enough for one clip. */
  script(f,B){ const i=f.item, P=f.pitch, M=n=>TeamData.money(Math.round(n)), o=P.primary&&B.openings.find(x=>x.k===P.primary.k), sweet=['sweet','fortified'].includes(f.shape.kind), out=[];
    const add=(k,label,text)=>{ const t=String(text||'').replace(/\s+/g,' ').trim(); if(t) out.push({k,label,text:t.slice(0,this.MAX)}); }, pick=h=>P.story.find(s=>s.h.toLowerCase()===h);
    add('name','The bottle',`${SellerCatalogue.label(i)}. ${SellerMatch.about(i)}`);
    if(o) add('open','Where it goes',`Where it goes. ${o.title}. ${o.fact}`);
    add('say','One thing to say',`The one thing to say. ${P.say}`);
    [['why it sells','Why it sells'],['at the table','At the table']].forEach(([h,l])=>{ const s=pick(h); if(s) add('story:'+h,l,`${l}. ${s.t}`); });
    add('price','The numbers',`The numbers. ${SellerCatalogue.money(i.price,2)} a bottle to them. ${sweet?`${SellerCatalogue.money(P.maths.pourCost,2)} a pour.`:`About ${M(f.landing.bottle)} on their list${f.landing.glass?`, ${M(f.landing.glass)} a glass`:''}.`}`);
    P.pairings.filter(x=>x.why).slice(0,this.DISHES).forEach(x=>add('dish:'+x.dish.id,'With '+x.dish.name,`With the ${x.dish.name}. ${x.why}`));
    P.objections.slice(0,this.OBJECTIONS).forEach((x,k)=>add('obj:'+k,'If they push back',`If they say: ${String(x.q).replace(/^["“]|["”]$/g,'')} You say: ${x.a}`));
    add('again','Once more',`Once more, the one thing to say. ${P.say}`);
    return out; },
  words(lines){ return lines.reduce((a,l)=>a+l.text.split(/\s+/).length,0); },
  /* How long a bottle, or the whole shortlist, takes to hear, in words for a button. */
  length(n){ const m=n/this.WPM; return m<1.25?'about a minute':m<10?`about ${Math.round(m*2)/2} minutes`.replace('.5',' and a half'):`about ${Math.round(m)} minutes`; },
  mins(f,B){ return Math.max(1,Math.round(this.words(this.script(f,B))/this.WPM))+' min'; },
  lengthOf(f,B){ return this.length(this.words(this.script(f,B))); },
  lengthAll(B){ return this.length(this.can(B).reduce((a,f)=>a+this.words(this.script(f,B)),0)); },

  /* ---- the player ---- */
  _q:[], _at:0, _line:0, _on:false, _tok:0, _lines:[],
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-pod')); }catch(e){} },
  state(){ const id=this._q[this._at]||null, l=this._lines[this._line]||null; return {id,playing:this._on,open:!!id,line:this._line,lines:this._lines.length,label:l?l.label:'',text:l?l.text:'',bottle:this._at,bottles:this._q.length,name:id&&SellerCatalogue.item(id)?SellerCatalogue.label(SellerCatalogue.item(id)):''}; },
  _load(B){ const f=B.shortlist.find(x=>x.item.id===this._q[this._at]); this._lines=f&&f.pitch.written?this.script(f,B):[]; },
  /* The next line's clip is fetched while this one plays, so bottles run on without gaps. */
  _warm(text){ try{ const V=TeamVoice, key=this.VOICE+'||'+text; if(V._cloud!==true||V._cache[key]||this._warming===key) return; this._warming=key;
      fetch(Platform.api('/tts'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text,voice:this.VOICE,for:'agency'})}).then(r=>r.ok?r.blob():null).then(b=>{ if(b&&!V._cache[key]) V._cache[key]=URL.createObjectURL(b); }).catch(()=>{}); }catch(e){} },
  async _run(B){ const tok=++this._tok; this._on=true; this._tell();
    while(this._tok===tok){ const l=this._lines[this._line];
      if(!l){ if(this._at+1<this._q.length){ this._at++; this._line=0; this._load(B); this._tell(); continue; } this._on=false; this._line=Math.max(0,this._lines.length-1); this._done=true; this._tell(); return; }
      const nx=this._lines[this._line+1]; if(nx) this._warm(nx.text);
      try{ if(TeamVoice._cloud===true) SellerCosts.voice(l.text); }catch(e){}
      await TeamVoice.speak(l.text,{voice:this.VOICE,use:'agency'}); if(this._tok!==tok) return;
      this._line++; this._tell(); } },
  /* Play one bottle, or with no id every written bottle from the top. Called from a tap, so a phone lets it speak. */
  play(B,id){ try{ TeamVoice.unlock&&TeamVoice.unlock(); }catch(e){} const can=this.can(B).map(f=>f.item.id); this._q=id?(can.includes(id)?[id]:[]):can; this._at=0; this._line=0; this._done=false; this._load(B); if(!this._q.length){ this._tell(); return false; } this._run(B); return true; },
  pause(){ this._tok++; this._on=false; try{ TeamVoice.stop(); }catch(e){} this._tell(); },
  resume(B){ if(!this._q.length) return; try{ TeamVoice.unlock&&TeamVoice.unlock(); }catch(e){} if(this._done){ this._at=0; this._line=0; this._done=false; this._load(B); } this._run(B); },
  toggle(B){ this._on?this.pause():this.resume(B); },
  /* Step a line; past either end of a bottle it moves to the next or the one before. */
  step(B,d){ const was=this._on; this._tok++; try{ TeamVoice.stop(); }catch(e){} let n=this._line+d;
    if(n<0){ if(this._at>0){ this._at--; this._load(B); n=0; } else n=0; } else if(n>=this._lines.length){ if(this._at+1<this._q.length){ this._at++; this._load(B); n=0; } else n=this._lines.length-1; }
    this._line=n; this._done=false; if(was) this._run(B); else this._tell(); },
  close(){ this._tok++; this._on=false; this._q=[]; this._lines=[]; this._at=0; this._line=0; try{ TeamVoice.stop(); }catch(e){} this._tell(); },
};
