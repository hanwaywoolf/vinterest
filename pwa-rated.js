/* Vinterest — Rated: what a rating just told us, for the screen straight after it (RatedMoment).
   That screen used to say "Saved to My Wines" and ask three questions; the person had given us
   something and got nothing back. Now it opens on what their rating means, up to MAX findings, each
   from the engines as they stand, with no Claude call:
     - the match: what we'd have said against what they gave (or how many ratings until matches start);
     - where it stands among their wines of the type;
     - what it does to their record with its region or its grape. */
const Rated={
  MAX:3,
  _nth(n){ const t=n%100, u=n%10; return n+(t>10&&t<14?'th':u===1?'st':u===2?'nd':u===3?'rd':'th'); },
  findings(wine,rating,wines){
    if(!wine||!(rating>0)) return [];
    wines=wines||WineHistory.getAll();
    const me=TasteMatch._key(WineHistory.find(wine)||wine), t=TasteMatch._typeKey(wine), [one,many]=WineDNA.NOUNS[t]||['wine','wines'];
    const rest=wines.filter(w=>w.rating>0&&TasteMatch._typeKey(w)===t&&TasteMatch._key(w)!==me), n=rest.length+1;
    const nm=w=>`${WineDNA.shownName(w)} (${w.rating})`, out=[];
    // The match, held to what they gave. Left out where there was nothing to hold it to.
    const m=TasteMatch.assess(wine,wines.filter(w=>TasteMatch._key(w)!==me));
    if(m&&m.expected!=null){
      const d=rating-m.expected, near=Math.abs(d)<=TasteMatch.CAL_CLOSE, b=TasteMatch.band(m);
      const record=b&&b.checked?` We land within ${TasteMatch.CAL_CLOSE} points on ${b.close} of your other ${b.n} ${many}.`:'';
      out.push({key:'match',fig:d===0?'=':d>0?`+${d}`:`−${-d}`,tone:near?'good':'neutral',
        title:d===0?'Exactly what we expected':near?`Close: we said ${m.expected}`:d>0?`Better than we expected`:`Not what we expected`,
        body:near?`Your other ${many} pointed to ${m.expected}.${record}`:`We said ${m.expected}. This one teaches the match more than most, and it counts from your next scan.`});
    }else if(n<TasteMatch.MIN_SCORED){
      const left=TasteMatch.MIN_SCORED-n;
      out.push({key:'early',fig:`${n}/${TasteMatch.MIN_SCORED}`,tone:'neutral',title:`${left} more ${left===1?one:many} and matches start`,body:`Then every ${one} you scan tells you how much you'll like it, from your own ratings.`});
    }else if(n===TasteMatch.MIN_SCORED){
      out.push({key:'early',fig:`${n}/${n}`,tone:'good',title:`Matches are on for ${many}`,body:`The next ${one} you scan tells you how much you'll like it, from your own ratings.`});
    }
    // Where it stands. Ties share a place.
    if(rest.length>=3){
      const above=rest.filter(w=>w.rating>rating), below=rest.filter(w=>w.rating<rating), tied=rest.length-above.length-below.length, place=above.length+1;
      const next=[...above].sort((a,b)=>a.rating-b.rating)[0], under=[...below].sort((a,b)=>b.rating-a.rating)[0];
      out.push({key:'place',fig:this._nth(place),tone:place<=Math.ceil(n/4)?'good':'plain',
        title:place===1?(tied?`Level with your best ${many}`:`Your new favourite of ${n} ${many}`):`${tied?'Joint ':''}${this._nth(place)} of your ${n} ${many}`,
        body:!next&&!under?`You've given all ${n} the same rating.`:[next&&`Just behind ${nm(next)}`,under&&`${next?'ahead of':'Ahead of'} ${nm(under)}`].filter(Boolean).join(', ')+'.'});
    }
    // Its region, or its grape: whichever they have more of. A first is a finding too.
    const region=(typeof Regions!=='undefined'&&Regions.resolve(wine))||null, grape=(wine.grapes_basis!=='typical'&&(wine.grapes||[]).length)?WineDNA.grape(wine.grapes[0]):null;
    const same=[region&&{name:region,place:true,ws:rest.filter(w=>Regions.resolve(w)===region)},grape&&{name:grape,ws:rest.filter(w=>(w.grapes||[]).some(g=>WineDNA.grape(g)===grape))}].filter(Boolean);
    const best=same.filter(s=>s.ws.length).sort((a,b)=>b.ws.length-a.ws.length)[0], first=same.find(s=>!s.ws.length);
    if(best){
      const k=best.ws.length+1, avg=Math.round((best.ws.reduce((s,w)=>s+w.rating,0)+rating)/k), was=Math.round(WineDNA._mean(best.ws.map(w=>w.rating))), all=Math.round((rest.reduce((s,w)=>s+w.rating,0)+rating)/n);
      out.push({key:best.place?'region':'grape',fig:String(avg),tone:avg>all?'good':'plain',title:`Your average for ${best.name}, over ${k} ${many}`,
        body:`${avg===was?'It hasn\'t moved':`It was ${was}`}. Across all your ${many} you average ${all}.`});
    }else if(first&&rest.length) out.push({key:first.place?'region':'grape',fig:'1st',tone:'plain',title:first.place?`Your first ${one} from ${first.name}`:`Your first ${first.name}`,
      body:`One more and we can start to tell whether it's ${first.place?'the place':'the grape'} you like or just this bottle.`});
    return out.slice(0,this.MAX);
  },
};
Object.assign(window,{Rated});
