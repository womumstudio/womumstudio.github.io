'use strict';
/* =====================================================================
   WoMUM Studio · MONTAGE AUTOMATIQUE
   Tu déposes tes vidéos brutes, le studio :
   - écoute ta voix et la transcrit (sur ton appareil),
   - coupe les blancs et les « euh »,
   - choisit l'accroche la plus forte (et l'ouvre en « ouverture choc »),
   - sous-titre mot à mot (karaoké) à ta charte,
   - ajoute des plans de coupe pris dans tes autres vidéos,
   - cale les plans sur le rythme de la musique,
   - ajoute un appel à l'action, une barre de progression, ta signature,
   - écrit la légende et les hashtags.
   ===================================================================== */
(()=>{
const ASR_LIB=window.__ASR_LIB||'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
const A={files:[],music:null,subject:'',style:'muse',max:60,reels:[],cur:-1,busy:false,musicAn:null};
const AN={};          // analyses par fichier
const FILLER=/^(euh+|heu+|hum+|hmm+|mmh+|bah|ben|beh|euhm|uh+|um+)[.,!?…]*$/i;
const HALLU=/sous-titr|amara\.org|merci d'avoir regardé|abonnez-vous|n'oubliez pas de vous abonner/i;
const POWER=/\b(erreurs?|secrets?|astuces?|comment|pourquoi|jamais|personne|arr[eê]te|vrai|vraiment|mamans?|argent|gratuit|enfin|voici|pire|meilleure?s?|simple|facile|minutes?|jours?|euros?|stop|attention|IA|produits?|vendre|lancer|libert[ée]|business|clientes?|temps|enfants?)\b/gi;
const HOOKS=['Ma journée de maman entrepreneuse ✦','Ce que personne ne te montre','POV : tu lances ton produit digital','Travailler pendant la sieste, mode d\'emploi','Maman ET entrepreneuse : c\'est possible','Les coulisses de WoMUM Studio','Petits moments, grandes ambitions','Tu fais ça aussi ?','Regarde jusqu\'à la fin ✦','Ma réalité de maman qui entreprend'];
const HOOKS_TALK=['Écoute ça jusqu\'au bout ✦','Ce que j\'aurais aimé savoir avant','Le conseil que personne ne te donne','Mon avis cash de maman entrepreneuse','Si tu lances ton business, écoute ça'];
const CTAS=['Enregistre ce Reel pour plus tard ✦','Abonne-toi pour la suite ✦','Partage-le à une maman qui en a besoin','Suis @womumstudio pour la suite ✦'];
const STY={
  muse:{label:'Muse',look:'creme',b:102,c:100,s:100,vignette:.22,speed:1,prog:'#C2A06B',maxW:4,
    hook:{font:'Cinzel',size:76,weight:500,upper:true,italic:false,color:'#F7F2EA',style:'boite',bg:'#251A13',bgA:.88,anim:'pop',lh:1.15},
    cap:{font:'Montserrat',size:64,weight:800,upper:false,italic:false,color:'#F7F2EA',style:'contour',bg:'#251A13',bgA:.92,hl:'#E9C987',lh:1.15,width:.82}},
  punchy:{label:'Punchy',look:'lumineux',b:100,c:106,s:110,vignette:.08,speed:1.08,prog:'#FFD84D',maxW:3,
    hook:{font:'Montserrat',size:68,weight:800,upper:true,italic:false,color:'#111111',style:'boite',bg:'#FFFFFF',bgA:1,anim:'pop',lh:1.15},
    cap:{font:'Anton',size:94,weight:400,upper:true,italic:false,color:'#FFFFFF',style:'contour',bg:'#000000',bgA:1,hl:'#FFD84D',lh:1.05,width:.8}},
  doux:{label:'Doux',look:'doux',b:104,c:95,s:95,vignette:.28,speed:1,prog:'#DCCBB6',maxW:5,
    hook:{font:'Playfair Display',size:72,weight:400,upper:false,italic:true,color:'#F7F2EA',style:'ombre',bg:'#251A13',bgA:1,anim:'fondu',lh:1.2},
    cap:{font:'Montserrat',size:54,weight:600,upper:false,italic:false,color:'#FFFFFF',style:'surligne',bg:'#251A13',bgA:.72,hl:'#E9C987',lh:1.3,width:.82}}};
const SORDER=['muse','punchy','doux'];

/* ---------------- interface ---------------- */
const css=document.createElement('style');css.textContent=`
#dlgAuto{width:min(96vw,980px);max-height:94vh;overflow:auto;padding:22px 22px 26px}
.ahd{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.ahd h2{margin:0}
.adrop{border:1.5px dashed rgba(194,160,107,.55);border-radius:14px;padding:26px 16px;text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center;margin:10px 0}
.adrop.on{background:rgba(194,160,107,.08)}
.adrop b{font-family:Cinzel,serif;font-weight:500;letter-spacing:.12em;font-size:15px}
.adrop span{color:var(--sable);font-size:12.5px;line-height:1.5}
.adrop button{padding:12px 18px;margin-top:6px}
.afiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;margin:8px 0}
.afile{position:relative;border-radius:10px;overflow:hidden;background:var(--panel);aspect-ratio:9/12;background-size:cover;background-position:center;border:1px solid var(--line)}
.afile i{position:absolute;left:0;right:0;bottom:0;padding:5px 7px;font-style:normal;font-size:10.5px;background:linear-gradient(transparent,rgba(0,0,0,.85));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.afile em{position:absolute;top:5px;left:5px;font-style:normal;font-size:10px;background:rgba(37,26,19,.85);border-radius:6px;padding:2px 6px;color:var(--champagne)}
.afile button{position:absolute;top:4px;right:4px;width:24px;height:24px;padding:0;border-radius:50%;background:rgba(0,0,0,.6);font-size:12px}
.aopts{margin:12px 0}
.aopts .duo{grid-template-columns:1fr 1fr}
.abig{display:block;width:100%;padding:16px;font-size:15px;margin-top:12px}
#aLog{list-style:none;margin-top:10px;color:var(--sable);font-size:12.5px;line-height:1.9}
#aLog li::before{content:'✦ ';color:var(--champagne)}
.agrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin:12px 0}
.acard{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.athumb{position:relative;aspect-ratio:9/12;background:#000 center/cover no-repeat}
.athumb .ah{position:absolute;left:8%;right:8%;top:14%;text-align:center;font-family:Cinzel,serif;font-size:14px;line-height:1.3;padding:8px;background:rgba(37,26,19,.85);border-radius:8px}
.athumb .ad{position:absolute;right:8px;bottom:8px;font-size:11px;background:rgba(0,0,0,.65);padding:2px 7px;border-radius:6px}
.athumb .ak{position:absolute;left:8px;bottom:8px;font-size:10.5px;letter-spacing:.1em;background:var(--champagne);color:var(--espresso);padding:2px 7px;border-radius:6px;font-weight:700}
.abody{padding:12px;display:flex;flex-direction:column;gap:8px;flex:1}
.abody b{font-family:Cinzel,serif;font-weight:500;letter-spacing:.1em;font-size:13px}
.abody .inf{color:var(--sable);font-size:11.5px;line-height:1.5}
.abody .acts button{flex:1 1 auto}
.abody textarea{width:100%;min-height:120px;background:var(--nuit);border:1px solid var(--line);border-radius:8px;padding:8px;font-size:12px;line-height:1.5}
.abody a.dlk{display:block;text-align:center;text-decoration:none;padding:10px;border-radius:9px;background:var(--champagne);color:var(--espresso);font-weight:700}
.aok{color:#b9d7a3}
@media (max-width:980px){.agrid{grid-template-columns:1fr}.afiles{grid-template-columns:repeat(3,1fr)}}`;
document.head.appendChild(css);
const dlg=document.createElement('dialog');dlg.id='dlgAuto';dlg.innerHTML=`
<div class="ahd"><h2>✦ MONTAGE AUTOMATIQUE</h2><button id="aClose" title="Fermer">✕</button></div>
<div id="aStep1">
  <p>Donne-moi tes vidéos brutes. Je fais tout : accroche, sous-titres mot à mot, coupe des blancs et des « euh », rythme, plans de coupe, appel à l'action et légende.</p>
  <div class="adrop" id="aDrop"><b>DÉPOSE TES VIDÉOS ICI</b><span>Face caméra, moments de ta journée, photos… tout ce que tu as filmé.<br>Chaque vidéo où tu parles devient un Reel. Les autres servent de plans de coupe.</span>
    <button class="gold" id="aPick">CHOISIR MES VIDÉOS</button></div>
  <div class="afiles" id="aFiles"></div>
  <details class="aopts"><summary>Options (facultatif)</summary>
    <div class="f"><span>Style</span><div class="seg" id="aStyle">${SORDER.map(k=>`<button data-v="${k}">${STY[k].label}</button>`).join('')}</div></div>
    <div class="f"><span>Durée maximum d'un Reel</span><div class="seg" id="aMax">${[30,60,90].map(v=>`<button data-v="${v}">${v} s</button>`).join('')}</div></div>
    <label class="f"><span>De quoi parle ta vidéo ? (devient l'accroche)</span><input type="text" id="aSubj" placeholder="ex : 3 erreurs qui freinent ton lancement"></label>
    <div class="f"><span>Musique de fond</span><div class="acts"><button id="aMus">♪ Ajouter une musique</button><span id="aMusN" class="note"></span></div>
      <p class="note">Astuce visibilité : tu peux aussi ajouter un son tendance directement dans Instagram au moment de publier.</p></div>
  </details>
  <button class="gold abig" id="aGo">✦ CRÉER MES REELS</button>
  <p class="note" style="text-align:center;margin-top:8px">Tout se passe sur ton appareil. La 1re fois, le moteur de sous-titres se télécharge (environ 80 Mo), ensuite c'est immédiat.</p>
</div>
<div id="aWork" hidden>
  <p id="aMsg">Préparation…</p><div class="bar"><i id="aBar"></i></div><ul id="aLog"></ul>
  <p class="note">Garde cette page ouverte. Compte environ 1 minute par minute de vidéo.</p>
</div>
<div id="aRes" hidden>
  <p id="aResTxt"></p>
  <div class="agrid" id="aGrid"></div>
  <div class="dlgacts"><button id="aMore">+ Autres vidéos</button><button class="prim" id="aAll">Exporter tous mes Reels</button></div>
</div>
<input type="file" id="aIn" accept="video/*,image/*" multiple hidden><input type="file" id="aInM" accept="audio/*,video/*" hidden>`;
document.body.appendChild(dlg);
const q=s=>dlg.querySelector(s);
const show=step=>{q('#aStep1').hidden=step!==1;q('#aWork').hidden=step!==2;q('#aRes').hidden=step!==3};
function segOn(){q('#aStyle').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===A.style));q('#aMax').querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v===A.max))}
q('#aStyle').onclick=e=>{const b=e.target.closest('button');if(b){A.style=b.dataset.v;segOn()}};
q('#aMax').onclick=e=>{const b=e.target.closest('button');if(b){A.max=+b.dataset.v;segOn()}};
q('#aSubj').oninput=e=>A.subject=e.target.value.trim();
q('#aClose').onclick=()=>dlg.close();
q('#aPick').onclick=()=>q('#aIn').click();
q('#aMus').onclick=()=>q('#aInM').click();
q('#aIn').onchange=e=>{const f=[...e.target.files];e.target.value='';addAutoFiles(f)};
q('#aInM').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)addAutoMusic(f)};
q('#aGo').onclick=()=>run();
q('#aMore').onclick=()=>{show(1);renderFiles()};
q('#aAll').onclick=()=>exportAll();
const drop=q('#aDrop');
dlg.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('on')});
dlg.addEventListener('dragleave',()=>drop.classList.remove('on'));
dlg.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('on');if(e.dataTransfer.files.length&&!A.busy){show(1);addAutoFiles(e.dataTransfer.files)}});
dlg.addEventListener('cancel',e=>{if(A.busy)e.preventDefault()});
function openAuto(){if(A.cur>=0&&A.reels[A.cur]&&P.clips.length){A.reels[A.cur].state=snap();saveAuto()}
  segOn();q('#aSubj').value=A.subject;renderFiles();show(A.reels.length?3:1);if(A.reels.length)renderReels();dlg.showModal()}
