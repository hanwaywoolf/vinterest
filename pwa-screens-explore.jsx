/* Vinterest PWA — Region, Varietal, Similar Wines explore screens */

/* Shared Claude-fetch hook, cached for the visit (Cache, session) */
function useClaudeData(cacheKey, prompt, wine, purpose){
  const [data,setData]=React.useState(null);
  const [loading,setLoading]=React.useState(true);
  const [error,setError]=React.useState(null);
  React.useEffect(()=>{
    if(!wine){setLoading(false);return;}
    const cached=Cache.getText(cacheKey,{session:true});
    if(cached){try{setData(JSON.parse(cached));setLoading(false);return;}catch(e){}}
    (async()=>{
      try{
        const text=await window.claude.complete({purpose:purpose||'explore_info',messages:[{role:'user',content:prompt}]});
        let cleaned=text.replace(/```json|```/g,'').trim();
        const s=cleaned.indexOf('{'),e=cleaned.lastIndexOf('}');
        if(s>=0&&e>s) cleaned=cleaned.slice(s,e+1);
        const result=JSON.parse(cleaned);
        Cache.set(cacheKey,result,{session:true});
        setData(result);
      }catch(err){setError(err.message);}
      finally{setLoading(false);}
    })();
  },[cacheKey]);
  return {data,loading,error};
}

