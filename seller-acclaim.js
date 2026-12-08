/* Critics' scores and awards for a wine (docs/seller.md "Scores and awards"; Carey, 6 Dec 2026). Two sources, kept
   apart and each saying which it is:

   The sheet. A few product sheets quote a score in the tasting note ("92 Points, Vinous Magazine"). `fromSheet`
   reads those, keeping only a named critic or competition we know (KNOWN), so a shop's own "95 points" never counts.

   The web. While a brief is written, each shortlisted wine with no record yet is looked up once (`find`): the
   Worker's /agency-api op `acclaim_find` runs one web search, keeps only a known critic's score or a known
   competition's award for that wine and year with the page it was found on, and stores the answer in the shared
   space (agency_notes, kind 'acclaim'), found or not. Every rep's device brings those rows down with the prospects'
   sync (SellerShared), so no wine is searched twice and the next brief has it with no call. Signed out, nothing is
   searched. `vagency_acclaim_v1` is this device's copy.

   Nothing here is written by a model from memory: a line is the sheet's own words or a page the search returned.
   What was found online says so on screen and links its page, since a rep should check it before quoting it. */
const SellerAcclaim={
  KEY:'vagency_acclaim_v1', AT_ONCE:3, MAX:4, GOOD:90, rev:0, _mem:null, _busy:{},
  KNOWN:/\b(wine spectator|wine advocate|robert parker|parker|james suckling|suckling|decanter( world wine awards)?|vinous|antonio galloni|wine enthusiast|jancis robinson|jeb dunnuck|wine (&|and) spirits|falstaff|gambero rosso|gu[ií]a pe[nñ][ií]n|pe[nñ][ií]n|tim atkin|platter'?s?|halliday|bob campbell|winealign|wine align|iwsc|international wine (&|and) spirit competition|iwc|international wine challenge|concours mondial( de bruxelles)?|mundus vini|san francisco world spirits competition|whisky advocate|whisky bible|wine access|natalie maclean|bibenda|doctor wine|veronelli|luca maroni|la revue du vin de france|rvf|bettane ?(\+|&|et) ?desseauve|guide hachette)\b/i,
  key(i){ return i.id+'|'+(i.vintage||'nv'); },
  _all(){ if(!this._mem){ let j=null; try{ j=JSON.parse(SellerDevice.get(this.KEY)||'null'); }catch(e){} this._mem=(j&&typeof j==='object'&&j)||{}; } return this._mem; },
  _id(agency,key){ return agency+'|'+key; },
  /* A row from the shared space (SellerShared.sync, or the answer to a search): this device's copy of it. */
  take(agency,key,value,quiet){ const a=this._all(); a[this._id(agency,key)]={at:(value&&value.at)||Date.now(),items:this.clean(value&&value.items)}; SellerDevice.set(this.KEY,JSON.stringify(a)); this.rev++; if(!quiet){ try{ SellerMatch._tell(); }catch(e){} } },
  clean(xs){ return (Array.isArray(xs)?xs:[]).filter(x=>x&&typeof x==='object'&&typeof x.by==='string'&&this.KNOWN.test(x.by)&&(x.points||x.award)).slice(0,this.MAX)
    .map(x=>({by:String(x.by).slice(0,60),...(x.points?{points:String(x.points).slice(0,7)}:{}),...(x.award?{award:String(x.award).slice(0,80)}:{}),...(x.year?{year:String(x.year).slice(0,4)}:{}),...(x.url&&/^https:\/\//.test(x.url)?{url:String(x.url).slice(0,500)}:{}),basis:'web'})); },
  searched(i){ return !!this._all()[this._id(SellerAgency.id(),this.key(i))]; },
  web(i){ const x=this._all()[this._id(SellerAgency.id(),this.key(i))]; return x?x.items:[]; },
  /* "92 Points, Vinous Magazine", "90 Points Decanter -", "90 Points, IWSC 2019": a score, then who gave it. */
  fromSheet(i){ const t=Object.values((i&&i.notes)||{}).filter(v=>typeof v==='string').join(' \n '), out=[], re=/\b(\d{2,3})(?:\s?-\s?(\d{2,3}))?\s?\+?\s?[Pp]oints?\b,?\s+([A-Z][A-Za-z&' ]{2,44})/g; let m;
    while((m=re.exec(t))){ const who=(m[3].match(this.KNOWN)||[])[0], n=+m[1]; if(!who||n<80||n>100||m[2]) continue;
      const by=m[3].slice(0,m[3].toLowerCase().indexOf(who.toLowerCase())+who.length).trim(), yr=(t.slice(m.index+m[0].length,m.index+m[0].length+6).match(/^\s*((?:19|20)\d{2})\b/)||[])[1];
      if(!out.some(x=>x.by.toLowerCase()===by.toLowerCase())) out.push({by,points:String(n),...(yr?{year:yr}:{}),basis:'sheet'}); }
    return out.slice(0,this.MAX); },
  /* Everything we hold for a wine, the sheet's first; one line per critic. */
  of(i){ if(!i) return []; const s=this.fromSheet(i), w=this.web(i).filter(x=>!s.some(y=>y.by.toLowerCase()===x.by.toLowerCase())); return [...s,...w].slice(0,this.MAX); },
  line(x){ return x.points?`${x.points} points, ${x.by}${x.year?' '+x.year:''}`:`${x.award}${new RegExp(x.by.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i').test(x.award)?'':', '+x.by}`; },
  /* The one worth a selling point: an award, or a score of GOOD or more. */
  best(i){ const xs=this.of(i).filter(x=>x.award||+x.points>=this.GOOD||(/^\d{2}(\.\d)?$/.test(x.points)&&+x.points<=20&&+x.points>=17)); return xs.sort((a,b)=>(+b.points||0)-(+a.points||0))[0]||null; },
  can(){ return typeof SellerCloud!=='undefined'&&SellerCloud.signedIn(); },
  /* Look one wine up, once: the shared space answers from its own record when another rep's brief already asked. */
  find(i){ if(this._off||!this.can()||!i||i.type==='spirit'||i.type==='beer'||this.searched(i)) return Promise.resolve(false);
    const ag=SellerAgency.id(), k=this.key(i), id=this._id(ag,k); if(this._busy[id]) return this._busy[id];
    const wine={producer:i.producer||'',name:i.name||'',vintage:i.vintage||'',region:i.region||'',country:i.country||'',type:i.type||'',appellation:i.appellation||i.sub||''};
    this._busy[id]=SellerCloud.acclaim(ag,k,wine).then(r=>{ if(r&&r.off){ this._off=true; return false; } if(r&&r.usage&&!r.cached){ try{ SellerCosts.search(r.usage); }catch(e){} } this.take(ag,k,r&&r.value,true); return true; },()=>false).finally(()=>{ delete this._busy[id]; });
    return this._busy[id]; },
  /* A shortlist's worth, a few at a time. Resolves to how many were looked up; never rejects. */
  async findFor(items){ const todo=(items||[]).filter(i=>i&&!this.searched(i)&&i.type!=='spirit'&&i.type!=='beer'); if(this._off||!this.can()||!todo.length) return 0; let next=0, n=0;
    const worker=async()=>{ while(next<todo.length){ const i=todo[next++]; if(await this.find(i)) n++; } };
    await Promise.all(Array.from({length:Math.min(this.AT_ONCE,todo.length)},worker)); if(n){ try{ SellerMatch._tell(); }catch(e){} } return n; },
};