$('#bAuto').onclick=openAuto;$('#bAuto2').onclick=openAuto;

async function addAutoFiles(files){files=[...files];
  for(const f of files){const kind=kindOf(f);if(!kind){toast(`« ${f.name} » n'est pas une vidéo ni une photo`);continue}
    if(kind==='audio'){await addAutoMusic(f);continue}
    const fid=uid();MEDIA[fid]={url:URL.createObjectURL(f),type:kind,name:f.name,thumb:'',blob:f};DB.put('files',fid,f).catch(()=>{});
    A.files.push(fid);renderFiles();
    if(kind==='video')MEDIA[fid].thumb=await makeThumb(MEDIA[fid].url);
    else{const im=new Image();im.src=MEDIA[fid].url;try{await im.decode();MEDIA[fid].thumb=thumbFrom(im,im.naturalWidth,im.naturalHeight)}catch(e){}}
    renderFiles()}
  persist();saveAuto()}
async function addAutoMusic(f){const fid=uid();MEDIA[fid]={url:URL.createObjectURL(f),type:'audio',name:f.name,blob:f};DB.put('files',fid,f).catch(()=>{});
  A.music=fid;A.musicAn=null;q('#aMusN').textContent='♪ '+f.name;toast('Musique ajoutée');persist();saveAuto()}
