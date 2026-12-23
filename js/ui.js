/* MCDO FIT — schermen: Today, Calendar, Settings, quick check-off, begeleide modus.
   Stijl zoals mcdo-pt: tegels (.tile) met kleurthema's (.t-orange, .t-cream, ...).
   Alles wat je op het scherm ziet is Engels. */

/* =====================================================================
   ICONEN
   ===================================================================== */
const CHECK='<svg viewBox="0 0 24 24"><path d="M4.5 12.5l5 5 10-11"/></svg>';
const CHEV='<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
const CLOSE='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* =====================================================================
   HULPJES
   ===================================================================== */
let tab="today", infoOpen={}, calView=null, calSel=null, sheetOpen=false;
let qRunning={};
function clearQuickTimers(){ for(const k in qRunning) clearInterval(qRunning[k].iv); qRunning={}; }
function syncScroll(){ document.body.classList.toggle("noscroll", sheetOpen || !!G); }
function plural(n,one,more){ return n+" "+(n===1?one:more); }
function catTag(it){ return `<span class="tag c-${it.cat}">${CATS[it.cat].short}</span>`; }
function gainedChips(r){
  if(!r || (!r.levelUp && !r.gained.length)) return "";
  return `<div class="gained">${r.levelUp?`<span>⬆ Level ${r.levelUp} reached</span>`:""}${r.gained.map(id=>{const a=ACH.find(x=>x.id===id);return `<span>${a.em} ${a.name}</span>`;}).join("")}</div>`;
}
function compChips(slots){
  return `<div class="chips">${composition(slots).map(x=>`<span class="chip-static c-${x.cat}"><span class="dot"></span>${x.n>=2?x.n+"× ":""}${CATS[x.cat].short}</span>`).join("")}</div>`;
}
/* ruwe duurschatting: ~1¼ min per oefening + de rust */
function minutesFor(items){ return Math.round(items.length*1.25 + items.reduce((a,it)=>a+(it.rest||0),0)/60); }
/* een lijst met een kopje per block */
function blockRows(items,row){
  let last="", h="";
  items.forEach((it,j)=>{ const b=blockOf(it); if(b!==last){ h+=`<div class="lab blockh">${b}</div>`; last=b; } h+=row(it,j); });
  return h;
}

function render(){
  clearQuickTimers();
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("on", p.id==="p-"+tab));
  document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("on", b.dataset.tab===tab));
  const fab=document.getElementById("fab"); if(fab) fab.classList.toggle("on", tab==="set");
  if(tab==="today") renderToday();
  if(tab==="cal") renderCal();
  if(tab==="set") renderSet();
  renderSheet();
  document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.body).backgroundColor;
}

/* "Day A · Legs & Glutes", maar loper-avonden en losse sessies gewoon bij naam */
function dayLabel(tag,title){ return RUN_DAYS[tag] || SPECIAL[tag] ? title : "Day "+tag+" · "+title; }

/* ---------- Losse sessies en blessurenotitie ---------- */
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;"); }
function specialTile(tag){
  const sp=SPECIAL[tag], done=!!state[sp.store][todayStr()], lvl=ownLevel(tag);
  const prog=lvl>=MAX ? "max" : `${ownDays(tag)%OWN_STEP}/${OWN_STEP}`;
  return `<section class="tile ${sp.tile}">
    <div class="tl"><span>${sp.name}</span><span>${done?"✓ done today":"~"+sp.min+" min"}</span></div>
    <div class="hint" style="margin:0">${sp.rule}<br>Level ${lvl} · ${prog} pain-free sessions</div>
    <div class="btnrow"><button class="btn primary" data-act="special" data-k="${tag}">${done?"Again":"Start "+sp.name}</button></div>
  </section>`;
}
function painLabel(p){ return p===null||p===undefined ? "not filled in" : p+"/10"; }
function injuryTile(){
  const e=state.injury[todayStr()]||{pain:null,note:""};
  return `<section class="tile">
    <div class="tl"><span>Injury / note</span><span id="painv">${painLabel(e.pain)}</span></div>
    <input type="range" class="range" id="pain" min="0" max="10" step="1" value="${e.pain===null?0:e.pain}" aria-label="Pain from 0 to 10">
    <div class="range-ends"><span>0 · no pain</span><span></span><span>10</span></div>
    <textarea class="fld" id="injnote" rows="2" maxlength="300" placeholder="e.g. hip hurts with every step, knee in bed" style="margin-top:10px;resize:vertical">${esc(e.note)}</textarea>
  </section>`;
}

/* ---------- Loper-modus: 3 vragen ---------- */
let runAns={};
const RUN_Q=[["ran","Did you run today?",[["nee","No"],["rustig","Easy"],["zwaar","Long or fast"]]],
             ["legs","How do your legs feel?",[["fris","Fresh"],["oke","OK"],["zwaar","Heavy"]]],
             ["tomorrow","Long or fast run tomorrow?",[["ja","Yes"],["nee","No"],["onbekend","Not sure"]]]];
function runnerQuestions(){
  return `<section class="tile t-cream workout">
    <div class="tl" style="margin-bottom:6px"><span>Tonight · how was your day?</span><span>${Object.keys(runAns).length}/3</span></div>
    ${RUN_Q.map(([q,lab,opts])=>`<div class="lab" style="margin-top:8px">${lab}</div><div class="seg qrow">${opts.map(([v,l])=>`<button class="${runAns[q]===v?"on":""}" data-act="rq" data-q="${q}" data-v="${v}">${l}</button>`).join("")}</div>`).join("")}
  </section>`;
}

