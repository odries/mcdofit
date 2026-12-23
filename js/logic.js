/* MCDO FIT — logica: workout samenstellen, opslag, datums, niveau, streak, thema. */

/* =====================================================================
   WORKOUT SAMENSTELLEN
   ===================================================================== */
function poolList(pool){
  const keys=Object.keys(EX);
  if(pool==="open"||pool==="close"||pool==="push"||pool==="pull") return keys.filter(k=>EX[k].sub===pool);
  return keys.filter(k=>EX[k].cat===pool);
}
/* "push" en "pull" zijn bovenlijf-slots; voor titels, chips en focus tellen ze als bovenlijf */
function slotCat(s){
  if(Array.isArray(s)) return EX[s[0]].cat; // loper-modus: slot = lijst oefeningen
  return (s==="push"||s==="pull") ? "bovenlijf" : s;
}
function exAt(key,li){ const e=EX[key], raw=e.lv[li], l=typeof raw==="string"?{r:raw}:raw; return {n:l.n||e.n, r:l.r, note:l.note||"", easy:l.easy||""}; }

/* Tot welk block hoort een oefening? (ook voor oude logs zonder block-veld) */
function blockOf(it){
  if(it.block) return it.block;
  if(it.pool==="open") return "Warm-up";
  if(it.pool==="close") return "Cool-down";
  return it.cat==="core" ? "Core" : it.cat==="mobi" ? "Mobility" : "Strength";
}
function byBlock(items){ return items.map((it,i)=>[it,i]).sort((a,b)=>BLOCKS.indexOf(blockOf(a[0]))-BLOCKS.indexOf(blockOf(b[0]))||a[1]-b[1]).map(x=>x[0]); }
/* "3 × 12 per leg" */
function dose(it){ return (it.sets||1)+" × "+it.r; }
/* seconden in "20 s", "15–20 s per side" */
function secondsOf(r){ const m=String(r).match(/(\d+)\s*s\b/); return m?+m[1]:0; }

/* Focus = wisselen: per focus-categorie wordt één niet-focus-slot vervangen
   (bij voorkeur van de categorie die die dag het vaakst voorkomt). */
function applyFocus(slots,focus){
  const s=slots.slice();
  focus.forEach(f=>{
    let best=-1, bestCnt=0;
    s.forEach((c,i)=>{ if(focus.includes(slotCat(c))) return; const k=s.filter(x=>slotCat(x)===slotCat(c)).length; if(k>=bestCnt){ best=i; bestCnt=k; } });
    if(best>=0) s[best]=f;
  });
  return s;
}
/* Titel = het thema van de dag; staat er focus aan, dan staat dat er eerlijk bij */
function dayTitle(slots,day){
  if(day && day.name){
    if(Object.values(RUN_DAYS).includes(day)) return day.name; // loper-modus: geen focus
    const f=(state.settings.focus||[]).filter(c=>!day.name.toLowerCase().includes(CATS[c].short.toLowerCase()));
    return day.name+(f.length?" + "+f.map(c=>CATS[c].short).join(" & "):"");
  }
  const cnt={}, order=[];
  slots.map(slotCat).forEach(c=>{ if(!cnt[c]){ cnt[c]=0; order.push(c); } cnt[c]++; });
  const dom=order.filter(c=>cnt[c]>=2).sort((a,b)=>cnt[b]-cnt[a]);
  return (dom.length && dom.length<3) ? dom.map(c=>CATS[c].short).join(" & ") : "Full Body";
}
function composition(slots){
  const cnt={}, order=[];
  slots.map(slotCat).forEach(c=>{ if(!cnt[c]){ cnt[c]=0; order.push(c); } cnt[c]++; });
  return order.map(c=>({cat:c,n:cnt[c]}));
}