function renderFiles(){q('#aFiles').innerHTML=A.files.map(fid=>{const m=MEDIA[fid];if(!m)return'';const an=AN[fid];
  const tag=an?(an.talking?'🎙 face caméra':an.type==='image'?'photo':'plans'):'';
  return `<div class="afile" style="${m.thumb?`background-image:url('${m.thumb}')`:''}">${tag?`<em>${tag}</em>`:''}<i>${esc(m.name)}</i><button data-rm="${fid}" title="Retirer">✕</button></div>`}).join('');
  q('#aFiles').querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{A.files=A.files.filter(x=>x!==b.dataset.rm);renderFiles();saveAuto()});
  q('#aMusN').textContent=A.music&&MEDIA[A.music]?'♪ '+MEDIA[A.music].name:'';
  q('#aGo').disabled=!A.files.length}

/* ---------------- analyse audio ---------------- */
async function decodePCM(blob,sr=16000){try{const ab=await blob.arrayBuffer();const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;const oc=new C(1,1,44100);
  const buf=await new Promise((res,rej)=>{const p=oc.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
  const n=buf.length,ch=buf.numberOfChannels,mono=new Float32Array(n);for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)mono[i]+=d[i]/ch}
  const ratio=buf.sampleRate/sr,outN=Math.floor(n/ratio),out=new Float32Array(outN);
  for(let i=0;i<outN;i++){const a=Math.floor(i*ratio),b=Math.max(a+1,Math.floor((i+1)*ratio));let s=0;for(let j=a;j<b&&j<n;j++)s+=mono[j];out[i]=s/(b-a)}
  return out}catch(e){return null}}
function envelope(pcm,hop=320){const n=Math.floor(pcm.length/hop),e=new Array(n);for(let i=0;i<n;i++){let s=0;for(let j=i*hop;j<(i+1)*hop;j++)s+=pcm[j]*pcm[j];e[i]=Math.round(100*Math.log10(s/hop+1e-10))/10}return e}
function envStats(env){if(!env||!env.length)return{range:0,thr:0};const s=[...env].sort((a,b)=>a-b);const lo=s[Math.floor(s.length*.1)],hi=s[Math.floor(s.length*.95)];return{range:hi-lo,thr:Math.max(lo+(hi-lo)*.35,-55)}}
function voicedMask(env){const {thr}=envStats(env);return env.map(x=>x>thr)}
const FR=.02; // 20 ms par trame d'enveloppe
function energySegs(an){if(!an.env)return[{s:0,e:an.dur}];const m=voicedMask(an.env),segs=[];let st=-1;
  for(let i=0;i<=m.length;i++){if(i<m.length&&m[i]){if(st<0)st=i}else if(st>=0){const s=Math.max(0,st*FR-.08),e=Math.min(an.dur,i*FR+.1);const l=segs[segs.length-1];if(l&&s-l.e<.3)l.e=e;else segs.push({s,e});st=-1}}
  return segs.length?segs:[{s:0,e:an.dur}]}
function splitBySilence(segs,env){if(!env)return segs;const m=voicedMask(env),out=[];
  for(const g of segs){let cur={...g};const a=Math.floor(g.s/FR),b=Math.ceil(g.e/FR);let run=-1;
    for(let i=a;i<=b;i++){const v=i<b&&i<m.length?m[i]:true;if(!v){if(run<0)run=i}else{if(run>=0&&i-run>=23&&run*FR>cur.s+.2&&i*FR<g.e-.2){out.push({s:cur.s,e:run*FR+.1});cur={s:i*FR-.08,e:g.e}}run=-1}}
    out.push(cur)}return out}