/* ---------- Today ---------- */
function renderToday(){
  const t=todayStr(), done=mainDone(t), streak=computeStreak(), L=state.lvl, need=needFor(L.level), rest=!!state.rest[t];
  const ask=runnerOn() && !done && !runnerPicked();
  const view=done||(ask?null:buildPlan(state.dayIdx));
  const nextIdx=(state.dayIdx+1)%DAYS.length, nextTitle=runnerOn()?"picked again after 3 questions":dayTitle(daySlots(nextIdx),DAYS[nextIdx]);
  const greet = done ? "Done for today. <b>Great work.</b>"
    : rest ? "Joker today. <b>Rest counts too.</b>"
    : (state.hip[t]||state.gc[t]) ? "Extra care done. <b>Good job.</b>"
    : streak>0 ? "Keep the streak going. <b>One more session.</b>"
    : "Nothing yet today. <b>Time to move.</b>";
  const lvlK = state.settings.lockLevel ? "level · fixed" : L.level>=MAX ? "level · max" : `level · ${L.prog}/${need}`;
  const pct = L.level>=MAX ? 100 : L.prog/need*100;

  let h=`<div class="stack">
    <section class="tile t-orange">
      <div class="tl"><span>Today</span><span>${prettyDate(t)}</span></div>
      <p class="greet">${greet}</p>
      <div class="bignum">${streak}<span class="of">${streak===1?"day":"days"}</span></div>
      <div class="bignumcap">in a row · record ${state.best}${L.resetNote?` · counter restarted after ${INACTIEF_DAGEN}+ days off`:""}</div>
      <div class="momo">
        <div class="mm t-cream"><div class="mv">${L.level}</div><div class="mk">${lvlK}</div><div class="bar"><i style="width:${pct}%"></i></div></div>
        <div class="mm t-black"><div class="mv">${total()}</div><div class="mk">${total()===1?"session":"sessions"} total</div></div>
      </div>
    </section>`;

  if(done){
    h+=`<section class="tile t-mint workout">
      <div class="tl"><span>${dayLabel(done.tag,done.title)}</span><span>✓ completed</span></div>
      <div class="done-row"><div class="tt">Done.</div><span class="check pop">✓</span></div>
      ${gainedChips(celebrate)}
      <div class="btnrow"><button class="btn secondary" data-act="sheet">What you did</button><button class="btn primary" data-act="guided">Again</button></div>
      <div class="hint">Tomorrow: ${nextTitle}</div>
    </section>`;
  } else if(ask){
    h+=runnerQuestions();
  } else {
    const started=Object.keys(state.checks).length>0, rp=runnerPicked();
    h+=`<section class="tile t-cream workout">
      <div class="tl"><span>Tonight · ${rp?"runner mode":"day "+view.tag}</span><button class="chip" data-act="sheet">Quick check-off</button></div>
      <div class="tt">${view.title}</div>
      ${rp?`<div class="hint" style="margin:-4px 0 0">${rp.why} <span style="opacity:.75">· ${view.items.length} exercises · ~${minutesFor(view.items)} min</span></div>`:compChips(view.slots)}
      ${rest?`<div class="hint">Joker used — still keen? A workout simply counts as a session.</div>`:""}
      <button class="btn primary big" data-act="guided">${started?"Resume":"Start workout"}</button>
      ${rp?`<div class="seg runrow">${Object.values(RUN_DAYS).map(d=>`<button class="${rp.key===d.tag?"on":""}" data-act="rpick" data-k="${d.tag}">${d.tag==="L"?"Strength":d.tag==="U"?"Upper":d.name}</button>`).join("")}<button data-act="rreset" aria-label="Ask again" title="Ask again">↺</button></div>`
        :`<div class="hint">${view.items.filter(i=>!i.opt).length} exercises${view.items.some(i=>i.opt)?" + 1 optional":""} · ~${minutesFor(view.items)} min · tomorrow: ${nextTitle}</div>`}
    </section>`;
  }
  h+=Object.keys(SPECIAL).map(specialTile).join("")+injuryTile()+`</div>`;
  document.getElementById("p-today").innerHTML=h;
}

/* ---------- Quick check-off (eigen scherm) ---------- */
function renderSheet(){
  const host=document.getElementById("sheet");
  if(!sheetOpen){ host.hidden=true; host.innerHTML=""; syncScroll(); return; }
  const t=todayStr(), done=mainDone(t), view=done||buildPlan(state.dayIdx);
  const left=view.items.filter((it,j)=>!it.opt && !state.checks[j]).length;
  let h=`<div class="ov-top"><button class="iconbtn" data-act="sheetclose" aria-label="Back">${CHEV}</button>
    <div class="ov-title">${done?"What you did":"Quick check-off"}</div><span class="ov-count">${done?"✓ DONE":left+" TO GO"}</span></div>
    <div class="sheet-in"><section class="tile">`;
  h+=blockRows(view.items,(it,j)=>{
    const on=done?true:!!state.checks[j], lock=!!done, info=INFO[it.n], iOpen=!!infoOpen[j];
    const tm=!lock?secondsOf(it.r):0;
    return `<div class="ex${on&&!lock?" done":""}">
      <button class="cb${on?" on":""}${lock?" lock":""}" ${lock?"disabled":`data-act="check" data-j="${j}"`} aria-label="check off">${CHECK}</button>
      <div class="ex-txt">${catTag(it)}${it.opt?` <span class="tag opt">optional</span>`:""}
        <div class="ex-top"><button class="ex-name" ${info?`data-act="info" data-j="${j}"`:""}>${it.n}<span class="rep">${dose(it)}</span></button>
        ${tm?`<button class="qt" data-act="qtimer" data-j="${j}" data-sec="${tm}">▶ ${tm}s</button>`:""}
        ${info?`<button class="ibtn${iOpen?" open":""}" data-act="info" data-j="${j}" aria-label="explanation">i</button>`:""}</div>
        ${it.note||it.rest?`<div class="ex-note">${[it.note,it.rest?"rest "+it.rest+" s":""].filter(Boolean).join(" · ")}</div>`:""}${it.easy?`<div class="ex-easy"><b>easier:</b> ${it.easy}</div>`:""}
        ${info&&iOpen?`<div class="ex-info">${info}</div>`:""}
      </div></div>`;
  });
  h+=`</section></div>`;
  host.hidden=false; host.innerHTML=h; syncScroll();
}

