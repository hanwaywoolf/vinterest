/* A PREVIEW, not the feature (docs/seller.md "Accounts and catalogue sync, as previews"): how an agency's own account
   and its catalogue's sync will work, drawn so they can be shown before they are built. Nothing here is saved, sent or
   applied: the people are samples, and a catalogue change is worked out from the real catalogue so its effect on the
   open prospect is true to the engine (the landing price is `SellerMatch.landing` at the new cost), but accepting one
   changes nothing. The screen says Preview wherever it draws this. */
const SellerAdmin={
  ROLES:{owner:{label:'Owner',sees:'Every prospect, the team, billing and the catalogue'},manager:{label:'Manager',sees:'Every prospect in their territories, and the catalogue'},rep:{label:'Rep',sees:'Their own prospects, and any shared with them'}},
  _team:null,
  team(){ if(this._team) return this._team; const me=SellerCloud.user(), cap=s=>s.charAt(0).toUpperCase()+s.slice(1), mine=SellerProspect.saved().length;
    this._team=[{name:me?cap(me):'You',email:'you@your-agency.example',role:'owner',territory:'Everywhere you sell',prospects:mine,seen:'Now',you:true},
      {name:'Sample: Jordan Avery',email:'jordan@your-agency.example',role:'manager',territory:'City and suburbs',prospects:14,seen:'Today'},
      {name:'Sample: Priya Nair',email:'priya@your-agency.example',role:'rep',territory:'West side',prospects:9,seen:'Yesterday'},
      {name:'Sample: Marc Tremblay',email:'marc@your-agency.example',role:'rep',territory:'Second city',prospects:6,seen:'3 days ago'}];
    return this._team; },
  invite(email,role){ const e=String(email||'').trim().toLowerCase(); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return 'An email address, please.'; if(this.team().some(p=>p.email===e)) return 'They are already on the team.';
    this.team().push({name:e,email:e,role:this.ROLES[role]?role:'rep',territory:'Not set',prospects:0,seen:'Invited',invited:true}); return null; },
  /* The three ways a catalogue comes in. `feed` is the one switched on in this preview. */
  SOURCES:[{k:'feed',title:'Live feed',line:'Your portfolio or order system, read every night. Prices, pack sizes, stock and what is in transit stay current with nothing to do.'},
    {k:'file',title:'Saved export',line:'Drop in the spreadsheet your system exports. Columns are matched to ours once and remembered for next time.'},
    {k:'manual',title:'By hand',line:'Change a price, mark a bottle out of stock or add a listing yourself. Useful between syncs, or for a one-off allocation.'}],
  columns(){ const m=SellerMarket.get(); return [[m.sku,'Listing number'],...this.COLUMNS.map(([a,b])=>[a==='Licensee price'?m.price:a,b])]; },
  COLUMNS:[['Product name','Name'],['Supplier','Producer'],['Vintage','Vintage'],['Licensee price','Price to the buyer'],['Units per case','Case size'],['Cases on hand','Stock'],['ETA','In transit']],
  _r(n){ return Math.round(n*20)/20; },
  /* What a sync would bring: a handful of changes taken from the real catalogue, the same every time, each with what
     it does to the prospect that is open. */
  changes(B){ const short=B.shortlist, onShort=new Set(short.map(f=>f.item.id)), all=SellerMatch.all(), rest=all.filter(f=>!onShort.has(f.item.id)), M=n=>TeamData.money(Math.round(n)), A=n=>SellerCatalogue.money(n,2), v=B.venue.name, out=[];
    const price=(f,pct)=>{ if(!f) return; const i=f.item, to=this._r(i.price*(1+pct/100)), was=f.landing.bottle, now=SellerMatch.landing({...i,price:to}).bottle, on=onShort.has(i.id);
      out.push({id:i.id,item:i,kind:'price',label:'Price',from:A(i.price),to:A(to),up:to>i.price,effect:on?(now!==was?`On ${v}'s shortlist. It would go on their list at ${M(now)}, was ${M(was)}, so the words about its price are held until someone reads them again.`:`On ${v}'s shortlist. It still goes on their list at ${M(was)}.`):f.out?null:`A fit for ${v}, not on the shortlist.`,touches:on}); };
    price(short[0],6); price(short[2]||short[1],-4);
    const s=short[1]; if(s){ out.push({id:s.item.id,item:s.item,kind:'stock',label:'Stock',from:SellerCatalogue.supply(s.item).line,to:'None on hand, next shipment in 3 weeks',up:true,effect:`On ${v}'s shortlist and in What to bring. Take it off the tasting list, or say when it lands.`,touches:true}); }
    price(rest.find(f=>!f.out&&f.item.kind==='wine'),3);
    const nv=rest.find(f=>f.item.vintage&&f.item.kind==='wine'&&f.out); if(nv) out.push({id:nv.item.id,item:nv.item,kind:'vintage',label:'Vintage',from:String(nv.item.vintage),to:String(Number(nv.item.vintage)+1),effect:null,touches:false});
    const gone=[...rest].reverse().find(f=>f.item.kind==='wine'&&(!nv||f.item.id!==nv.item.id)); if(gone) out.push({id:gone.item.id,item:gone.item,kind:'gone',label:'Delisted',from:'Listed',to:'No longer in the catalogue',up:true,effect:null,touches:false});
    return out; },
};