function beatTrack(pcm){const hop=512,sr=16000,env=[];for(let i=0;i+hop<=pcm.length;i+=hop){let s=0;for(let j=i;j<i+hop;j++)s+=pcm[j]*pcm[j];env.push(Math.log10(s/hop+1e-9))}
  const on=env.map((x,i)=>i?Math.max(0,x-env[i-1]):0),fp=hop/sr;let best=0,bl=0;
  for(let bpm=70;bpm<=170;bpm++){const lag=60/bpm/fp;let sc=0;for(let i=0;i+lag*4<on.length;i++){const l=Math.round(lag);sc+=on[i]*(on[i+l]||0)}sc/=1+Math.abs(bpm-118)/200;if(sc>best){best=sc;bl=bpm}}
  if(!bl)return{bpm:0,beats:[],dur:pcm.length/sr};const P_=60/bl/fp;let bo=0,bs=-1;for(let o=0;o<P_;o++){let s=0;for(let k=o;k<on.length;k+=P_)s+=on[Math.round(k)]||0;if(s>bs){bs=s;bo=o}}
  const beats=[];for(let k=bo;k<on.length;k+=P_)beats.push(Math.round(k*fp*1000)/1000);return{bpm:bl,beats,dur:pcm.length/sr}}

/* ---------------- transcription (Whisper, dans le navigateur) ---------------- */
let WK=null;const JOBS={};
function worker(){if(WK)return WK;const code=`import {pipeline,env} from '${ASR_LIB}';env.allowLocalModels=false;let asr=null;
async function load(post){const tries=[['onnx-community/whisper-base_timestamped','q8'],['onnx-community/whisper-base_timestamped','fp32'],['onnx-community/whisper-tiny_timestamped','q8'],['Xenova/whisper-base','q8']];let last;
  for(const [m,d] of tries){try{return await pipeline('automatic-speech-recognition',m,{dtype:d,device:'wasm',progress_callback:x=>post({type:'dl',x})})}catch(e){last=e}}throw last}
self.onmessage=async e=>{const {id,audio}=e.data;const post=m=>self.postMessage({...m,id});
  try{if(!asr)asr=await load(post);post({type:'stage'});let out;
    try{out=await asr(audio,{language:'french',task:'transcribe',return_timestamps:'word',chunk_length_s:30,stride_length_s:5});out.level='word'}
    catch(err){out=await asr(audio,{language:'french',task:'transcribe',return_timestamps:true,chunk_length_s:30,stride_length_s:5});out.level='seg'}
    post({type:'done',out:{text:out.text,chunks:out.chunks,level:out.level}})}catch(err){post({type:'error',msg:String(err&&err.message||err)})}};`;
  WK=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})),{type:'module'});
  WK.onmessage=e=>{const j=JOBS[e.data.id];if(j)j(e.data)};
  WK.onerror=e=>{for(const k in JOBS)JOBS[k]({type:'error',msg:'moteur indisponible '+(e.message||'')});WK=null};return WK}
function transcribe(pcm,prog){if(window.__ASR_MOCK)return Promise.resolve(window.__ASR_MOCK(pcm)).then(toWords);
  return new Promise((res,rej)=>{const id=uid(),dl={};let to=setTimeout(()=>{delete JOBS[id];rej(new Error('trop long'))},20*60e3);
    JOBS[id]=d=>{if(d.type==='dl'){const x=d.x;if(x&&x.status==='progress'&&x.total){dl[x.file]=[x.loaded,x.total];let a=0,b=0;for(const k in dl){a+=dl[k][0];b+=dl[k][1]}prog(`Téléchargement du moteur de sous-titres (une seule fois) : ${Math.round(a/b*100)} %`)}}
      else if(d.type==='stage')prog('J\'écoute ta voix et j\'écris les sous-titres…');
      else if(d.type==='done'){clearTimeout(to);delete JOBS[id];res(toWords(d.out))}
      else if(d.type==='error'){clearTimeout(to);delete JOBS[id];rej(new Error(d.msg))}};
    try{worker().postMessage({id,audio:pcm},[pcm.buffer])}catch(e){clearTimeout(to);rej(e)}})}
function toWords(out){const ch=(out&&out.chunks)||[];
  if(out.level==='word')return ch.map(c=>{const s=c.timestamp[0]||0,e=c.timestamp[1]!=null?c.timestamp[1]:s+.3;return{w:String(c.text).trim(),s,e:Math.max(e,s+.08)}}).filter(w=>w.w);
  const r=[];for(const c of ch){const ws=String(c.text).trim().split(/\s+/).filter(Boolean);if(!ws.length)continue;const s=c.timestamp[0]||0,e=c.timestamp[1]!=null?c.timestamp[1]:s+ws.length*.35;
    const tot=ws.reduce((a,w)=>a+w.length+1,0);let t=s;for(const w of ws){const d=(e-s)*(w.length+1)/tot;r.push({w,s:t,e:t+d});t+=d}}return r}

/* ---------------- analyse image ---------------- */
async function sampleVisual(url,dur,prog){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;await waitEv(v,'loadeddata',10000);
  const n=clamp(Math.round(dur*2),4,150),cw=48,chh=48,c=document.createElement('canvas');c.width=cw;c.height=chh;const x=c.getContext('2d',{willReadFrequently:true});const out=[];let prev=null;
  for(let i=0;i<n;i++){const t=(i+.5)*dur/n;v.currentTime=t;await waitEv(v,'seeked',3000);
    try{x.drawImage(v,0,0,cw,chh)}catch(e){}const d=x.getImageData(0,0,cw,chh).data,g=new Float32Array(cw*chh);let br=0;
    for(let k=0;k<g.length;k++){g[k]=d[k*4]*.3+d[k*4+1]*.59+d[k*4+2]*.11;br+=g[k]}br/=g.length;
    let sh=0;for(let yy=0;yy<chh-1;yy++)for(let xx=0;xx<cw-1;xx++){const k=yy*cw+xx;sh+=Math.abs(g[k]-g[k+1])+Math.abs(g[k]-g[k+cw])}sh/=g.length;
    let mo=0;if(prev){for(let k=0;k<g.length;k++)mo+=Math.abs(g[k]-prev[k]);mo/=g.length}prev=g;out.push({t,br,sh,mo});if(i%6===0)prog(i/n)}
  if(out.length>1)out[0].mo=out[1].mo;v.removeAttribute('src');v.load();return out}