/* ---------- Calendar ---------- */
function renderCal(){
  const t=todayStr();
  if(!calView){ const d=parseISO(t); calView={y:d.getFullYear(),m:d.getMonth()}; }
  if(!calSel) calSel=t;
  const {y,m}=calView, offset=(new Date(y,m,1).getDay()+6)%7, nDays=new Date(y,m+1,0).getDate();
  const firstLog=Object.keys(state.log).sort()[0]||t;
  const inChain=d=>!!(state.log[d]||state.rest[d]);
  let cells=["Mo","Tu","We","Th","Fr","Sa","Su"].map(x=>`<div class="mcl">${x}</div>`).join(""), monthDone=0, monthRest=0;
  for(let i=0;i<offset;i++) cells+=`<div class="mcell empty"></div>`;
  for(let day=1;day<=nDays;day++){
    const d=isoDate(new Date(y,m,day)), col=(offset+day-1)%7;
    let c = state.log[d]?"done": state.rest[d]?"rest": d>t?"future": d===t?"todo": d<firstLog?"pre":"miss";
    if(state.log[d]) monthDone++;
    if(state.rest[d]) monthRest++;
    // opeenvolgende actieve dagen worden met een band verbonden (binnen dezelfde weekrij)
    if(inChain(d)){ if(col<6 && inChain(addDays(d,1))) c+=" lr"; if(col>0 && inChain(addDays(d,-1))) c+=" ll"; }
    if(d===calSel) c+=" sel";
    cells+=`<button class="mcell ${c}" data-act="calday" data-d="${d}" aria-label="${longDate(d)}"><i>${day}</i></button>`;
  }

  let h=`<div class="stack">
    <div class="stat3">
      <div class="tile stat t-yellow"><div class="k">Streak</div><div class="v">${computeStreak()}</div></div>
      <div class="tile stat t-blue"><div class="k">Record</div><div class="v">${state.best}</div></div>
      <div class="tile stat t-peach"><div class="k">Total</div><div class="v">${total()}</div></div>
    </div>
    <section class="tile">
      <div class="mt"><div><div class="bigtitle">${MONTHS[m]}</div><div class="sub">${y} · ${plural(monthDone,"session","sessions")}${monthRest?` · ${plural(monthRest,"joker","jokers")}`:""}</div></div>
        <div class="navbtns"><button class="iconbtn" data-act="calnav" data-dir="-1" aria-label="previous month">${CHEV}</button><button class="iconbtn flip" data-act="calnav" data-dir="1" aria-label="next month">${CHEV}</button></div></div>
      <div class="month">${cells}</div>
      <div class="legend"><span><span class="dot" style="background:var(--c-orange)"></span>done</span><span><span class="dot" style="background:var(--c-blue)"></span>joker</span><span><span class="dot" style="box-shadow:inset 0 0 0 1.5px var(--mute)"></span>missed</span></div>
    </section>`;

  const d=calSel, entry=state.log[d];
  let det=`<div class="tl"><span>${d===t?"Today":d>t?"Upcoming":"Day"}</span>${entry?`<span>level ${entry.lvl}</span>`:""}</div><div class="dtitle">${longDate(d)}</div>`;
  if(entry){
    det+=`<div class="hint" style="margin:0 0 8px">${dayLabel(entry.tag,entry.title)}</div>${blockRows(byBlock(entry.items),it=>`<div class="row"><span class="rn">${it.cat?`<span class="dot c-${it.cat}"></span>`:""}${it.n}${it.opt?` <span class="tag opt">opt.</span>`:""}</span><span class="rd">${dose(it)}</span></div>`)}`;
  } else if(state.rest[d]){
    det+=`<div class="hint">Joker used — your streak stayed protected.</div><div class="btnrow"><button class="btn secondary" data-act="joker" data-d="${d}">Cancel joker</button></div>`;
  } else if(d>t){
    det+=`<div class="hint">This day is still to come.</div>`;
  } else {
    det+=`<div class="hint">${d===t?"No session yet today.":"No session."}${restCountInWeek(d)<1?" One joker per week (Mon–Sun) protects your streak.":" This week's joker is already used."}</div>`;
    if(restCountInWeek(d)<1) det+=`<div class="btnrow"><button class="btn primary" data-act="joker" data-d="${d}">Use joker</button></div>`;
  }
  const inj=state.injury[d];
  if(inj) det+=`<div class="hint">Injury: pain ${painLabel(inj.pain)}${inj.note?" · "+esc(inj.note):""}</div>`;
  Object.values(SPECIAL).forEach(sp=>{ if(state[sp.store][d] && entry && entry.tag!==sp.tag) det+=`<div class="hint">✓ Also did ${sp.name}.</div>`; });
  h+=`<section class="tile t-cream">${det}</section>`;

  const un=unlockedIds();
  h+=`<section class="tile"><div class="tl"><span>Achievements</span><span>${un.length}/${ACH.length}</span></div>${ACH.map(a=>{const u=un.includes(a.id);return `<div class="ach ${u?"":"lk"}"><span class="em">${a.em}</span><div><b>${a.name}</b><small>${u?a.sub:"still locked"}</small></div></div>`;}).join("")}</section>
  </div>`;
  document.getElementById("p-cal").innerHTML=h;
}

