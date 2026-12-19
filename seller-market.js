/* The market an agency sells in (docs/seller.md "Markets"). Agency is one product in every market: what differs by
   market is here and nowhere else, so nothing in the matching, the words or the screens says "Ontario" or assumes
   dollars, ounces or a liquor board. The first three are Ontario (the first agency's), the UK and the US.

   A market sets: how money and dates are written; what "local" wine means there; the size of a sweet or fortified pour
   and how it is said; what a restaurant's menu price includes (VAT in the UK), which the screens say beside a multiple;
   `shopToTrade`, what the trade pays as a share of the shop price, used only to estimate a restaurant's multiple from
   shop prices (in Ontario the LCBO's licensee price is about the shelf price; elsewhere the trade pays well under it:
   these two are our estimates until an agency's own bottles on real lists say otherwise); how a price is rounded on a
   list; and what the agency's own fields are called (a listing number, where stock sits, who else lists the wine).

   The market is the agency's (`agency.market` in its catalogue). `?market=uk` or `window.VINTEREST_MARKET` shows the
   product as another market would see it, for a demo and the tests: the catalogue is still the one loaded. */
const SellerMarket={
  MARKETS:{
    'ca-on':{key:'ca-on',name:'Ontario',country:'Canada',locale:'en-CA',currency:'CAD',
      local:{countries:['Canada'],word:'Canadian',a:'A Canadian',adj:'Canadian'},
      pour:{ml:59,label:'2oz'},glass:{n:5,label:'5oz',unit:'oz',size:5,steps:[4,5,6,7,8,9]},spiritPour:{ml:30,label:'1oz'},menuTax:null,shopToTrade:1,round:{under:200,small:5,large:10},
      calls:['champagne','prosecco','nzsb','pg','chard','provrose','pinot','cab','malbec','rioja','amarone','barolo','port','icewine'],ledgers:['qbo'],tiers:false,home:'Ontario',
      regions:{Ontario:['ON',/ontario|niagara|prince edward county|lake erie|twenty mile|beamsville|short hills|pelee/],'British Columbia':['BC',/british columbia|okanagan|similkameen|vancouver island|fraser valley|naramata|kelowna/,'BC'],Quebec:['QC',/qu[eé]bec/],'Nova Scotia':['NS',/nova scotia|annapolis|tidal bay|gaspereau/]},
      sku:'CSPC',stock:'our warehouse',price:'Licensee price',board:{name:'the LCBO',note:'The LCBO sets one price for every licensee.'},
      position:[14,22,45,110],
      retail:{codes:['Core','VE'],limited:['Vint','SEAS','XMAS','SPCHS'],label:'the LCBO General List',short:'LCBO General List',note:'General List and Vintages Essentials: on the shelf at the shops',
        // What "Leave out" takes away (Martin, 10 Dec 2026: with it on he still saw LCBO wines): everything a guest can buy
        // at the LCBO, the general list and its Vintages, seasonal and specialty releases. Consignment and private orders stay.
        shelf:{short:'LCBO shelf',label:'the LCBO shelves',note:'The General List, Vintages Essentials and the Vintages, seasonal and specialty releases: wines a guest can buy at the LCBO'}}},
    'uk':{key:'uk',name:'the UK',country:'United Kingdom',locale:'en-GB',currency:'GBP',
      local:{countries:['England','Wales','United Kingdom'],word:'English',a:'An English',adj:'English'},
      pour:{ml:50,label:'50ml'},glass:{n:4,label:'175ml',unit:'ml',size:175,steps:[125,150,175,250]},spiritPour:{ml:25,label:'25ml'},menuTax:{rate:0.2,word:'VAT'},position:[7,11,22,55],shopToTrade:0.6,round:{under:100,small:1,large:5},
      calls:['champagne','prosecco','nzsb','pg','picpoul','chablis','provrose','malbec','rioja','port'],ledgers:['xero','sage'],tiers:true,
      sku:'Product code',stock:'our bond',price:'Trade price, duty paid, before VAT',board:null},
    'us':{key:'us',name:'the US',country:'United States',locale:'en-US',currency:'USD',
      local:{countries:['United States','USA'],word:'domestic',a:'A domestic',adj:'American'},
      pour:{ml:59,label:'2oz'},glass:{n:5,label:'5oz',unit:'oz',size:5,steps:[4,5,6,7,8,9]},spiritPour:{ml:44,label:'1.5oz'},menuTax:null,position:[9,14,28,70],shopToTrade:0.67,round:{under:200,small:1,large:5},
      calls:['champagne','prosecco','nzsb','pg','chard','sancerre','provrose','pinot','cab','malbec','barolo','port'],ledgers:['qbo'],tiers:true,
      regions:{California:['CA',/california|napa|sonoma|paso robles|santa barbara|central coast|mendocino|lodi|russian river|santa cruz|monterey|anderson valley/],Oregon:['OR',/oregon|willamette|dundee|rogue valley/],Washington:['WA',/washington|columbia valley|walla walla|yakima|red mountain/],'New York':['NY',/new york|finger lakes|long island|hudson valley|north fork/],Virginia:['VA',/virginia|monticello/],Texas:['TX',/texas|hill country/],Michigan:['MI',/michigan|leelanau|old mission/]},
      sku:'SKU',stock:'our warehouse',price:'Wholesale price',board:null},
  },
  /* Canada's other provinces share the first market's settings and differ in three things: the name said, whose wine
     is local, and the board that sets the price. `AREAS` is how a prospect is placed in one: its province as written,
     its abbreviation, or a city in it. */
  PROVINCES:{'Quebec':{board:'the SAQ'},'British Columbia':{board:'the BC Liquor Distribution Branch'},'Alberta':{board:'the AGLC'},'Manitoba':{board:'Manitoba Liquor & Lotteries'},'Saskatchewan':{board:'the SLGA'},'Nova Scotia':{board:'the NSLC'},'New Brunswick':{board:'ANBL'},'Newfoundland and Labrador':{board:'the NLC'},'Prince Edward Island':{board:'the PEILCC'}},
  AREAS:{ON:['Ontario',/toronto|ottawa|hamilton|mississauga|niagara|kingston|london, on|guelph|waterloo|kitchener|windsor|oakville|burlington|collingwood|muskoka|prince edward county/],QC:['Quebec',/qu[eé]bec|montr[eé]al|laval|gatineau|sherbrooke|trois-rivi[eè]res|mont-tremblant/],BC:['British Columbia',/vancouver|victoria|kelowna|whistler|okanagan|burnaby|surrey|richmond, b|penticton|nanaimo|tofino|squamish/],
    AB:['Alberta',/calgary|edmonton|banff|canmore|jasper|lethbridge|red deer|lake louise/],MB:['Manitoba',/winnipeg|brandon/],SK:['Saskatchewan',/saskatoon|regina/],NS:['Nova Scotia',/halifax|dartmouth|lunenburg|wolfville|cape breton/],NB:['New Brunswick',/moncton|fredericton|saint john/],NL:['Newfoundland and Labrador',/st\.? john's|newfoundland|labrador|corner brook/],PE:['Prince Edward Island',/charlottetown|summerside/]},
  area(v,codes){ const r=String((v&&v.region)||'').trim(), c=String((v&&v.city)||''), both=(r+' '+c).toLowerCase();
    return (codes||Object.keys(this.AREAS)).find(k=>{ const a=this.AREAS[k]; return a&&(r.toUpperCase()===k||both.includes(a[0].toLowerCase())||new RegExp(',\\s*'+k+'\\b').test(c)||a[1].test(both)); })||null; },
  NAMES:{ontario:'ca-on',canada:'ca-on',quebec:'ca-on','british columbia':'ca-on',alberta:'ca-on',manitoba:'ca-on',saskatchewan:'ca-on','nova scotia':'ca-on','new brunswick':'ca-on','newfoundland and labrador':'ca-on','prince edward island':'ca-on',uk:'uk','the uk':'uk','united kingdom':'uk',us:'us','the us':'us',usa:'us','united states':'us'},
  _over(){ try{ if(typeof window==='undefined') return null; const q=window.VINTEREST_MARKET||new URLSearchParams(location.search).get('market'); return q&&this.MARKETS[String(q).toLowerCase()]?String(q).toLowerCase():null; }catch(e){ return null; } },
  key(){ const o=this._over(); if(o) return o; const a=(typeof SellerCatalogue!=='undefined'&&SellerCatalogue.agency())||{}; return this.NAMES[String(a.market||'').toLowerCase()]||'ca-on'; },
  _prov:{},
  get(){ const m=this.MARKETS[this.key()]; if(m.key!=='ca-on'||this._over()) return m;
    const a=String(((typeof SellerCatalogue!=='undefined'&&SellerCatalogue.agency())||{}).market||''), p=this.PROVINCES[a]; if(!p) return m;
    return this._prov[a]||(this._prov[a]={...m,name:a,home:m.regions[a]?a:null,board:{name:p.board,note:`${p.board.replace(/^the /,'The ')} sets one price for every licensee.`}}); },
  all(){ return Object.values(this.MARKETS); },
  /* The retail shops' general list, where the market has one and the catalogue open is that market's own (another
     province's board has its own codes, which we don't hold yet). */
  retail(){ const m=this.get(); return m.retail&&m.board&&m.board.name==='the LCBO'?m.retail:null; },
  /* Local wine is a province's or a state's, never the whole country's: Ontario wine in Toronto, Okanagan wine in
     Vancouver, Oregon wine in Portland. Each market that goes by region lists its own (`regions`: the name, its
     abbreviation, the places that mark its wines, and a short word where the name is long), and `home` is the one
     assumed when a prospect doesn't say where it is. */
  state(v){ const rs=this.get().regions||{}, r=String((v&&v.region)||''), c=String((v&&v.city)||''), both=(r+' '+c).toLowerCase(); return Object.keys(rs).find(n=>both.includes(n.toLowerCase())||r.trim().toUpperCase()===rs[n][0]||new RegExp(',\\s*'+rs[n][0]+'\\b').test(c))||null; },
  /* What local wine means for this restaurant: the words, and `test`, which says whether a wine (a list line or a
     catalogue shape) is one. */
  local(venue){ const m=this.get(), L=m.local, rs=m.regions||{}, words=x=>[x.region,x.sub,x.appellation,x.text,x.name].filter(Boolean).join(' ').toLowerCase(), st=this.state(venue)||m.home||null;
    if(st&&rs[st]){ const re=rs[st][1], w=rs[st][2]||st, an=/^[AEIOU]/.test(w)?'An':'A'; return {word:w,a:`${an} ${w}`,adj:w,state:st,test:x=>L.countries.includes(x.country)&&re.test(words(x))}; }
    return {...L,test:x=>L.countries.includes(x.country)}; },
  /* The glass this restaurant pours (Martin, 11 Dec 2026: 5oz is the standard, but some pour 4 to 6oz and a large
     pour runs 8 or 9). The rep sets it for the prospect (`note('pour')`, in the market's own unit); until then it is
     the market's standard glass. `n` is glasses from a 750ml bottle, kept whole for the standard glass. */
  OZ:29.5735,
  glass(){ const g=this.get().glass||{n:5,label:'5oz',unit:'oz',size:5,steps:[5]}, set=typeof SellerProspect!=='undefined'?Number(SellerProspect.noted('pour')):0, size=set&&set>0?set:g.size;
    if(!size||size===g.size) return {...g,size:g.size,set:false};
    const ml=g.unit==='oz'?size*this.OZ:size; return {...g,size,n:Math.round(750/ml*10)/10,label:`${size}${g.unit}`,set:true}; },
  glasses(){ return this.glass().n; },
  setPour(size){ const g=this.get().glass||{}; SellerProspect.note('pour',size&&size!==g.size?size:null); if(typeof SellerMatch!=='undefined') SellerMatch._tell(); },
  date(d,opt){ return (d instanceof Date?d:new Date(d)).toLocaleDateString(this.get().locale,opt||{day:'numeric',month:'short',year:'numeric'}); },
  /* A list price as a restaurant in this market would print it. */
  round(p){ const r=this.get().round; return p<r.under?Math.round(p/r.small)*r.small:Math.round(p/r.large)*r.large; },
  /* What the screens say beside a multiple where a menu price holds tax the cost doesn't. */
  taxNote(){ const t=this.get().menuTax; return t?`Menu prices include ${Math.round(t.rate*100)}% ${t.word}; what you pay us doesn't.`:null; },
};
