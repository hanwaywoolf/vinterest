/* Vinterest — Platform: the web app or the Capacitor app (docs/native-migration-spec.md step 8).

   The same app.js runs in both. In the Capacitor app the page is bundled inside the app (served
   from capacitor://localhost or https://localhost), so there's no server behind it: the Worker's
   routes (/claude, /me, /account/delete) are called on the live site instead (API_ORIGIN, set at
   build time from VINTEREST_API_ORIGIN). Things only a browser needs (the service worker, the
   install card and the iOS "Add to Home Screen" hint) are skipped, and files are handed to the
   share sheet rather than downloaded, since a WebView has no downloads. The Capacitor bridge and
   its Share and Filesystem plugins are bundled into app.js with React (window.VinterestNative). */
const Platform = {
  API_ORIGIN:(typeof __API_ORIGIN__!=='undefined'&&__API_ORIGIN__)||'https://vinterest.pages.dev',
  native(){
    try{ const c=window.Capacitor; return !!(c&&typeof c.isNativePlatform==='function'&&c.isNativePlatform()); }catch(e){ return false; }
  },
  name(){ try{ return this.native()?window.Capacitor.getPlatform():'web'; }catch(e){ return 'web'; } },
  /* The URL for one of the Worker's routes: as is on the web, on the live site in the app. */
  api(path){ return this.native()?this.API_ORIGIN.replace(/\/+$/,'')+path:path; },

  /* Once, when the app opens. In the app: Android (and iOS) zoom all text by the phone's own font
     size, on top of Vinterest's own text size, which spilled text out of fixed shapes like the
     match ring. So the WebView's zoom goes back to 100%, and text starts at Vinterest's Standard
     size whatever the phone's setting; the reader changes it on Profile (TextSize). Then the
     sign-in settings come from the live site if this build doesn't have them
     (Account.loadRemoteConfig). */
  async start(){
    if(!this.native()) return;
    if(typeof LiveUpdate!=='undefined') LiveUpdate.start(); // first: it tells the shell these files started
    const TZ=(window.VinterestNative||{}).TextZoom;
    if(TZ){ try{ await TZ.set({value:1}); }catch(e){} }
    if(typeof Account!=='undefined') Account.loadRemoteConfig();
    if(typeof Billing!=='undefined') Billing.start().catch(()=>{}).then(()=>{ if(typeof Push!=='undefined') Push.start(); });
  },

  /* The phone's status bar follows the screen: Android's default is a white bar with white icons
     (Capacitor's template colours), which showed as a blank strip above the dark app. Called by
     pwa-app.jsx with the colour at the top of the screen; `dark` picks light icons. iOS ignores the
     colour (the bar is drawn over the page there) and takes the icon style. */
  statusBar(color,dark){
    if(!this.native()) return;
    const SB=(window.VinterestNative||{}).StatusBar; if(!SB) return;
    // Only when it changes: each is a call across to the phone, and this is asked after every redraw.
    const k=(color||'')+'|'+(dark?1:0); if(k===this._bar) return; this._bar=k;
    try{ SB.setStyle({style:dark?'DARK':'LIGHT'}); }catch(e){}
    try{ if(color) SB.setBackgroundColor({color}); }catch(e){}
  },

  /* Saves a text file the reader can keep: a download on the web; in the app, written to the
     app's cache and offered through the share sheet (Files, Drive, email…). Resolves 'saved',
     'shared', 'cancelled' or 'failed'. */
  async saveFile(name,text,type='application/json'){
    if(!this.native()){
      try{
        const url=URL.createObjectURL(new Blob([text],{type})), a=document.createElement('a');
        a.href=url; a.download=name; a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        return 'saved';
      }catch(e){ return 'failed'; }
    }
    const N=window.VinterestNative||{};
    if(!N.Filesystem||!N.Share) return 'failed';
    try{
      const r=await N.Filesystem.writeFile({path:name,data:text,directory:'CACHE',encoding:'utf8'});
      await N.Share.share({title:name,files:[r.uri]});
      return 'shared';
    }catch(e){ return /cancel/i.test(String(e&&e.message||e))?'cancelled':'failed'; }
  },

  /* The store's own "Enjoying Vinterest?" rating sheet (Apple's SKStoreReviewController, Google's In-App
     Review), in the apps only. The store decides whether it actually shows (Apple: three times a year at
     most), so nothing can be told from the answer; ReviewAsk (pwa-userdata.js) decides when to ask. */
  // A tick from the phone (@capacitor/haptics, the apps only): light, good (saved, right) or bad (a miss).
  // iPhone only: iOS follows the phone's own System Haptics setting, but on Android the plugin drives the motor itself,
  // so it buzzed with vibration turned off (Carey, 30 Dec 2026).
  haptic(kind){
    if(!this.native()||this.name()!=='ios') return;
    const H=window.VinterestNative&&window.VinterestNative.Haptics; if(!H) return;
    try{ if(kind==='good'||kind==='bad') H.notification({type:kind==='good'?'SUCCESS':'WARNING'}).catch(()=>{}); else H.impact({style:'LIGHT'}).catch(()=>{}); }catch(e){}
  },
  async requestReview(){
    const R=(window.VinterestNative||{}).AppReview;
    if(!this.native()||!R) return false;
    try{ await R.requestReview(); return true; }catch(e){ return false; }
  },

  /* Shares a line of text and a link: the share sheet in the app (Share plugin) and on phones
     that have one (navigator.share), else copied to the clipboard. Resolves 'shared', 'copied',
     'cancelled' or 'failed'. */
  async shareText(text,url='https://vinterest.app'){
    const cancelled=e=>/cancel|abort/i.test(String(e&&(e.name||'')+(e.message||'')||e));
    const N=window.VinterestNative||{};
    try{
      if(this.native()&&N.Share){ await N.Share.share({title:'Vinterest',text,url}); return 'shared'; }
      if(navigator.share){ await navigator.share({title:'Vinterest',text,url}); return 'shared'; }
    }catch(e){ if(cancelled(e)) return 'cancelled'; }
    try{ await navigator.clipboard.writeText(text+' '+url); return 'copied'; }catch(e){ return 'failed'; }
  },

  /* Shares a picture (a PNG data URL) with a line of text: in the app it's written to the cache and
     handed to the share sheet (Instagram, Messages, Save Image…); on a phone's browser the share
     sheet takes the file where it can; anywhere else it downloads. Resolves 'shared', 'saved',
     'cancelled' or 'failed'. */
  async shareImage(name,dataUrl,text=''){
    const cancelled=e=>/cancel|abort/i.test(String(e&&(e.name||'')+(e.message||'')||e));
    const N=window.VinterestNative||{}, b64=String(dataUrl||'').split(',')[1]||'';
    if(!b64) return 'failed';
    if(this.native()){
      if(!N.Filesystem||!N.Share) return 'failed';
      try{
        const r=await N.Filesystem.writeFile({path:name,data:b64,directory:'CACHE'});
        await N.Share.share({title:'Vinterest',text,files:[r.uri]});
        return 'shared';
      }catch(e){ return cancelled(e)?'cancelled':'failed'; }
    }
    try{
      const bin=atob(b64), u8=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
      const file=new File([u8],name,{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        try{ await navigator.share({files:[file],text}); return 'shared'; }catch(e){ if(cancelled(e)) return 'cancelled'; }
      }
      const url=URL.createObjectURL(file), a=document.createElement('a');
      a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
      return 'saved';
    }catch(e){ return 'failed'; }
  },
};