/* De categorie-slots van een dag, rekening houdend met het gekozen aantal oefeningen en focus. */
function exCount(){ return Math.max(OEFENINGEN_MIN,Math.min(OEFENINGEN_MAX,state.settings.count||OEFENINGEN_MIN)); }
/* Welke dag geldt er? Loper-modus met een keuze voor vandaag → die avondsoort, anders de gewone thema-dag. */
function runnerOn(){ return !!state.settings.runner; }
function runnerPicked(){ const p=state.runPick; return runnerOn() && p && p.date===todayStr() && RUN_DAYS[p.key] ? p : null; }
function activeDay(dayIdx){ const p=runnerPicked(); return p ? RUN_DAYS[p.key] : DAYS[dayIdx]; }
function daySlots(dayIdx){
  const day=activeDay(dayIdx);
  const s=day.slots.concat(day.extra).slice(0,exCount()-2);
  return runnerPicked() ? s : applyFocus(s, state.settings.focus); // focus geldt niet in de loper-modus (geen extra beenwerk op herstelavonden)
}

/* Loper-modus: de 3 antwoorden → welke avond. ran: nee|rustig|zwaar · legs: fris|oke|zwaar · tomorrow: ja|nee|onbekend */
function runnerAdvice(a){
  const t=todayStr();
  // beenkracht = Runner Strength én Glutes & Core
  const kracht=[...new Set(Object.keys(state.log).filter(d=>state.log[d].tag==="L").concat(Object.keys(state.gc)))].sort();
  const last=kracht[kracht.length-1], since=last?daysBetween(last,t):99;
  const week=kracht.filter(d=>daysBetween(d,t)<7).length;
  if(a.legs==="zwaar") return {key:"H",why:"Your legs feel heavy: recovery only tonight."};
  if(a.ran==="zwaar") return {key:"H",why:"After a long or fast run: recovery only tonight."};
  if(a.tomorrow==="ja") return a.ran==="nee" ? {key:"U",why:"Long or fast run tomorrow: no leg work tonight, upper body and core instead."}
                                           : {key:"H",why:"You ran today and have a long or fast run tomorrow: recovery only tonight."};
  if(week>=2) return {key:"U",why:"You already did 2 leg strength sessions in the past 7 days: upper body and core tonight."};
  if(since<2) return {key:"U",why:"Leg strength yesterday: your legs get a day off, upper body and core tonight."};
  if(a.tomorrow==="onbekend" && a.ran!=="nee") return {key:"U",why:"You ran today and don't know about tomorrow yet: better no extra leg work."};
  if(a.ran==="rustig") return {key:"L",why:"A short strength session is ideal after an easy run: hard days hard, easy days easy."};
  if(a.tomorrow==="onbekend") return {key:"L",why:"No run today and your legs are fresh: a good evening for Runner Strength. If tomorrow turns into a long run, keep it easy."};
  return {key:"L",why:"A good evening for Runner Strength: your legs are fresh enough and nothing heavy is planned tomorrow."};
}

/* Rotatie: per categorie een teller (state.rot). Elk slot neemt de volgende oefening
   uit zijn categorie, nooit twee keer dezelfde op één dag. */
function buildPlan(dayIdx){
  const day=activeDay(dayIdx), li=curLevel()-1, S=state.settings, runner=!!runnerPicked();
  const slots=daySlots(dayIdx);
  const rot=Object.assign({},state.rot), used=new Set(), items=[];
  // opener en afsluiter komen uit de lijst van de dag (passend bij het thema), met een eigen teller per dag
  const take=(pool,opt,si)=>{
    const themed=(pool==="open"||pool==="close") && day[pool], arr=Array.isArray(pool);
    const list=themed?day[pool]:arr?pool:poolList(pool), rk=themed?pool+":"+day.tag:arr?"r:"+day.tag+":"+(opt?"opt":si):pool, i=rot[rk]||0; let key=null;
    for(let k=0;k<list.length;k++){ const c=list[(i+k)%list.length]; if(!used.has(c)){ key=c; rot[rk]=i+k+1; break; } }
    if(!key){ key=list[i%list.length]; rot[rk]=i+1; }
    used.add(key);
    items.push(Object.assign({key,pool:arr?null:pool,cat:EX[key].cat,opt:!!opt},exAt(key,li)));
  };
  take("open");
  slots.forEach((c,si)=>take(c,false,si));
  const o=S.opt;
  if(o.mode==="auto" || (runner && o.mode!=="off")) take(day.opt,true); // loper-modus: de avond kiest zelf een passende optionele oefening
  else if(o.mode==="cat") take(o.cat,true);
  else if(o.mode==="ex" && EX[o.ex]) items.push(Object.assign({key:o.ex,pool:null,cat:EX[o.ex].cat,opt:true},exAt(o.ex,li)));
  take("close");
  items.forEach(it=>{ it.block=blockOf(it); it.sets=1; it.rest=REST[it.block]||0; });
  return {tag:day.tag, slots, title:dayTitle(slots,day), items:byBlock(items), lvl:li+1, rotAfter:rot};
}
/* =====================================================================
   OPSLAG
   ===================================================================== */
