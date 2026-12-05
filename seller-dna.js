/* The restaurant's DNA: what its list and menu say about how it buys, read before any bottle is scored (Martin,
   5 Dec 2026: the list drives the pitch, not its gaps). Everything in read() is counted from the list and menu as
   printed, with no call. What takes judgement (how its producers are positioned, what it is likely to buy and not) is
   Vinny's read, one call when the rep asks, kept with the prospect. The kind of restaurant sets the weights of the next fit (SellerFit); nothing else here moves a score. */
const SellerDNA = {
  PURPOSE:'seller_dna', AGED:8, DEEP:3, TOP:5,
  KINDS:[['volume','High-volume casual'],['casual','Casual'],['modern','Contemporary'],['premium','Premium'],['fine','Fine dining']],
  CUTS:[15,30,50,70],
  MAINS:/\b(mains?|entr[eé]es?|plats?|secondi|grill|large|to share|steaks?|from the)\b/i,
  _q(xs,p){ return xs.length?xs[Math.min(xs.length-1,Math.floor(xs.length*p))]:0; },
  _c(x){ return Math.max(0,Math.min(1,x)); },
  _top(counts,total,n){ return Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n||this.TOP).map(([name,k])=>({name,n:k,share:total?k/total:0})); },
  read(){ if(this._r&&SellerMatch._same(this._for)) return this._r;
    const M=SellerMatch, m=x=>M._m(x), ws=M.list(), n=ws.length, year=new Date().getFullYear(), inc=(o,k)=>{ if(k) o[k]=(o[k]||0)+1; };
    const bottles=ws.map(w=>m(w.bottle)).filter(Boolean).sort((a,b)=>a-b), gl=ws.filter(TeamData.byGlass), gls=gl.map(w=>m(w.glass)).filter(Boolean).sort((a,b)=>a-b);
    const colour={}, country={}, region={}, grape={}, house={}, names={}; let old=0, placed=0;
    ws.forEach(w=>{ const sh=M.shape(w); inc(colour,sh.colour); if(w.country){ inc(country,w.country); placed++; if(M.OLD.includes(w.country)) old++; } inc(region,sh.region); inc(grape,sh.lead);
      const h=M._norm(w.producer); if(h){ inc(house,h); names[h]=names[h]||w.producer; } });
    const dated=ws.map(w=>parseInt(w.vintage,10)).filter(v=>v>1900&&v<=year), aged=dated.filter(v=>year-v>=this.AGED).length, ages=dated.map(v=>year-v).sort((a,b)=>a-b);
    const deep=Object.entries(house).filter(([,k])=>k>=this.DEEP).sort((a,b)=>b[1]-a[1]).map(([h,k])=>({name:names[h],n:k}));
    const ds=TeamData.dishes(), priced=ds.map(d=>({d,p:m(d.price)})).filter(x=>x.p); let mains=priced.filter(x=>this.MAINS.test(x.d.section||''));
    if(mains.length<2){ const s=priced.slice().sort((a,b)=>b.p-a.p); mains=s.slice(0,Math.max(1,Math.ceil(s.length/2))); }
    const mp=mains.map(x=>x.p).sort((a,b)=>a-b), main=this._q(mp,0.5), xs=M._points().map(p=>p.x).sort((a,b)=>a-b);
    const price=bottles.length?{entry:bottles[0],q1:this._q(bottles,0.25),mid:this._q(bottles,0.5),q3:this._q(bottles,0.75),p90:this._q(bottles,0.9),top:bottles[bottles.length-1]}:null;
    // Where it sits between high-volume casual and fine dining: hand-set, from what a list shows of itself.
    const sig=[]; if(price&&main) sig.push([0.35,this._c((price.mid/main-1.5)/4.5)]); if(n) sig.push([0.2,this._c(Math.log(n/25)/Math.log(16))]);
    if(dated.length>=5) sig.push([0.2,this._c(aged/dated.length/0.35)]); if(n) sig.push([0.1,1-this._c(gl.length/n/0.4)]); if(price&&price.mid) sig.push([0.15,this._c((price.p90/price.mid-1.5)/2.5)]);
    const wt=sig.reduce((a,s)=>a+s[0],0), index=wt?Math.round(100*sig.reduce((a,s)=>a+s[0]*s[1],0)/wt):null, at=index==null?2:this.CUTS.filter(c=>index>=c).length;
    this._r={n,price,glass:{n:gl.length,share:n?gl.length/n:0,lo:gls[0]||0,hi:gls[gls.length-1]||0},colour:this._top(colour,n,6),country:this._top(country,placed),countries:Object.keys(country).length,region:this._top(region,n),grape:this._top(grape,n),
      old:placed?old/placed:null,vintage:{dated:dated.length,aged,share:dated.length?aged/dated.length:0,mid:this._q(ages,0.5),oldest:dated.length?Math.min(...dated):null},houses:Object.keys(house).length,deep,
      menu:{n:ds.length,main,mains:mains.length},multiple:xs.length>=3?{x:this._q(xs,0.5),n:xs.length}:null,ours:M.ours().length,index,figured:this.KINDS[at][0]};
    this._for=M._stamp(); return this._r; },
  label(id){ const k=this.KINDS.find(x=>x[0]===id); return k?k[1]:''; },
  /* What kind of restaurant this is for the scoring to come: the rep's own word first, then Vinny's read, then the figures. */
  kind(){ const rep=SellerProspect.noted('kind'), v=this.vinny(), id=this.label(rep)?rep:v&&this.label(v.kind)?v.kind:this.read().figured;
    return {id,label:this.label(id),by:this.label(rep)?'rep':v&&this.label(v.kind)?'vinny':'figures'}; },
  setKind(id){ SellerProspect.note('kind',this.label(id)?id:null); SellerMatch._tell(); },
  clearKind(){ SellerProspect.note('kind',null); SellerMatch._tell(); },
  vinny(){ const x=SellerProspect.noted('dna'); return x&&x.v&&x.n===SellerMatch.list().length?x.v:null; },
  _money(n){ return TeamData.money(Math.round(n)); },
  figures(){ const r=this.read(), pc=x=>Math.round(x*100)+'%', L=xs=>xs.map(x=>`${x.name} ${pc(x.share)}`).join(', ');
    return [`Wines: ${r.n}; by the glass: ${r.glass.n}`, r.price&&`Bottles: from ${this._money(r.price.entry)} to ${this._money(r.price.top)}, half of them between ${this._money(r.price.q1)} and ${this._money(r.price.q3)}`,
      `By colour: ${L(r.colour)}`, `By country: ${L(r.country)}`, `By region: ${L(r.region)}`, r.vintage.dated&&`Vintages: ${pc(r.vintage.share)} of dated wines are ${this.AGED} or more years old`,
      r.deep.length&&`Three or more wines from: ${r.deep.map(d=>d.name).join(', ')}`].filter(Boolean).join('\n'); },
  prompt(){ const v=SellerMatch.venue(), a=SellerCatalogue.agency()||{};
    return _loadTextSync('prompts/seller-dna.txt').replace(/\{\{venue\}\}/g,v.name||'the restaurant').replace('{{agency}}',a.name||'the agency').replace('{{market}}',SellerVinny.market()).replace('{{about}}',TeamData.about())
      .replace('{{kinds}}',this.KINDS.map(k=>`${k[0]} (${k[1]})`).join(', ')).replace('{{figures}}',this.figures()).replace('{{list}}',SellerVinny._list()).replace('{{menu}}',TeamData._menuFull()); },
  MONEY:/[$£€]\s?\d|\b\d+\s?(dollars|pounds|euros)\b/i,
  _ok(t,max){ return typeof t==='string'&&t.length>=20&&t.length<=max&&/[.!?]$/.test(t)&&!SellerStory.HEDGE.test(t)&&!this.MONEY.test(t)&&!SellerVinny.SALES.test(t)&&!SellerVinny.SOURCE.test(t); },
  clean(j){ if(!j||typeof j!=='object') return null; const s=x=>typeof x==='string'?x.replace(/\s+/g,' ').replace(/\s[—–]\s/g,', ').trim():'', out={};
    ['philosophy','producers'].forEach(k=>{ const t=s(j[k]); if(this._ok(t,600)) out[k]=t; });
    ['buys','avoids'].forEach(k=>{ const xs=(Array.isArray(j[k])?j[k]:[]).map(s).filter(t=>this._ok(t,240)).slice(0,3); if(xs.length) out[k]=xs; });
    // The quick look: one sentence and a few short tags, under the same rules as the long read.
    const l=s(j.line); if(this._ok(l,170)) out.line=l;
    // Each tag is a label and, where Vinny gave one that passes, a few words of why ({t, why}; a bare string from an earlier read is a label alone).
    ['yes','no'].forEach(k=>{ const xs=(Array.isArray(j[k])?j[k]:[]).map(x=>{ const o=x&&typeof x==='object'?x:{label:x}, t=s(o.label||o.t).replace(/[.!?]+$/,''), w=s(o.why).replace(/[.!?]+$/,'');
      return this._tag(t)?{t,why:w&&this._tag(w,90,16)?w:''}:null; }).filter(Boolean).slice(0,3); if(xs.length) out[k]=xs; });
    if(!out.philosophy&&!out.buys) return null; if(this.label(j.kind)) out.kind=j.kind; return out; },
  // A read written before the short labels has only sentences: its lead clause stands as the label and its "because" as the why.
  tags(v,k){ const xs=((v&&v[k])||[]).map(x=>typeof x==='string'?{t:x,why:''}:x).filter(x=>x&&x.t); return xs.length?xs:((v&&v[k==='yes'?'buys':'avoids'])||[]).map(t=>this.brief(t)).filter(x=>x.t); },
  brief(t){ t=String(t||'').trim(); const m=/^(.*?)(?:,\s*|\s+)(?:because|since)\s+(.*)$/i.exec(t); let head=(m?m[1]:t).replace(/\s+(?:are|is)\s+an?\s+\w+\s+yes$/i,'').replace(/\s+(?:are|is)\s+unlikely$/i,'').replace(/\s+(?:suits?|fits?)\s+(?:them|well|the list)(?:\s+well)?$/i,'').replace(/[.]$/,''), why=m?m[2].replace(/[.]$/,''):''; return {t:head,why:why?why[0].toUpperCase()+why.slice(1):''}; },
  _tag(t,max,words){ return t.length>=4&&t.length<=(max||44)&&t.split(' ').length<=(words||6)&&!/\d/.test(t)&&!SellerStory.HEDGE.test(t)&&!this.MONEY.test(t)&&!SellerVinny.SALES.test(t)&&!SellerVinny.SOURCE.test(t); },
  /* One sentence for the summary view: Vinny's own, else the first sentence of his longer read (a read kept before the summary existed). */
  line(v){ v=v||this.vinny(); if(!v) return ''; if(v.line) return v.line; const m=/^.*?[.!?](?=\s|$)/.exec(v.philosophy||''); return m?m[0]:''; },
  /* Summary or the full read, the rep's choice, kept on this device once they change it. */
  VIEW:'vagency_dna_view_v1', _view:null,
  view(){ if(!this._view) this._view=SellerDevice.get(this.VIEW)==='full'?'full':'summary'; return this._view; },
  setView(x){ this._view=x==='full'?'full':'summary'; SellerDevice.set(this.VIEW,this._view); SellerMatch._tell(); },
  _busy:null,
  reading(){ return !!this._busy; },
  write(){ if(this._busy) return this._busy; const n=SellerMatch.list().length;
    const p=window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:this.prompt()}]}).then(raw=>{ let j=null; try{ j=TeamData._json(raw); }catch(e){} const v=this.clean(j);
      if(!v) throw new Error('Vinny could not read this list just now.'); SellerProspect.note('dna',{at:Date.now(),n,v}); SellerMatch._tell(); return v; });
    this._busy=p; const done=()=>{ this._busy=null; }; p.then(done,done); p.then(()=>SellerNotice.dna(),e=>SellerNotice.dnaFailed(e)); return p; },
};