function pickShots(vis,dur){if(!vis||!vis.length)return[{s:0,e:Math.min(dur,2.2),score:.5}];
  const qt=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]||1};const shM=qt(vis.map(v=>v.sh),.95),moM=qt(vis.map(v=>v.mo),.9);
  const sc=vis.map(v=>{const sharp=clamp(v.sh/shM,0,1),mo=clamp(v.mo/moM,0,1.6),mp=mo>1.15?.3:mo,light=v.br<35?.2:v.br>235?.4:1;return(.45*sharp+.35*mp+.2)*light});
  const step=dur/vis.length,L=Math.min(2.4,Math.max(.8,dur*.9)),wn=Math.max(1,Math.round(L/step)),cands=[];
  for(let i=0;i+wn<=vis.length;i++){const s=Math.max(0,vis[i].t-step/2);if(dur>3&&(s<.25||s+L>dur-.2))continue;let m=0;for(let k=i;k<i+wn;k++)m+=sc[k];cands.push({s:r2(s),e:r2(Math.min(dur,s+L)),score:r2(m/wn)})}
  if(!cands.length)cands.push({s:0,e:r2(Math.min(dur,L)),score:.5});cands.sort((a,b)=>b.score-a.score);
  const ch=[];for(const c of cands){if(ch.every(x=>c.e<=x.s||c.s>=x.e))ch.push(c);if(ch.length>=Math.max(1,Math.floor(dur/3)))break}return ch}

async function analyze(fid,prog){const m=MEDIA[fid],r={type:m.type,name:m.name,dur:0,words:[],shots:[],talking:false};
  if(m.type==='image'){r.shots=[{s:0,e:3,score:.55}];return r}
  const v=document.createElement('video');v.preload='metadata';v.src=m.url;await waitEv(v,'loadedmetadata',10000);
  r.dur=isFinite(v.duration)?v.duration:0;r.w=v.videoWidth;r.h=v.videoHeight;v.removeAttribute('src');v.load();
  if(!r.dur||!r.w){r.bad=true;return r}
  prog('J\'écoute le son…',.05);const pcm=await decodePCM(m.blob);
  if(pcm){r.env=envelope(pcm);const st=envStats(r.env),mask=voicedMask(r.env),vr=mask.filter(Boolean).length/mask.length;
    if(st.range>=10&&vr>.12){try{r.words=await transcribe(pcm,t=>prog(t,.3));r.asr=true}catch(e){r.asrErr=e.message;console.warn('ASR',e)}}
    const txt=r.words.map(w=>w.w).join(' ');if(r.words.length<20&&HALLU.test(txt))r.words=[];
    r.talking=r.asr?r.words.filter(w=>!FILLER.test(w.w)).length>=5:(st.range>=12&&vr>.3&&vr<.97)}
  prog('Je repère les plus beaux plans…',.8);r.shots=pickShots(await sampleVisual(m.url,r.dur,p=>prog(null,.8+p*.2)),r.dur);return r}

/* ---------------- construction des Reels ---------------- */
const mkClip=(fid,an,inn,out,st,x={})=>({id:uid(),fileId:fid,type:an.type,name:an.name,...structuredClone(CDEF),srcDur:an.dur,in:r2(inn),out:r2(out),
  look:st.look,b:st.b,c:st.c,s:st.s,vignette:st.vignette,...x});
const baseState=st=>({format:'9:16',bg:'#251A13',clips:[],texts:[],music:null,opts:{progress:true,progressColor:st.prog,sign:true,signText:'@womumstudio',signColor:'#F7F2EA',safe:true,res:1080}});
function sentences(words){const out=[];let cur=[];words.forEach((w,i)=>{cur.push(w);const nx=words[i+1];
  if(/[.?!…]$/.test(w.w)||!nx||nx.s-w.e>.7){out.push({text:cur.map(x=>x.w).join(' '),s:cur[0].s,e:cur[cur.length-1].e,n:cur.length,idx:out.length});cur=[]}});return out}