function freshState(){
  return {
    log:{}, rest:{}, en:1, best:0, maxHit:false, today:null, dayIdx:0, checks:{},
    rot:{}, lvl:{level:1,prog:0,resetNote:null}, lastSession:null,
    runPick:null, // loper-modus: {date, key, why, answers}
    hip:{},       // dagen waarop Hip Rehab is gedaan
    gc:{},        // dagen waarop Glutes & Core is gedaan
    injury:{},    // blessure/notitie per dag: {pain: 0-10 of null, note}
    settings:{runner:false, lockLevel:false, count:OEFENINGEN_MIN, focus:[], opt:{mode:"auto",cat:"benen",ex:"squat"}, theme:"system"}
  };
}
let state=freshState();

/* Eenmalig: opgeslagen geschiedenis van de Nederlandse versie omzetten naar de Engelse namen.
   Sleutels, tags en datums blijven gelijk; enkel wat je te zien krijgt verandert. */
function enTitle(t){
  return String(t||"")
    .replace(/Heup-herstel/g,"Hip Rehab").replace(/Lopers-kracht/g,"Runner Strength").replace(/Herstel/g,"Recovery")
    .replace(/Full body/gi,"Full Body").replace(/Core & rug/gi,"Core & Back").replace(/Bovenlijf/gi,"Upper Body")
    .replace(/benen/gi,"Legs").replace(/billen/gi,"Glutes").replace(/mobiliteit/gi,"Mobility").replace(/\bcore\b/g,"Core").replace(/\brug\b/g,"Back");
}
function enReps(r){
  return String(r||"").replace(/(\d+)\s*×\s*/,"$1 ").replace(/p\/been/,"per leg").replace(/p\/kant/,"per side").replace(/p\/arm/,"per arm")
    .replace(/totaal/,"total").replace(/\bsec\b/,"s").trim();
}
function migrateEnglish(s){
  if(!s || s.en) return s;
  Object.values(s.log||{}).forEach(e=>{
    if(!e) return;
    e.title=enTitle(e.title);
    (e.items||[]).forEach(it=>{
      it.n=OLD_NAMES[it.n]||it.n; it.r=enReps(it.r);
      if(it.note) it.note=OLD_TEXT[it.note]??it.note;
      if(it.easy) it.easy=OLD_TEXT[it.easy]??it.easy;
    });
  });
  s.checks={}; // de volgorde binnen een sessie is veranderd (per block)
  if(s.runPick && RUN_DAYS[s.runPick.key]) s.runPick.why=RUN_DAYS[s.runPick.key].why;
  s.en=1;
  return s;
}

