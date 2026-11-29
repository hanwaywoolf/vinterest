/* A new prospect from what the rep uploads (docs/seller.md "Uploading a prospect"): the restaurant's wine list, its menu
   and its cocktail list, as PDFs or photos, read into a prospect and matched against the catalogue. Nothing else comes
   in: no Teams restaurant, no sales (Carey, 28 and 29 Nov 2026).

   `read(kind, files)` reads one of the three (purpose seller_read; the wine list and menu through the prompts Teams'
   own upload uses, prompts/team-list.txt and team-menu.txt, the cocktails through prompts/seller-read-cocktails.txt), a
   PDF two pages a call and AT_ONCE calls at a time, each part tried again if its answer can't be read. `prospect()`
   turns the readings into a prospect: a wine read twice (its glass on the by-the-glass page, its bottle in its section)
   becomes one wine with both prices, every wine, dish and cocktail gets an id, and `about` says in a sentence what was
   read. `build()` loads it (SellerProspect.put), has Seller work out each wine's style and each dish's pours
   (SellerProspect.analyse) and loads it again with that; the brief's figures are then ready and Vinny can write.

   The prospect is kept on this device once built (SellerProspect.keep), with the brief Vinny writes for it. A PDF is cut into two-page files as it is picked
   (`cut`), so only a part over the Worker's 6MB limit can't be read (a photo, or two pages of heavy scans): MAX_FILE
   says so before any call is made. `review()` is what the rep checks before the brief is built: the counts, each part's yield and what
   has no price. */
