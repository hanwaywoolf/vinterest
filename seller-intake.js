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
  PURPOSE:'seller_read', AT_ONCE:3, TRIES:2, LIMIT_TRIES:4, MAX_FILE:4.2*1024*1024,
  CURRENCIES:[{code:'CAD',sym:'$',country:'CA',label:'CAD $'},{code:'USD',sym:'$',country:'US',label:'USD $'},{code:'GBP',sym:'£',country:'GB',label:'GBP £'},{code:'EUR',sym:'€',country:'',label:'EUR €'}],
  KINDS:{list:{label:'Wine list',key:'wines'},menu:{label:'Menu',key:'dishes'},drinks:{label:'Cocktail list',key:'cocktails'},bar:{label:'Spirits and beer',key:'items'}},
  _tpl(kind){ return kind==='list'?_loadTextSync('prompts/team-list.txt'):kind==='menu'?_loadTextSync('prompts/team-menu.txt'):kind==='bar'?_loadTextSync('prompts/seller-read-bar.txt'):_loadTextSync('prompts/seller-read-cocktails.txt'); },
  /* The file's size as sent (base64 is a third larger than the file), and whether it can go. */
  tooBig(f){ return f.kind!=='text'&&(f.data||'').length*0.75>this.MAX_FILE; },
  /* A PDF cut into two-page PDFs (pdf-lib, in Agency's bundle as VinterestPDF), so each call carries only the pages it
     reads: a long list is no more expensive per call, never over the Worker's size limit as a whole, and no reader has to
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
      else if(f.kind==='text'){ const bits=this.pieces(f.data); bits.forEach((t,k)=>out.push({f:{kind:'text',data:t},label:bits.length>1?`${name}, part ${k+1}`:name,scope:bits.length>1?'This is one part of a longer page. Read all of this part; another reader covers the rest.':'Read the whole page.'})); }
      else out.push({f,label:name,scope:'Read the whole image.'}); });
    return out; },
  /* A page's text in pieces a reader can hold, cut between lines. */
  PIECE:9000,
  pieces(text){ const out=[]; let cur=''; String(text||'').split('\n').forEach(l=>{ if(cur.length+l.length+1>this.PIECE&&cur){ out.push(cur); cur=''; } cur+=(cur?'\n':'')+l; }); if(cur.trim()) out.push(cur); return out; },
  /* Resolves to {rows, parts:[{label,n,failed}]}. onStep(done,total) as each part lands. */
  async read(kind,files,cur,onStep){ const jobs=this.jobs(files), tpl=this._tpl(kind).replace('{{currency}}',`${cur.code} (${cur.sym})`), key=this.KINDS[kind].key, parts=[]; let done=0, next=0;
    onStep&&onStep(0,jobs.length);
    // A restaurant's page often holds several menus and its drinks. The menu is food only, and each dish says which menu it is on, so the rep can leave a seasonal one out.
    if(kind==='menu') jobs.forEach(j=>{ j.scope+=' Read FOOD only: leave out every drink (cocktails, wine, beer, spirits, soft drinks, coffee and tea). The page or file may hold more than one menu (lunch, dinner, a tasting menu, a holiday menu, bar snacks): add "menu" to each dish, the name of the menu it sits under as printed, or an empty string when there is only one.'; });
    const one=async(j,k)=>{ const block=j.f.kind==='text'?{type:'text',text:`The page, as the restaurant's website shows it:\n\n${j.f.data}\n\n---\n`}:j.f.kind==='pdf'?{type:'document',source:{type:'base64',media_type:'application/pdf',data:j.f.data}}:{type:'image',source:{type:'base64',media_type:'image/jpeg',data:j.f.data}};
      let rows=null, why='';
      // The Worker's limit on calls is waited out, never given up on: a 956-wine list once used every call the limit
      // allows, the menu's parts were all refused straight after it, and the prospect was built with no dishes.
      let waits=0;
      for(let t=0;t<this.TRIES&&!rows;t++){ try{ const got=TeamData._json(await window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:[block,{type:'text',text:tpl.replace('{{scope}}',j.scope)}]}]})); if(got&&Array.isArray(got[key])) rows=got[key]; else why="the answer couldn't be read"; }catch(e){ why=(e&&e.message)||String(e); if(e&&e.code==='body_too_large') break;
          if(e&&(e.code==='rate_limited'||e.status===429)){ const W=SellerProspect.LIMIT_WAIT_MS; if(waits>=this.LIMIT_TRIES) break; await SellerProspect._wait(W[Math.min(waits,W.length-1)]); waits++; t--; } } }
      parts[k]={label:j.label,n:rows?rows.length:0,failed:!rows,why:rows?'':why,rows:rows||[]}; done++; onStep&&onStep(done,jobs.length); };
    const worker=async()=>{ while(next<jobs.length){ const k=next++; await one(jobs[k],k); } };
    await Promise.all(Array.from({length:Math.min(this.AT_ONCE,jobs.length)},worker));
    return {rows:parts.flatMap(p=>p.rows),parts:parts.map(({rows,...p})=>p)}; },

  /* ---- a web address (docs/seller.md "A web address") ----
     A restaurant's own site, in place of files: `web(address)` asks the Worker's /agency-fetch for the page, finds
     where the wine list, the menu and the cocktail list are (a link's words and address, a PDF before a page), and
     brings each back as a file the same reader takes: a PDF cut as an upload is, a page as its text. One level of
     links is followed (a "Menus" page that only lists its PDFs). What it couldn't find it says, and the rep uploads
     that part. Nothing is guessed: a page with no prices on it is never passed off as a menu. */
  WORDS:{list:/\b(wine|wines|vin|vins|vino|vini|cellar|bottle list|by the glass)\b/i,drinks:/\b(cocktail|cocktails|drinks?|beverages?|bar menu|spirits|libations)\b/i,menu:/\b(menus?|dinner|food|lunch|carte|a la carte|kitchen|eat|dine|dining|restaurants?|mains)\b/i},
  SKIP:/brunch|breakfast|kids|children|catering|private|events?\b|gift|career|jobs|reserv|book(ing)?\b|contact|about|press|instagram|facebook|twitter|tiktok|linkedin|mailto|order online|delivery|take ?out|takeaway|shop|merch|privacy|terms|login|account|cart\b|newsletter|group|christmas|valentine|new year|happy hour|dessert/i,
  PREFER:{menu:/dinner|a la carte|main|evening|food/i,list:/wine list|wine/i,drinks:/cocktail/i},
  _get(url,file){ let res; try{ SellerCosts.fetched(); }catch(e){} return fetch(Platform.api('/agency-fetch'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url,...(file?{file:true}:{})})}).catch(()=>{ throw new Error("The website couldn't be reached from here."); })
      .then(r=>{ res=r; return r.json().catch(()=>null); }).then(j=>{ if(!res.ok||!j) throw Object.assign(new Error((j&&j.error)||"The website couldn't be read."),{code:j&&j.code}); return j; }); },
  /* How many prices a page's text holds: what tells a menu from a page about the restaurant. */
  /* A bare figure counts at the end of a line with words before it ("LOBSTER BISQUE COGNAC CREAM 24"), or alone on
     its line when it has two figures or more (Langdon Hall prints "39" under each dish): a slideshow's numbered dots
     (1, 2, 3 on lines of their own) once made BlueBlood's home page read as a menu. */
  prices(text){ return (String(text||'').match(/(?:[$£€]\s?\d{1,4}(?:\.\d{2})?)|(?:[A-Za-z][^\n]*[ \t])\d{1,3}(?:\.\d{2})?[ \t]*$|^[ \t]*\d{2,3}(?:\.\d{2})?[ \t]*$/gm)||[]).length; },
  /* The site's own map of its pages, as links: for a site whose pages are drawn in the browser, so the home page
     comes back with no links to follow (BlueBlood: its menu is at /menus/a-la-carte, listed only in its sitemap). */
  async sitemap(home){ let j; try{ j=await this._get(new URL('/sitemap.xml',home.url).href); }catch(e){ return []; }
    const urls=[...new Set((String(j.text||'').match(/https?:\/\/[^\s<>"]+/g)||[]))].slice(0,this.SITEMAP_MAX);
    return urls.map(u=>{ const href=u.replace(/^http:/,'https:'); let path=''; try{ path=decodeURIComponent(new URL(href).pathname); }catch(e){} return {href,text:path.replace(/[-_/.+]+/g,' ').trim()}; }).filter(l=>l.text); },
  SITEMAP_MAX:200,
  /* A page's links sorted into the three things we want, best first. */
  sort(page){ const host=h=>{ try{ return new URL(h).hostname.replace(/^www\./,''); }catch(e){ return ''; } }, home=host(page.url), out={list:[],menu:[],drinks:[]};
    (page.links||[]).forEach(l=>{ const path=(()=>{ try{ return decodeURIComponent(new URL(l.href).pathname); }catch(e){ return ''; } })(), words=(l.text+' '+path.replace(/[-_/.+\s]+/g,' ')).toLowerCase(), pdf=/\.pdf($|\?)/i.test(l.href), same=host(l.href)===home;
      if(l.href.replace(/[#?].*$/,'')===page.url.replace(/[#?].*$/,'')||this.SKIP.test(l.text)||(!pdf&&!same)) return; if(this.SKIP.test(path)&&!pdf) return;
      ['list','drinks','menu'].some(k=>{ if(!this.WORDS[k].test(words)) return false; out[k].push({...l,pdf,score:(pdf?4:0)+(this.PREFER[k].test(words)?2:0)+(this.WORDS[k].test(l.text)?1:0)-(k==='menu'&&this.SKIP.test(words)?3:0)}); return true; }); });
    Object.values(out).forEach(a=>a.sort((x,y)=>y.score-x.score)); return out; },
  async _image(j){ try{ const img=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=`data:${j.type};base64,${j.data}`; }), k=Math.min(1,1600/Math.max(img.width,img.height)), c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k); c.getContext('2d').drawImage(img,0,0,c.width,c.height); return c.toDataURL('image/jpeg',0.86).split(',')[1]; }catch(e){ return null; } },
  /* One link fetched and made into a file for the reader, or null with why. */
  /* A page drawn in the browser that came back empty is asked for once more after a pause: Cloudflare's browser
     turns pages away when several are asked for in a row. */
  SCRIPTED_WAIT_MS:6000,
  async _file(link,label,host){ let j=await this._get(link.href,true); if(j.kind==='page'&&j.scripted){ await new Promise(ok=>setTimeout(ok,window.VINTEREST_SCRIPTED_WAIT!=null?window.VINTEREST_SCRIPTED_WAIT:this.SCRIPTED_WAIT_MS)); try{ j=await this._get(link.href,true); }catch(e){} } const from=`${label} from ${host}`;
    if(j.kind==='pdf') return {file:await this.prepare({kind:'pdf',data:j.data,name:`${from} (PDF)`,web:j.url}),page:null};
    if(j.kind==='image'){ const data=await this._image(j); return data?{file:{kind:'image',data,name:`${from} (picture)`,web:j.url},page:null}:{file:null,page:null}; }
    return {file:this.prices(j.text)>=this.MIN_PRICES?{kind:'text',data:j.text,name:`${from} (web page)`,web:j.url}:null,page:j}; },
  /* A link that says it is both (a "Drink Menu" behind "Full Wine List") is read for both. */
  _also(link,kind){ const w=(link.text+' '+link.href.replace(/%20|[-_/.+]+/g,' ')).toLowerCase(); return ['list','drinks'].filter(k=>k!==kind&&this.WORDS[k].test(w)); },
  MIN_PRICES:6, MIN_TEXT:200,
  /* One address the rep gives for a list of a prospect already kept (Their lists): the page as its text, or the PDF or
     picture it is. The rep chose it, so a page is read whatever its prices; one with nothing on it is said to be empty. `fresh` is a
     prospect not built yet (the New prospect form), whose costs wait to be claimed. */
  async fromWeb(address,label,fresh){ let a=String(address||'').trim(); if(!a) throw new Error('Paste the address of the page first.'); if(!/^https?:\/\//i.test(a)) a='https://'+a;
    this._adding=!fresh; let j; try{ j=await this._get(a,true); }finally{ this._adding=false; }
    const host=j.host||(()=>{ try{ return new URL(j.url||a).hostname.replace(/^www\./,''); }catch(e){ return 'the web'; } })(), from=`${label||'Page'} from ${host}`;
    if(j.kind==='pdf') return this.prepare({kind:'pdf',data:j.data,name:`${from} (PDF)`,web:j.url});
    if(j.kind==='image'){ const data=await this._image(j); if(!data) throw new Error("That picture couldn't be opened."); return {kind:'image',data,name:`${from} (picture)`,web:j.url}; }
    if(String(j.text||'').trim().length<this.MIN_TEXT) throw new Error(j.scripted?"This site draws that page in the browser, and it couldn't be opened in one from here. Open it yourself, print it to a PDF and add that.":"That page came back with nothing on it to read. Save the page as a PDF and add that.");
    return {kind:'text',data:j.text,name:`${from} (web page)`,web:j.url}; },
  /* Resolves to {name, host, place:{city, region}|null, found:{list:[file], menu:[file], drinks:[file]}, missing:[kind], notes:[text]}. onStep(text) says what it's doing. */
  async web(address,onStep){ const say=t=>{ try{ onStep&&onStep(t); }catch(e){} }, found={list:[],menu:[],drinks:[]}, notes=[], L=this.KINDS;
    say('Opening their website'); const home=await this._get(address); if(home.kind!=='page'){ throw new Error('That address is a file, not a website. Download it and add it below.'); }
    const host=home.host, pools=this.sort(home), tried=new Set(), name=this.siteName(home.title,host), place=this.place(home.text);
    const take=async(kind,link)=>{ if(tried.has(kind+link.href)) return false; tried.add(kind+link.href); say(`Reading their ${L[kind].label.toLowerCase()}`);
      let got; const also=['list','drinks'].includes(kind)?this._also(link,kind):[]; try{ got=await this._file(link,L[kind].label,host); }catch(e){ notes.push(`${L[kind].label}: ${e.message}`); return false; }
      // A page's own links are looked through once, whether or not it was the thing itself: the menu page is where the wine list's PDF is linked.
      if(got.page){ const deeper=this.sort(got.page); ['list','drinks','menu'].forEach(k=>deeper[k].forEach(l=>{ if(!pools[k].some(x=>x.href===l.href)) pools[k].push({...l,deep:true}); })); Object.values(pools).forEach(a=>a.sort((x,y)=>y.score-x.score)); }
      if(!got.file&&got.page&&got.page.scripted) notes.push(`${L[kind].label}: ${got.page.url||link.href} is drawn in the browser and couldn't be opened from here. Open it, print it to a PDF and add it below.`);
      if(got.file){ found[kind].push(got.file); also.forEach(k=>{ if(!found[k].length){ found[k].push({...got.file,name:got.file.name.replace(L[kind].label,L[k].label)}); tried.add(k+link.href); } }); return true; }
      return false; };
    for(const kind of ['menu','list','drinks']){ for(let n=0;n<3&&!found[kind].length&&pools[kind].length;n++){ const link=pools[kind].find(l=>!tried.has(kind+l.href)); if(!link) break; await take(kind,link); } }
    // A second look once menu pages have shown their own links.
    for(const kind of ['list','drinks','menu']){ for(let n=0;n<2&&!found[kind].length;n++){ const link=pools[kind].find(l=>!tried.has(kind+l.href)); if(!link) break; await take(kind,link); } }
    // Still missing something: the site's own map of its pages, once, for the links the home page didn't give.
    if(['list','menu','drinks'].some(k=>!found[k].length)){ const more=this.sort({url:home.url,links:await this.sitemap(home)});
      ['list','drinks','menu'].forEach(k=>more[k].forEach(l=>{ if(!pools[k].some(x=>x.href===l.href)) pools[k].push({...l,map:true}); }));
      for(const kind of ['menu','list','drinks']){ for(let n=0;n<3&&!found[kind].length;n++){ const link=pools[kind].find(l=>!tried.has(kind+l.href)); if(!link) break; await take(kind,link); } } }
    // A one-page site: the page itself is the menu when it's full of prices.
    if(!found.menu.length&&this.prices(home.text)>=this.MIN_PRICES) found.menu.push({kind:'text',data:home.text,name:`Menu from ${host} (web page)`,web:home.url});
    // Wine printed on the drinks list or the menu, with no list of its own.
    if(!found.list.length){ const src=found.drinks[0]||found.menu[0]; if(src){ found.list.push({...src,name:src.name.replace(/^(Cocktail list|Menu)/,'Wines')}); notes.push(`No separate wine list was found, so the wines are read from their ${found.drinks[0]?'drinks list':'menu'}. If they have one, add it below.`); } }
    const missing=['list','menu','drinks'].filter(k=>!found[k].length);
    return {name,host,place,found,missing,notes}; },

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
  dishes(rows,sym){ const seen=new Set(), s=x=>String(x||'').replace(/\s+/g,' ').trim(); return rows.map((r,i)=>({...TeamData._dish(r,i),menu:s(r&&r.menu)})).filter(x=>x.name).filter(x=>{ const id=TeamData.dishId(x); if(seen.has(id)) return false; seen.add(id); return true; }).map(x=>{ const {order,...r}=x; return {id:TeamData.dishId(x),...r,price:this._money(r.price,sym)}; }); },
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
    const ws=this.wines((got.list&&got.list.rows)||[],cur.sym); let ds=this.dishes((got.menu&&got.menu.rows)||[],cur.sym), cs=this.cocktails((got.drinks&&got.drinks.rows)||[],cur.sym), ds0=ds; ds=SellerProspect.food({dishes:ds0,cocktails:cs});
    const venue={name:s(form.name),city:s(form.city),region:s(form.region),country:cur.country,style:'',currency:{sym:cur.sym,code:cur.code}}; venue.about=this.about(venue,ws,ds,cs);
    return {rev:1,venue,source:{note:'Read from files the rep uploaded in the app.',at:Date.now(),read:this.yields(got)},wines:ws,dishes:ds,cocktails:cs,...(got.bar?{bar:this.bar(got.bar.rows,cur.sym)}:{})}; },
  /* What each kind of file yielded, kept with the prospect so Their lists can say what was given and what was lost:
     how many parts were read, how many rows came of them, and any part that failed with why. Never the files. */
  yields(got){ const out={}; Object.keys(got||{}).forEach(k=>{ const g=got[k]; if(!g||!g.parts) return; const bad=g.parts.filter(x=>x.failed);
      out[k]={parts:g.parts.length,rows:g.rows?g.rows.length:g.parts.reduce((a,x)=>a+(x.n||0),0),failed:bad.map(x=>({label:x.label,why:x.why||''})).slice(0,40),empty:g.parts.filter(x=>!x.failed&&!x.n).length}; }); return out; },
  /* More of a prospect that is already kept (docs/seller.md "Their lists"): a menu that never came in, a dessert menu,
     pages of the wine list a reading lost. Rows join what is there by id (a wine, dish or cocktail read again fills
     what the first reading lacked, and never replaces it); then only the new wines and dishes are read for style and
     pours (SellerProspect.finish). Resolves to {added, failed, rows}. */
  async addTo(kind,files,onStep){ const p=SellerProspect.uploaded()&&SellerProspect._put; if(!p) throw new Error('Open a prospect you loaded yourself first.');
    const v=p.venue||{}, c=v.currency||{}, cur=this.CURRENCIES.find(x=>x.code===c.code)||{code:c.code||'',sym:c.sym||'$'}, got={};
    // (`_adding`: these reads are for the prospect open, so SellerCosts books them to it.)
    this._adding=true;
    try{ got[kind]=await this.read(kind,files,cur,(d,t)=>onStep&&onStep(kind,d,t));
      if(kind==='drinks') got.bar=await this.read('bar',files,cur,(d,t)=>onStep&&onStep('bar',d,t)); }
    finally{ this._adding=false; }
    const g=got[kind], bad=g.parts.filter(x=>x.failed); if(!g.rows.length&&!(got.bar&&got.bar.rows.length)) throw new Error(bad.length?`Nothing could be read: ${bad[0].why||'the reading failed'}.`:`No ${this.KINDS[kind].label.toLowerCase()} was found in ${files.length>1?'those files':'that file'}.`);
    const join=(old,fresh)=>{ const by=new Map((old||[]).map(x=>[x.id,x])); let added=0; fresh.forEach(x=>{ const o=by.get(x.id); if(!o){ by.set(x.id,x); added++; return; } Object.keys(x).forEach(k=>{ if(o[k]==null||o[k]===''||(Array.isArray(o[k])&&!o[k].length)) o[k]=x[k]; }); }); return {all:[...by.values()],added}; };
    let added=0;
    if(kind==='list'){ const j=join(p.wines,this.wines(g.rows,cur.sym)); p.wines=j.all; added=j.added; }
    if(kind==='drinks'){ const j=join(p.cocktails,this.cocktails(g.rows,cur.sym)); p.cocktails=j.all; added=j.added;
      const b=this.bar(got.bar.rows,cur.sym), nk=x=>String(x.name||'').toLowerCase(), have=p.bar||{spirits:[],beers:[]};
      ['spirits','beers'].forEach(k=>{ const seen=new Set((have[k]||[]).map(nk)); have[k]=[...(have[k]||[]),...b[k].filter(x=>!seen.has(nk(x)))]; }); if(have.spirits.length||have.beers.length) p.bar=have; }
    if(kind==='menu'){ const j=join(p.dishes,this.dishes(g.rows,cur.sym)); p.dishes=SellerProspect.food({dishes:j.all,cocktails:p.cocktails||[]}); added=j.added; }
    p.venue={...v,about:this.about(v,p.wines,p.dishes,p.cocktails||[])};
    const y=this.yields(got), src=p.source=p.source||{}; src.read=src.read||{}; Object.keys(y).forEach(k=>{ const o=src.read[k]; src.read[k]=o?{parts:o.parts+y[k].parts,rows:o.rows+y[k].rows,failed:y[k].failed,empty:(o.empty||0)+y[k].empty}:y[k]; }); src.added=Date.now();
    // What is new has no style or pour yet: note it as unread, so finish() reads it and nothing else.
    const a=p.analysis; if(a&&a.unread){ const st=a.styles||{}, pr=a.pairings||{}; a.unread={wines:p.wines.filter(w=>!st[w.id]).map(w=>w.id),dishes:p.dishes.filter(d=>!pr[d.id]).map(d=>d.id)}; }
    SellerProspect.put(p); SellerProspect.keep(p); if(typeof SellerAsk!=='undefined') SellerAsk.reset();
    if(typeof SellerNotice!=='undefined') SellerNotice.added(v.name,this.KINDS[kind].label.toLowerCase(),added,bad.length);
    if(a&&SellerProspect.gaps().n) await SellerProspect.finish().catch(()=>{});
    return {added,failed:bad,rows:g.rows.length}; },
  /* The back bar and the beer as printed: a spirit or a beer once, by its name. */
  bar(rows,sym){ const s=x=>String(x||'').replace(/\s+/g,' ').trim(), seen=new Set(), out={spirits:[],beers:[]};
    (rows||[]).forEach((r,i)=>{ const name=s(r&&r.n), k=r&&r.k==='beer'?'beer':'spirit', key=k+name.toLowerCase(); if(!name||seen.has(key)) return; seen.add(key);
      const base={id:(k==='beer'?'b-':'s-')+TeamData._slug(name).slice(0,40)+'-'+i,section:s(r.sec),name,cat:s(r.cat).toLowerCase(),size:s(r.size),price:this._money(r.pr,sym)};
      if(k==='beer') out.beers.push({...base,brewery:s(r.by),origin:s(r.from),format:s(r.fmt).toLowerCase()}); else out.spirits.push({...base,maker:s(r.by),origin:s(r.from)}); });
    return out; },
  /* The menus the dishes came from, in the order read, and which start left out: a holiday or a group menu isn't what
     the list is poured with most nights. One menu, or none named, is no choice at all. */
  SEASONAL:/christmas|xmas|new year|\bnye\b|valentine|easter|thanksgiving|mother'?s day|father'?s day|holiday|festive|winterlicious|summerlicious|restaurant week|group|private|banquet|catering|kids|children/i,
  menus(p){ const out=[]; (p.dishes||[]).forEach(d=>{ const name=d.menu||''; let m=out.find(x=>x.name===name); if(!m){ m={name,n:0,off:this.SEASONAL.test(name)}; out.push(m); } m.n++; }); return out.length>1?out:[]; },
  /* The prospect without the menus the rep left out, its sentence about the restaurant counted again. */
  without(p,off){ const cut=new Set(off||[]); if(!cut.size) return p; const dishes=p.dishes.filter(d=>!cut.has(d.menu||'')), venue={...p.venue}; venue.about=this.about(venue,p.wines,dishes,p.cocktails); return {...p,venue,dishes}; },
  /* Where the restaurant is, when its own page prints an address: "Toronto, ON M5K 1H6", "Chicago, IL 60601", "London W1F 0AB". */
  place(text){ const t=String(text||''), ca=/([A-Z][A-Za-z.' -]{2,28}),\s*(ON|BC|QC|AB|MB|SK|NS|NB|NL|PE)\s+[A-Z]\d[A-Z]\s?\d[A-Z]\d/.exec(t), us=/([A-Z][A-Za-z.' -]{2,28}),\s*([A-Z]{2})\s+\d{5}\b/.exec(t), uk=/\b([A-Z][a-z]+(?: [A-Z][a-z]+)?),?\s+[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/.exec(t), m=ca||us;
    if(m) return {city:m[1].trim().split(/\s{2,}|\n/).pop().trim(),region:m[2]}; if(uk) return {city:uk[1],region:''}; return null; },
  /* The restaurant's name from a page's title: the part that is the site's own name, never "Menus" or "Home". */
  siteName(title,host){ const parts=String(title||'').split(/\s[|\-–—·:]\s/).map(x=>x.trim()).filter(Boolean), n=x=>x.toLowerCase().replace(/[^a-z0-9]/g,''), h=n(String(host||'').split('.')[0]);
    const hit=parts.find(x=>n(x).length>3&&(h.includes(n(x))||n(x).includes(h)))||parts.find(x=>n(x.split(' ')[0]).length>3&&h.startsWith(n(x.split(' ')[0])));
    return (hit||parts.find(x=>!/^(menus?|home|welcome|food|dinner|lunch|drinks?|wine list|our menus?)$/i.test(x))||parts[0]||'').slice(0,60); },
  /* What the rep checks before the brief is built. */
  /* A file read for more than one list (`shared`: the kinds whose files are also another kind's, by name and size)
     has pages with nothing of each kind on them as a matter of course, so those pages aren't each called empty; only a
     kind that found nothing in the whole file is said (`none`). Martin, 8 Dec 2026: one PDF for every list read as
     three failures. */
  shared(F){ const sig=f=>(f.name||'')+'|'+(f.size||(f.data&&f.data.length)||(f.parts||[]).length), by={}; Object.entries(F).forEach(([k,fs])=>(fs||[]).forEach(f=>{ (by[sig(f)]=by[sig(f)]||new Set()).add(k); }));
    const out=new Set(); Object.values(by).forEach(ks=>{ if(ks.size>1) ks.forEach(k=>out.add(k)); }); if(out.has('drinks')) out.add('bar'); return [...out]; },
  review(p,got,o){ const sh=new Set((o&&o.shared)||[]), parts=['list','menu','drinks','bar'].flatMap(k=>got[k]?got[k].parts.map(x=>({...x,kind:k})):[]);
    const none=[...sh].filter(k=>got[k]&&!got[k].parts.some(x=>x.n)&&got[k].parts.some(x=>!x.failed));
    return {wines:p.wines.length,glass:p.wines.filter(w=>w.glass).length,dishes:p.dishes.length,cocktails:p.cocktails.length,spirits:p.bar?p.bar.spirits.length:0,beers:p.bar?p.bar.beers.length:0,unpriced:p.wines.filter(w=>!w.glass&&!w.bottle),
      failed:parts.filter(x=>x.failed),empty:parts.filter(x=>!x.failed&&!x.n&&!sh.has(x.kind)),none,shared:[...sh],parts}; },
  /* Loads the prospect, has Seller read it, loads it again with that reading. Resolves to analyse()'s report. */
  /* How long building takes, from the size of what was read: a call per WINES_PER wines and per DISHES_PER dishes,
     AT_ONCE at a time at about SECS_A_CALL each, and never faster than the Worker's limit on calls lets them through. */
  SECS_A_CALL:40, LIMIT_CALLS:40, LIMIT_SECS:300,
  eta(p){ const P=SellerProspect, calls=Math.ceil(((p&&p.wines)||[]).length/P.WINES_PER)+Math.ceil(((p&&p.dishes)||[]).length/P.DISHES_PER), secs=Math.max(calls*this.SECS_A_CALL/P.AT_ONCE,Math.floor(calls/this.LIMIT_CALLS)*this.LIMIT_SECS);
    return {calls,secs,words:secs<=75?'under a minute':secs<150?'about two minutes':`about ${Math.round(secs/60)} minutes`}; },
  /* A prospect being built: {name, did, total, eta, away}. `away` once the rep has left the screen to carry on. */
  building:null,
  _tellBuild(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-building')); }catch(e){} },
  /* The rep leaves the screen: the build carries on in this tab, and Vinny says when it's ready. */
  leave(){ const b=this.building; if(!b||b.away) return; b.away=true; this._tellBuild();
    SellerNotice.say(`I'm still working through ${b.name}'s list, ${b.eta.words} in all. Carry on: I'll tell you when it's ready. Keep this tab open until then.`); },
  /* Reads style and pours for a prospect just read, then keeps it. The prospect the rep had open goes back on screen
     while the calls run, so a long list never leaves a half-read prospect in front of them. Still on the screen when
     it finishes, the new prospect opens (resolves to the report, as before); gone away, it is kept and Vinny's notice
     opens it. */
  async build(p){ const prev=SellerProspect.openId(), name=(p.venue||{}).name||'The prospect';
    this.building={name,did:0,total:0,eta:this.eta(p),away:false,at:Date.now()}; this._building=true; this._tellBuild();
    SellerProspect.put(p);
    const run=SellerProspect.analyse({onStep:(d,t)=>{ if(this.building){ this.building.did=d; this.building.total=t; this._tellBuild(); } }});
    if(prev){ try{ SellerProspect.open(prev); }catch(e){} }
    let r; try{ r=await run; }catch(e){ this.building=null; this._building=false; this._tellBuild(); SellerNotice.buildFailed(e); throw e; }
    const away=this.building&&this.building.away; this.building=null; this._tellBuild();
    p.analysis=r.analysis;
    if(away){ SellerProspect.keep(p,{quiet:true}); this._building=false; SellerNotice.ready(name,p.id,r.report); return {...r.report,away:true,id:p.id}; }
    SellerProspect.put(p); SellerProspect.keep(p); this._building=false; // kept on this device from here on
    if(typeof SellerAsk!=='undefined') SellerAsk.reset();
    if(typeof SellerVinny!=='undefined') SellerVinny.set(null); // also tells the page the prospect changed
    SellerNotice.built(name,r.report);
    return r.report; },
};

/* What is running in this tab that the rep is waiting on, for the bar at the top of every page (SellerProgress): a
   prospect being built (how far, and about how long is left, from how fast its parts have come back), a reading being
   finished, the brief being written. Each is {k, label, did, total, left} with did and total null when it can't say how far. */
const SellerWork={
  left(b,now){ now=now||Date.now(); if(!b) return null; const el=(now-b.at)/1000; if(b.total&&b.did>0) return Math.max(0,el/b.did*(b.total-b.did)); return Math.max(0,b.eta.secs-el); },
  /* How far along, 0 to 1, moving with the clock between parts as a download's bar does: the parts done, then the
     time gone against the time gone and left, never past the next part until it lands, never quite full. */
  frac(b,now){ now=now||Date.now(); if(!b||!b.total) return null; const did=Math.min(b.did||0,b.total), base=did/b.total, el=Math.max(0,(now-b.at)/1000), left=this.left(b,now);
    const t=left==null?base:el/(el+Math.max(1,left)); return Math.min(0.99,Math.max(base,Math.min(t,(did+0.9)/b.total))); },
  words(secs){ return secs==null?'':secs<45?'under a minute left':secs<100?'about a minute left':`about ${Math.round(secs/60)} minutes left`; },
  jobs(now){ const out=[], b=SellerIntake.building;
    const add=(k,label,j)=>out.push({k,label,did:j&&j.total?j.did:null,total:(j&&j.total)||null,left:j?this.left(j,now):null,frac:this.frac(j,now)});
    if(b) add('build',`Building ${b.name}`,b);
    try{ if(SellerProspect.finishing) add('finish','Finishing the reading',SellerProspect.progress); }catch(e){}
    try{ if(SellerVinny.writing()) add('brief','Vinny is writing the brief',SellerVinny.progress); }catch(e){}
    return out; },
};
Object.assign(window,{SellerWork});