/* ---------- Settings ---------- */
function renderSet(){
  const S=state.settings, L=state.lvl, catKeys=Object.keys(CATS), cnt=exCount();
  const estMin=(n)=>Math.round(n*1.25+(n-2)*27/60);
  const lvlStatus = S.lockLevel ? `Fixed at level ${L.level}. No further progression.`
    : L.level<MAX ? `${L.prog}/${needFor(L.level)} sessions to level ${L.level+1}. More than ${INACTIEF_DAGEN} days off resets that counter.`
    : "Level 6 is the ceiling.";
  let h=`<div class="sechead"><h3>Settings</h3><span>everything is stored on this device</span></div><div class="stack">`;

  h+=`<section class="tile"><div class="card-h">Level</div><p class="card-d">Tap another number to (re)start there — the counter to the next level starts at 0. Hip Rehab and Glutes &amp; Core have their own level.</p>
      <div class="seg six">${[1,2,3,4,5,6].map(n=>`<button class="${L.level===n?"on":""}" data-act="lvl" data-v="${n}">${n}</button>`).join("")}</div>
      <div class="lab">After each session</div>
      <div class="seg"><button class="${!S.lockLevel?"on":""}" data-act="lock" data-v="0">Keep progressing</button><button class="${S.lockLevel?"on":""}" data-act="lock" data-v="1">Fix level</button></div>
      <div class="hint">${lvlStatus}</div></section>`;

  h+=`<section class="tile t-blue"><div class="count-head"><div><div class="tl" style="margin-bottom:8px"><span>Exercises per session</span></div><div class="hint" style="margin:0">Warm-up and cool-down included.<br>The optional exercise comes on top.</div></div><span class="count-v" id="countv">${cnt}</span></div>
      <input type="range" class="range" id="count" min="${OEFENINGEN_MIN}" max="${OEFENINGEN_MAX}" step="1" value="${cnt}" aria-label="Exercises per session">
      <div class="range-ends"><span>${OEFENINGEN_MIN}</span><span id="countmin">~${estMin(cnt)} min</span><span>${OEFENINGEN_MAX}</span></div></section>`;

  h+=`<section class="tile t-mint"><div class="card-h">Runner mode</div><p class="card-d">For when you run a lot. 3 short questions every evening; the app then picks <b>Recovery</b>, <b>Runner Strength</b> (max. 2× a week, never 2 days in a row) or <b>Upper Body &amp; Core</b>. Off = the 4 themed sessions.</p>
      <div class="seg"><button class="${!S.runner?"on":""}" data-act="runner" data-v="0">Off</button><button class="${S.runner?"on":""}" data-act="runner" data-v="1">On: I run a lot</button></div></section>`;

  h+=`<section class="tile"><div class="card-h">Focus</div><p class="card-d">For each ticked category, one other exercise per session is swapped for that category. The session stays the same length.${S.runner?" <b>Not used in runner mode.</b>":""}</p>
      <div class="seg cats">${catKeys.map(c=>`<button class="c-${c}${S.focus.includes(c)?" on":""}" data-act="focus" data-c="${c}">${CATS[c].short}</button>`).join("")}</div></section>`;

  const modes=[["off","Off"],["auto","Auto"],["cat","Category"],["ex","Exercise"]];
  h+=`<section class="tile"><div class="card-h">Optional exercise</div><p class="card-d">An extra exercise you may skip. Auto = the session picks one.</p>
      <div class="seg">${modes.map(([v,l])=>`<button class="${S.opt.mode===v?"on":""}" data-act="optmode" data-v="${v}">${l}</button>`).join("")}</div>`;
  if(S.opt.mode==="cat") h+=`<div class="lab">Always something for</div><div class="seg cats">${catKeys.map(c=>`<button class="c-${c}${S.opt.cat===c?" on":""}" data-act="optcat" data-c="${c}">${CATS[c].short}</button>`).join("")}</div>`;
  if(S.opt.mode==="ex") h+=`<div class="lab">Always this exercise</div><select class="sel" id="optex">${catKeys.map(c=>`<optgroup label="${CATS[c].label}">${poolList(c).map(k=>`<option value="${k}"${S.opt.ex===k?" selected":""}>${EX[k].n}</option>`).join("")}</optgroup>`).join("")}</select>`;
  h+=`</section>`;

  h+=`<section class="tile"><div class="card-h">Appearance</div><p class="card-d">System follows your phone's setting.</p>
      <div class="seg">${[["system","System"],["light","Light"],["dark","Dark"]].map(([v,l])=>`<button class="${S.theme===v?"on":""}" data-act="theme" data-v="${v}">${l}</button>`).join("")}</div></section>`;

  const sc=syncCfg();
  const pend=sc.pending;
  const syncStatus = pend ? `There is already a backup on GitHub with <b>${pend.total} sessions</b> (more than on this device). Restore it, or overwrite it with what is here.`
    : !sc.token ? "Not linked yet."
    : sc.lastErr ? `⚠ ${sc.lastErr}`
    : sc.last ? `✓ Linked · last sync ${new Date(sc.last).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}`
    : "Token saved · not synced yet.";
  h+=`<section class="tile"><div class="card-h">Link with MCDO PT</div><p class="card-d">Your streak, level and sessions then also show on your MCDO PT dashboard. Use a GitHub token with <b>Gists: read and write</b>; it stays on this device only.</p>
      <div class="hint" style="margin:0 0 12px">${syncStatus}</div>
      ${pend?`<div class="btnrow" style="margin-top:0"><button class="btn primary" data-act="syncrestore">Restore progress</button><button class="btn secondary" data-act="syncoverwrite">Overwrite</button></div>`
        :sc.token?`<div class="btnrow" style="margin-top:0"><button class="btn primary" data-act="syncnow">Sync now</button><button class="btn secondary" data-act="syncoff">Unlink</button></div>`
        :`<input class="fld" id="synctoken" type="password" autocomplete="off" placeholder="github_pat_…"><div class="btnrow"><button class="btn primary" data-act="syncsave">Link</button></div>`}
    </section>`;

  h+=`<section class="tile"><div class="card-h">Backup</div><p class="card-d">Handy before you add the app to your home screen again or switch phones. If you are linked with MCDO PT, a backup goes to GitHub automatically after every session.</p>
      <div class="btnrow" style="margin-top:0"><button class="btn secondary" data-act="backupcopy">Copy backup</button><button class="btn secondary" data-act="backuppaste">Restore from backup</button></div>
    </section>`;

  h+=`</div><div class="foot">MCDO FIT · a short session every evening<br>Normal muscle fatigue is part of it. Sharp pain = stop.<br><button class="danger" data-act="reset">Reset everything</button></div>`;
  document.getElementById("p-set").innerHTML=h;
}