const SellerIntake={
  PURPOSE:'seller_read', AT_ONCE:3, TRIES:2, MAX_FILE:4.2*1024*1024,
  CURRENCIES:[{code:'CAD',sym:'$',country:'CA',label:'CAD $'},{code:'USD',sym:'$',country:'US',label:'USD $'},{code:'GBP',sym:'£',country:'GB',label:'GBP £'},{code:'EUR',sym:'€',country:'',label:'EUR €'}],
  KINDS:{list:{label:'Wine list',key:'wines'},menu:{label:'Menu',key:'dishes'},drinks:{label:'Cocktail list',key:'cocktails'}},
  _tpl(kind){ return kind==='list'?_loadTextSync('prompts/team-list.txt'):kind==='menu'?_loadTextSync('prompts/team-menu.txt'):_loadTextSync('prompts/seller-read-cocktails.txt'); },
  /* The file's size as sent (base64 is a third larger than the file), and whether it can go. */
  tooBig(f){ return (f.data||'').length*0.75>this.MAX_FILE; },
  /* A PDF cut into two-page PDFs (pdf-lib, in Agency's bundle as VinterestPDF), so each call carries only the pages it
     reads: a long list is no dearer per call, never over the Worker's size limit as a whole, and no reader has to
     count pages. null when it's two pages or fewer, or can't be opened (then it goes whole, as before). */
  async cut(f){ const P=TeamData.PDF_PAGES; if(!f||f.kind!=='pdf'||typeof VinterestPDF==='undefined') return null;
    try{ const D=VinterestPDF.PDFDocument, src=await D.load(f.data,{ignoreEncryption:true}), n=src.getPageCount(), out=[]; if(n<=P) return null;
      for(let p=0;p<n;p+=P){ const to=Math.min(n,p+P), d=await D.create(); (await d.copyPages(src,Array.from({length:to-p},(_,i)=>p+i))).forEach(x=>d.addPage(x));
        out.push({kind:'pdf',data:await d.saveAsBase64(),span:to-p>1?`pages ${p+1} to ${to}`:`page ${p+1}`}); }
      return out; }catch(e){ return null; } },
  /* A picked file made ready: its parts where it could be cut, and whether any of it is too big to send. */
  async prepare(f){ const parts=await this.cut(f); return {...f,...(parts?{parts}:{}),big:parts?parts.some(p=>this.tooBig(p)):this.tooBig(f)}; },
  /* One call per two pages of a PDF, one per photo. */
  jobs(files){ const out=[], P=TeamData.PDF_PAGES;
    files.forEach(f=>{ const name=f.name||'file';
      if(f.parts){ f.parts.forEach(p=>out.push({f:p,label:`${name}, ${p.span}`,scope:'Read the whole document.'})); return; }
      if(f.kind==='pdf'){ const n=TeamData.pdfPages(f.data);
        for(let p=1;p<=n;p+=P){ const to=Math.min(n,p+P-1), span=to>p?`pages ${p} to ${to}`:`page ${p}`; out.push({f,label:n>1?`${name}, ${span}`:name,scope:n<=P?'Read the whole document.':`This PDF has ${n} pages. Read ONLY ${span}; another reader covers the rest.`}); } }
      else out.push({f,label:name,scope:'Read the whole image.'}); });
    return out; },
  /* Resolves to {rows, parts:[{label,n,failed}]}. onStep(done,total) as each part lands. */
  async read(kind,files,cur,onStep){ const jobs=this.jobs(files), tpl=this._tpl(kind).replace('{{currency}}',`${cur.code} (${cur.sym})`), key=this.KINDS[kind].key, parts=[]; let done=0, next=0;
    onStep&&onStep(0,jobs.length);
    const one=async(j,k)=>{ const block=j.f.kind==='pdf'?{type:'document',source:{type:'base64',media_type:'application/pdf',data:j.f.data}}:{type:'image',source:{type:'base64',media_type:'image/jpeg',data:j.f.data}};
      let rows=null, why='';
      for(let t=0;t<this.TRIES&&!rows;t++){ try{ const got=TeamData._json(await window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:[block,{type:'text',text:tpl.replace('{{scope}}',j.scope)}]}]})); if(got&&Array.isArray(got[key])) rows=got[key]; else why="the answer couldn't be read"; }catch(e){ why=(e&&e.message)||String(e); if(e&&(e.code==='rate_limited'||e.code==='body_too_large')) break; } }
      parts[k]={label:j.label,n:rows?rows.length:0,failed:!rows,why:rows?'':why,rows:rows||[]}; done++; onStep&&onStep(done,jobs.length); };
    const worker=async()=>{ while(next<jobs.length){ const k=next++; await one(jobs[k],k); } };
    await Promise.all(Array.from({length:Math.min(this.AT_ONCE,jobs.length)},worker));
    return {rows:parts.flatMap(p=>p.rows),parts:parts.map(({rows,...p})=>p)}; },

  /* ---- readings to a prospect ---- */
  _money(s,sym){ s=String(s||'').trim(); return s&&/^[\d.,]+$/.test(s)?sym+s:s; },
  /* One wine per bottle. Only a reading without its bottle price (the by-the-glass page) or the same line read twice
     joins another: two cuvées from one house at different prices stay two wines. */
  wines(rows,sym){ const kept=[];
    rows.map((r,i)=>TeamData._wine(r,i)).filter(w=>w.name).forEach(w=>{ w.glass=this._money(w.glass,sym); w.bottle=this._money(w.bottle,sym);
      const m=kept.find(k=>(k.vintage||null)===(w.vintage||null)&&(!k.bottle||!w.bottle||k.bottle===w.bottle)&&TeamData._same(k,w));
      if(!m){ kept.push(w); return; }
      if(!m.glass&&w.glass) m.glass=w.glass; if(!m.bottle&&w.bottle) m.bottle=w.bottle;
      if(w.other&&!String(m.other||'').includes(w.other)) m.other=[m.other,w.other].filter(Boolean).join(' · ');
      // The section a guest would look under is the bottle's own, not "By the glass".
      if(/glass/i.test(m.section||'')&&w.section&&!/glass/i.test(w.section)){ m.section=w.section; if(w.region) m.region=w.region; }
      if(!(m.grapes||[]).length&&(w.grapes||[]).length){ m.grapes=w.grapes; m.grapes_basis=w.grapes_basis; } });
    const ids=new Set(), uid=id=>{ let x=id, n=2; while(ids.has(x)) x=`${id}-${n++}`; ids.add(x); return x; }, count={};
    kept.forEach(w=>{ const id=TeamData.wineId(w); count[id]=(count[id]||0)+1; });
    return kept.map(w=>{ const {order,...r}=w, id=TeamData.wineId(w); return {id:uid(id+(count[id]>1&&w.vintage?'-'+w.vintage:'')),...r}; }); },
  dishes(rows,sym){ const seen=new Set(); return rows.map((r,i)=>TeamData._dish(r,i)).filter(x=>x.name).filter(x=>{ const id=TeamData.dishId(x); if(seen.has(id)) return false; seen.add(id); return true; }).map(x=>{ const {order,...r}=x; return {id:TeamData.dishId(x),...r,price:this._money(r.price,sym)}; }); },
  cocktails(rows,sym){ const seen=new Set(), s=x=>String(x||'').replace(/\s+/g,' ').trim();
    return rows.map(r=>({name:s(r&&r.n),section:s(r&&r.sec),spirit:s(r&&r.base),ingredients:(Array.isArray(r&&r.ing)?r.ing:[]).map(s).filter(Boolean),price:this._money(r&&r.pr,sym)})).filter(c=>c.name)
      .filter(c=>{ const id='c-'+TeamData._slug(c.name).slice(0,60); if(seen.has(id)) return false; seen.add(id); c.id=id; return true; }).map(({id,spirit,...c})=>({id,...c,...(spirit?{spirit}:{})})); },
  /* What was read, in a sentence or two: the prompts' line about the restaurant. Counted, never guessed. */
  about(v,ws,ds,cs){ const secs=[...new Set(ds.map(d=>d.section).filter(Boolean))], top=k=>{ const n={}; ws.forEach(w=>{ if(w[k]) n[w[k]]=(n[w[k]]||0)+1; }); return Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]); }, gl=ws.filter(w=>w.glass).length, list=xs=>xs.length>1?xs.slice(0,-1).join(', ')+' and '+xs[xs.length-1]:xs[0]||'';
    return [`${v.name} is a restaurant${v.city?' in '+v.city:''}.`,
      ds.length?`Its menu has ${ds.length} dishes${secs.length?' under '+list(secs.slice(0,6).map(s=>s.toLowerCase())):''}.`:'',
      `Its wine list has ${ws.length} wines${top('country').length?', most from '+list(top('country')):''}; ${gl?gl+' are poured by the glass':'none is printed by the glass'}.`,
      cs.length?`The bar lists ${cs.length} cocktails.`:'',
      `Prices are in ${v.currency.code}, exactly as the list prints them.`].filter(Boolean).join(' '); },
  /* form: {name, city, currency}; got: {list, menu, drinks} as read() returned them (menu and drinks may be absent). */
  prospect(form,got){ const cur=this.CURRENCIES.find(c=>c.code===form.currency)||this.CURRENCIES[0], s=x=>String(x||'').replace(/\s+/g,' ').trim();
    const ws=this.wines((got.list&&got.list.rows)||[],cur.sym), ds=this.dishes((got.menu&&got.menu.rows)||[],cur.sym), cs=this.cocktails((got.drinks&&got.drinks.rows)||[],cur.sym);
    const venue={name:s(form.name),city:s(form.city),region:s(form.region),country:cur.country,style:'',currency:{sym:cur.sym,code:cur.code}}; venue.about=this.about(venue,ws,ds,cs);
    return {rev:1,venue,source:{note:'Read from files the rep uploaded in the app.',at:Date.now()},wines:ws,dishes:ds,cocktails:cs}; },
  /* What the rep checks before the brief is built. */
  review(p,got){ const parts=['list','menu','drinks'].flatMap(k=>got[k]?got[k].parts.map(x=>({...x,kind:k})):[]);
    return {wines:p.wines.length,glass:p.wines.filter(w=>w.glass).length,dishes:p.dishes.length,cocktails:p.cocktails.length,unpriced:p.wines.filter(w=>!w.glass&&!w.bottle),
      failed:parts.filter(x=>x.failed),empty:parts.filter(x=>!x.failed&&!x.n),parts}; },
  /* Loads the prospect, has Seller read it, loads it again with that reading. Resolves to analyse()'s report. */
  async build(p){ SellerProspect.put(p);
    const r=await SellerProspect.analyse(); p.analysis=r.analysis; SellerProspect.put(p); SellerProspect.keep(p); // kept on this device from here on
    if(typeof SellerAsk!=='undefined') SellerAsk.reset();
    if(typeof SellerVinny!=='undefined') SellerVinny.set(null); // also tells the page the prospect changed
    return r.report; },
};