function hookCands(sents){return sents.map(s=>{let sc=0;if(s.n>=3&&s.n<=12)sc+=2;else if(s.n>16)sc-=2;else if(s.n<3)sc-=3;if(/\?/.test(s.text))sc+=3;if(/\d/.test(s.text))sc+=2;
  sc+=(s.text.match(POWER)||[]).length;if(/\b(tu|toi|ton|ta|tes|t')\b/i.test(s.text))sc+=1;if(s.idx===0)sc+=1.5;return{...s,score:sc}}).sort((a,b)=>b.score-a.score).slice(0,6)}
function hookText(t){let w=t.replace(/\s+/g,' ').trim().replace(/[.,;:…]+$/,'').replace(/^((alors|donc|et|bon|bref|mais|enfin|du coup|en fait|ben|bah|ok|voilà)[ ,]+)+/i,'').split(' ');if(w.length>11)w=w.slice(0,10).concat('…');const s=w.join(' ');return s.charAt(0).toUpperCase()+s.slice(1)}
const capWord=w=>w.replace(/^[«"“(]+|[»"”),.;:…]+$/g,'').trim();
function ctaText(st,o,tot){return{...TDEF,...TP.cta,id:uid(),text:CTAS[(o.seed+o.hookIdx)%CTAS.length],start:r2(Math.max(0,tot-2.4)),end:r2(tot),x:.5,y:.2,anim:'glisse',
  ...(st===STY.punchy?{bg:'#FFD84D',color:'#111111'}:{})}}
function musicFor(talk){if(!A.music||!MEDIA[A.music])return null;const ma=A.musicAn||{};
  return{fileId:A.music,name:MEDIA[A.music].name,volume:talk?.12:.85,offset:!talk&&ma.beats&&ma.beats.length?ma.beats[0]:0,fadeIn:talk?.5:0,fadeOut:1.5,dur:ma.dur||0}}

function buildTalking(o){const an=AN[o.fid],st=STY[o.style],S=baseState(st);
  const words=(an.words||[]).filter(w=>!FILLER.test(w.w));let segs=[];
  for(const w of words){const s=Math.max(0,w.s-.08),e=Math.min(an.dur,w.e+.14),l=segs[segs.length-1];if(l&&s-l.e<.32)l.e=Math.max(l.e,e);else segs.push({s,e})}
  if(!segs.length)segs=energySegs(an);segs=splitBySilence(segs,an.env).filter(g=>g.e-g.s>=.25);
  const cutGaps=Math.max(0,segs.length-1),cutTime=an.dur-segs.reduce((a,g)=>a+g.e-g.s,0);
  const sents=sentences(words),cands=hookCands(sents);let hook=cands.length?cands[o.hookIdx%cands.length]:null;
  let all=segs.map(g=>({...g}));let cold=false;
  if(hook&&hook.idx>=2&&hook.e-hook.s<=4.5){const c=segs.filter(g=>g.e>hook.s&&g.s<hook.e).map(g=>({s:Math.max(g.s,hook.s-.06),e:Math.min(g.e,hook.e+.15)}));if(c.length){all=c.concat(all);cold=true}}
  const kept=[];let acc=0;for(const g of all){const d=(g.e-g.s)/st.speed;if(acc+d>o.max&&kept.length)break;kept.push(g);acc+=d}
  S.clips=kept.map((g,i)=>mkClip(o.fid,an,g.s,g.e,st,{speed:st.speed,zoom:i%2?1.13:1,oy:i%2?.035:0}));
  const L=S.clips[S.clips.length-1];if(L)L.fadeOut=Math.min(.35,cdur(L)/2);
  const tot=S.clips.reduce((a,c)=>a+cdur(c),0);
  // plans de coupe
  const pool=[];for(const f of A.files)if(f!==o.fid&&AN[f]&&!AN[f].talking&&!AN[f].bad)for(const s of AN[f].shots)pool.push({...s,fid:f,type:AN[f].type});
  pool.sort((a,b)=>b.score-a.score);let nCov=0;
  if(pool.length){let t=0,covT=0,pi=o.seed;S.clips.forEach((c,i)=>{const d=cdur(c);
    if(t>3&&d>=2.4&&i%2===0&&covT<tot*.35){const sh=pool[pi++%pool.length];const len=Math.min(2.2,d-.8,sh.type==='image'?2.2:sh.e-sh.s);
      if(len>=1){const from=r2((d-len)/2);c.cover={fileId:sh.fid,type:sh.type,in:sh.s,from,to:r2(from+len)};covT+=len;nCov++}}t+=d})}
  // sous-titres karaoké
  const tw=[];acc=0;S.clips.forEach((c,ci)=>{const d=cdur(c);for(const w of words)if(w.s>=c.in-.02&&w.s<c.out){const s=acc+(Math.max(w.s,c.in)-c.in)/c.speed,e=acc+(Math.min(w.e,c.out)-c.in)/c.speed;const ww=capWord(w.w);if(ww)tw.push({w:ww,raw:w.w,ci,s:r2(s),e:r2(Math.max(e,s+.08))})}acc+=d});
  const caps=[];let cur=[];const flush=()=>{if(cur.length){caps.push(cur);cur=[]}};
  for(const w of tw){if(cur.length&&(w.ci!==cur[cur.length-1].ci||w.s-cur[cur.length-1].e>.45||cur.length>=st.maxW||w.e-cur[0].s>1.6))flush();cur.push(w);if(/[.?!,;:…]$/.test(w.raw))flush()}flush();
  caps.forEach((ch,k)=>{const nx=caps[k+1],start=ch[0].s,end=r2(Math.max(start+.35,nx?Math.min(nx[0].s,ch[ch.length-1].e+.6):Math.min(tot,ch[ch.length-1].e+.5)));
    S.texts.push({...TDEF,...st.cap,id:uid(),text:ch.map(w=>w.w).join(' '),start,end,x:.5,y:.64,anim:'karaoke',words:ch.map(w=>({w:w.w,s:w.s,e:w.e}))})});
  // accroche + appel à l'action
  const ht=o.hookIdx===0&&A.subject?A.subject:hook?hookText(hook.text):HOOKS_TALK[(o.seed+o.hookIdx)%HOOKS_TALK.length];
  S.texts.push({...TDEF,...st.hook,id:uid(),text:ht,start:0,end:r2(Math.min(3,tot)),x:.5,y:.2,width:.84});
  if(tot>7)S.texts.push(ctaText(st,o,tot));
  S.music=musicFor(true);
  const nw=tw.length;
  return{state:S,dur:tot,hook:ht,kind:'Face caméra',
    info:[`${cutGaps} blanc${cutGaps>1?'s':''} coupé${cutGaps>1?'s':''} (−${cutTime.toFixed(1).replace('.',',')} s)`,nw?`${nw} mots sous-titrés`:'pas de sous-titres (voix non reconnue)',nCov?`${nCov} plan${nCov>1?'s':''} de coupe`:'',cold?'ouverture choc':''].filter(Boolean).join(' · '),
    caption:legende(ht,words.map(w=>w.w).join(' '))}}

function buildBroll(o){const st=STY[o.style],S=baseState(st);let shots=[];
  for(const f of o.fids){const an=AN[f];if(!an||an.bad)continue;for(const s of an.shots)shots.push({...s,fid:f,an})}
  if(!shots.length)return null;shots.sort((a,b)=>b.score-a.score);
  // le meilleur plan d'abord, puis on alterne les fichiers
  const first=shots.splice(o.seed%Math.min(3,shots.length),1)[0],byF={};for(const s of shots)(byF[s.fid]=byF[s.fid]||[]).push(s);
  const order=[first];const keys=Object.keys(byF);let k=o.seed;while(keys.some(f=>byF[f].length)){const f=keys[k++%keys.length];if(byF[f].length)order.push(byF[f].shift())}
  const ma=A.music?A.musicAn:null;let per={muse:1.6,punchy:1.1,doux:2.2}[o.style];
  if(ma&&ma.bpm){const b=60/ma.bpm;per=b*(o.style==='doux'?4:b<.5?4:2)}
  const target=Math.min(o.max,{muse:16,punchy:13,doux:20}[o.style]);let n=Math.max(3,Math.min(order.length,Math.round(target/per)));
  if(n*per<6)per=Math.min(3,6/n);
  S.clips=order.slice(0,n).map((s,i)=>{const isImg=s.an.type==='image';const len=isImg?per:Math.min(per,s.an.dur-s.s);
    return mkClip(s.fid,s.an,isImg?0:s.s,isImg?per:s.s+len,st,{volume:ma?0:.6,motion:isImg?(i%2?'zout':'zin'):(i%3===0?'zin':'aucun'),zoom:isImg?1:1.04})});
  const L=S.clips[S.clips.length-1];L.fadeOut=Math.min(.4,cdur(L)/2);
  const tot=S.clips.reduce((a,c)=>a+cdur(c),0);
  const ht=o.hookIdx===0&&A.subject?A.subject:HOOKS[(o.seed+o.hookIdx)%HOOKS.length];
  S.texts.push({...TDEF,...st.hook,id:uid(),text:ht,start:0,end:r2(Math.max(2.5,tot-2.4)),x:.5,y:.22,width:.84});
  S.texts.push(ctaText(st,o,tot));S.music=musicFor(false);
  return{state:S,dur:tot,hook:ht,kind:'Moments',info:`${n} plans${ma&&ma.bpm?` calés sur le rythme (${ma.bpm} BPM)`:''} · texte à l'écran · fin qui donne envie de revoir`,caption:legende(ht,'')}}

function legende(hook,transcript){const all=(hook+' '+transcript).toLowerCase();const tags=[];
  const add=(re,t)=>{if(re.test(all)&&!tags.includes(t))tags.push(t)};
  add(/produit|ebook|guide|formation/,'#produitdigital');add(/\bia\b|intelligence|chatgpt|claude/,'#intelligenceartificielle');add(/instagram|reel|abonn/,'#strategieinstagram');
  add(/vendre|vente|client/,'#businessenligne');add(/enfant|b[ée]b[ée]|sieste|maman/,'#mamanentrepreneuse');add(/libert|temps/,'#libertefinanciere');
  for(const t of['#mamanentrepreneuse','#mumpreneur','#entreprendreautrement','#produitdigital','#reelsfrance'])if(tags.length<6&&!tags.includes(t))tags.push(t);
  let body='';if(transcript){const s=transcript.replace(/\s+/g,' ').trim();body=s.length>220?s.slice(0,220).replace(/\s\S*$/,'')+'…':s}
  return `${hook}${body?'\n\n'+body:''}\n\n✦ Enregistre ce Reel pour le retrouver, et suis @womumstudio pour la suite.\n\n${tags.join(' ')}`}

function regen(r){const s=r.spec;const b=s.kind==='talk'?buildTalking(s):buildBroll(s);if(!b)return false;
  Object.assign(r,{state:JSON.stringify(b.state),dur:b.dur,hook:b.hook,info:b.info,caption:b.caption,kindLabel:b.kind,out:null});return true}
function buildReels(){const ok=A.files.filter(f=>AN[f]&&!AN[f].bad),talk=ok.filter(f=>AN[f].talking),other=ok.filter(f=>!AN[f].talking);
  const shots=other.reduce((a,f)=>a+AN[f].shots.length,0),reels=[];
  talk.forEach((f,i)=>reels.push({spec:{kind:'talk',fid:f,style:A.style,hookIdx:0,seed:i,max:A.max}}));
  if(other.length&&(!talk.length||shots>=4))reels.push({spec:{kind:'broll',fids:other,style:A.style,hookIdx:0,seed:0,max:A.max}});
  return reels.filter(regen)}

/* ---------------- déroulé ---------------- */
function log(t){const li=document.createElement('li');li.textContent=t;q('#aLog').appendChild(li)}
async function run(){if(A.busy)return;if(!A.files.length)return toast('Ajoute au moins une vidéo');A.busy=true;show(2);q('#aLog').innerHTML='';
  const todo=A.files.filter(f=>!AN[f]),n=todo.length;const bar=p=>q('#aBar').style.width=(clamp(p,0,1)*100)+'%';const t0=Date.now();
  try{
    for(let i=0;i<n;i++){const f=todo[i],name=MEDIA[f].name;let last='';
      const prog=(msg,p)=>{if(msg)last=msg;q('#aMsg').textContent=`${name} (${i+1}/${n}) · ${last}`;if(p!=null)bar((i+p)/n)};prog('Analyse…',0);
      AN[f]=await analyze(f,prog);const a=AN[f];
      log(a.bad?`${name} : format illisible dans ce navigateur, ignorée`:a.type==='image'?`${name} : photo prête`:a.talking?`${name} : face caméra, ${a.words.length?a.words.length+' mots compris':'voix repérée'}`:`${name} : ${a.shots.length} beau${a.shots.length>1?'x':''} plan${a.shots.length>1?'s':''} repéré${a.shots.length>1?'s':''}`);
      if(a.asrErr)log('Sous-titres indisponibles pour cette vidéo (connexion au moteur impossible ou navigateur trop ancien). Je coupe quand même les blancs.');
      saveAuto()}
    if(A.music&&!A.musicAn){q('#aMsg').textContent='Je cherche le rythme de ta musique…';const pcm=await decodePCM(MEDIA[A.music].blob);A.musicAn=pcm?beatTrack(pcm):{bpm:0,beats:[],dur:0};if(A.musicAn.bpm)log(`Musique : ${A.musicAn.bpm} BPM`)}
    q('#aMsg').textContent='Je monte tes Reels…';bar(1);
    A.reels=buildReels();
    if(!A.reels.length){A.busy=false;show(1);return toast('Je n\'ai rien pu lire dans ces fichiers. Essaie avec Chrome.')}
    log(`${A.reels.length} Reel${A.reels.length>1?'s':''} prêt${A.reels.length>1?'s':''} en ${Math.round((Date.now()-t0)/1000)} s`);
    A.busy=false;await loadReel(0);saveAuto();show(3);renderReels()}
  catch(e){console.error(e);A.busy=false;show(1);alert('Le montage automatique a rencontré un problème : '+e.message)}}
async function loadReel(i){const r=A.reels[i];if(!r)return;pause();A.cur=i;sel=null;T=0;await restore(r.state);hist=[snap()];hi=0;updUndo();$('#bSafe').classList.toggle('on',P.opts.safe);seek(0);persist()}
function renderReels(){const g=q('#aGrid');q('#aResTxt').innerHTML=`<b class="aok">✦ ${A.reels.length} Reel${A.reels.length>1?'s':''} prêt${A.reels.length>1?'s':''}.</b> Exporte-les tels quels, ou ouvre-les pour retoucher.`;
  g.innerHTML=A.reels.map((r,i)=>{const st=JSON.parse(r.state),c0=st.clips[0],th=c0&&MEDIA[c0.fileId]?MEDIA[c0.fileId].thumb:'';
    return `<div class="acard" data-i="${i}"><div class="athumb" style="${th?`background-image:url('${th}')`:''}"><div class="ah">${esc(r.hook)}</div><span class="ak">${esc(r.kindLabel)}</span><span class="ad">${fmt(r.dur)} · ${STY[r.spec.style].label}</span></div>
    <div class="abody"><b>REEL ${i+1}</b><div class="inf">${esc(r.info)}</div>
      <div class="acts"><button data-a="open">Voir / retoucher</button><button data-a="hook">Autre accroche</button><button data-a="style">Autre style</button></div>
      ${r.out?`<a class="dlk" href="${r.out.url}" download="${esc(r.out.name)}">Télécharger (${(r.out.size/1048576).toFixed(1)} Mo)</a>${r.out.share?'<button data-a="share">Partager vers Instagram / TikTok</button>':''}`:`<button class="prim" data-a="exp">Exporter ce Reel</button>`}
      <details><summary>Légende prête à copier</summary><textarea readonly>${esc(r.caption)}</textarea><button data-a="copy" style="width:100%;margin-top:6px">Copier la légende</button></details>
    </div></div>`}).join('');
  g.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>act(b.dataset.a,+b.closest('.acard').dataset.i,b))}
async function act(a,i,b){const r=A.reels[i];
  if(a==='open'){await loadReel(i);dlg.close();toast('Reel ouvert : retouche si tu veux, puis EXPORTER');return}
  if(a==='hook'||a==='style'){if(a==='hook')r.spec.hookIdx++;else r.spec.style=SORDER[(SORDER.indexOf(r.spec.style)+1)%SORDER.length];regen(r);if(A.cur===i)await loadReel(i);saveAuto();renderReels();return}
  if(a==='exp'){await exportReel(i);renderReels();return}
  if(a==='copy'){const t=b.parentNode.querySelector('textarea');try{await navigator.clipboard.writeText(t.value);toast('Légende copiée ✦')}catch(e){t.select();document.execCommand('copy');toast('Légende copiée ✦')}return}
  if(a==='share'&&r.out){navigator.share({files:[r.out.file],text:r.caption}).catch(()=>{})}}
async function exportReel(i){await loadReel(i);const res=await exportBlob('reel-'+(i+1));if(!res)return false;const r=A.reels[i];
  const file=new File([res.blob],res.name,{type:res.blob.type});
  r.out={url:URL.createObjectURL(res.blob),name:res.name,size:res.blob.size,file,share:!!(navigator.canShare&&navigator.canShare({files:[file]}))};return true}
async function exportAll(){for(let i=0;i<A.reels.length;i++){if(A.reels[i].out)continue;const ok=await exportReel(i);renderReels();if(!ok)break}toast('Tes Reels sont prêts à télécharger ✦')}

/* ---------------- sauvegarde ---------------- */
function saveAuto(){const an={};for(const [k,v] of Object.entries(AN))an[k]={...v};
  DB.put('kv','auto',{files:A.files,music:A.music,musicAn:A.musicAn,style:A.style,max:A.max,subject:A.subject,cur:A.cur,an,
    reels:A.reels.map(r=>({spec:r.spec,state:r.state,dur:r.dur,hook:r.hook,info:r.info,caption:r.caption,kindLabel:r.kindLabel}))}).catch(()=>{});persist()}
window.afterResume=async()=>{try{const s=await DB.get('kv','auto');if(!s)return;Object.assign(AN,s.an||{});
  Object.assign(A,{files:(s.files||[]).filter(f=>MEDIA[f]),music:s.music&&MEDIA[s.music]?s.music:null,musicAn:s.musicAn||null,style:s.style||'muse',max:s.max||60,subject:s.subject||'',cur:s.cur??-1,reels:s.reels||[]})}catch(e){}};
window.onNewProject=()=>{Object.assign(A,{files:[],music:null,musicAn:null,reels:[],cur:-1,subject:''});for(const k in AN)delete AN[k]};
window.__auto={A,AN,buildReels,regen,run,loadReel};
})();