/* =====================================================================
   BEGELEIDE MODUS (fullscreen)
   Elke oefening krijgt een kleur uit het palet; bij "Volgende" schuift de
   volgende oefening als tegel in beeld.
   ===================================================================== */
const PAL=["t-orange","t-blue","t-yellow","t-mint","t-forest","t-peach"];
const END_THEME="t-cream";
const STAPEL=3, PEEK=9; // aantal gedane oefeningen dat achter de tegel piept (0 = geen stapel) en hoeveel px elk
let G=null, gIv=null, actx=null, wakeLock=null;
const RING_C=2*Math.PI*90;

function ensureAudio(){ try{ actx=actx||new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==="suspended") actx.resume(); }catch(e){} }
function beep(f,d){ if(!actx) return; try{ const o=actx.createOscillator(), g=actx.createGain(), n=actx.currentTime; o.frequency.value=f; g.gain.setValueAtTime(.18,n); g.gain.exponentialRampToValueAtTime(.001,n+d); o.connect(g); g.connect(actx.destination); o.start(n); o.stop(n+d+.02); }catch(e){} }
function buzz(ms){ try{ navigator.vibrate && navigator.vibrate(ms); }catch(e){} }
async function wakeOn(){ try{ wakeLock=await navigator.wakeLock.request("screen"); }catch(e){} }
function wakeOff(){ try{ wakeLock && wakeLock.release(); }catch(e){} wakeLock=null; }
function themeFor(i){ return i>=G.items.length ? END_THEME : PAL[i%PAL.length]; }
function fgOf(cls){ const d=document.createElement("div"); d.className=cls; d.style.color="var(--fg)"; document.body.appendChild(d); const c=getComputedStyle(d).color; d.remove(); return c; }

/* Overgang: de oefening is een afgeronde tegel. Bij "Volgende" schuift de nieuwe tegel van rechts
   over de vorige, die achteruit de stapel in gaat. Bij "Vorige" schuift de bovenste weer weg. */
let sliding=false;
function slide(nextIdx, swap){
  if(sliding) return;
  const host=document.getElementById("guided"), old=host.querySelector(".gcard"), dir=nextIdx<G.i?-1:1;
  if(prefersReduced() || !Element.prototype.animate || nextIdx===G.i || !old){ swap(); return; }
  sliding=true; host.style.overflow="hidden";
  const r=old.getBoundingClientRect(), ghost=old.cloneNode(true);
  ghost.querySelectorAll("[id]").forEach(e=>e.removeAttribute("id"));
  ghost.style.cssText=`position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;transition:none;pointer-events:none`;
  swap();
  const card=host.querySelector(".gcard");
  card.parentNode.insertBefore(ghost, dir>0?card:card.nextSibling);
  const ease="cubic-bezier(.3,0,.15,1)", opts={duration:440,easing:ease,fill:"forwards"};
  const back=`translateY(${-PEEK}px) scale(${(r.width-16)/r.width})`, top=[{transform:"translateX(0)"},{transform:"translateX(110%)"}];
  ghost.style.transformOrigin=card.style.transformOrigin="50% 0";
  const moved = dir>0
    ? [ghost.animate([{transform:"none"},{transform:back}],opts), card.animate(top.slice().reverse(),opts)]
    : [ghost.animate(top,opts), card.animate([{transform:back},{transform:"none"}],opts)];
  moved[1].onfinish=()=>{ ghost.remove(); moved[1].cancel(); host.style.overflow=""; sliding=false; };
}
function prefersReduced(){ return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }

/* Timer klaar: het scherm flitst 3× in de contrastkleur (zichtbaar vanuit je ooghoek, ook zonder geluid).
   Is de oefening helemaal klaar, dan blijft het scherm daarna mint tot je verdergaat. */
function timerAlert(kind){
  const host=document.getElementById("guided"); if(!host || host.hidden) return;
  const card=host.querySelector(".gcard");
  if(kind==="done" && card) card.className="gcard "+screenTheme(G.i);
  const f=document.createElement("div"); f.className="flashfx"; f.style.background=fgOf(screenTheme(G.i));
  document.body.appendChild(f);
  const n=kind==="done"?3:2, kf=[];
  for(let k=0;k<n;k++) kf.push({opacity:0},{opacity:.92},{opacity:0});
  // bij "beweging beperken": één rustige oplichting i.p.v. flitsen
  const anim = prefersReduced() || !f.animate ? null : f.animate(kf,{duration:n*420,easing:"ease-in-out"});
  if(anim) anim.onfinish=()=>f.remove();
  else { f.style.transition="opacity .6s"; f.style.opacity=".6"; setTimeout(()=>{ f.style.opacity="0"; setTimeout(()=>f.remove(),600); },600); }
}
function screenTheme(i){
  const base=themeFor(i);
  if(i<G.items.length && G.timer && G.timer.fin) return base==="t-mint"?"t-cream":"t-mint";
  return base;
}