async function load(){
  let raw=null;
  if(window.storage){ try{ const r=await window.storage.get(KEY); if(r&&r.value) raw=r.value; }catch(e){} }
  if(raw===null){ try{ raw=localStorage.getItem(KEY); }catch(e){} }
  if(raw){ try{ const s=JSON.parse(raw), f=freshState();
    if(!s.en){ try{ localStorage.setItem(KEY+"-pre-en",raw); }catch(e){} migrateEnglish(s); } // kopie van vóór de omzetting
    state=Object.assign(f,s); state.settings=Object.assign(f.settings,s.settings||{}); state.lvl=Object.assign(f.lvl,s.lvl||{}); }catch(e){} }
  // oude versie had een "handmatig niveau" naast het automatische: omzetten naar echt niveau + vastzetten
  if(state.settings.manualLevel){ state.lvl.level=state.settings.manualLevel; state.lvl.prog=0; state.settings.lockLevel=true; }
  delete state.settings.manualLevel;
  // oefeningen die geschrapt zijn (bv. triceps-dips) niet meer als vaste optionele oefening gebruiken
  if(state.settings.opt && !EX[state.settings.opt.ex]) state.settings.opt.ex="squat";
  if(state.settings.opt && !CATS[state.settings.opt.cat]) state.settings.opt.cat="benen";
}
async function save(){
  const s=JSON.stringify(state);
  if(window.storage){ try{ await window.storage.set(KEY,s); return; }catch(e){} }
  try{ localStorage.setItem(KEY,s); }catch(e){}
  if(typeof scheduleSync==="function") scheduleSync(); // koppeling met MCDO PT (js/sync.js)
}

/* =====================================================================
   DATUMS (dag wisselt pas om 04:00)
   ===================================================================== */
function isoDate(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function todayStr(){ const d=new Date(); d.setHours(d.getHours()-4); return isoDate(d); }
function parseISO(s){ const p=s.split("-").map(Number); return new Date(p[0],p[1]-1,p[2]); }
function addDays(s,n){ const d=parseISO(s); d.setDate(d.getDate()+n); return isoDate(d); }
function daysBetween(a,b){ return Math.round((parseISO(b)-parseISO(a))/864e5); }
function mondayOf(s){ const d=parseISO(s); d.setDate(d.getDate()-(d.getDay()+6)%7); return isoDate(d); }
function restCountInWeek(s){ const wk=mondayOf(s); return Object.keys(state.rest).filter(x=>mondayOf(x)===wk).length; }
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
function prettyDate(s){ const d=parseISO(s); return DOW[d.getDay()]+" "+d.getDate()+" "+MONTHS[d.getMonth()].slice(0,3); }
function longDate(s){ const d=parseISO(s); return ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()]+" "+d.getDate()+" "+MONTHS[d.getMonth()]; }

/* =====================================================================
   NIVEAU, STREAK, ACHIEVEMENTS
   ===================================================================== */
function total(){ return Object.keys(state.log).length; }
function curLevel(){ return state.lvl.level; }
/* Zelf een niveau kiezen: dat wordt je nieuwe startpunt, de teller naar het volgende niveau begint op 0. */
function setLevel(n){
  if(n===state.lvl.level) return;
  state.lvl.level=n; state.lvl.prog=0; state.lvl.resetNote=null;
  if(n>=MAX) state.maxHit=true;
}
function needFor(level){ return level<MAX ? LEVEL_STAPPEN[level-1] : 0; }
function checkInactivity(){
  if(!state.lastSession) return;
  if(daysBetween(state.lastSession,todayStr())>INACTIEF_DAGEN && state.lvl.prog>0){ state.lvl.prog=0; state.lvl.resetNote=todayStr(); }
}
function computeStreak(){
  let cur=todayStr(), count=0, used={}, first=true, guard=0;
  while(guard++<4000){
    if(state.log[cur]) count++;
    else if(state.rest[cur]){ const wk=mondayOf(cur); if(used[wk]) break; used[wk]=true; }
    else if(!first) break;
    first=false; cur=addDays(cur,-1);
  }
  return count;
}
function unlockedIds(){
  const tot=total();
  return ACH.filter(a=> a.kind==="total"?tot>=a.n : a.kind==="streak"?state.best>=a.n : state.maxHit).map(a=>a.id);
}
function freshen(){
  const t=todayStr();
  if(state.today!==t){ state.today=t; state.checks={}; state.dayIdx=total()%DAYS.length; }
  checkInactivity();
  state.best=Math.max(state.best||0, computeStreak());
}

let celebrate=null; // {gained, levelUp} — enkel in geheugen, voor het feestje na voltooien
/* De gewone sessie van een dag. Een losse sessie (Hip Rehab, Glutes & Core) telt mee voor je reeks,
   maar blokkeert de gewone workout niet. */
