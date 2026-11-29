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
      local:{countries:['Canada'],word:'Ontario',a:'An Ontario',adj:'Canadian'},
      pour:{ml:59,label:'2oz'},menuTax:null,shopToTrade:1,round:{under:200,small:5,large:10},
      calls:['champagne','prosecco','nzsb','pg','chard','provrose','pinot','cab','malbec','rioja','amarone','barolo','port','icewine'],ledgers:['qbo'],tiers:false,
      sku:'CSPC',stock:'our warehouse',price:'Licensee price',board:{name:'the LCBO',note:'The LCBO sets one price for every licensee.'}},
    'uk':{key:'uk',name:'the UK',country:'United Kingdom',locale:'en-GB',currency:'GBP',
      local:{countries:['England','Wales','United Kingdom'],word:'English',a:'An English',adj:'English'},
      pour:{ml:50,label:'50ml'},menuTax:{rate:0.2,word:'VAT'},shopToTrade:0.6,round:{under:100,small:1,large:5},
      calls:['champagne','prosecco','nzsb','pg','picpoul','chablis','provrose','malbec','rioja','port'],ledgers:['xero','sage'],tiers:true,
      sku:'Product code',stock:'our bond',price:'Trade price, duty paid, before VAT',board:null},
    'us':{key:'us',name:'the US',country:'United States',locale:'en-US',currency:'USD',
      local:{countries:['United States','USA'],word:'domestic',a:'A domestic',adj:'American'},
      pour:{ml:59,label:'2oz'},menuTax:null,shopToTrade:0.67,round:{under:200,small:1,large:5},
      calls:['champagne','prosecco','nzsb','pg','chard','sancerre','provrose','pinot','cab','malbec','barolo','port'],ledgers:['qbo'],tiers:true,states:true,
      sku:'SKU',stock:'our warehouse',price:'Wholesale price',board:null},
  },
  NAMES:{ontario:'ca-on',canada:'ca-on',uk:'uk','the uk':'uk','united kingdom':'uk',us:'us','the us':'us',usa:'us','united states':'us'},
  _over(){ try{ if(typeof window==='undefined') return null; const q=window.VINTEREST_MARKET||new URLSearchParams(location.search).get('market'); return q&&this.MARKETS[String(q).toLowerCase()]?String(q).toLowerCase():null; }catch(e){ return null; } },
  key(){ const o=this._over(); if(o) return o; const a=(typeof SellerCatalogue!=='undefined'&&SellerCatalogue.agency())||{}; return this.NAMES[String(a.market||'').toLowerCase()]||'ca-on'; },
  get(){ return this.MARKETS[this.key()]; },
  all(){ return Object.values(this.MARKETS); },
  /* In the US local wine is a state's, not the country's: Oregon wine in Portland, not anything American. */
  STATES:{California:['CA',/california|napa|sonoma|paso robles|santa barbara|central coast|mendocino|lodi|russian river|santa cruz|monterey|anderson valley/],Oregon:['OR',/oregon|willamette|dundee|rogue valley/],Washington:['WA',/washington|columbia valley|walla walla|yakima|red mountain/],'New York':['NY',/new york|finger lakes|long island|hudson valley|north fork/],Virginia:['VA',/virginia|monticello/],Texas:['TX',/texas|hill country/],Michigan:['MI',/michigan|leelanau|old mission/]},
  state(v){ const r=String((v&&v.region)||''), c=String((v&&v.city)||''), both=(r+' '+c).toLowerCase(); return Object.keys(this.STATES).find(n=>both.includes(n.toLowerCase())||r.trim().toUpperCase()===this.STATES[n][0]||new RegExp(',\\s*'+this.STATES[n][0]+'\\b').test(c))||null; },
  /* What local wine means for this restaurant: the words, and `test`, which says whether a wine (a list line or a
     catalogue shape) is one. A state where the market goes by state and we can tell which; else the market's own. */
  local(venue){ const m=this.get(), L=m.local, words=x=>[x.region,x.sub,x.appellation,x.text,x.name].filter(Boolean).join(' ').toLowerCase(), st=m.states?this.state(venue):null;
    if(st){ const re=this.STATES[st][1], an=/^[AEIOU]/.test(st)?'An':'A'; return {word:st,a:`${an} ${st}`,adj:st,state:st,test:x=>L.countries.includes(x.country)&&re.test(words(x))}; }
    return {...L,test:x=>L.countries.includes(x.country)}; },
  date(d,opt){ return (d instanceof Date?d:new Date(d)).toLocaleDateString(this.get().locale,opt||{day:'numeric',month:'short',year:'numeric'}); },
  /* A list price as a restaurant in this market would print it. */
  round(p){ const r=this.get().round; return p<r.under?Math.round(p/r.small)*r.small:Math.round(p/r.large)*r.large; },
  /* What the screens say beside a multiple where a menu price holds tax the cost doesn't. */
  taxNote(){ const t=this.get().menuTax; return t?`Menu prices include ${Math.round(t.rate*100)}% ${t.word}; what you pay us doesn't.`:null; },
};