function timerFor(it){
  const sec=secondsOf(it.r); if(!sec) return null;
  return {sec, rem:sec, sides:/per (side|leg|arm)/.test(it.r)?2:1, side:1, run:false, fin:false, endAt:0, last:null};
}
function openSpecial(tag){
  const items=specialItems(tag);
  G={items, i:0, set:1, rest:false, replay:false, special:tag, skipped:{}, result:null, timer:timerFor(items[0])};
  wakeOn(); renderGuided();
}
function openGuided(){
  const t=todayStr(), done=mainDone(t);
  const items=done?byBlock(done.items):buildPlan(state.dayIdx).items;
  let i=0;
  if(!done){ const k=items.findIndex((it,j)=>!state.checks[j]); i=k<0?0:k; }
  G={items, i, set:1, rest:false, replay:!!done, result:null, timer:timerFor(items[i])};
  wakeOn(); renderGuided();
}
function closeGuided(){ clearInterval(gIv); G=null; wakeOff(); renderGuided(); render(); }
function gGo(i){
  clearInterval(gIv);
  G.i=i; G.set=1; G.rest=false;
  if(G.i>=G.items.length){
    if(G.special) G.result=completeSpecial(G.special, G.items.filter((it,j)=>!G.skipped[j]));
    else if(!G.replay){ G.items.forEach((it,j)=>{ if(!it.opt) state.checks[j]=true; }); G.result=complete(); }
    beep(880,.15); setTimeout(()=>beep(1320,.3),160); buzz([100,60,200]);
  } else G.timer=timerFor(G.items[G.i]);
  renderGuided();
}
/* rust tussen twee sets: loopt vanzelf, tik op de knop om ze over te slaan */
function startRest(){
  const sec=G.items[G.i].rest;
  clearInterval(gIv);
  G.rest=true; G.timer={sec, rem:sec, sides:1, side:1, run:false, fin:false, endAt:0, last:null, isRest:true};
  renderGuided(); gToggleTimer();
}
function endRest(){
  clearInterval(gIv);
  G.rest=false; G.set++; G.timer=timerFor(G.items[G.i]);
  renderGuided();
}
function gToggleTimer(){
  const T=G&&G.timer; if(!T||T.fin) return;
  ensureAudio();
  if(T.run){ T.rem=Math.max(0,(T.endAt-Date.now())/1000); T.run=false; clearInterval(gIv); }
  else{ T.switched=false; T.endAt=Date.now()+T.rem*1000; T.run=true; T.last=null; gIv=setInterval(gTick,100); }
  paintTimer();
}
function gTick(){
  const T=G&&G.timer; if(!T||!T.run){ clearInterval(gIv); return; }
  T.rem=Math.max(0,(T.endAt-Date.now())/1000);
  const s=Math.ceil(T.rem);
  if(s<=3 && s>0 && T.last!==s){ T.last=s; beep(660,.08); }
  if(T.rem<=0){
    T.run=false; clearInterval(gIv); beep(990,.3); buzz(300);
    if(T.isRest){ endRest(); return; }
    if(T.side<T.sides){ T.side++; T.rem=T.sec; T.switched=true; paintTimer(); timerAlert("switch"); return; }
    T.fin=true; paintTimer(); timerAlert("done"); return;
  }
  paintTimer();
}
function paintTimer(){
  const T=G&&G.timer, el=document.getElementById("gring"); if(!T||!el) return;
  el.classList.toggle("hurry", T.run && T.rem>0 && T.rem<=3);
  el.querySelector(".prg").style.strokeDashoffset = T.fin?0:RING_C*(1-T.rem/T.sec);
  el.querySelector(".rn b").textContent = T.fin?"✓":Math.ceil(T.rem);
  const side = T.sides>1?`side ${T.side}/2<br>`:"";
  el.querySelector(".rn span").innerHTML = T.fin?"done":T.run?side+"tap = pause":T.switched?"switch sides<br>tap = start":side+(T.rem<T.sec?"tap = resume":"tap = start");
}
/* "30 s per side" → groot getal + kleine eenheid, zoals de grote cijfers in mcdo-pt */
function repHTML(r){ const m=r.match(/^([\d–-]+)\s*(.*)$/); return m?`${m[1]}<span class="u">${m[2]}</span>`:r; }
function ringHTML(){ return `<button class="ring" id="gring" data-act="gtimer" aria-label="start or pause timer"><svg viewBox="0 0 200 200"><circle class="trk" cx="100" cy="100" r="90" fill="none" stroke-width="12"/><circle class="prg" cx="100" cy="100" r="90" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="${RING_C}" stroke-dashoffset="0"/></svg><div class="rn"><b></b><span></span></div></button>`; }