function mainDone(d){ const e=state.log[d]; return e && !SPECIAL[e.tag] ? e : null; }

/* Eigen niveau van een losse sessie: +1 per OWN_STEP eerdere dagen zonder te veel pijn.
   Uit de geschiedenis berekend, zodat een pijnscore die je later invult ook meetelt. */
function ownDays(tag){
  return Object.keys(state[SPECIAL[tag].store]).filter(d=>d<todayStr() && !(state.injury[d] && state.injury[d].pain>PAIN_MAX)).length;
}
function ownLevel(tag){ return Math.min(MAX,1+Math.floor(ownDays(tag)/OWN_STEP)); }
function specialItems(tag){
  const stage=Math.floor((ownLevel(tag)-1)/2);
  return byBlock(SPECIAL[tag].items.map(it=>{
    const v=it.stages[Math.min(stage,it.stages.length-1)];
    return {key:it.key,block:it.block,cat:it.cat,pool:null,opt:!!it.opt,rest:it.rest,n:v.n,sets:v.sets,r:v.r,note:v.note||"",easy:v.easy||""};
  }));
}
function completeSpecial(tag,items){
  const t=todayStr(), sp=SPECIAL[tag], lvl=ownLevel(tag), before=unlockedIds();
  state[sp.store][t]=true;
  if(!state.log[t]){
    checkInactivity();
    delete state.rest[t];
    state.log[t]={tag:sp.tag,title:sp.name,slots:["billen","core"],lvl,items:items.map(it=>Object.assign({},it))};
    state.lastSession=t; state.lvl.resetNote=null;
    state.best=Math.max(state.best,computeStreak());
  }
  celebrate={gained:unlockedIds().filter(id=>!before.includes(id)), levelUp:0};
  save();
  return celebrate;
}
function setInjury(patch){
  const t=todayStr(), cur=Object.assign({pain:null,note:""},state.injury[t],patch);
  if(cur.pain===null && !cur.note) delete state.injury[t]; else state.injury[t]=cur;
  save();
}

function complete(){
  const t=todayStr();
  if(mainDone(t)) return null;
  const plan=buildPlan(state.dayIdx), before=unlockedIds(), lvlBefore=state.lvl.level;
  checkInactivity();
  delete state.rest[t];
  if(state.lvl.level<MAX && !state.settings.lockLevel){
    state.lvl.prog++;
    if(state.lvl.prog>=needFor(state.lvl.level)){ state.lvl.level++; state.lvl.prog=0; }
  }
  state.log[t]={tag:plan.tag,title:plan.title,slots:plan.slots,lvl:plan.lvl,
    items:plan.items.map(it=>({key:it.key,pool:it.pool,cat:it.cat,opt:it.opt,block:it.block,sets:it.sets,rest:it.rest,n:it.n,r:it.r,note:it.note,easy:it.easy}))};
  state.rot=plan.rotAfter; state.lastSession=t; state.lvl.resetNote=null;
  state.best=Math.max(state.best,computeStreak());
  if(curLevel()>=MAX) state.maxHit=true;
  celebrate={gained:unlockedIds().filter(id=>!before.includes(id)), levelUp:state.lvl.level>lvlBefore?state.lvl.level:0};
  save();
  return celebrate;
}
function toggleRest(d){
  if(state.log[d] || d>todayStr()) return;
  if(state.rest[d]) delete state.rest[d];
  else{ if(restCountInWeek(d)>=1) return; state.rest[d]=true; }
  state.best=Math.max(state.best,computeStreak());
  save(); render();
}

/* =====================================================================
   THEMA
   ===================================================================== */
function applyTheme(){
  const th=state.settings.theme, root=document.documentElement;
  if(th==="system") delete root.dataset.theme; else root.dataset.theme=th;
  const dark = th==="dark" || (th==="system" && !(window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches));
  document.querySelector('meta[name=theme-color]').content = dark?"#0A0A0B":"#E7E2D6";
}