function ExploreLoading(){ const T=useTheme(), cr=T.lift(C.cr);
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14}}>
      <div style={{width:44,height:44,borderRadius:22,border:'3px solid rgba(0,0,0,0.07)',borderTopColor:cr,animation:'vspin 0.85s linear infinite'}}/>
      <span style={{fontSize:16,color:T.mid,fontFamily:C.P}}>Loading…</span>
      <style>{`@keyframes vspin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

/* ── REGION SCREEN ── */
function RegionScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const wine=React.useMemo(()=>{
    try{return Handoff.scanResult.get({}).wine||null;}
    catch(e){return null;}
  },[]);

  const region=wine?.sub_region||wine?.region||'Unknown Region';
  const country=wine?.country||'';
  const prompt=`You are a wine expert. Tell me about the ${region} wine region in ${country}. Return ONLY valid JSON (no markdown): {"about":"2 engaging sentences about this region","climate":"1 sentence about climate and terroir","key_varietals":["Grape1","Grape2","Grape3"],"notable_producers":["Producer1","Producer2","Producer3"],"food_culture":"1 sentence about local food and wine pairing","fun_fact":"1 surprising or interesting fact"}`;

  const {data,loading}=useClaudeData(`vinterest_region_${region}`,prompt,wine);

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:cr,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:'rgba(255,255,255,0.2)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col="#fff"/>
        </div>
        <div style={{flex:1}}>
          <div style={{fontSize:19,fontWeight:700,color:'#fff',fontFamily:C.P,lineHeight:1.2}}>{region}</div>
          <div style={{fontSize:15,color:'rgba(255,255,255,0.65)',fontFamily:C.P}}>{country}</div>
        </div>
        <Icon n="globe" sz={22} col="rgba(255,255,255,0.35)"/>
      </div>

      {loading?<ExploreLoading/>:(
        <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'14px 16px',display:'flex',flexDirection:'column',gap:12}}>
          <Card style={{padding:14}}>
            <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>About {region}</div>
            <div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.65}}>{data?.about||'Information unavailable.'}</div>
            {data?.climate&&(
              <div style={{marginTop:10,padding:'10px 12px',borderRadius:10,background:T.soft,border:`1px solid ${T.line}`}}>
                <div style={{fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P,marginBottom:3}}>Climate &amp; Terroir</div>
                <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{data.climate}</div>
              </div>
            )}
          </Card>

          {data?.key_varietals?.length>0&&(
            <Card style={{padding:12}}>
              <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>Key Varietals</div>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {data.key_varietals.map((g,i)=>(
                  <span key={i} onClick={()=>nav('varietal')} style={{padding:'5px 14px',borderRadius:20,background:i===0?T.crSoft:T.soft,color:i===0?T.ink:T.ink2,fontSize:15,fontWeight:i===0?600:500,fontFamily:C.P,border:`1px solid ${i===0?_alpha(cr,0.4):T.line}`,cursor:'pointer'}}>{g}</span>
                ))}
              </div>
            </Card>
          )}

          {data?.notable_producers?.length>0&&(
            <Card style={{padding:12}}>
              <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>Notable Producers</div>
              <div style={{display:'flex',flexDirection:'column',gap:6}}>
                {data.notable_producers.map((p,i)=>(
                  <div key={i} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 10px',borderRadius:10,background:T.soft}}>
                    <div style={{width:30,height:30,borderRadius:7,background:T.crSoft,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                      <Icon n="wine" sz={14} col={cr}/>
                    </div>
                    <span style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P}}>{p}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {data?.food_culture&&(
            <Card style={{background:T.greenBg,boxShadow:'none',border:`1px solid ${T.green}25`,padding:12}}>
              <div style={{fontSize:15,fontWeight:600,color:T.green,fontFamily:C.P,marginBottom:4}}>Food &amp; Wine Culture</div>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{data.food_culture}</div>
            </Card>
          )}

          {data?.fun_fact&&(
            <Card style={{background:T.amberBg,boxShadow:'none',border:`1px solid ${T.amber}25`,padding:12}}>
              <div style={{fontSize:15,fontWeight:600,color:T.amber,fontFamily:C.P,marginBottom:4}}>Did You Know?</div>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{data.fun_fact}</div>
            </Card>
          )}

          <Btn full onClick={()=>nav('similar')}>See Similar Wines</Btn>
          <div style={{height:8}}/>
        </div>
</div>
      )}
    </div>
  );
}

/* ── VARIETAL SCREEN ── */
function VarietalScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const wine=React.useMemo(()=>{
    try{return Handoff.scanResult.get({}).wine||null;}
    catch(e){return null;}
  },[]);

  const grape=wine?.grapes?.[0]||'Unknown Varietal';
  const prompt=`You are a wine expert. Tell me about the ${grape} grape variety as it relates to wines like ${wine?.name||'this wine'} from ${wine?.region||'its region'}. Return ONLY valid JSON (no markdown): {"about":"2 engaging sentences","body":0.7,"tannins":0.6,"acidity":0.7,"sweetness":0.1,"body_desc":"plain language body description","tannin_desc":"plain language tannin description","typical_regions":["Region, Country"],"food_pairings":["Food1","Food2","Food3","Food4"],"similar_varietals":["Grape1","Grape2","Grape3"],"aging_note":"1 sentence on aging potential"}`;

  const {data,loading}=useClaudeData(`vinterest_varietal_${grape}`,prompt,wine);

  const tasteTiles=data?[
    {name:'Body',   val:data.body??0.7,  desc:data.body_desc||'',   lo:'Light',    hi:'Full',    col:'#8B1A2F'},
    {name:'Tannins',val:data.tannins??0.6,desc:data.tannin_desc||'',lo:'Silky',    hi:'Grippy',  col:'#7B5EA7'},
    {name:'Acidity',val:data.acidity??0.7,desc:'',                   lo:'Mellow',   hi:'Zingy',   col:T.green},
    {name:'Sweetness',val:data.sweetness??0.1,desc:'',               lo:'Bone Dry', hi:'Sweet',   col:T.amber},
  ]:[];

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:T.dark?T.card:C.crDeep,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:'rgba(255,255,255,0.1)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col="#fff"/>
        </div>
        <div style={{flex:1}}>
          <div style={{fontSize:19,fontWeight:700,color:'#fff',fontFamily:C.P}}>{grape}</div>
          <div style={{fontSize:15,color:'rgba(255,255,255,0.45)',fontFamily:C.P}}>Grape Varietal</div>
        </div>
        <Icon n="wine" sz={22} col="rgba(255,255,255,0.25)"/>
      </div>

      {loading?<ExploreLoading/>:(
        <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'14px 16px',display:'flex',flexDirection:'column',gap:12}}>
          <Card style={{padding:14}}>
            <div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.65}}>{data?.about}</div>
          </Card>

          {tasteTiles.length>0&&(
            <div>
              <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>Taste Characteristics</div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                {tasteTiles.map((t,i)=>(
                  <div key={i} style={{background:T.glass,borderRadius:14,padding:'10px',border:`1px solid ${T.line}`}}>
                    <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,marginBottom:2}}>{t.name}</div>
                    {t.desc&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.3,marginBottom:6}}>{t.desc}</div>}
                    <Prog val={t.val} col={t.col} h={5}/>
                    <div style={{display:'flex',justifyContent:'space-between',marginTop:3}}>
                      <span style={{fontSize:13,color:'#bbb',fontFamily:C.P}}>{t.lo}</span>
                      <span style={{fontSize:13,fontWeight:700,color:t.col,fontFamily:C.P}}>{t.val>=.7?t.hi:t.val>=.4?'Medium':t.lo}</span>
                      <span style={{fontSize:13,color:'#bbb',fontFamily:C.P}}>{t.hi}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data?.typical_regions?.length>0&&(
            <Card style={{padding:12}}>
              <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>Famous In</div>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {data.typical_regions.map((r,i)=>(
                  <span key={i} style={{padding:'5px 13px',borderRadius:20,background:T.soft,color:T.ink2,fontSize:15,fontWeight:500,fontFamily:C.P,border:`1px solid ${T.line}`}}>{r}</span>
                ))}
              </div>
            </Card>
          )}

          {data?.food_pairings?.length>0&&(
            <Card style={{padding:12}}>
              <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>Food Pairings</div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7}}>
                {data.food_pairings.map((f,i)=>(
                  <div key={i} style={{background:T.soft,borderRadius:10,padding:'10px 8px',textAlign:'center',border:`1px solid ${T.line}`}}>
                    <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,fontWeight:500}}>{f}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {data?.similar_varietals?.length>0&&(
            <Card style={{padding:12}}>
              <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>If You Like This, Try…</div>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {data.similar_varietals.map((g,i)=>(
                  <span key={i} style={{padding:'5px 13px',borderRadius:20,background:T.crSoft,color:T.ink,fontSize:15,fontWeight:600,fontFamily:C.P,border:`1px solid ${_alpha(cr,0.4)}`}}>{g}</span>
                ))}
              </div>
            </Card>
          )}

          {data?.aging_note&&(
            <Card style={{background:T.amberBg,boxShadow:'none',border:`1px solid ${T.amber}25`,padding:12}}>
              <div style={{fontSize:15,fontWeight:600,color:T.amber,fontFamily:C.P,marginBottom:4}}>Aging Potential</div>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{data.aging_note}</div>
            </Card>
          )}

          <Btn full onClick={()=>nav('similar')}>See Similar Wines</Btn>
          <div style={{height:8}}/>
        </div>
</div>
      )}
    </div>
  );
}

/* ── SIMILAR WINES SCREEN ── */
function SimilarWinesScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const wine=React.useMemo(()=>{
    try{return Handoff.scanResult.get({}).wine||null;}
    catch(e){return null;}
  },[]);

  const wineName=wine?.name||'this wine';
  const prompt=`You are a sommelier. Suggest 5 wines similar to ${wineName} (${wine?.type||'red'}, ${wine?.region||''}, ${wine?.grapes?.[0]||''}). Return ONLY valid JSON (no markdown): {"wines":[{"name":"Wine Name","producer":"Producer","region":"Region","country":"Country","type":"red|white|rosé|sparkling","grapes":["Grape"],"why_similar":"1 sentence explanation","step":"same|step_up|step_down","approx_price_usd":45}]}. Mix of same-price, cheaper, and pricier options.`;

  const {data,loading}=useClaudeData(`vinterest_similar_${wineName}`,prompt,wine);

  const typeColors={red:'#8B1A2F',white:'#B8963E','rosé':'#C47A8A',rose:'#C47A8A',sparkling:'#5E8FA8'};
  const colFor=t=>typeColors[(t||'red').toLowerCase().replace('é','e')]||cr;
  const badge={same:{l:'Similar price',bg:T.greenBg,col:T.green},step_up:{l:'Step up',bg:T.amberBg,col:T.amber},step_down:{l:'Better value',bg:T.crSoft,col:cr}};

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 16px 12px',borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
            <Icon n="back" sz={16} col={T.ink}/>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:19,fontWeight:700,color:T.ink,fontFamily:C.P}}>Similar Wines</div>
            <div style={{fontSize:15,color:T.mid,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>Based on {wineName}</div>
          </div>
          <Icon n="compass" sz={20} col={T.mid}/>
        </div>
      </div>

      {loading?<ExploreLoading/>:(
        <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'12px 16px',display:'flex',flexDirection:'column',gap:10}}>
          {(data?.wines||[]).map((w,i)=>{
            const col=colFor(w.type);
            const b=badge[w.step]||{l:'',bg:'',col:''};
            return(
              <Card key={i} style={{padding:12,cursor:'pointer'}} onClick={()=>{
                // A suggestion, not a scan: nothing is saved to history and no style figures are
                // invented for it (the match reads its grape and region instead).
                Handoff.openWine({
                  demo:false,source:'suggestion',
                  wine:{...w,tasting_notes:[],food_pairings:[],price_usd:w.approx_price_usd,
                    description:w.why_similar,why_you_will_like_this:w.why_similar,confidence:'high'},
                });
                nav('identified');
              }}>
                <div style={{display:'flex',gap:12,alignItems:'flex-start'}}>
                  <div style={{width:44,height:58,borderRadius:8,background:col+'15',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:`1px solid ${col}25`}}>
                    <Icon n="wine" sz={19} col={col}/>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:6}}>
                      <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.2,flex:1}}>{WineDNA.shownName(w)}</div>
                      {w.approx_price_usd&&<span style={{fontSize:15,fontWeight:700,color:T.ink2,fontFamily:C.P,flexShrink:0}}>${w.approx_price_usd}</span>}
                    </div>
                    <div style={{fontSize:15,color:T.mid,fontFamily:C.P,marginTop:2}}>{[w.region,w.country].filter(Boolean).join(' · ')}</div>
                    <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,marginTop:4,lineHeight:1.45,fontStyle:'italic'}}>{w.why_similar}</div>
                    <div style={{display:'flex',gap:6,marginTop:6,alignItems:'center',flexWrap:'wrap'}}>
                      <Pill sm style={{background:col+'12',color:col,border:`1px solid ${col}25`,textTransform:'capitalize'}}>{w.type||'Red'}</Pill>
                      {w.grapes?.[0]&&<Pill sm>{w.grapes[0]}</Pill>}
                      {b.l&&<span style={{fontSize:13,fontWeight:600,color:b.col,fontFamily:C.P,padding:'2px 8px',borderRadius:20,background:b.bg,marginLeft:'auto'}}>{b.l}</span>}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
          <div style={{height:8}}/>
        </div>
</div>
      )}
    </div>
  );
}

/* ── STYLE EXPLORE SCREEN ── */
/* Explore Next detail: teaches one style (what it tastes like, why, how to spot it, what to ask
   for) from the curated catalogue, then suggests real bottles priced around the user's usual
   spend. Opened from WineDNA's Explore Next; the style and reasoning come from ExploreNext. */
function StyleExploreScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const cfg=React.useMemo(()=>{
    try{return Handoff.styleExplore.get();}
    catch(e){return null;}
  },[]);
  const allWines=WineHistory.getAll();
  const fit=React.useMemo(()=>cfg&&cfg.id?ExploreNext.forStyle(cfg.id,allWines,cfg.label):null,[]);
  const style=fit&&fit.style;
  const typeKey=style?style.type:(cfg&&cfg.typeKey)||'red';
  const typeWines=allWines.filter(w=>(w.type||'').toLowerCase().replace('é','e')===typeKey);

  const rc=Regional.current();
  const budget=SommelierScript.budget(typeWines,rc);
  const [bottles,setBottles]=React.useState(null);
  const [loading,setLoading]=React.useState(false);
  const [inLearn,setInLearn]=React.useState(()=>!!style&&ExploreNext.inLearn(style.id));
  const [copied,setCopied]=React.useState(false);
  const cacheKey=style?`vinterest_se4_${style.id}_${rc.code}_${budget||'nob'}`:null;

  React.useEffect(()=>{
    if(!style) return;
    const cached=Cache.getText(cacheKey);
    if(cached){ try{ setBottles(JSON.parse(cached)); return; }catch(e){} }
    setLoading(true);
    const spend=budget
      ?`My usual spend on ${typeKey} wine is ${budget}. Make "value" a good bottle at the low end of that range or just below it, "mid-range" squarely inside it, "step-up" a little above it, and "splurge" a special-occasion bottle.`
      :`Spread the four across everyday, good-value, special and splurge prices.`;
    const prompt=`You are a sommelier helping someone try ${style.name} (${style.region}, ${style.country}; grapes: ${style.grapes.join(', ')}) for the first time. Suggest exactly 4 specific, real, widely available bottles of this style that someone in ${rc.label} could actually buy, one for each tier: "value", "mid-range", "step-up", "splurge". ${spend} Prices must be realistic current retail prices in ${rc.code}, as plain numbers. For each, give one sentence on what makes that bottle a good introduction to the style. Return ONLY valid JSON, no markdown: {"wines":[{"tier":"value|mid-range|step-up|splurge","name":"Full wine name","producer":"Producer","vintage":"year or NV","price_local":NUMBER,"why":"one sentence"}]}`;
    window.claude.complete({purpose:'explore',messages:[{role:'user',content:prompt}]})
      .then(text=>{
        let c=text.replace(/```json|```/g,'').trim();
        const i=c.indexOf('{'),j=c.lastIndexOf('}');
        if(i>=0&&j>i) c=c.slice(i,j+1);
        const order={value:0,'mid-range':1,'step-up':2,splurge:3};
        const list=(JSON.parse(c).wines||[]).filter(w=>w&&w.name).sort((a,b)=>(order[a.tier]??9)-(order[b.tier]??9));
        if(list.length) Cache.set(cacheKey,list);
        setBottles(list);
      })
      .catch(()=>setBottles([]))
      .finally(()=>setLoading(false));
  },[]);


  const col=T.lift((typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[typeKey])||C.cr);
  const cap={fontSize:12,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P};
  const section=(title,children,testid)=>(
    <div data-testid={testid} style={{padding:'18px 0',borderTop:`1px solid ${T.line}`}}>
      <div style={{...cap,color:col,marginBottom:8}}>{title}</div>
      {children}
    </div>
  );
  const body=t=><div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.6}}>{t}</div>;
  const TIER={value:'Value','mid-range':'Your usual','step-up':'Step up',splurge:'Splurge'};

  if(!style) return(
    <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,padding:32}}>
      <span style={{fontSize:16,color:T.mid,fontFamily:C.P,textAlign:'center'}}>This suggestion has been updated. Open Explore Next on your WineDNA to see the latest picks.</span>
      <Btn primary onClick={()=>nav('profile')}>Go to WineDNA</Btn>
    </div>
  );
  const noun=(WineDNA.NOUNS[typeKey]||['wine','wines'])[1], ex=fit.ex;
  const AXN={body:'Body',tannins:'Tannins',acidity:'Acidity',sweetness:'Sweetness',bubbles:'Bubbles',texture:'Texture'};
  const stepOf=(k,v)=>{ try{ return WineDNA.STEPS[k][WineDNA.stepAt(v)]; }catch(e){ return ''; } };
  // What carries over from the wines they love, and what's new: the whole case for the style.
  const same=[fit.shares&&`${fit.shares.replace(/^(a |an )/,'').replace(/^./,c=>c.toUpperCase())}, like the ${noun} you rate best`, fit.bridge&&`Close to ${fit.bridge}, which you already choose`].filter(Boolean);
  const fresh=[style.adds&&style.adds.replace(/^(a |an )/,'').replace(/^./,c=>c.toUpperCase()), `${style.region}, ${style.country}`, style.grapes.length&&`${style.grapes.join(' and ')}`].filter(Boolean);

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(col,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div onClick={back} role="button" aria-label="Back" style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col={T.ink}/>
        </div>
        <div style={{flex:1,fontSize:15,color:T.mid,fontFamily:C.P,fontWeight:500}}>Recommended next for you</div>
        <Icon n="compass" sz={18} col={T.mid}/>
      </div>

      <div style={{flex:1,overflowY:'auto'}}>
        <div data-rise="" style={{padding:'20px 20px 16px',display:'flex',flexDirection:'column'}}>
          {/* Because you love this, you'd like that: their bottle, then the style it leads to. */}
          <div data-testid="explore-bridge">
            <div style={{...cap,color:T.mid}}>{ex?'Because you love':`From your ${noun}`}</div>
            {ex?<div role="button" onClick={()=>{ Handoff.openWine({demo:false,source:'history',wine:ex}); nav('identified'); }} style={{display:'flex',alignItems:'center',gap:12,marginTop:10,cursor:'pointer'}}>
              <RatingDot n={ex.rating} size={44}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{WineDNA.nameYear(ex)}</div>
                <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:2}}>{[WineDNA.region(ex)||ex.region,fit.sharedKey&&stepOf(fit.sharedKey,ex[fit.sharedKey])&&`${stepOf(fit.sharedKey,ex[fit.sharedKey])} ${AXN[fit.sharedKey].toLowerCase()}`].filter(Boolean).join(' · ')}</div>
              </div>
            </div>:<div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,marginTop:8}}>The {noun} you rate best</div>}
            <div aria-hidden="true" style={{display:'flex',alignItems:'center',gap:10,margin:'14px 0 12px 21px'}}>
              <span style={{width:1,height:30,background:col}}/>
              <span style={{...cap,color:col}}>You'd like</span>
            </div>
            <div style={{display:'flex',alignItems:'flex-start',gap:12}}>
              <Flag country={style.country} size={26} style={{marginTop:8}}/>
              <div style={{flex:1,minWidth:0}}>
                <h1 style={{margin:0,fontSize:'40px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.05,letterSpacing:'-0.02em'}}>{style.name}</h1>
                <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:8}}>{style.region} · {style.country} · {style.grapes.join(', ')}</div>
              </div>
            </div>
          </div>

          <div style={{marginTop:20}}>
          {section("Why it's next for you",<>
            {body(fit.why)}
            <div data-testid="explore-same-new" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginTop:16}}>
              <div style={{borderLeft:`2px solid ${T.green}`,paddingLeft:12}}>
                <div style={{...cap,color:T.green,marginBottom:6}}>What carries over</div>
                {(same.length?same:['The style you already choose']).map((x,k)=><div key={k} style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.4,marginTop:k?8:0}}>{x}</div>)}
              </div>
              <div style={{borderLeft:`2px solid ${col}`,paddingLeft:12}}>
                <div style={{...cap,color:col,marginBottom:6}}>What's new</div>
                {fresh.map((x,k)=><div key={k} style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.4,marginTop:k?8:0}}>{x}</div>)}
              </div>
            </div>
          </>)}

          {/* The style beside the wines they rate best, trait by trait: the same meters as WineDNA. */}
          {fit.side&&fit.side.length>0&&section('Side by side',<>
            <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginBottom:6}}>The meter is {style.name}. The tick is where the {noun} you rate best sit.</div>
            {fit.side.map((a,k)=>{ const d=Math.abs(a.it-a.you), word=d<0.12?'About the same as yours':a.it>a.you?`More than you usually choose`:'Less than you usually choose';
              return <div key={a.k} data-testid="explore-trait" style={{padding:'12px 0',borderTop:k?`1px solid ${T.line}`:'none'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10,marginBottom:6}}>
                  <span style={{...cap,color:col}}>{AXN[a.k]||a.k}</span>
                  <span style={{fontSize:18,fontWeight:500,color:T.ink,fontFamily:C.P}}>{stepOf(a.k,a.it)}</span>
                </div>
                <_DnaScale axis={a.k} v={a.it} col={col} T={T} step={WineDNA.stepAt(a.it)} mark={a.you}/>
                <div style={{fontSize:14,color:d<0.12?T.green:T.mid,fontFamily:C.P,marginTop:4}}>{word}</div>
              </div>; })}
          </>,'explore-side')}

          {section('What it tastes like',body(style.learn.taste))}
          {section('Why it tastes that way',body(style.learn.why))}
          {section('How to spot it',body(style.learn.label))}
          {section('What to ask for',<>
            <div aria-hidden="true" style={{fontSize:'44px',fontWeight:200,color:col,fontFamily:C.P,lineHeight:0.7,height:22}}>“</div>
            <div style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.4}}>{style.learn.ask}</div>
            <div style={{marginTop:12}}><Btn small onClick={()=>{try{navigator.clipboard.writeText(style.learn.ask);setCopied(true);setTimeout(()=>setCopied(false),2000);}catch(e){}}}>{copied?'Copied':'Copy'}</Btn></div>
          </>)}

          {section('Bottles to try',<>
            {budget&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginBottom:4}}>Picked around your usual spend, {budget}.</div>}
            {loading&&<WritingWait compact title={`Finding bottles you can buy in ${rc.label}…`} wine={null} col={col}/>}
            {bottles&&bottles.map((wine,i)=>(
              <div key={i} data-testid="explore-bottle" style={{padding:'14px 0',borderTop:i?`1px solid ${T.line}`:'none'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12}}>
                  <div style={{flex:1,minWidth:0}}>
                    {TIER[wine.tier]&&<div style={{...cap,color:col,marginBottom:4}}>{TIER[wine.tier]}</div>}
                    <div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{WineDNA.shownName(wine)}</div>
                    {wine.producer&&!wine.name.includes(wine.producer)&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:2}}>{wine.producer}</div>}
                  </div>
                  {wine.price_local>0&&(
                    <div style={{flexShrink:0,textAlign:'right'}}>
                      <div style={{fontSize:'26px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1}}>{rc.base}{Math.round(wine.price_local)}</div>
                      <div style={{...cap,color:T.mid,marginTop:4}}>{rc.code} · est.</div>
                    </div>
                  )}
                </div>
                {wine.why&&<div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55,margin:'8px 0 10px'}}>{wine.why}</div>}
                <Btn small onClick={()=>FindOnline.open(wine,'explore')}>{FindOnline.label(wine)}</Btn>
              </div>
            ))}
            {bottles&&bottles.length>0&&<ShopDisclosure style={{padding:'6px 0 0'}}/>}
            {bottles&&bottles.length===0&&<div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>Couldn't load bottle suggestions right now. The label tips above are enough to find one in a shop or on a wine list.</div>}
          </>)}

          {section('Found one? Scan it',<>
            <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.55,marginBottom:12}}>Scan and rate it and it'll move to "Already explored" on your WineDNA, and your next suggestions will learn from what you thought.</div>
            <Btn primary onClick={()=>nav('camera')}>Scan a bottle</Btn>
          </>)}

          <div style={{padding:'18px 0',borderTop:`1px solid ${T.line}`,borderLeft:inLearn?`3px solid ${T.green}`:'none',paddingLeft:inLearn?14:0}}>
            <div style={{...cap,color:inLearn?T.green:col,marginBottom:8}}>{inLearn?'✓ On your Learn shelf':'Read up before you buy'}</div>
            <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.55,marginBottom:inLearn?0:12}}>
              {inLearn?`Your article on ${style.name} is waiting on your Learn tab.`:`Add a short article on ${style.name} to your Learn tab: the story behind it, what to eat with it, and how to order it.`}
            </div>
            {!inLearn&&<Btn onClick={()=>{ExploreNext.addToLearn(style.id);setInLearn(true);}}>Add to Learn</Btn>}
          </div>
          </div>
          <div style={{height:8}}/>
        </div>
      </div>
    </div>
  );
}

Object.assign(window,{RegionScreen,VarietalScreen,SimilarWinesScreen,StyleExploreScreen});