function stackHTML(){
  let h="";
  for(let j=Math.min(STAPEL,G.i);j>=1;j--) h+=`<div class="peek ${PAL[(G.i-j)%PAL.length]}" style="top:${(STAPEL-j)*PEEK}px;left:${12+j*8}px;right:${12+j*8}px"></div>`;
  return h;
}
function renderGuided(){
  const host=document.getElementById("guided");
  if(!G){ host.hidden=true; host.innerHTML=""; syncScroll(); return; }
  host.hidden=false; syncScroll();
  const n=G.items.length, atEnd=G.i>=n;
  const top=`<div class="ov-top"><button class="iconbtn" data-act="gclose" aria-label="Close">${CLOSE}</button>
      <div class="gd-bar">${G.items.map((x,j)=>`<i class="${j<G.i?"done":j===G.i?"cur":""}"></i>`).join("")}</div>
      <span class="ov-count">${atEnd?n:G.i+1}/${n}</span></div>`;
  let card;
  if(atEnd){
    const streak=computeStreak();
    card=`<div class="gd-main">
        <div class="tl"><span>${G.replay?"Extra session":"Session completed"}</span></div>
        <div class="end-big">${G.replay?"Extra<br>session.":"Done."}</div>
        ${G.replay?`<p class="end-p">Doesn't count as another session, but it does count as feeling good.</p>`:`<div class="momo end-momo">
          <div class="mm t-orange"><div class="mv">${streak}</div><div class="mk">${streak===1?"day":"days"} in a row</div></div>
          <div class="mm t-black"><div class="mv">#${total()}</div><div class="mk">session</div></div></div>`}
        ${gainedChips(G.result)}
      </div>
      <div class="gd-foot"><button class="btn primary big" data-act="gclose">Back to today</button></div>`;
  } else if(G.rest){
    const it=G.items[G.i];
    card=`<div class="gd-main">
      <div class="gd-cat"><span>${blockOf(it)}</span></div>
      <div class="gd-name">Rest</div>
      <div class="gd-note">Next: set ${G.set+1} of ${it.sets} · ${it.n}</div>
      ${ringHTML()}
    </div>
    <div class="gd-foot"><button class="round" data-act="gprev" aria-label="Back to the set">${CHEV}</button><button class="btn primary big" data-act="gnext">Skip rest</button></div>`;
  } else {
    const it=G.items[G.i], info=INFO[it.n], T=G.timer, last=G.i===n-1, sets=it.sets||1;
    card=`<div class="gd-main">
      <div class="gd-cat"><span>${blockOf(it)}</span>${it.opt?`<span class="tag opt">optional</span>`:""}</div>
      <div class="gd-name">${it.n}</div>
      <div class="gd-rep">${repHTML(it.r)}</div>
      <div class="gd-note"><b>${sets>1?`Set ${G.set} of ${sets}`:"1 set"}</b>${it.rest?` · rest ${it.rest} s`:""}</div>
      ${it.note?`<div class="gd-note">${it.note}</div>`:""}${it.easy?`<div class="gd-easy"><b>easier:</b> ${it.easy}</div>`:""}
      ${T?ringHTML():""}
      ${info?`<p class="gd-info">${info}</p>`:""}
    </div>
    <div class="gd-foot">
      ${G.i>0?`<button class="round" data-act="gprev" aria-label="Previous">${CHEV}</button>`:""}
      ${it.opt?`<button class="btn secondary" style="flex:0 0 auto;width:auto" data-act="gskip">Skip</button>`:""}
      <button class="btn primary big" data-act="gnext">${G.set<sets?"Set done":last?"Finish":"Next"}</button>
    </div>`;
  }
  host.innerHTML=top+`<div class="stage" style="padding-top:${STAPEL*PEEK}px">${stackHTML()}<section class="gcard ${screenTheme(G.i)}">${card}</section></div>`;
  host.scrollTop=0;
  if(!atEnd && G.timer) paintTimer();
}

/* =====================================================================
   ACTIES (één centrale click-handler)
   ===================================================================== */
function planChanged(){ if(!mainDone(todayStr())) state.checks={}; infoOpen={}; }
function isDark(){ const th=state.settings.theme; return th==="dark" || (th==="system" && !(window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches)); }
const ACT={
  tab:el=>{ tab=el.dataset.tab; infoOpen={}; render(); window.scrollTo(0,0); },
  themeflip:()=>{ state.settings.theme = isDark()?"light":"dark"; applyTheme(); save(); render(); },
  guided:()=>openGuided(),
  sheet:()=>{ sheetOpen=true; infoOpen={}; render(); document.getElementById("sheet").scrollTop=0; },
  sheetclose:()=>{ sheetOpen=false; render(); },
  check:el=>{
    const j=el.dataset.j; state.checks[j]=!state.checks[j]; if(!state.checks[j]) delete state.checks[j];
    const items=buildPlan(state.dayIdx).items;
    if(items.every((it,k)=>it.opt||state.checks[k])){ complete(); sheetOpen=false; } else save();
    render();
  },
  info:el=>{ const j=el.dataset.j; infoOpen[j]=!infoOpen[j]; render(); },
  qtimer:el=>{
    const j=el.dataset.j, sec=+el.dataset.sec;
    if(qRunning[j]){ clearInterval(qRunning[j].iv); delete qRunning[j]; el.className="qt"; el.textContent="▶ "+sec+"s"; return; }
    ensureAudio();
    const endAt=Date.now()+sec*1000; el.className="qt run"; el.textContent=sec+"s";
    qRunning[j]={iv:setInterval(()=>{
      const rem=Math.ceil((endAt-Date.now())/1000);
      if(rem<=0){ clearInterval(qRunning[j].iv); delete qRunning[j]; el.className="qt fin"; el.textContent="done ✓"; beep(990,.3); buzz(200);
        setTimeout(()=>{ el.className="qt"; el.textContent="▶ "+sec+"s"; },1600);
      } else el.textContent=rem+"s";
    },200)};
  },
  calnav:el=>{ let {y,m}=calView; m+=+el.dataset.dir; if(m<0){m=11;y--;} if(m>11){m=0;y++;} calView={y,m}; render(); },
  calday:el=>{ calSel=el.dataset.d; render(); },
  joker:el=>toggleRest(el.dataset.d),
  lvl:el=>{ setLevel(+el.dataset.v); save(); render(); },
  lock:el=>{ state.settings.lockLevel = el.dataset.v==="1"; save(); render(); },
  rq:el=>{ runAns[el.dataset.q]=el.dataset.v;
    if(RUN_Q.every(([q])=>runAns[q])){ const adv=runnerAdvice(runAns); state.runPick={date:todayStr(),key:adv.key,why:adv.why,answers:Object.assign({},runAns)}; runAns={}; planChanged(); save(); }
    render(); },
  rpick:el=>{ const p=state.runPick; if(!p||p.key===el.dataset.k) return; state.runPick=Object.assign({},p,{key:el.dataset.k,why:"Zelf gekozen. "+RUN_DAYS[el.dataset.k].why}); planChanged(); save(); render(); },
  rreset:()=>{ runAns=Object.assign({},(state.runPick||{}).answers||{}); state.runPick=null; planChanged(); save(); render(); },
  runner:el=>{ state.settings.runner=el.dataset.v==="1"; runAns={}; planChanged(); save(); render(); },
  focus:el=>{ const c=el.dataset.c, f=state.settings.focus; state.settings.focus = f.includes(c)?f.filter(x=>x!==c):Object.keys(CATS).filter(x=>x===c||f.includes(x)); planChanged(); save(); render(); },
  optmode:el=>{ state.settings.opt.mode=el.dataset.v; planChanged(); save(); render(); },
  optcat:el=>{ state.settings.opt.cat=el.dataset.c; planChanged(); save(); render(); },
  theme:el=>{ state.settings.theme=el.dataset.v; applyTheme(); save(); render(); },
  reset:()=>{
    if(!confirm("Delete everything: sessions, streak, jokers, level and settings?")) return;
    const theme=state.settings.theme; state=freshState(); state.settings.theme=theme; state.today=todayStr();
    infoOpen={}; celebrate=null; save(); render();
  },
  gclose:()=>closeGuided(),
  gnext:()=>{
    if(sliding) return;
    if(G.rest){ endRest(); return; }
    const it=G.items[G.i];
    if(G.set<(it.sets||1)){ if(it.rest) startRest(); else { G.set++; G.timer=timerFor(it); renderGuided(); } return; }
    if(G.special) delete G.skipped[G.i]; else if(!G.replay) state.checks[G.i]=true;
    save(); slide(G.i+1,()=>gGo(G.i+1));
  },
  gskip:()=>{ if(sliding) return; if(G.special) G.skipped[G.i]=true; else if(!G.replay) delete state.checks[G.i]; save(); slide(G.i+1,()=>gGo(G.i+1)); },
  gprev:()=>{ if(sliding) return; if(G.rest){ clearInterval(gIv); G.rest=false; G.timer=timerFor(G.items[G.i]); renderGuided(); return; } const p=Math.max(0,G.i-1); slide(p,()=>gGo(p)); },
  special:el=>openSpecial(el.dataset.k),
  gtimer:()=>gToggleTimer(),
  syncsave:async()=>{ const v=(document.getElementById("synctoken")||{}).value||""; if(!v.trim()) return; setSyncCfg({token:v.trim()}); render(); const r=await syncNow(); render(); if(r.pending&&total()===0&&syncCfg().pending&&syncCfg().pending.full&&confirm("There is a backup with "+syncCfg().pending.total+" sessions on GitHub. Restore it now?")){ try{ await restoreFromGist(); }catch(e){ alert(e.message); } render(); } },
  syncnow:async()=>{ await syncNow(); render(); },
  syncrestore:async()=>{ try{ await restoreFromGist(); alert("Your progress is restored ("+total()+" sessions)."); }catch(e){ alert(e.message); } render(); },
  syncoverwrite:async()=>{ const p=syncCfg().pending; if(!confirm("Replace the backup on GitHub ("+(p?p.total:"?")+" sessions) with what is on this device ("+total()+" sessions)? This cannot be undone.")) return; setSyncCfg(Object.assign(syncCfg(),{pending:null,allowOverwrite:true})); await syncNow(); render(); },
  backupcopy:async()=>{ const txt=JSON.stringify(makeBackup()); try{ await navigator.clipboard.writeText(txt); alert("Backup copied ("+total()+" sessions). Paste it into a note, for example."); }catch(e){ prompt("Automatic copy failed. Select and copy this text:",txt); } },
  backuppaste:()=>{ const txt=prompt("Paste your backup here. Note: this replaces what is on this device."); if(!txt) return; try{ applyBackup(JSON.parse(txt)); alert("Backup restored ("+total()+" sessions)."); }catch(e){ alert("That did not work: "+(e.message||"invalid text")); } render(); },
  syncoff:()=>{ if(!confirm("Unlink MCDO PT? Your training data stays.")) return; setSyncCfg({}); render(); },
};
document.addEventListener("click",e=>{
  const el=e.target.closest("[data-act]"); if(!el || el.disabled) return;
  const fn=ACT[el.dataset.act]; if(fn){ e.preventDefault(); fn(el,e); }
});
// schuifregelaar: getal live bijwerken tijdens het slepen, opslaan bij loslaten
document.addEventListener("input",e=>{
  if(e.target.id==="pain"){ document.getElementById("painv").textContent=painLabel(+e.target.value); return; }
  if(e.target.id!=="count") return;
  const v=+e.target.value;
  document.getElementById("countv").textContent=v;
  document.getElementById("countmin").textContent="~"+Math.round(v*1.25+(v-2)*27/60)+" min";
});
document.addEventListener("change",e=>{
  // blessurenotitie: meteen bewaren, zonder het scherm te hertekenen (dan blijft je cursor staan)
  if(e.target.id==="pain"){ setInjury({pain:+e.target.value}); return; }
  if(e.target.id==="injnote"){ setInjury({note:e.target.value.trim()}); return; }
  if(e.target.id==="count"){ state.settings.count=+e.target.value; planChanged(); save(); render(); return; }
  if(e.target.id==="optex"){ state.settings.opt.ex=e.target.value; planChanged(); save(); render(); }
});
// App blijft soms openstaan over 04:00 heen: bij terugkeren opnieuw de dag checken
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState!=="visible") return;
  if(state.today!==todayStr()){ celebrate=null; freshen(); save(); if(!G) render(); }
  if(G) wakeOn();
});
try{ matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{ applyTheme(); render(); }); }catch(e){}

/* =====================================================================
   OPSTARTEN
   ===================================================================== */
(async()=>{ await load(); freshen(); applyTheme(); await save(); render(); })();
// bij terugkeren naar de app: sync bijwerken (bv. nieuwe dag) en het statusje verversen
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible" && syncCfg().token){ syncNow().then(()=>{ if(tab==="set") render(); }); } });
