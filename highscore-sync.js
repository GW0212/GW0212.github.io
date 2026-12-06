/* Global score synchronization; local game records remain available offline. */
(()=>{'use strict';
const games=new Set(['aim','reaction','typing','whack','dodge','math','memory','click','color']);
const lower=new Set(['reaction','memory']);
const valid=(id,v)=>games.has(id)&&typeof v==='number'&&Number.isFinite(v)&&v>=0&&(!lower.has(id)||v>0);
const better=(id,a,b)=>valid(id,a)&&(!valid(id,b)||(lower.has(id)?a<b:a>b));
const collection='minigame_highscores_global';
const config=window.__FIREBASE_CONFIG__||window.firebaseConfig;
let connection;const pending=new Map();
async function connect(){if(!config)return null;try{const [app,store]=await Promise.all([import('https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js')]);return {db:store.getFirestore(app.getApps().length?app.getApp():app.initializeApp(config)),...store}}catch(e){console.warn('[HS] Cloud unavailable',e);return null}}
function local(id){try{return window.readHS?.(id)||null}catch{return null}}
function refresh(id){const fmt=(v,n)=>`${id==='dodge'?v.toFixed(1):v}${id==='reaction'?' ms':id==='typing'?' WPM':id==='dodge'?' s':''} (${n})`;window.showHS?.(id,document.getElementById(id+'HS'),fmt)}
async function sync(id,record){const fb=await connection;if(!fb)return;try{const ref=fb.doc(fb.db,collection,id);const winner=await fb.runTransaction(fb.db,async tx=>{const snap=await tx.get(ref);const old=snap.exists()?snap.data():{}; // unversioned scores came from the faulty legacy key scanner
const cloud=old.schemaVersion===2&&valid(id,old.score)?{value:old.score,name:String(old.name||'Player').slice(0,80)}:null;
if(record&&better(id,record.value,cloud?.value)){const next={value:record.value,name:String(record.name||'Player').slice(0,80)};tx.set(ref,{score:next.value,name:next.name,schemaVersion:2,updatedAt:fb.serverTimestamp()},{merge:true});return next}return cloud});
if(winner&&better(id,winner.value,local(id)?.value)){window.writeHS?.(id,{...winner,ts:Date.now()},true);refresh(id)}}catch(e){console.warn('[HS] Sync unavailable; local record retained',e)}}
window.updateHighScore=function(id,value){if(!games.has(id))return Promise.resolve();const record=typeof value==='number'?{value,name:local(id)?.name||'Player'}:value;if(record&&!valid(id,record.value))return Promise.resolve();const previous=pending.get(id)||Promise.resolve();const next=previous.catch(()=>{}).then(()=>sync(id,record));pending.set(id,next);next.finally(()=>{if(pending.get(id)===next)pending.delete(id)});return next};
function boot(){connection=connection||connect();for(const id of games)window.updateHighScore(id,local(id))}
connection=connect();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
