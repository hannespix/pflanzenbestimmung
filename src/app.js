/* Pflanzenkenntnis (Pflanze-BW) – Copyright (C) 2026 Hannes Pix · SPDX-License-Identifier: GPL-3.0-or-later
   (vollständiger Hinweis in src/shared.js, Lizenztext in LICENSE) */
/* ============================================================
   Pflanzenkenntnis · Prüfungslisten der Gärtnerberufe (BW)
   14 Profile (7 Fachrichtungen × Gärtner/Fachwerker), je eigene Liste,
   Schema und Notenschlüssel. Hinterlegte Seeds + Browser-Speicher
   (localStorage), Excel-Import (SheetJS). Offline, ohne Datenbank-Engine.
   ============================================================ */
"use strict";

const KAT_ORDER = ["Nadelgehölze","Laubgehölze","Gehölze","Kletterpflanzen","Stauden","Gräser","Farne","Zwiebel- und Knollenpflanzen","Ein- und zweijährige","Zimmerpflanzen","Gemüsepflanzen","Gewürzkräuter","Wild- & Beikräuter","Gründüngungspflanzen","Zierpflanzen","Obstgehölze"];

/* ---- Bewertungsfelder (Spalten des Prüfungsbogens) ---- */
const FIELD_LABEL = { gattung:"Gattung", art:"Art", familie:"Familie", deutscher_name:"Deutscher Name" };
const FIELD_ORDER = ["gattung","art","familie","deutscher_name"];
/* Punkte hübsch: Dezimalkomma, keine überflüssige ,0 (z. B. 0,5 · 2 · 1,5) */
const fmtPts = n => (Math.round((+n||0)*100)/100).toString().replace(".",",");
/* dynamisch aus aktivem Prüfungsschema (profile-abhängig) */
function activeCols(){ return (schema&&schema.cols||[]).filter(c=>c.pts>0); }
function ptsPer(){ return activeCols().reduce((s,c)=>s+(c.pts||0),0); }
function drawTarget(){ return (schema&&schema.anzahl)||20; }

/* ---- Notenstufen (Label/Farbe) ----
   Rechtsgrundlage: § 12 der Verordnung über die Durchführung von Abschlussprüfungen in den
   Ausbildungsberufen der Landwirtschaft (VOAPLandw) vom 17.11.2008 (GBl. S. 414). Prüfungsleistungen
   werden mit Dezimalnoten bewertet (1,0–1,4 sehr gut · 1,5–2,4 gut · 2,5–3,4 befriedigend ·
   3,5–4,4 ausreichend · 4,5–5,4 mangelhaft · 5,5–6,0 ungenügend), »wobei zur Ermittlung der Noten
   ein linearer Punkteschlüssel angewandt werden kann«; die zweite Dezimale bleibt unberücksichtigt
   (§ 12 Abs. 2). Linear heißt: Note = 6 − 5 × Punkte ÷ Höchstpunkte. Hintergrund der gleichmäßigen
   Zuordnung: VGH Baden-Württemberg, Urt. v. 24.1.1979 – XI 1690/76. Ein IHK-Schlüssel wird hier
   bewusst nicht angeboten. */
const GRADE = [
  {stufe:1, label:"sehr gut",     color:"#2b5138"},
  {stufe:2, label:"gut",          color:"#3d6b4d"},
  {stufe:3, label:"befriedigend", color:"#a9842b"},
  {stufe:4, label:"ausreichend",  color:"#b5762a"},
  {stufe:5, label:"mangelhaft",   color:"#c96a5a"},
  {stufe:6, label:"ungenügend",   color:"#9c3b2e"}
];

/* ---- Prüfungsschema & Profile ----
   scaleCfg zeigt immer auf schema.scale des aktiven Profils. */
let schema = null;             // {anzahl, cols:[{key,pts}], scale:{mode,lin}}
let scaleCfg = { mode:"linear", lin:[90,70,50,30,10] };
let schemaOrder = null;        // Editor-Reihenfolge der Bewertungsfelder (Spaltenfolge)
function saveCfg(){ markDirty(); }

/* Standard-Prüfungsschema (Pflanzenkenntnis Gärtnerberufe, BW) */
function stdSchema(anzahl){
  return { anzahl, cols:[
    {key:"gattung",pts:3},{key:"art",pts:3},{key:"familie",pts:1},{key:"deutscher_name",pts:3}
  ], scale:{mode:"linear",lin:[90,70,50,30,10]} };
}
function cloneSchema(s){ return JSON.parse(JSON.stringify(s)); }

const NIVEAUS = [
  {key:"gaertner",   label:"Gärtner/in",    anzahl:20},
  {key:"fachwerker", label:"Fachwerker/in", anzahl:15}
];

/* Profil-Definitionen: id → {id, fr, niveauKey, niveau, anzahl, schema, seed} */
const PROFILE_DEFS = {};
FR_LIST.forEach(fr=>NIVEAUS.forEach(nv=>{
  const id=slug(fr)+"_"+nv.key;
  PROFILE_DEFS[id]={ id, fr, niveauKey:nv.key, niveau:nv.label, anzahl:nv.anzahl,
    schema:stdSchema(nv.anzahl), seed:(typeof SEEDS!=="undefined"&&SEEDS[id])||[] };
}));

/* ---- Profil-spezifische Schema-Overrides (Vorgabe der zuständigen Stelle) ----
   Greifen für frische Browser bzw. nach »Standardliste«; ein bereits im Browser
   gespeichertes Schema behält seine Kopie. Reihenfolge der cols = Spaltenreihenfolge
   auf dem Bogen.

   Bewertungsregeln (BW, zuständige Stelle):
   - Fachwerker/in (alle 7 Fachrichtungen): Deutscher Name 3, Gattung 0,5, Art 0,5
     = 4 P./Pflanze · 15 Pflanzen = 60 Punkte, Deutscher Name zuerst.
   - Gärtner/in Garten- und Landschaftsbau: Gattung 1, Art 1, Deutscher Name 2
     = 4 P./Pflanze · 20 Pflanzen = 80 Punkte.
   - Gärtner/in Produktionsfachrichtungen (Baumschule, Friedhofsgärtnerei,
     Gemüsebau, Obstbau, Staudengärtnerei, Zierpflanzenbau): Gattung 3, Art 3,
     Familie 1, Deutscher Name 3 = 10 P./Pflanze · 20 Pflanzen = 200 Punkte.
     Das ist bereits das Standardschema (stdSchema) – kein Override nötig. */
const LIN_SCALE = {mode:"linear",lin:[90,70,50,30,10]};
// Fachwerker/in – für alle sieben Fachrichtungen identisch
FR_LIST.forEach(fr=>{
  PROFILE_DEFS[slug(fr)+"_fachwerker"].schema = {
    anzahl:15, cols:[{key:"deutscher_name",pts:3},{key:"gattung",pts:0.5},{key:"art",pts:0.5}],
    scale:{mode:"linear",lin:LIN_SCALE.lin.slice()}
  };
});
// Gärtner/in · Garten- und Landschaftsbau
PROFILE_DEFS["garten_und_landschaftsbau_gaertner"].schema = {
  anzahl:20, cols:[{key:"gattung",pts:1},{key:"art",pts:1},{key:"deutscher_name",pts:2}],
  scale:{mode:"linear",lin:LIN_SCALE.lin.slice()}
};

/* lineare Notenbänder (Prozentbereiche je Stufe) aus den 5 Grenzen */
function linBands(G){
  const lo=[G[0],G[1],G[2],G[3],G[4],0], hi=[100,G[0],G[1],G[2],G[3],G[4]];
  return GRADE.map((g,i)=>({stufe:g.stufe,label:g.label,color:g.color,lo:lo[i],hi:hi[i]}));
}
/* stückweise lineare Dezimalnote (bei Standardgrenzen exakt die Gerade 6−5·%) */
function linDez(pct,G){
  const lo=[G[0],G[1],G[2],G[3],G[4],0], hi=[100,G[0],G[1],G[2],G[3],G[4]];
  for(let i=0;i<6;i++){ if(pct>=lo[i]){
    const span=(hi[i]-lo[i])||1; let dTop=(i+1)-0.5, dBot=(i+1)+0.5;
    if(i===0) dTop=1.0; if(i===5) dBot=6.0;
    return Math.max(1,Math.min(6, dBot-(dBot-dTop)*(pct-lo[i])/span));
  }}
  return 6.0;
}
const dez1 = d => d.toFixed(1).replace(".",",");
/* dezCut, stufeOfDez, DEZ_RANGE, NOTE_LAW: src/shared.js (auch die Probeprüfung im Lern-Tool rechnet so). */
/* Note für erreichte Punkte: Dezimalnote aus dem linearen Punkteschlüssel, Stufe aus der Dezimalnote.
   Genau auf einer Grenze (z. B. 90 % = 1,5) gilt deshalb die schlechtere Stufe. */
function gradeFor(raw,max,lin){
  const p=Math.max(0,Math.min(raw,max)), pct=max>0?p/max*100:0;
  const d=dezCut(linDez(pct,lin)), g=GRADE[stufeOfDez(d)-1];
  return {p,pct,stufe:g.stufe,label:g.label,color:g.color,dezNum:d,dez:dez1(d)};
}
function computeGrade(raw,max){ return gradeFor(raw,max,scaleCfg.lin); }
const linDefault = G => [90,70,50,30,10].every((v,i)=>G[i]===v);   // Standardgrenzen = die Gerade 6 − 5 × Anteil

/* ---------- Zustand ---------- */
let cache=[];                 // alle Arten (Array von Objekten)
let nextId=1;                 // laufende ID-Vergabe
let selection=[];             // ids in Reihenfolge
let editId=null, pendingImport=null;
let exams=[];                 // gespeicherte Prüfungen (nach Prüfungsdatum), snapshot-basiert
let loadedExamId=null;        // aktuell in die Auswahl geladene Prüfung (für »Aktualisieren«)
let settings=null;            // globale Einstellungen (zuständige Stelle, Bogen-Titel …)

/* ============================================================
   Daten (reines JS-Array, im Browser gespeichert)
   ============================================================ */
function sortCache(){
  cache.sort((a,b)=> (a.gattung||"").localeCompare(b.gattung||"","de",{sensitivity:"base"})
                  || (a.art||"").localeCompare(b.art||"","de",{sensitivity:"base"}));
}
function syncSelection(){ const ids=new Set(cache.map(p=>p.id)); selection=selection.filter(id=>ids.has(id)); }
function refresh(){ sortCache(); syncSelection(); }

function markDirty(){ setStatus("dirty"); persist(); }

/* ---------- Browser-Speicher (localStorage, je Profil) ----------
   In Kiosk-/Sandbox-Umgebungen kann localStorage fehlen oder werfen. Dann greift
   ein flüchtiger In-Memory-Speicher, damit Änderungen wenigstens für die laufende
   Sitzung erhalten bleiben (statt eines harten Speicherfehlers). */
const LS_PREFIX="pflanzenkenntnis.";
const dataKey = id => LS_PREFIX+"data."+id;
let persistTimer=null, isSeed=true;
function persistNow(){
  const saved=store.set(dataKey(profileId), JSON.stringify({v:2,plants:cache,schema,nextId}));
  store.set(LS_PREFIX+"profile", profileId);
  isSeed=false; setStatus(saved?"saved":"session");
}
function persist(){
  clearTimeout(persistTimer);
  persistTimer=setTimeout(()=>{ persistTimer=null; persistNow(); },300);
}
function flushPersist(){                                 // Audit: ausstehende Änderung vor Profilwechsel/Reload sofort sichern
  if(persistTimer){ clearTimeout(persistTimer); persistTimer=null; persistNow(); }
}
try{ addEventListener("pagehide", flushPersist); addEventListener("beforeunload", flushPersist); }catch(e){}
const SCHEMA_KEYS=["gattung","art","familie","deutscher_name"];
/* Gespeichertes/gesichertes Schema geprüft übernehmen (Audit): unbekannte Spalten, kaputte
   Punkte, unmögliche Anzahl oder eine Skala, die linBands werfen ließe, fallen auf den
   Profil-Standard zurück – Feld für Feld, nicht alles oder nichts. */
function normalizeSchema(s, def){
  const base=cloneSchema(def.schema), out={};
  const seen=new Set();
  out.cols=(Array.isArray(s&&s.cols)?s.cols:[])
    .filter(c=>c&&SCHEMA_KEYS.includes(c.key)&&isFinite(+c.pts)&&+c.pts>=0&&!seen.has(c.key)&&seen.add(c.key))
    .map(c=>({key:c.key,pts:+c.pts}));
  if(!out.cols.length) out.cols=base.cols;
  const n=parseInt(s&&s.anzahl,10); out.anzahl=(n>=1&&n<=60)?n:base.anzahl;
  const lin=(s&&s.scale&&Array.isArray(s.scale.lin))?s.scale.lin.map(Number):null;
  const linOk=!!lin&&lin.length===5&&lin.every(x=>isFinite(x)&&x>0&&x<=100)&&lin.every((x,i)=>i===0||x<lin[i-1]);
  out.scale={mode:"linear",lin:linOk?lin:base.scale.lin.slice()};
  return out;
}
function normPlant(p){
  return {id:p.id,gattung:p.gattung||"",art:p.art||"",familie:p.familie||"",
    deutscher_name:p.deutscher_name||"",kategorie:p.kategorie||"",zp:p.zp?1:0,
    synonyme:p.synonyme||"",bemerkungen:p.bemerkungen||""};
}
function seedInto(def){
  cache=def.seed.map((r,i)=>({id:i+1,gattung:r[0],art:r[1],familie:r[2],
    deutscher_name:r[3],kategorie:r[4],zp:r[5]?1:0,synonyme:r[6]||"",bemerkungen:""}));
  schema=cloneSchema(def.schema); scaleCfg=schema.scale; nextId=cache.length+1;
}
/* Profil laden (aus Browser-Speicher oder hinterlegtem Seed) */
function loadProfile(id){
  if(!PROFILE_DEFS[id]) id="gemuesebau_gaertner";
  profileId=id; const def=PROFILE_DEFS[id];
  selection=[]; schemaOrder=null; loadedExamId=null;
  let raw=store.get(dataKey(id));
  if(raw){
    try{
      const d=JSON.parse(raw);
      cache=(d.plants||[]).map(normPlant);
      schema=(d.schema&&Array.isArray(d.schema.cols))?normalizeSchema(d.schema,def):cloneSchema(def.schema);   // geprüft übernehmen (Audit)
      scaleCfg=schema.scale;
      nextId=d.nextId || (cache.reduce((m,p)=>Math.max(m,p.id),0)+1);
      isSeed=false; setStatus(store.persistent?"saved":"session");
    }catch(e){ seedInto(def); isSeed=true; setStatus("seed"); }
  }else{
    seedInto(def); isSeed=true; setStatus(cache.length?"seed":"empty");
  }
}
function switchProfile(id){
  flushPersist();                                        // Audit: ausstehende Änderung am alten Profil erst sichern
  loadProfile(id);
  store.set(LS_PREFIX+"profile", id);
  applyDrawDefault();
  refresh(); renderAll();
}

function resetToDefault(){
  const def=PROFILE_DEFS[profileId];
  const label=def.fr+" · "+def.niveau;
  if(!confirm(`Alle im Browser gespeicherten Änderungen für „${label}“ verwerfen und zur hinterlegten Liste zurückkehren?`)) return;
  store.remove(dataKey(profileId));
  seedInto(def); selection=[]; isSeed=true; schemaOrder=null;
  setStatus(cache.length?"seed":"empty"); refresh(); renderAll();
  toast(cache.length?"Standardliste wiederhergestellt":"Liste geleert (keine hinterlegten Daten)");
}

/* ---------- Backup als JSON-Datei (downloadText: src/shared.js) ---------- */
/* Sicherung enthält die aktuelle Profilliste UND die geräteweiten Daten:
   gespeicherte Prüfungen und Einstellungen (zuständige Stelle etc.). */
function backupData(){
  return { v:3, profile:profileId, exported:new Date().toISOString(),
    plants:cache, schema, nextId, exams, settings };
}
function applyBackup(d){
  if(!d||!Array.isArray(d.plants)) throw new Error("Format");
  cache=d.plants.map(normPlant);
  const def=PROFILE_DEFS[profileId];
  if(d.schema&&Array.isArray(d.schema.cols)){ schema=normalizeSchema(d.schema,def); scaleCfg=schema.scale; }   // Audit: geprüft übernehmen (linBands konnte sonst werfen)
  else if(d.scale&&d.scale.mode){ schema.scale=normalizeSchema({cols:schema.cols,anzahl:schema.anzahl,scale:d.scale},def).scale; scaleCfg=schema.scale; }
  nextId=d.nextId || (cache.reduce((m,p)=>Math.max(m,p.id),0)+1);
  // Geräteweite Daten wiederherstellen (rückwärtskompatibel: fehlt der Schlüssel
  // in älteren Sicherungen, bleibt der Bestand unangetastet).
  let exN=null;
  if(Array.isArray(d.exams)){ const seen=new Set(); exams=d.exams.filter(e=>e&&typeof e==="object"&&e.id&&!seen.has(e.id)&&seen.add(e.id)); saveExams(); exN=exams.length; }   // doppelte IDs raus (Audit)
  if(d.settings&&typeof d.settings==="object"){ settings=Object.assign(defaultSettings(),d.settings); saveSettings(); }
  selection=[]; loadedExamId=null; markDirty(); refresh(); renderAll();
  return { plants:cache.length, exams:exN };
}
function exportBackup(){
  const d=new Date().toISOString().slice(0,10);
  downloadText(JSON.stringify(backupData(),null,0), `pflanzenliste_${profileId}_${d}.json`);
  toast(`Sicherung erstellt (${cache.length} Arten, ${exams.length} Prüfungen)`);
}
/* ---------- JSON laden: Sicherung ODER einzelne Prüfung, automatisch erkannt ----------
   Eine Prüfungs-JSON (aus »JSON« im Prüfungen-Panel) hat plants+date+schema, aber
   weder v noch profile – eine Gesamt-Sicherung hat v/profile. Früher fiel die
   Prüfungs-JSON fälschlich in applyBackup und ERSETZTE die Pflanzenliste. */
function isExamJson(d){
  return !!(d && Array.isArray(d.plants) && typeof d.date==="string"
    && d.schema && Array.isArray(d.schema.cols)
    && (d.profileId||d.fr) && d.v===undefined && d.profile===undefined);
}
/* Einzelne Prüfung in die gespeicherten Prüfungen übernehmen (Liste bleibt unberührt).
   Gleiche id bereits vorhanden → kein Duplikat, nur Hinweis. */
function importExamData(d){
  if(typeof d.id==="string" && exams.some(e=>e.id===d.id))
    return { dupe:true, count:d.plants.length, id:d.id };
  const plants=d.plants.map(p=>({gattung:norm(p.gattung||""),art:norm(p.art||""),familie:norm(p.familie||""),
    deutscher_name:norm(p.deutscher_name||""),kategorie:norm(p.kategorie||""),zp:p.zp?1:0}))
    .filter(p=>p.gattung||p.deutscher_name);
  if(!plants.length) throw new Error("leer");
  const def=PROFILE_DEFS[d.profileId]||PROFILE_DEFS[profileId];
  const ex={ id:(typeof d.id==="string"&&d.id)?d.id:"ex"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36),
    savedAt:new Date().toISOString(),
    date:/^\d{4}-\d{2}-\d{2}$/.test(d.date)?d.date:todayISO(),
    profileId:PROFILE_DEFS[d.profileId]?d.profileId:profileId,
    fr:norm(d.fr||def.fr), niveau:norm(d.niveau||def.niveau), label:norm(d.label||""),
    plants, schema:(d.schema&&Array.isArray(d.schema.cols))?d.schema:cloneSchema(schema) };
  exams.unshift(ex); saveExams(); renderExams(); syncExamControls();
  return { dupe:false, count:plants.length, id:ex.id, date:ex.date };
}
function importJsonData(d){
  if(isExamJson(d)) return Object.assign({type:"exam"}, importExamData(d));
  if(d && Array.isArray(d.plants)){
    // Gesamt-Sicherung: erst zum gesicherten Profil wechseln, dann anwenden –
    // sonst würde still die Liste des gerade aktiven Profils überschrieben.
    if(d.profile && d.profile!==profileId && PROFILE_DEFS[d.profile]){
      switchProfile(d.profile);
      $("#frSelect").value=slug(PROFILE_DEFS[d.profile].fr);
      $("#nivSelect").value=PROFILE_DEFS[d.profile].niveauKey;
    }
    return Object.assign({type:"backup"}, applyBackup(d));
  }
  throw new Error("Format");
}
/* Dateiinhalt einlesen (Sicherung oder einzelne Prüfung). Eine Lernstand-Datei des Lern-Tools
   (»PBWL1:…«, .pbwl) landet gelegentlich hier – sie gehört dorthin und wird klar abgewiesen,
   statt als »keine gültige .json« zu enden. */
function importJsonText(txt){
  if(/^\s*PBWL\d+:/.test(txt||"")){ toast("Das ist eine Lernstand-Sicherung des Lern-Tools – bitte dort über »Sichern« laden",true); return null; }
  try{
    const r=importJsonData(JSON.parse(txt));
    if(r.type==="exam"){
      openExams();
      toast(r.dupe
        ? `Diese Prüfung ist bereits gespeichert (${r.count} Pflanzen)`
        : `Prüfung importiert (${r.count} Pflanzen · ${fmtDate(r.date)}) – unten »Laden« drücken`);
    }else{
      toast(`Sicherung geladen: ${r.plants} Arten`+(r.exams!=null?`, ${r.exams} Prüfungen`:""));
    }
    return r;
  }catch(e){ toast("Keine gültige .json-Datei (weder Sicherung noch Prüfung)",true); return null; }
}
function importJsonFile(){
  const inp=el("input"); inp.type="file"; inp.accept=".json,application/json";
  inp.onchange=async()=>{
    const f=inp.files[0]; if(!f) return;
    let txt=""; try{ txt=await f.text(); }catch(e){ toast("Datei konnte nicht gelesen werden",true); return; }
    importJsonText(txt);
  };
  inp.click();
}

/* ---------- Status ---------- */
function setStatus(s){
  const dot=$("#dbdot"), name=$("#dbname");
  const map={
    seed:   ["dot",       "Standardliste"],
    empty:  ["dot",       "Keine hinterlegte Liste · Excel importieren"],
    dirty:  ["dot dirty", "Wird gespeichert …"],
    saved:  ["dot saved", "Auf diesem Gerät gespeichert"],
    session:["dot dirty", "Nur für diese Sitzung (kein dauerhafter Speicher)"],
    err:    ["dot dirty", "Speichern fehlgeschlagen"]
  };
  const [cls,txt]=map[s]||map.seed;
  dot.className=cls; name.textContent=txt;
}

/* ============================================================
   Excel-Import (intelligent)
   ============================================================ */
const HEAD = {
  botanisch:/(botan|wissensch|lateinisch|bot\.?\s*name|artname)/i,
  deutsch:/(deutsch|trivial|dt\.?\s*name)/i,
  familie:/(familie|family)/i,
  zp:/^zp\.?$|^p$|^fw$|pr(ü|ue)fung|zwischenpr|fachwerk/i,
  synonyme:/(synonym)/i,
  gattung:/^gattung$|genus/i,
  art:/^art$|epitheton|species/i,
  sorte:/^sorte$|^sorten|kultivar|cultivar/i,
  kategorie:/^kategorie$|^verwendung$/i
};
// Titel-/Fuß-/Quellzeilen, die weder Datenzeile noch Kategorie sind
const isNoise = s => /^(https?:|stand[:\s]|quelle|pflanzenliste)/i.test(norm(s));
function tidyName(s){ s=norm(s); s=s.replace(/\b(var|subsp|ssp|f|cv|convar)\.(?=\S)/g,"$1. "); return norm(s); }
function splitBinomial(bot){ bot=tidyName(bot); if(!bot) return {gattung:"",art:""}; const p=bot.split(" ");
  // Nothogattung (Hybrid-Gattung): führendes ×/x an die Gattung binden
  if(p.length>=2 && /^[x×]$/i.test(p[0])) return {gattung:"×"+p[1], art:p.slice(2).join(" ")};
  return {gattung:p.shift(), art:p.join(" ")}; }
function findHeaderRow(rows){
  for(let i=0;i<Math.min(rows.length,15);i++){
    const c=rows[i].map(norm);
    const hasBot=c.some(x=>HEAD.botanisch.test(x)) || (c.some(x=>HEAD.gattung.test(x))&&c.some(x=>HEAD.art.test(x)));
    const hasFam=c.some(x=>HEAD.familie.test(x));
    if(hasBot&&hasFam) return i;
  }
  return -1;
}
function mapCols(h){ const m={}; h.forEach((c,i)=>{ const v=norm(c); for(const k of Object.keys(HEAD)){ if(HEAD[k].test(v)&&m[k]==null) m[k]=i; } }); return m; }
/* Wie der Konverter (tools/xlsx_to_seed.mjs): gerade Apostrophe um Sortennamen und die drei
   Beikraut-Schreibweisen der Quelllisten vereinheitlicht – sonst behielt eine im Werkzeug
   importierte Excel `Nigra´ und »Bei-, Wild- oder Unkräuter« (Audit). */
const quotesQ = s => norm(s).replace(/[`´‘’‚“”„"ˋˊ′‵ʹʻʼʽ]/g, "'");   // wie der Konverter (auch ˋGlacierˋ)
const KAT_ALIAS = { "Wildkräuter":"Wild- & Beikräuter", "Bei-, Wild- oder Unkräuter":"Wild- & Beikräuter", "Unkräuter, Wildkräuter":"Wild- & Beikräuter" };
const katName = k => KAT_ALIAS[k] || k;
/* SheetJS (624 KB) steckt als text/plain-Block in der Seite und wird erst beim ersten
   Excel-Import ausgewertet – der Erstaufruf spart so die Parse-/Compile-Zeit der Bibliothek
   (Audit, Lighthouse mobil). Als eingefügtes Inline-Skript statt eval: verträgt sich mit der CSP. */
function ensureXLSX(){
  if(typeof XLSX!=="undefined") return true;
  const t=document.getElementById("sheetjs-text"); if(!t) return false;
  const sc=document.createElement("script"); sc.textContent=t.textContent; document.head.appendChild(sc);
  t.textContent=""; return typeof XLSX!=="undefined";
}
function parseWorkbook(buf){
  if(!ensureXLSX()) throw new Error("Excel-Bibliothek konnte nicht geladen werden");
  const wb=XLSX.read(buf,{type:"array"});
  const out=[];
  for(const name of wb.SheetNames){
    const ws=wb.Sheets[name];
    const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:""});
    if(!rows.length) continue;
    const hr=findHeaderRow(rows); if(hr<0) continue;
    const m=mapCols(rows[hr]);
    const hasBot=m.botanisch!=null, hasGA=(m.gattung!=null&&m.art!=null);
    if((!hasBot&&!hasGA)||m.familie==null) continue;
    // Fallback: unbeschriftete Marker-Spalte (überwiegend Werte AP/ZP) als ZP-Spalte
    // erkennen (manche Listen lassen die Kopfzelle der ZP-Spalte leer).
    if(m.zp==null){
      const used=new Set(Object.values(m));
      let ncols=0; for(let i=hr+1;i<rows.length;i++) ncols=Math.max(ncols,rows[i].length);
      let best=-1,bestHits=0;
      for(let ci=0;ci<ncols;ci++){
        if(used.has(ci)) continue;
        let hits=0,nonEmpty=0;
        for(let i=hr+1;i<rows.length;i++){ const v=norm(rows[i][ci]); if(!v) continue; nonEmpty++; if(/^(zp|ap)$/i.test(v)) hits++; }
        if(nonEmpty>=5 && hits>=nonEmpty*0.6 && hits>bestHits){ best=ci; bestHits=hits; }
      }
      if(best>=0) m.zp=best;
    }
    const maxIdx=Math.max(...Object.values(m));
    let kat="";
    // Anfangs-Kategorie: eine allein stehende Rubrik knapp oberhalb der Kopfzeile
    for(let i=hr-1;i>=Math.max(0,hr-4);i--){
      const c=rows[i].map(norm);
      if(c[0] && !c.slice(1).join("") && !isNoise(c[0]) && !/^nr/i.test(c[0])){
        kat=c[0].replace(/^\d+[\.\)]?\s*/,""); break;
      }
    }
    for(let i=hr+1;i<rows.length;i++){
      const cells=rows[i].map(x=>x==null?"":x);
      while(cells.length<=maxIdx) cells.push("");
      const joined=cells.map(norm).join(""); if(!joined) continue;
      const bot=hasBot?quotesQ(cells[m.botanisch]):"";
      const fam=norm(cells[m.familie]);
      const a0=norm(cells[0]);
      // Fußzeilen / URLs / Stand-Angaben überspringen (vor der Kategorie-Erkennung)
      if(isNoise(bot) || isNoise(a0)) continue;
      // Kategorie-Überschrift: Text in Spalte A, aber kein bot. Name/Familie
      if(!bot && !fam && !(hasGA&&norm(cells[m.gattung])) && a0 && !/^nr/i.test(a0)){
        kat = a0.replace(/^\d+[\.\)]?\s*/,""); continue;
      }
      let g,ar;
      if(hasGA && norm(cells[m.gattung])){
        g=norm(cells[m.gattung]); ar=quotesQ(tidyName(cells[m.art]));
        if(m.sorte!=null){ const sv=quotesQ(tidyName(cells[m.sorte])); if(sv) ar=norm(ar+" "+sv); }
      }
      else { if(!bot) continue; ({gattung:g,art:ar}=splitBinomial(bot)); }
      if(!g) continue;
      // Kategorie aus einer Verwendungs-/Kategorie-Spalte hat Vorrang vor der Rubrik
      let rowKat=kat;
      if(m.kategorie!=null){ const kv=norm(cells[m.kategorie]); if(kv) rowKat=kv; }
      out.push({
        gattung:g, art:ar, familie:fam,
        deutscher_name:m.deutsch!=null?quotesQ(cells[m.deutsch]):"",
        kategorie:katName(rowKat),
        zp:(m.zp!=null && /zp|x|ja|1|✓/i.test(norm(cells[m.zp])))?1:0,
        synonyme:m.synonyme!=null?quotesQ(cells[m.synonyme]):"",
        bemerkungen:""
      });
    }
  }
  return out;
}
function pickExcel(){
  const inp=el("input"); inp.type="file"; inp.accept=".xlsx,.xls,.xlsm";
  inp.onchange=async()=>{
    const f=inp.files[0]; if(!f) return;
    try{
      const recs=parseWorkbook(await f.arrayBuffer());
      if(!recs.length){ toast("Keine Arten erkannt – Spalten prüfen (Botanischer Name + Familie)",true); return; }
      pendingImport=recs; openImportDialog(recs,f.name);
    }catch(e){ toast("Import fehlgeschlagen: "+e.message,true); }
  };
  inp.click();
}
function openImportDialog(recs,fname){
  const kats={}; recs.forEach(r=>kats[r.kategorie||"—"]=(kats[r.kategorie||"—"]||0)+1);
  const zp=recs.filter(r=>r.zp).length;
  $("#importSummary").innerHTML = `<b>${recs.length} Arten</b> aus „${esc(fname)}“ erkannt · ${zp} ZP-relevant`;
  $("#importHint").innerHTML = "Kategorien: "+Object.entries(kats).map(([k,n])=>`${esc(k)} (${n})`).join(" · ");
  $("#importScrim").classList.add("open");
}
function doImport(){
  const mode=document.querySelector('input[name="impmode"]:checked').value;
  if(mode==="replace"){
    cache=[]; nextId=1;
    selection=[]; loadedExamId=null; syncExamControls();   // Audit: die alte Auswahl verwies sonst auf die neu vergebenen IDs – fremde Arten im Bogen
  }
  const existing=new Set(cache.map(p=>(p.gattung+"|"+p.art+"|"+p.deutscher_name).toLowerCase()));
  let added=0,skipped=0;
  for(const r of pendingImport){
    if(mode==="append"){ const key=(r.gattung+"|"+r.art+"|"+r.deutscher_name).toLowerCase(); if(existing.has(key)){skipped++;continue;} existing.add(key); }
    cache.push({id:nextId++,gattung:r.gattung,art:r.art,familie:r.familie,deutscher_name:r.deutscher_name,
      kategorie:r.kategorie,zp:r.zp?1:0,synonyme:r.synonyme,bemerkungen:r.bemerkungen||""}); added++;
  }
  markDirty(); refresh(); renderAll();
  $("#importScrim").classList.remove("open"); pendingImport=null;
  toast(mode==="replace"?`${added} Arten importiert`:`${added} ergänzt, ${skipped} Dubletten übersprungen`);
}

/* ============================================================
   Filter & Rendering
   ============================================================ */
function currentFilter(){
  const q=norm($("#q").value).toLowerCase();
  const cat=$("#cat").value;
  const zp=$("#onlyzp").checked;
  return cache.filter(p=>{
    if(cat && p.kategorie!==cat) return false;
    if(zp && !p.zp) return false;
    if(q){ const hay=(p.gattung+" "+p.art+" "+p.familie+" "+p.deutscher_name+" "+p.synonyme).toLowerCase(); if(!hay.includes(q)) return false; }
    return true;
  });
}
function katRank(k){ const i=KAT_ORDER.indexOf(k); return i<0?99:i; }

/* Filter-Klappe: aktiven Filter in der Zusammenfassung zeigen, damit er nicht
   unbemerkt eingeklappt aktiv bleibt (»Filter · nur ZP«, hervorgehoben). */
function syncFilterSummary(){
  const d=$("#filterOpts"); if(!d) return;
  const cat=$("#cat").value, zp=$("#onlyzp").checked;   // Suche ist jetzt immer sichtbar → nicht mehr in die Zusammenfassung
  const bits=[];
  if(cat) bits.push(cat);
  if(zp) bits.push("nur ZP");
  const sub=d.querySelector(".fb-sub");
  if(sub) sub.textContent = bits.length ? bits.join(" · ") : "Kategorie · nur ZP";
  d.classList.toggle("filter-on", bits.length>0);
}
function setMode(m){
  const manage = m==="manage";
  document.body.classList.toggle("m-manage", manage);
  document.body.classList.toggle("m-exam", !manage);
  const te=$("#tabExam"), tm=$("#tabManage");
  if(te){ te.classList.toggle("on",!manage); te.setAttribute("aria-selected", String(!manage)); }
  if(tm){ tm.classList.toggle("on",manage); tm.setAttribute("aria-selected", String(manage)); }
  try{ store.set(LS_PREFIX+"examMode", manage?"manage":"exam"); }catch(e){}
}

function renderList(){
  const host=$("#list"); host.innerHTML="";
  if(!cache.length){ host.appendChild(emptyState()); return; }
  const items=currentFilter();
  if(!items.length){
    const e=el("div","empty"); e.innerHTML="<h2>Keine Treffer</h2><p>Für diese Filter gibt es keine Arten. Suche anpassen oder Kategorie zurücksetzen.</p>";
    host.appendChild(e); return;
  }
  if(items.some(p=>p.zp)){
    const lg=el("div","zpnote");
    lg.innerHTML=`<span class="tag zp">ZP</span> = für die Zwischenprüfung relevant`;
    host.appendChild(lg);
  }
  const groups={};
  items.forEach(p=>{ (groups[p.kategorie||"—"] ||= []).push(p); });
  Object.keys(groups).sort((a,b)=>katRank(a)-katRank(b)||a.localeCompare(b)).forEach(kat=>{
    const head=el("div","cathead");
    head.innerHTML=`<span>${esc(kat)}</span><span class="cnt">${groups[kat].length} Arten</span>`;
    host.appendChild(head);
    const ledger=el("div","ledger");
    groups[kat].forEach(p=>ledger.appendChild(rowEl(p)));
    host.appendChild(ledger);
  });
}
function rowEl(p){
  const on=selection.includes(p.id);
  const row=el("div","row"+(on?" on":"")); row.dataset.id=p.id;
  const cb=el("input","chk"); cb.type="checkbox"; cb.checked=on; cb.setAttribute("aria-label","Auswählen: "+p.gattung+" "+p.art);
  cb.addEventListener("change",()=>toggleSel(p.id));
  const name=el("div","namecell");
  name.innerHTML=`<div class="binom"><span class="g">${esc(p.gattung)}</span> <span class="a">${esc(p.art)}</span></div>
    <div class="meta">
      <span class="fam">${esc(p.familie)}</span>
      ${p.deutscher_name?`<span class="de">${esc(p.deutscher_name)}</span>`:""}
      ${p.zp?`<span class="tag zp">ZP</span>`:""}
      ${p.bemerkungen?`<span class="tag bem" title="${esc(p.bemerkungen)}">Bemerkung</span>`:""}
    </div>`;
  const acts=el("div","rowacts");
  const inf=el("button","iconbtn info"); inf.title="Mehr zur Pflanze (Namensherkunft, Quellen, Wikipedia)"; inf.setAttribute("aria-label","Mehr zur Pflanze"); inf.innerHTML=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".9" fill="currentColor" stroke="none"/></svg>`;
  inf.addEventListener("click",()=>openInfo(infoCard(p)));
  const ed=el("button","iconbtn"); ed.title="Bearbeiten"; ed.innerHTML=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L18 10l-4-4L4 16zM14 6l4 4"/></svg>`;
  ed.addEventListener("click",()=>openEdit(p.id));
  const dl=el("button","iconbtn del"); dl.title="Löschen"; dl.innerHTML=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`;
  dl.addEventListener("click",()=>delPlant(p.id,p));
  acts.append(inf,ed,dl);
  row.append(cb,name,acts);
  // Touch-Trefferfläche: die ganze Zeile wählt an/ab (nicht nur die 22-px-Checkbox);
  // Klicks auf die Aktions-Knöpfe und die Checkbox selbst bleiben unberührt.
  row.addEventListener("click",e=>{ if(e.target.closest("button,a,input,select,label")) return; cb.click(); });
  return row;
}
function emptyState(){
  const def=PROFILE_DEFS[profileId];
  const e=el("div","empty");
  e.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 22V8M12 8C12 8 7 3 4 4c-1 3 4 8 8 8zM12 8c0 0 5-5 8-4 1 3-4 8-8 8z"/></svg>
    <h2>Noch keine Liste für ${esc(def.fr)} · ${esc(def.niveau)}</h2>
    <p>Für dieses Profil ist noch keine Pflanzenliste hinterlegt. Importiere eine Excel-Liste – Gattung, Art, Familie und deutscher Name werden automatisch erkannt und getrennt. Die Liste bleibt im Browser gespeichert.</p>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <button class="btn primary" onclick="pickExcel()">Excel importieren</button>
    </div>
    <div class="fmt">Erkannt: Botanischer Name · Deutscher Name · Familie · (ZP)</div>`;
  return e;
}

/* ---------- Auswahl ---------- */
function toggleSel(id){
  const i=selection.indexOf(id);
  if(i>=0) selection.splice(i,1); else selection.push(id);
  syncSelUI();
}
function drawRandom(){
  const pool=currentFilter().map(p=>p.id);
  const raw=parseInt($("#drawCount").value,10), want=raw>0?raw:drawTarget();   // Audit: negativ/0 → Profil-Soll (vorher pool.slice(0,-5) = alle außer fünf)
  const n=Math.min(want, pool.length);
  if(!pool.length){ toast("Keine Arten im aktuellen Filter",true); return; }
  for(let i=pool.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
  selection=pool.slice(0,n);
  loadedExamId=null; syncExamControls(); // frisch gezogene Liste = neue Prüfung
  renderList(); syncSelUI();
  toast(n+" Arten gezogen"+(n<want?" (Pool erschöpft)":""));
}
function shuffleSel(){
  for(let i=selection.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [selection[i],selection[j]]=[selection[j],selection[i]]; }
  syncSelUI();                                   // »Aktuelle Prüfung«/Vorschau mitziehen – sonst druckte nur der Bogen die neue Reihenfolge (Audit-Fund)
  toast("Reihenfolge neu gemischt");
}
function clearSel(){ selection=[]; loadedExamId=null; syncExamControls(); renderList(); syncSelUI(); }
function syncSelUI(){
  $("#selN").textContent=selection.length;
  $("#selTarget").textContent=drawTarget();   // festes Profil-Soll (nicht das Eingabefeld) – »18 / 20« liest sich als Fortschritt, nicht als Fehler
  $("#ptsPill").textContent="max. "+fmtPts(selection.length*ptsPer())+" P.";
  document.querySelectorAll(".row").forEach(r=>{
    const on=selection.includes(+r.dataset.id);
    r.classList.toggle("on",on);
    const cb=r.querySelector(".chk"); if(cb) cb.checked=on;
  });
  const has=selection.length>0;
  $("#btnPrint").disabled=!has; $("#btnClear").disabled=!has; $("#btnShuffle").disabled=selection.length<2;
  const sync=$("#gSync"); if(sync) sync.textContent="aus Auswahl: "+fmtPts((selection.length||drawTarget())*ptsPer())+" P.";
  if(panelOpen("#graderScrim")){
    if(!$("#gMax").dataset.touched){ $("#gMax").value=(selection.length||drawTarget())*ptsPer(); }
    renderGrader();
  }
  if(panelOpen("#previewScrim")) renderPreview();
  if($("#currentSelList")) renderCurrentSel();   // dauerhaftes »Aktuelle Prüfung«-Panel mitziehen
}

/* ---------- Bearbeiten / Hinzufügen / Löschen ---------- */
function refreshKatList(){
  const set=[...new Set(cache.map(p=>p.kategorie).filter(Boolean))];
  $("#katlist").innerHTML=set.map(k=>`<option value="${esc(k)}">`).join("");
  const cur=$("#cat").value;
  $("#cat").innerHTML='<option value="">alle Kategorien</option>'+
    KAT_ORDER.concat(set.filter(k=>!KAT_ORDER.includes(k))).filter(k=>set.includes(k))
      .map(k=>`<option value="${esc(k)}">${esc(k)}</option>`).join("");
  $("#cat").value=cur;
}
function openEdit(id){
  editId=id;
  const p = id!=null ? cache.find(x=>x.id===id) : {gattung:"",art:"",familie:"",deutscher_name:"",kategorie:"",zp:0,synonyme:"",bemerkungen:""};
  $("#editTitle").textContent = id!=null ? "Art bearbeiten" : "Neue Art";
  $("#fGattung").value=p.gattung; $("#fArt").value=p.art; $("#fFamilie").value=p.familie;
  $("#fKat").value=p.kategorie; $("#fDe").value=p.deutscher_name; $("#fSyn").value=p.synonyme;
  $("#fZp").value=String(p.zp||0); $("#fBem").value=p.bemerkungen;
  $("#editScrim").classList.add("open"); setTimeout(()=>$("#fGattung").focus(),50);
}
function saveEdit(){
  const obj={ gattung:norm($("#fGattung").value), art:tidyName($("#fArt").value), familie:norm($("#fFamilie").value),
    deutscher_name:norm($("#fDe").value), kategorie:norm($("#fKat").value), zp:parseInt($("#fZp").value)||0,
    synonyme:norm($("#fSyn").value), bemerkungen:$("#fBem").value.trim() };
  if(!obj.gattung){ toast("Gattung darf nicht leer sein",true); return; }
  const wasNew=editId==null;
  if(!wasNew){ const p=cache.find(x=>x.id===editId); if(p) Object.assign(p,obj); }
  else{ const nid=nextId++; cache.push({id:nid,...obj}); if(selectNewAfterSave) selection.push(nid); }
  selectNewAfterSave=false;
  markDirty(); refresh(); refreshKatList(); renderList(); syncSelUI();
  $("#editScrim").classList.remove("open");
  toast(wasNew?"Art hinzugefügt":"Gespeichert");
}
function delPlant(id,p){
  if(!confirm(`„${p.gattung} ${p.art}“ löschen?`)) return;
  cache=cache.filter(x=>x.id!==id);
  selection=selection.filter(x=>x!==id);
  markDirty(); refresh(); refreshKatList(); renderList(); syncSelUI();
  toast("Gelöscht");
}

/* ============================================================
   Druckbogen
   ============================================================ */
function selectedPlants(){ return selection.map(id=>cache.find(p=>p.id===id)).filter(Boolean); }

/* Offizielle Leerbögen: Nachbau der AP-Formulare der Regierungspräsidien BW
   (AP_Formular_FW_neu / _Gaertner_GALA_ab_S26 / _Gaertner_Produktion, siehe
   data/leerboegen/). Drei Formular-Familien, Zuordnung über Niveau/Fachrichtung. */
function sheetFamily(def){
  if(/fachwerker/i.test(def.niveau||"")||def.niveauKey==="fachwerker") return "fw";
  if(/landschaftsbau/i.test(def.fr||"")) return "gala";
  return "prod";
}
const SHEET_COL_LABEL={
  fw: {gattung:"Gattung (botanisch)",art:"Art (botanisch)",familie:"Familie (botanisch)",deutscher_name:"Deutscher Name"},
  std:{gattung:"Gattungsname",art:"Artname",familie:"Familienname",deutscher_name:"Deutscher Name"}
};
const SHEET_COL_W={ // Spaltenbreiten in % (aus den DOCX-Vorlagen, dxa umgerechnet)
  fw:  {num:4.6, deutscher_name:36.6, gattung:27.4, art:23.5, pts:7.8},
  gala:{num:5.8, gattung:27.5, art:29,   deutscher_name:26.1, pts:11.6},
  prod:{num:5.8, gattung:21.4, art:22.1, familie:21.7, deutscher_name:21.7, pts:7.2}
};
// Titel des Bogens: Zusatz »im Gartenbau (GALA)« nur beim unveränderten Standardtitel
function sheetTitleFor(fam){
  const base=norm(settings&&settings.sheetTitle)||defaultSettings().sheetTitle;
  return base!==defaultSettings().sheetTitle ? base
    : fam==="gala" ? base+" im Gartenbau GALA"
    : fam==="prod" ? base+" im Gartenbau" : base;
}
// Notenbereiche in Punkten, wie auf der Musterlösung: »1,0–1,4 über 180 · 1,5–2,4 über 140 · … · 5,5–6,0 bis 20 P.«
// »über«, weil genau auf der Grenze die Dezimalnote x,5 und damit die schlechtere Stufe gilt.
function scaleLin(scale){ return (scale&&Array.isArray(scale.lin)&&scale.lin.length===5)?scale.lin:[90,70,50,30,10]; }
const edgePts = (pct,max) => fmtPts(Math.round(pct*max)/100);
function gradeKeyText(scale,maxP){
  const G=scaleLin(scale);
  const t=DEZ_RANGE.map((r,i)=> i<5 ? `${r} über ${edgePts(G[i],maxP)}` : `${r} bis ${edgePts(G[4],maxP)} P.`).join(" · ");
  return linDefault(G) ? `${t} · Note = 6 − 5 × Punkte ÷ ${fmtPts(maxP)}, zweite Dezimale entfällt` : t;
}
const GRADE_SOURCE = "linearer Punkteschlüssel, § 12 VOAPLandw";
function buildSheet(mode,ctx){ // mode: 'blank' | 'solution'; ctx optional (gespeicherte Prüfung)
  ctx=ctx||{};
  const plants=ctx.plants||selectedPlants();
  const sch=ctx.schema||schema;
  const scale=sch.scale||scaleCfg;
  const def=ctx.def||PROFILE_DEFS[profileId];
  const cols=(sch.cols||[]).filter(c=>c.pts>0);
  const sol = mode==="solution";
  const fam=sheetFamily(def);
  const per=cols.reduce((s,c)=>s+(c.pts||0),0), maxP=plants.length*per;
  const dateStr=ctx.date?fmtDate(ctx.date):new Date().toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"});

  const title=sheetTitleFor(fam);

  // Spalten: Beschriftung wie auf den offiziellen Bögen, Punkte aus dem Schema
  const lbl=SHEET_COL_LABEL[fam==="fw"?"fw":"std"];
  const punkt=p=>fmtPts(p)+" "+(p===1?"Punkt":"Punkte")+(fam==="fw"?"":" (G)");
  const wmap=SHEET_COL_W[fam];
  const rest=cols.filter(c=>wmap[c.key]==null);
  const used=wmap.num+wmap.pts+cols.reduce((s,c)=>s+(wmap[c.key]||0),0);
  const evenW=rest.length?Math.max(8,(100-used)/rest.length):0;
  const colgroup=`<colgroup><col style="width:${wmap.num}%">`+
    cols.map(c=>`<col style="width:${wmap[c.key]!=null?wmap[c.key]:evenW}%">`).join("")+
    `<col style="width:${wmap.pts}%"></colgroup>`;
  const heads=`<th class="fnum"></th>`+
    cols.map(c=>`<th>${esc(lbl[c.key]||c.key)}<span class="p">${punkt(c.pts)}</span></th>`).join("")+
    `<th class="fpth">Punkte</th>`;
  const hinweis= fam==="gala"
    ? `<tr><th class="fhint" colspan="${cols.length+2}">Schreibfehler führen zur Halbierung der Punktezahl</th></tr>` : "";

  const rows=plants.map((p,i)=>
    `<tr><td class="fnum">${i+1}</td>`+
    cols.map(c=>{ const isBot=(c.key==="gattung"||c.key==="art"); // botanische Spalten kursiv (Musterlösung)
      return `<td${sol?` class="sol${isBot?" bot":""}"`:''}>${sol?esc(p[c.key]||""):""}</td>`; }).join("")+
    `<td></td></tr>`).join("");

  // Nur auf der Musterlösung: Zuordnung, Vermerk und Bewertungsschlüssel
  let solMeta="", solScale="";
  if(sol){
    const key=gradeKeyText(scale,maxP);
    const keyLabel=GRADE_SOURCE;
    solMeta=`<div class="sheet-meta">Fachrichtung ${esc(def.fr)} · ${esc(def.niveau)} · Prüfung am ${esc(dateStr)} ·
      ${plants.length} Pflanzen · max. ${fmtPts(maxP)} Punkte
      ${norm(settings&&settings.pruefendeNote)?`<span class="solution-note">${esc(settings.pruefendeNote)}</span>`:""}</div>`;
    solScale=`<div class="fscale">Bewertungsschlüssel (${keyLabel}): ${key}</div>`;
  }

  // Abschlussbereich je Familie (Wortlaut der Vorlagen)
  const result= fam==="fw"
    ? `<table class="fres fw"><tr><td class="fspace"></td><td class="flab">Gesamtpunkte</td><td class="fbox"></td></tr></table>
       <table class="fnote2"><tr><td>Es wurde folgende Note erzielt:</td></tr></table>
       <table class="fsig"><tr><td><span>Datum / Unterschrift Prüfende</span></td></tr></table>`
    : `<table class="fres"><tr><td class="fspace"></td><td class="flab">Erreichte Punktzahl:</td><td class="fbox"></td></tr></table>
       <table class="fsig2"><tr><td class="fnote3">Note:</td><td class="fsigl"><span>Datum / Unterschrift des Prüfers</span></td></tr></table>`;

  const foot=[settings&&settings.stelle1,settings&&settings.stelle2].filter(x=>norm(x)).map(esc).join(" · ");

  // Der leere Prüfungsbogen bleibt im offiziellen Arial-Look; die Musterlösung
  // bekommt ein schöneres, gut lesbares Layout (Serif, Zebra, grüner Kopf).
  $("#sheet").className = sol ? ("sol-look"+(printEcoOn()?" eco":"")) : "";   // sparsam gilt nur für die Musterlösung
  $("#sheet").innerHTML=`
    <h1 class="ftitle${fam==="fw"?" fb":""}">${esc(title)}${sol?" — Musterlösung":""}</h1>
    ${fam==="fw"?`<div class="fsub">Gartenbaufachwerker/in</div>`:""}
    ${solMeta}
    <table class="fname"><tr><td><span class="cap">Auszubildende / Auszubildender&nbsp;&nbsp;·&nbsp;&nbsp;Name, Vorname</span></td></tr></table>
    <table class="exam${sol?" solved":""}">
      ${colgroup}
      <thead><tr>${heads}</tr>${hinweis}</thead>
      <tbody>${rows}</tbody>
    </table>
    ${result}
    ${solScale}
    ${foot?`<div class="ffoot">${foot}</div>`:""}`;
}
function printSheet(mode,ex){ // ex optional: soeben gespeicherte/aktualisierte Prüfung (Datum für die Musterlösung)
  if(!selection.length){ toast("Erst Arten auswählen",true); return; }
  if(mode==="xlsx"){ exportXlsx(ex?{date:ex.date,label:ex.label}:undefined); return; }
  buildSheet(mode, ex?{date:ex.date}:undefined);
  window.print();
}

/* Excel-Export der Prüfung (dritte Variante im Druck-Dialog). Geschrieben mit dem eigenen kleinen
   Schreiber xlsxWrite (shared.js, kein SheetJS nötig) – gestaltet: grüne Kopfzeile, botanische Namen
   kursiv, fixierte Kopfzeile, Autofilter, Spaltenbreiten, Druckeinrichtung. Drei Blätter:
   »Pflanzenliste« (Musterlösung als Tabelle), »Bogen« (leerer Bogen in Schema-Reihenfolge mit
   Punktespalte, Summe, Prozent, Dezimalnote und Notenstufe nach dem linearen Punkteschlüssel als Formeln) und »Info«
   (Angaben zur Prüfung). ctx wie bei buildSheet (gespeicherte Prüfung) oder leer = aktuelle Auswahl.
   Dateiname wie die Prüfungs-JSON: pruefung_<profil>_<datum>.xlsx. */
const XH=t=>({v:t,s:"h"}), XI=t=>norm(t)?{v:norm(t),s:"i"}:null, XS=t=>norm(t)||null, XC=t=>t?{v:t,s:"c"}:null, XB=t=>({v:t,s:"b"}), XW=t=>norm(t)?{v:norm(t),s:"wrap"}:null;
const xInfoSheet=(rows,w)=>({ name:"Info", cols:[w||34,80], rows:rows.map(([k,v])=>[XB(k), typeof v==="number"?v:XW(v)]) });
function exportXlsx(ctx){
  ctx=ctx||{};
  const plants=ctx.plants||selectedPlants();
  if(!plants.length){ toast("Erst Arten auswählen",true); return null; }
  const sch=ctx.schema||schema, def=ctx.def||PROFILE_DEFS[profileId], fam=sheetFamily(def);
  const cols=(sch.cols||[]).filter(c=>c.pts>0);
  const per=cols.reduce((s,c)=>s+(c.pts||0),0), maxP=plants.length*per;
  const date=ctx.date||todayISO();

  // Blatt 1: Pflanzenliste (Musterlösung als Tabelle – alle Angaben, Kopfzeile mit Filter)
  const liste={ name:"Pflanzenliste", head:true, landscape:true, cols:[5,18,28,24,30,20,5,32],
    rows:[["Nr.","Gattung","Art","Familie","Deutscher Name","Kategorie","ZP","Synonyme"].map(XH),
      ...plants.map((p,i)=>[{v:i+1,s:"c"}, XI(p.gattung), XI(p.art), XS(p.familie), XS(p.deutscher_name), XS(p.kategorie), XC(p.zp?"ZP":""), XS(p.synonyme)])] };

  // Blatt 2: Bogen (leer) – Spalten und Punkte wie auf dem Prüfungsbogen, darunter Auswertung als Formeln
  const lbl=SHEET_COL_LABEL[fam==="fw"?"fw":"std"];
  const head2=["Nr.",...cols.map(c=>`${lbl[c.key]||FIELD_LABEL[c.key]||c.key} (${fmtPts(c.pts)} P.)`),"Punkte"];
  const pad=cols.map(()=>null);
  const rows2=plants.map((p,i)=>[{v:i+1,s:"c"},...pad,null]);
  const pc=xlsxCol(head2.length-1), last=rows2.length+1, sumRow=last+2;   // Zeile der Gesamtsumme (1-basiert): Kopf, Daten, Leerzeile, Summe
  const lin=scaleLin(sch.scale||scaleCfg);
  const pct=`${pc}${sumRow}*100/${maxP}`;
  // Dezimalnote: linearer Punkteschlüssel, zweite Dezimale abgeschnitten (§ 12 VOAPLandw). Bei den Standardgrenzen
  // die Gerade 6 − 5 × Anteil, bei eigenen Grenzen stückweise linear wie linDez(). ROUND(…,6) fängt Gleitkomma-Reste ab.
  const L=lin, dezRaw = linDefault(L) ? `6-5*${pc}${sumRow}/${maxP}`
    : `IF(${pct}>=${L[0]},1.5-0.5*(${pct}-${L[0]})/${100-L[0]},IF(${pct}>=${L[1]},2.5-(${pct}-${L[1]})/${L[0]-L[1]},IF(${pct}>=${L[2]},3.5-(${pct}-${L[2]})/${L[1]-L[2]},IF(${pct}>=${L[3]},4.5-(${pct}-${L[3]})/${L[2]-L[3]},IF(${pct}>=${L[4]},5.5-(${pct}-${L[4]})/${L[3]-L[4]},6-0.5*${pct}/${L[4]})))))`;
  const noteF=`ROUNDDOWN(ROUND(${dezRaw},6),1)`;
  const nc=`${pc}${sumRow+3}`;   // Zelle der Dezimalnote
  const wordF=`IF(${nc}<1.5,"sehr gut",IF(${nc}<2.5,"gut",IF(${nc}<3.5,"befriedigend",IF(${nc}<4.5,"ausreichend",IF(${nc}<5.5,"mangelhaft","ungenügend")))))`;
  // Formelzellen mit Startwert (leerer Bogen: 0 Punkte, 0 %, Note 6,0); Excel rechnet beim Öffnen und Eintragen neu
  const bogen={ name:"Bogen", head:true, landscape:cols.length>3, cols:[5,...cols.map(()=>30),10],
    rows:[head2.map(XH), ...rows2, [],
      [XB("Gesamtpunkte"),...pad,{v:0,f:`SUM(${pc}2:${pc}${last})`,s:"b"}],
      [XB("davon maximal"),...pad,maxP],
      [XB("Prozent"),...pad,{v:0,f:`IF(${maxP}>0,ROUND(${pct},1),0)`}],
      [XB("Note ("+GRADE_SOURCE+")"),...pad,{v:6,f:noteF,s:"b"}],
      [XB("Notenstufe"),...pad,{v:"ungenügend",f:wordF}],
      [XB("Notenschlüssel"),...pad,gradeKeyText(sch.scale||scaleCfg,maxP)]] };

  // Blatt 3: Info (Angaben zur Prüfung, wie Kopf und Fuß der Musterlösung)
  const foot=[settings&&settings.stelle1,settings&&settings.stelle2].filter(x=>norm(x)).join(" · ");
  const info=[["Titel",sheetTitleFor(fam)],["Fachrichtung",def.fr||""],["Ausbildung",def.niveau||""],
    ["Prüfungsdatum",fmtDate(date)],["Bezeichnung",norm(ctx.label||"")],["Pflanzen",plants.length],
    ["Bewertung je Pflanze",cols.map(c=>`${FIELD_LABEL[c.key]||c.key} ${fmtPts(c.pts)}`).join(" · ")+` = ${fmtPts(per)} Punkte`],
    ["Gesamtpunkte (maximal)",maxP],["Notenschlüssel ("+GRADE_SOURCE+")",gradeKeyText(sch.scale||scaleCfg,maxP)],
    ["Rechtsgrundlage",NOTE_LAW]];
  if(fam==="gala") info.push(["Hinweis","Schreibfehler führen zur Halbierung der Punktezahl"]);
  if(foot) info.push(["Zuständige Stelle",foot]);
  info.push(["Exportiert am",fmtDate(todayISO())],["Erzeugt mit","Pflanzenkenntnis · Prüfungswerkzeug (pflanze-bw.de/pruefung)"],
    ["Hinweis","Blatt »Pflanzenliste« enthält die Lösung – nur für Prüfende."]);

  const name=`pruefung_${ctx.profileId||profileId}_${date}.xlsx`;
  saveBlobFile(xlsxWrite([liste,bogen,xInfoSheet(info)],{title:`${sheetTitleFor(fam)} · ${fmtDate(date)}`}), name, XLSX_MIME, "Prüfung · Excel-Liste");
  toast(`Excel-Liste gespeichert (${plants.length} Pflanzen · ${name})`);
  return {name,plants:plants.length,sheets:["Pflanzenliste","Bogen","Info"]};
}

/* Gesamt-Export (Verwaltung → Liste): die ganze Liste des Profils als Excel-Datei – alle Arten mit
   allen Angaben, in der Reihenfolge der Anzeige (Kategorien wie in der Liste, darin die
   Listenreihenfolge), unabhängig von Suche und Filter. Dateiname wie die JSON-Sicherung. */
function exportListXlsx(){
  if(!cache.length){ toast("Keine Arten in der Liste – erst eine Liste importieren",true); return null; }
  const def=PROFILE_DEFS[profileId];
  const items=cache.map((p,i)=>[p,i]).sort((a,b)=> katRank(a[0].kategorie||"—")-katRank(b[0].kategorie||"—") || (a[0].kategorie||"").localeCompare(b[0].kategorie||"") || a[1]-b[1]).map(x=>x[0]);
  const rows=[["Nr.","Gattung","Art","Familie","Deutscher Name","Kategorie","ZP","Synonyme","Bemerkungen"].map(XH),
    ...items.map((p,i)=>[{v:i+1,s:"c"}, XI(p.gattung), XI(p.art), XS(p.familie), XS(p.deutscher_name), XS(p.kategorie), XC(p.zp?"ZP":""), XS(p.synonyme), XS(p.bemerkungen)])];
  const kats=new Set(items.map(p=>norm(p.kategorie)).filter(Boolean)), zp=items.filter(p=>p.zp).length, date=todayISO();
  const info=[["Liste",`${def.fr} · ${def.niveau}`],["Arten",items.length],["davon ZP",zp],["Kategorien",kats.size],
    ["Stand", isSeed ? "Hinterlegte Standardliste (amtliche Prüfungsliste, unverändert)" : "Auf diesem Gerät bearbeitete Liste – kann von der hinterlegten Prüfungsliste abweichen"],
    ["Reihenfolge","wie in der Liste: nach Kategorie, darin in Listenreihenfolge"],
    ["Exportiert am",fmtDate(date)],["Erzeugt mit","Pflanzenkenntnis · Prüfungswerkzeug (pflanze-bw.de/pruefung)"]];
  const name=`pflanzenliste_${profileId}_${date}.xlsx`;
  saveBlobFile(xlsxWrite([{ name:"Pflanzenliste", head:true, landscape:true, cols:[5,18,28,24,30,20,5,32,32], rows }, xInfoSheet(info,18)],
    {title:`Pflanzenliste · ${def.fr} · ${def.niveau}`}), name, XLSX_MIME, "Pflanzenliste · Excel");
  toast(`Excel-Liste gespeichert (${items.length} Arten · ${name})`);
  return {name, plants:items.length};
}

/* ============================================================
   Gespeicherte Prüfungen (nach Prüfungsdatum)
   Eine Prüfung ist ein Snapshot der gezogenen Liste samt Schema – so bleibt sie
   auch dann exakt reproduzierbar, wenn die Profil-Liste später geändert wird.
   ============================================================ */
const EXAMS_KEY = LS_PREFIX+"exams";
window.printEcoOn=printEcoOn;
function loadExams(){
  try{ const raw=store.get(EXAMS_KEY); exams=raw?JSON.parse(raw):[]; if(!Array.isArray(exams)) exams=[]; }
  catch(e){ exams=[]; }
}
function saveExams(){ store.set(EXAMS_KEY, JSON.stringify(exams)); }
function fmtDate(iso){ if(!iso) return ""; const d=new Date(iso+"T00:00:00"); return isNaN(d)?iso:d.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}); }

function examSnapshot(){
  return selectedPlants().map(p=>({gattung:p.gattung,art:p.art,familie:p.familie,
    deutscher_name:p.deutscher_name,kategorie:p.kategorie,zp:p.zp?1:0,synonyme:p.synonyme||""}));
}
function saveExamData(date,label){ // Kern, auch vom Druck-Dialog genutzt
  if(!selection.length) return null;
  const def=PROFILE_DEFS[profileId];
  const exam={ id:"ex"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36),
    savedAt:new Date().toISOString(), date:date||todayISO(), profileId, fr:def.fr, niveau:def.niveau,
    label:norm(label||""), plants:examSnapshot(), schema:cloneSchema(schema) };
  exams.unshift(exam); saveExams(); loadedExamId=exam.id; renderExams(); syncExamControls();
  return exam;
}
function saveExam(){
  if(!selection.length){ toast("Erst Arten auswählen oder ziehen",true); return; }
  const ex=saveExamData($("#exDate").value, $("#exLabel").value);
  if(ex) toast(`Prüfung gespeichert (${ex.plants.length} Pflanzen · ${fmtDate(ex.date)})`);
}
function copyExam(id){
  const ex=exams.find(e=>e.id===id); if(!ex) return;
  const copy=JSON.parse(JSON.stringify(ex));
  copy.id="ex"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
  copy.savedAt=new Date().toISOString();
  copy.date=todayISO();
  copy.label=((ex.label||"").replace(/\s*\(Kopie\)\s*$/,"").trim()+" (Kopie)").trim();   // nicht »(Kopie) (Kopie)« (Audit)
  exams.unshift(copy); saveExams(); renderExams();
  toast("Prüfung kopiert – mit heutigem Datum, jetzt bearbeitbar (»Laden«)");
}
function updateExamData(date,label){ // Kern, auch vom Druck-Dialog genutzt
  const ex=exams.find(e=>e.id===loadedExamId);
  if(!ex||!selection.length) return null;
  const def=PROFILE_DEFS[profileId];
  ex.date=date||ex.date;
  ex.label=norm(label!=null?label:ex.label);
  ex.profileId=profileId; ex.fr=def.fr; ex.niveau=def.niveau;
  ex.plants=examSnapshot();
  ex.schema=cloneSchema(schema); ex.savedAt=new Date().toISOString();
  saveExams(); renderExams(); syncExamControls();
  return ex;
}
function updateLoadedExam(){
  if(!exams.find(e=>e.id===loadedExamId)){ toast("Keine geladene Prüfung zum Aktualisieren",true); return; }
  if(!selection.length){ toast("Auswahl ist leer",true); return; }
  const ex=updateExamData($("#exDate").value, $("#exLabel").value);
  if(ex) toast(`Prüfung aktualisiert (${ex.plants.length} Pflanzen · ${fmtDate(ex.date)})`);
}
function syncExamControls(){
  const btn=$("#exUpdate"); if(!btn) return;
  const ex=exams.find(e=>e.id===loadedExamId);
  if(ex){ btn.hidden=false; btn.textContent="„"+fmtDate(ex.date)+"“ aktualisieren"; }
  else{ btn.hidden=true; if(loadedExamId&&!ex) loadedExamId=null; }
}
function examCtx(ex){ return { plants:ex.plants, schema:ex.schema, def:{fr:ex.fr,niveau:ex.niveau}, date:ex.date, label:ex.label, profileId:ex.profileId }; }
function printExam(id){
  const ex=exams.find(e=>e.id===id); if(!ex) return;
  askPrintMode(m=>{ if(m==="xlsx"){ exportXlsx(examCtx(ex)); return; } buildSheet(m, examCtx(ex)); window.print(); });
}
function loadExam(id){
  const ex=exams.find(e=>e.id===id); if(!ex) return;
  if(ex.profileId && ex.profileId!==profileId && PROFILE_DEFS[ex.profileId]){
    switchProfile(ex.profileId);
    $("#frSelect").value=slug(PROFILE_DEFS[ex.profileId].fr); $("#nivSelect").value=PROFILE_DEFS[ex.profileId].niveauKey;
  }
  // Snapshot-Pflanzen den aktuellen Arten zuordnen (nach Gattung+Art+dt. Name).
  // Fehlt eine Art (z. B. nach Import auf einem anderen Gerät oder weil die
  // Profil-Liste geändert wurde), wird sie automatisch in die Liste übernommen –
  // so ist eine geladene Prüfung immer vollständig aus- und abwählbar.
  const key=p=>(p.gattung+"|"+p.art+"|"+p.deutscher_name).toLowerCase();
  const byKey=new Map(cache.map(p=>[key(p),p.id]));
  const ids=[]; let neu=0;
  ex.plants.forEach(p=>{
    let id=byKey.get(key(p));
    if(id==null){
      const np=normPlant(Object.assign({},p,{id:nextId++}));
      cache.push(np); byKey.set(key(np),np.id); id=np.id; neu++;
    }
    ids.push(id);
  });
  selection=ids; loadedExamId=ex.id;
  if(neu){ refresh(); markDirty(); }
  $("#exDate").value=ex.date||todayISO(); $("#exLabel").value=ex.label||"";
  closePanel("#examsScrim"); // Modal zu – die geladene Auswahl ist jetzt direkt sichtbar
  renderList(); syncSelUI(); syncExamControls();
  if(neu) toast(`${ids.length} Arten geladen – ${neu} davon neu in die Liste übernommen`);
  else toast(`${ids.length} Arten geladen – jetzt bearbeitbar, dann »Aktualisieren« oder neu speichern`);
}
function downloadExam(id){
  const ex=exams.find(e=>e.id===id); if(!ex) return;
  downloadText(JSON.stringify(ex,null,2), `pruefung_${ex.profileId}_${ex.date}.json`);
  toast("Prüfung als JSON gesichert");
}
function delExam(id){
  const ex=exams.find(e=>e.id===id); if(!ex) return;
  if(!confirm(`Gespeicherte Prüfung „${ex.fr} · ${fmtDate(ex.date)}“ löschen?`)) return;
  if(id===loadedExamId) loadedExamId=null;
  exams=exams.filter(e=>e.id!==id); saveExams(); renderExams(); syncExamControls();
  toast("Prüfung gelöscht");
}
function openExams(){
  if(!$("#exDate").value) $("#exDate").value=todayISO();
  renderExams(); syncExamControls();
  $("#examsScrim").classList.add("open"); syncPanelButtons();
}
function renderExams(){
  const host=$("#examList"); host.innerHTML="";
  if(!exams.length){ host.innerHTML='<div class="exempty">Noch keine Prüfung gespeichert. Ziehe eine Liste, wähle das Prüfungsdatum und speichere sie hier.</div>'; return; }
  exams.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.savedAt||"").localeCompare(a.savedAt||"")).forEach(ex=>{
    const row=el("div","exrow"+(ex.id===loadedExamId?" active":""));
    row.innerHTML=`<div class="exmeta">
        <span class="exdate">${esc(fmtDate(ex.date))}</span>
        <span class="exprof">${esc(ex.fr)} · ${esc(ex.niveau)}</span>
        <span class="excount">${ex.plants.length} Pflanzen</span>
        ${ex.label?`<span class="exlabel">${esc(ex.label)}</span>`:""}
        ${ex.id===loadedExamId?'<span class="tag zp">geladen</span>':""}
      </div>
      <div class="exacts">
        <button class="btn small" data-act="load" title="Diese Prüfung in die Auswahl laden (zum Ansehen, Bearbeiten oder erneuten Drucken)">Laden</button>
        <button class="btn small" data-act="copy" title="Als neue Prüfung mit heutigem Datum kopieren – z. B. für den nächsten Prüfungstag, dann frei editierbar">Kopieren</button>
        <button class="btn small" data-act="print" title="Prüfungsbogen oder Musterlösung dieser Prüfung drucken – oder als Excel-Liste (.xlsx) speichern (Variante im Dialog)">Drucken</button>
        <button class="btn small ghost" data-act="dl" title="Diese Prüfung als .json-Datei herunterladen (Sicherung/Weitergabe)">JSON</button>
        <button class="btn small ghost del" data-act="del" title="Diese gespeicherte Prüfung löschen">Löschen</button>
      </div>`;
    row.querySelector('[data-act="load"]').onclick=()=>loadExam(ex.id);
    row.querySelector('[data-act="copy"]').onclick=()=>copyExam(ex.id);
    row.querySelector('[data-act="print"]').onclick=()=>printExam(ex.id);
    row.querySelector('[data-act="dl"]').onclick=()=>downloadExam(ex.id);
    row.querySelector('[data-act="del"]').onclick=()=>delExam(ex.id);
    host.appendChild(row);
  });
}

/* ============================================================
   Auswahl-/Bogen-Vorschau (aktuelle Auswahl bearbeiten)
   Reihenfolge ändern, Arten bearbeiten (Änderungen gehen in die Liste/DB),
   ergänzen und entfernen – eine Vorschau dessen, was auf den Bogen kommt.
   ============================================================ */
let selectNewAfterSave=false;
function openPreview(){
  renderPreview();
  $("#previewScrim").classList.add("open"); syncPanelButtons();
}
function movePreview(idx,dir){
  const j=idx+dir; if(j<0||j>=selection.length) return;
  [selection[idx],selection[j]]=[selection[j],selection[idx]];
  renderList(); syncSelUI();
}
function pvRemove(id){ selection=selection.filter(x=>x!==id); renderList(); syncSelUI(); }
function pvAddExisting(){
  const v=norm($("#pvAdd").value); if(!v){ return; }
  const lv=v.toLowerCase();
  const found=cache.find(p=>!selection.includes(p.id) && (
    (p.gattung+" "+p.art).toLowerCase()===lv ||
    (p.gattung+" "+p.art+(p.deutscher_name?" — "+p.deutscher_name:"")).toLowerCase()===lv ||
    (p.deutscher_name||"").toLowerCase()===lv));
  if(!found){ toast("Art nicht gefunden – bitte aus der Vorschlagsliste wählen",true); return; }
  selection.push(found.id); $("#pvAdd").value=""; renderList(); syncSelUI();
  toast(`„${found.gattung} ${found.art}“ zur Auswahl hinzugefügt`);
}
function pvAddNew(){ selectNewAfterSave=true; openEdit(null); }
function renderPreview(){
  const plants=selectedPlants();
  $("#pvCount").textContent=plants.length;
  $("#pvPts").textContent=fmtPts(plants.length*ptsPer());
  // Vorschlagsliste (noch nicht gewählte Arten)
  $("#pvAddList").innerHTML=cache.filter(p=>!selection.includes(p.id))
    .map(p=>`<option value="${esc(p.gattung+" "+p.art+(p.deutscher_name?" — "+p.deutscher_name:""))}">`).join("");
  const host=$("#previewList"); host.innerHTML="";
  if(!plants.length){ host.innerHTML='<div class="exempty">Noch nichts ausgewählt. Ziehe eine Liste oder füge unten Arten hinzu.</div>'; return; }
  plants.forEach((p,idx)=> host.appendChild(pvRowEl(p,idx,plants.length)));
}
/* Eine Auswahl-Zeile (nummeriert · ▲▼ · Bearbeiten · Entfernen) – geteilt von der
   Bogen-Vorschau (Modal) und dem dauerhaften »Aktuelle Prüfung«-Panel. */
function pvRowEl(p, idx, n){
  const row=el("div","pvrow");
  row.innerHTML=`<span class="pvnum">${idx+1}</span>
      <div class="pvname">
        <div class="binom"><span class="g">${esc(p.gattung)}</span> <span class="a">${esc(p.art)}</span></div>
        <div class="meta">
          <span class="fam">${esc(p.familie)}</span>
          ${p.deutscher_name?`<span class="de">${esc(p.deutscher_name)}</span>`:""}
          ${p.zp?`<span class="tag zp">ZP</span>`:""}
          ${p.synonyme?`<span class="tag" title="${esc(p.synonyme)}">Syn.</span>`:""}
          ${p.bemerkungen?`<span class="tag bem" title="${esc(p.bemerkungen)}">Bem.</span>`:""}
        </div>
      </div>
      <div class="pvacts">
        <button class="iconbtn info" data-a="info" title="Mehr zur Pflanze (Namensherkunft, Quellen, Wikipedia)" aria-label="Mehr zur Pflanze"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".9" fill="currentColor" stroke="none"/></svg></button>
        <button class="iconbtn" data-a="up" title="nach oben" aria-label="nach oben"${idx===0?" disabled":""}><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 15l6-6 6 6"/></svg></button>
        <button class="iconbtn" data-a="down" title="nach unten" aria-label="nach unten"${idx===n-1?" disabled":""}><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></button>
        <button class="iconbtn" data-a="edit" title="Bearbeiten (wird in die Liste übernommen)" aria-label="Bearbeiten"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L18 10l-4-4L4 16zM14 6l4 4"/></svg></button>
        <button class="iconbtn del" data-a="rm" title="Aus Auswahl entfernen" aria-label="Entfernen"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>`;
  const id=p.id;
  row.querySelector('[data-a="info"]').onclick=()=>openInfo(infoCard(p));
  row.querySelector('[data-a="up"]').onclick=()=>movePreview(idx,-1);
  row.querySelector('[data-a="down"]').onclick=()=>movePreview(idx,1);
  row.querySelector('[data-a="edit"]').onclick=()=>openEdit(id);
  row.querySelector('[data-a="rm"]').onclick=()=>pvRemove(id);
  return row;
}
/* Dauerhaftes »Aktuelle Prüfung«-Panel unter der Ziehen-Leiste (im Modus »Prüfung
   erstellen«): zeigt die gezogene Auswahl nummeriert und bearbeitbar. Wird über
   syncSelUI() nach jeder Selektionsänderung aktualisiert. */
function renderCurrentSel(){
  const host=$("#currentSelList"); if(!host) return;
  const plants=selectedPlants();
  const cnt=$("#curselCount"), pts=$("#curselPts");
  if(cnt) cnt.textContent=plants.length;
  if(pts) pts.textContent=fmtPts(plants.length*ptsPer())+" P.";
  host.innerHTML="";
  if(!plants.length){ host.innerHTML='<div class="exempty">Noch nichts gezogen. Oben »Zufällig ziehen« – die gezogene Prüfung erscheint dann hier (Reihenfolge ▲▼, Bearbeiten, Entfernen).</div>'; return; }
  plants.forEach((p,idx)=> host.appendChild(pvRowEl(p,idx,plants.length)));
}

/* ---------- Pflanzen-Info-Modal (aus dem Lern-Tool portiert) ----------
   Dieselbe Info-Karte wie im Lern-Tool: botanische Namensherleitung (offline,
   kuratiert), neutrale Nachschlage-Deep-Links und – OPT-IN per Knopf – ein
   deutscher Wikipedia-Kurztext + Vorschaubild via JSONP (kein fetch/XHR, damit
   der Offline-Kern und check_offline.py unberührt bleiben). Der Prüfungsbogen
   selbst bleibt strikt offline; diese Anreicherung ist rein optional und öffnet
   höchstens einen neuen Tab bzw. lädt erst auf Knopfdruck.
   Das Modal ist im eigenen Namensraum .infoscrim/.infobox gehalten, damit die
   bestehenden .scrim/.modal-Panels (über .open sichtbar) unberührt bleiben. */
/* Prüfwerkzeug-Pflanze (lange Feldnamen) → kompakte Schlüssel der Info-Logik. */
function infoCard(p){
  if(!p) return null;
  return { g:p.gattung||"", a:p.art||"", fam:p.familie||"", de:p.deutscher_name||"",
    syn:p.synonyme||"", thema:"", key:norm((p.gattung||"")+" "+(p.art||"")) };
}

/* Gattungs-Wörterbuch vervollständigt: Ergänzungen, damit praktisch jede Art der Listen
   mindestens eine Herleitung (Gattung oder Epitheton) bekommt (~100 %). »X-Hybriden«
   und Gattungshybriden (×…) lösen über nameEtymology auf die Basisgattung auf. */
Object.assign(LAT_GEN, {
  Ficus:"lat. für Feige", Euphorbia:"nach dem Leibarzt Euphorbos (Wolfsmilch, Milchsaft)",
  Plectranthus:"griech. ‚Sporn-Blume‘ (Harfenstrauch)", Asplenium:"griech. ‚ohne Milz‘ (Milzfarn, Heilpflanze)",
  Artemisia:"nach der Göttin Artemis (Beifuß/Wermut)", Citrus:"lat. für Zitrusbaum",
  Rumex:"lat. für Ampfer", Yucca:"aus einem karibischen Pflanzennamen (Palmlilie)",
  Taraxacum:"vom arab./pers. Namen (Löwenzahn)", Ageratum:"griech. ‚nicht alternd‘ (Leberbalsam)",
  Lantana:"alter Name des Schneeballs (Wandelröschen)", Blechnum:"griech. für Farn (Rippenfarn)",
  Dryopteris:"griech. ‚Eichenfarn‘ (Wurmfarn)", Veronica:"nach der hl. Veronika (Ehrenpreis)",
  Aubrieta:"nach C. Aubriet (Blaukissen)", Amaranthus:"griech. ‚unverwelklich‘ (Fuchsschwanz)",
  Trifolium:"lat. ‚Dreiblatt‘ (Klee)", Cytisus:"griech. Name (Geißklee/Ginster)",
  Daphne:"nach der Nymphe Daphne (Seidelbast)", Nerium:"griech. Name (Oleander)",
  Buddleja:"nach dem Botaniker A. Buddle (Sommerflieder)", Caryopteris:"griech. ‚Nuss-Flügel‘ (Bartblume)",
  Cercis:"griech. ‚Weberschiffchen‘ (Judasbaum, Schoten)", Gleditsia:"nach dem Botaniker J. G. Gleditsch (Lederhülsenbaum)",
  Kolkwitzia:"nach dem Botaniker R. Kolkwitz (Kolkwitzie)", Liriodendron:"griech. ‚Lilienbaum‘ (Tulpenbaum)",
  Metasequoia:"griech. ‚ähnlich der Sequoia‘ (Urwelt-Mammutbaum)", Pseudotsuga:"griech. ‚falsche Tsuga‘ (Douglasie)",
  Rhus:"griech./lat. Name (Sumach/Essigbaum)", Sequoiadendron:"nach dem Cherokee Sequoyah + ‚Baum‘ (Mammutbaum)",
  Symphoricarpos:"griech. ‚zusammengehäufte Früchte‘ (Schneebeere)", Cephalotaxus:"griech. ‚Kopf-Eibe‘ (Kopfeibe)",
  Chamaecyparis:"griech. ‚Zwerg-Zypresse‘ (Scheinzypresse)", Thujopsis:"griech. ‚thujaähnlich‘ (Hiba-Lebensbaum)",
  Callitropsis:"griech. ‚schön gedreht‘ (Zypressenart)", Xanthocyparis:"griech. ‚gelbe Zypresse‘",
  Cryptomeria:"griech. ‚verborgene Teile‘ (Sicheltanne)", Ailanthus:"vom molukk. ‚ailanto‘ = ‚Himmelsbaum‘ (Götterbaum)",
  Albizia:"nach dem Naturforscher F. degli Albizzi (Seidenbaum)", Aralia:"aus einem frz.-kanad. Namen (Aralie)",
  Araucaria:"nach der chilen. Region Arauco (Andentanne)", Arbutus:"lat. für Erdbeerbaum",
  Callicarpa:"griech. ‚schöne Frucht‘ (Schönfrucht)", Campsis:"griech. ‚Krümmung‘ (Klettertrompete)",
  Celtis:"lat./griech. Name (Zürgelbaum)", Elaeagnus:"griech. ‚Ölweide‘",
  Genista:"lat. für Ginster", Neillia:"nach dem Gärtner P. Neill",
  Olea:"lat. für Ölbaum (Olive)", Osmanthus:"griech. ‚Duftblüte‘ (Duftblüte)",
  Pittosporum:"griech. ‚Pech-Same‘ (harzige Samen, Klebsame)", Chaenomeles:"griech. ‚klaffender Apfel‘ (Zierquitte)",
  Pyracantha:"griech. ‚Feuerdorn‘", Pterocarya:"griech. ‚Flügelnuss‘ (Flügelnuss)",
  Hebe:"nach der Göttin Hebe", Muehlenbeckia:"nach dem Arzt H. G. Mühlenbeck (Drahtstrauch)",
  Ceratostigma:"griech. ‚Horn-Narbe‘ (Bleiwurz, Hornnarbe)", Eucalyptus:"griech. ‚gut bedeckt‘ (Knospendeckel, Eukalyptus)",
  Callistemon:"griech. ‚schöne Staubfäden‘ (Zylinderputzer)", Fallopia:"nach dem Anatomen G. Falloppio (Flügelknöterich)",
  Athyrium:"griech. Name (Frauenfarn)", Polystichum:"griech. ‚vielreihig‘ (Schildfarn, Sori in Reihen)",
  Adiantum:"griech. ‚unbenetzbar‘ (Frauenhaarfarn)", Matteuccia:"nach dem Physiker C. Matteucci (Straußenfarn)",
  Onoclea:"griech. Name (Perlfarn)", Osmunda:"alter Name des Königsfarns (Herkunft unsicher)",
  Nephrolepis:"griech. ‚Nieren-Schuppe‘ (Schwertfarn)", Platycerium:"griech. ‚breites Horn‘ (Geweihfarn)",
  Acaena:"griech. ‚Dorn‘ (Stachelnüsschen)", Bidens:"lat. ‚zweizähnig‘ (Zweizahn, Früchte)",
  Calystegia:"griech. ‚Kelch-Dach‘ (Zaunwinde)", Convolvulus:"lat. ‚sich windend‘ (Winde)",
  Saxifraga:"lat. ‚Stein-brechend‘ (Steinbrech, wächst in Felsspalten)", Teucrium:"nach dem König Teukros (Gamander)",
  Leucanthemum:"griech. ‚weiße Blume‘ (Margerite)", Ligularia:"lat. ‚kleine Zunge‘ (Goldkolben, Zungenblüten)",
  Rodgersia:"nach dem Marineoffizier J. Rodgers (Schaublatt)", Bistorta:"lat. ‚zweimal gedreht‘ (Wiesenknöterich, Wurzel)",
  Lamium:"lat./griech. Name (Taubnessel)", Physalis:"griech. ‚Blase‘ (Andenbeere/Lampionblume)",
  Eranthis:"griech. ‚Frühlingsblume‘ (Winterling)", Alisma:"griech. Name (Froschlöffel)",
  Butomus:"griech. ‚Rinder-Schneide‘ (Schwanenblume, scharfe Blätter)", Schoenoplectus:"griech. ‚Binsen-Geflecht‘ (Teichsimse)",
  Ocimum:"griech. Name (Basilikum)", Phacelia:"griech. ‚Büschel‘ (Büschelblume)",
  Dryas:"nach den griech. Baumnymphen (Silberwurz)", Helenium:"nach Helena (Sonnenbraut)",
  Helianthemum:"griech. ‚Sonnenblümchen‘ (Sonnenröschen)", Heracleum:"nach Herakles (Bärenklau, kräftig)",
  Lysimachia:"nach König Lysimachos (Felberich/Gilbweiderich)", Lythrum:"griech. ‚geronnenes Blut‘ (Blutweiderich)",
  Scilla:"griech./lat. Name (Blaustern)", Verbascum:"lat. für Königskerze",
  Centaurea:"nach dem Kentauren Chiron (Flockenblume)", Cimicifuga:"lat. ‚Wanzen vertreibend‘ (Silberkerze)",
  Deschampsia:"nach L. Deschamps (Schmiele)", Eremurus:"griech. ‚Steppenschwanz‘ (Steppenkerze)",
  Menyanthes:"griech. Name (Fieberklee)", Monarda:"nach dem Arzt N. Monardes (Indianernessel)",
  Waldsteinia:"nach dem Botaniker F. v. Waldstein (Golderdbeere)", Gentiana:"nach König Gentius (Enzian)",
  Aloe:"vom arab./hebr. Namen (Aloe)", Crassula:"lat. ‚etwas dick‘ (Dickblatt)",
  Dahlia:"nach dem Botaniker A. Dahl (Dahlie/Georgine)", Hippeastrum:"griech. ‚Ritterstern‘ (Ritterstern)",
  Kalanchoe:"aus einem chines. Namen (Flammendes Käthchen)", Cynara:"griech. Name (Artischocke)",
  Aichryson:"griech. Name (verwandt mit Aeonium)", Ajania:"nach dem Ort Ajan (Ostasien)",
  Alternanthera:"lat. ‚abwechselnde Staubblätter‘ (Papageienblatt)", Delosperma:"griech. ‚sichtbarer Same‘ (Mittagsblume)",
  Echeveria:"nach dem Zeichner A. Echeverría (Echeverie)", Raoulia:"nach dem Arzt É. Raoul (Scheinpolster)",
  Perovskia:"nach dem General W. Perowski (Blauraute)", Geum:"lat. Name (Nelkenwurz)",
  Erigeron:"griech. ‚früh-greis‘ (Berufkraut, frühe weißhaarige Früchte)", Gaura:"griech. ‚prächtig‘ (Prachtkerze)",
  Heliopsis:"griech. ‚sonnenähnlich‘ (Sonnenauge)", Nymphaea:"griech. ‚Nymphe‘ (Seerose)",
  Pennisetum:"lat. ‚Feder-Borste‘ (Lampenputzergras)", Calamagrostis:"griech. ‚Rohrgras‘",
  Echinochloa:"griech. ‚Igel-Gras‘ (Hühnerhirse)", Leymus:"Anagramm von Elymus (Strandroggen)",
  Alopecurus:"griech. ‚Fuchsschwanz‘ (Fuchsschwanzgras)", Panicum:"lat. für Hirse (Rispenhirse)",
  Secale:"lat. für Roggen", Zea:"griech. Name eines Getreides (Mais)",
  Cyperus:"griech. Name (Zypergras)", Luzula:"alter Name (Hainsimse)",
  Gladiolus:"lat. ‚kleines Schwert‘ (Siegwurz, schwertförmige Blätter)", Leucojum:"griech. ‚weißes Veilchen‘ (Knotenblume)",
  Alstroemeria:"nach dem Naturforscher C. Alströmer (Inkalilie)", Camassia:"aus einem indian. Namen (Prärielilie)",
  Anthericum:"griech. Name (Graslilie)", Ornithogalum:"griech. ‚Vogelmilch‘ (Milchstern)",
  Freesia:"nach dem Arzt F. Freese (Freesie)", Acorus:"griech. Name (Kalmus)",
  Agapanthus:"griech. ‚Liebesblume‘ (Schmucklilie)", Citrullus:"lat. Verkleinerung von citrus (Wassermelone)",
  Rheum:"griech. Name (Rhabarber)", Valerianella:"lat. ‚kleiner Baldrian‘ (Feldsalat)",
  Origanum:"griech. ‚Berg-Zierde‘ (Majoran/Oregano)", Plantago:"lat. ‚Fußsohle‘ (Wegerich, breite Blätter)",
  Capsella:"lat. ‚Täschchen‘ (Hirtentäschel, Früchte)", Actinidia:"griech. ‚Strahl‘ (Kiwi, strahlige Griffel)",
  Punica:"lat. ‚punisch‘ (Granatapfel, ‚aus Karthago‘)", Diospyros:"griech. ‚Götterfrucht‘ (Dattelpflaume)",
  Oxalis:"griech. ‚sauer‘ (Sauerklee)", Capsicum:"griech. ‚beißen‘ (Paprika/Chili, scharf)",
  Armoracia:"lat. Name (Meerrettich)", Cyphomandra:"griech. ‚gewölbte Staubbeutel‘ (Baumtomate)",
  Glycine:"griech. ‚süß‘ (Sojabohne)", Lens:"lat. für Linse",
  Claytonia:"nach dem Botaniker J. Clayton (Postelein)", Tetragonia:"griech. ‚viereckig‘ (Neuseeländer Spinat, Früchte)",
  Vicia:"lat. für Wicke", Angelica:"lat. ‚engelhaft‘ (Engelwurz, Heilkraft)",
  Carum:"griech./lat. Name (Kümmel)", Pimpinella:"mittellat. Name (Bibernelle/Anis)",
  Senecio:"lat. ‚Greis‘ (Greiskraut, weiße Haarkrone)", Onobrychis:"griech. ‚Esels-Futter‘ (Esparsette)",
  Asimina:"aus einem indian. Namen (Papau/Indianerbanane)", Musa:"vom arab. ‚mauz‘ (Banane)",
  Tussilago:"lat. ‚Husten vertreiben‘", Urtica:"lat. ‚brennen‘ (Brennnessel)",
  Mandevilla:"nach dem Diplomaten H. Mandeville (Dipladenia)", Petunie:"vom Tupí-Wort für Tabak (Petunie)",
  Cetraria:"lat. ‚cetra‘ = Lederschild (Isländisch Moos, Flechte)", Sphagnum:"griech. Name (Torf-/Sumpfmoos)",
  "×Fatshedera":"Gattungshybride aus Fatsia × Hedera (Efeuaralie)", "×Hesperotropsis":"Gattungshybride (Zypressen-Kreuzung)",
  Acanthus:"griech. ‚Dorn‘ (Bärenklau/Akanthus)", Agastache:"griech. ‚viele Ähren‘ (Duftnessel)",
  Anaphalis:"griech. Name (Perlkörbchen)", Arabis:"‚aus Arabien‘ (Gänsekresse)",
  Aruncus:"griech. ‚Ziegenbart‘ (Wald-Geißbart)", Astilboides:"griech. ‚astilbeähnlich‘ (Schildblatt)",
  Calamintha:"griech. ‚schöne Minze‘ (Bergminze)", Chelone:"griech. ‚Schildkröte‘ (Schildblume, Blütenform)",
  Dicentra:"griech. ‚zweispornig‘ (Herzblume/Tränendes Herz)", Echinops:"griech. ‚igelähnlich‘ (Kugeldistel)",
  Inula:"lat. Name (Alant)", Knautia:"nach dem Arzt C. Knaut (Witwenblume)",
  Linum:"lat. für Lein/Flachs", Lithospermum:"griech. ‚Steinsame‘ (Steinsame, harte Nüsschen)",
  Malva:"lat. für Malve", Phlomis:"griech. Name (Brandkraut)",
  Saponaria:"lat. ‚Seife‘ (Seifenkraut, schäumt)", Scutellaria:"lat. ‚kleine Schale‘ (Helmkraut, Kelchform)",
  Silene:"nach dem Waldgott Silenus (Leimkraut)", Stratiotes:"griech. ‚Soldat‘ (Krebsschere, schwertförmig)",
  Nigella:"lat. ‚schwärzlich‘ (Jungfer im Grünen, schwarze Samen)", Cosmos:"griech. ‚Schmuck, Ordnung‘ (Schmuckkörbchen)",
  Cleome:"alter Pflanzenname (Spinnenblume)", Cuphea:"griech. ‚gekrümmt‘ (Köcherblümchen, Frucht)",
  Limonium:"griech. ‚Wiese‘ (Strandflieder)", Erysimum:"griech. Name (Schöterich/Goldlack)",
  Glechoma:"griech. Name (Gundermann)", Helichrysum:"griech. ‚Gold-Sonne‘ (Strohblume)",
  Nemesia:"altgriech. Pflanzenname (Elfenspiegel)", Diascia:"griech. ‚zwei Säckchen‘ (Doppelsporn)",
  Calceolaria:"lat. ‚Pantöffelchen‘ (Pantoffelblume)", Scaevola:"lat. ‚linkshändig‘ (Fächerblume, einseitige Blüte)",
  Portulaca:"lat. Name (Portulak)", Ipomoea:"griech. ‚wurmähnlich‘ (Prunkwinde, windender Stängel)",
  Torenia:"nach dem Pfarrer O. Torén (Wishbone-Blume)", Gerbera:"nach dem Botaniker T. Gerber (Gerbera)",
  Osteospermum:"griech. ‚Knochen-Same‘ (Kapkörbchen, harte Samen)", Argyranthemum:"griech. ‚Silberblume‘ (Strauchmargerite)",
  Brachyscome:"griech. ‚kurzhaarig‘ (Blaues Gänseblümchen)", Gazania:"nach dem Gelehrten T. Gaza (Mittagsgold)",
  Santolina:"lat. ‚heiliger Flachs‘ (Heiligenkraut)", Leucophyta:"griech. ‚weiße Pflanze‘ (Silberdraht)",
  Calocephalus:"griech. ‚schöner Kopf‘ (Stacheldraht­strauch)", Cotula:"griech. ‚Becherchen‘ (Fiederpolster)",
  Azorella:"Verkleinerung (Andenpolster)", Ambrosia:"griech. ‚Götterspeise‘ (Traubenkraut/Ragweed)",
  Anthurium:"griech. ‚Blüten-Schwanz‘ (Flamingoblume)", Asparagus:"griech./lat. Name (Zierspargel)",
  Philodendron:"griech. ‚Baum-liebend‘ (Kletterpflanze)", Schefflera:"nach dem Botaniker J. C. Scheffler (Strahlenaralie)",
  Chlorophytum:"griech. ‚Grünpflanze‘ (Grünlilie)", Codiaeum:"molukk. Name (Kroton)",
  Guzmania:"nach dem Apotheker A. Guzmán (Guzmanie)", Nicotiana:"nach J. Nicot (Tabak)",
  Phalaenopsis:"griech. ‚falterähnlich‘ (Schmetterlingsorchidee)", Saintpaulia:"nach dem Sammler W. v. Saint Paul (Usambaraveilchen)",
  Spathiphyllum:"griech. ‚Spatha-Blatt‘ (Einblatt)", Sansevieria:"nach dem Fürsten v. Sanseverino (Bogenhanf)",
  Abutilon:"vom arab. Namen (Schönmalve)", Aechmea:"griech. ‚Speerspitze‘ (Lanzenrosette)",
  Aglaonema:"griech. ‚glänzender Faden‘ (Kolbenfaden)", Aphelandra:"griech. ‚einfache Staubblätter‘",
  Beaucarnea:"nach J. Beaucarne (Elefantenfuß)", Calathea:"griech. ‚Korb‘ (Korbmarante)",
  Canna:"griech./lat. ‚Rohr‘ (Blumenrohr)", Cattleya:"nach dem Gärtner W. Cattley (Cattleye)",
  Clivia:"nach Lady Charlotte Clive (Klivie)", Cycas:"griech. Name (Palmfarn)",
  Cymbidium:"griech. ‚Kahn‘ (Kahnorchidee)", Dieffenbachia:"nach dem Gärtner J. Dieffenbach",
  Dracaena:"griech. ‚Drachin‘ (Drachenbaum)", Echinocactus:"griech. ‚Igel-Kaktus‘ (Goldkugelkaktus)",
  Exacum:"lat. Name (Blaues Lieschen)", Hoya:"nach dem Gärtner T. Hoy (Wachsblume)",
  Maranta:"nach dem Arzt B. Maranti (Pfeilwurz)", Medinilla:"nach dem Gouverneur J. de Medinilla",
  Paphiopedilum:"griech. ‚Venus-Schuh‘ (Frauenschuh-Orchidee)", Peperomia:"griech. ‚pfefferähnlich‘ (Zwergpfeffer)",
  Phoenix:"griech. Name (Dattelpalme)", Pilea:"lat. ‚Filzkappe‘ (Kanonierblume)",
  Plumbago:"lat. ‚Blei‘ (Bleiwurz)", Rhipsalidopsis:"griech. ‚rhipsalisähnlich‘ (Osterkaktus)",
  Schlumbergera:"nach dem Sammler F. Schlumberger (Weihnachtskaktus)", Soleirolia:"nach dem Offizier J. Soleirol (Bubikopf)",
  Strelitzia:"nach Königin Charlotte v. Mecklenburg-Strelitz (Paradiesvogelblume)", Streptocarpus:"griech. ‚gedrehte Frucht‘ (Drehfrucht)",
  Syngonium:"griech. ‚zusammen-Frucht‘ (Purpurtute)", Tillandsia:"nach dem Botaniker E. Tillandz",
  Tradescantia:"nach dem Gärtner J. Tradescant (Dreimasterblume)", Vriesea:"nach dem Botaniker W. de Vriese (Vriesie)",
  Zamioculcas:"aus Zamia + arab. ‚culcas‘ (Glücksfeder)", Zantedeschia:"nach dem Botaniker G. Zantedeschi (Calla)",
  Calibrachoa:"nach dem Botaniker A. de Cal y Bracho (Zauberglöckchen)", Coleus:"griech. ‚Scheide‘ (Buntnessel; heute Plectranthus)",
  Chimonanthus:"griech. ‚Winterblüte‘ (Winterblüte)",
});

/* »Alle Namensbestandteile erklären« – Wörterbuch vervollständigt: echte Übersetzungen
   (Epitheta), Kompositions-Bausteine und die restlichen Gattungen. Struktur-Fallbacks in
   latGloss (Personen-Widmung/Herkunft/Ähnlichkeit) fangen den Rest ehrlich ab. */
Object.assign(LAT_EPI, {
  pileata:"mützenförmig", dumosus:"buschig (Kissen-Aster)",
  fulgida:"glänzend", fulgens:"glänzend rot",
  giganteum:"riesig (Mammutbaum)", giganteus:"riesig",
  gigantea:"riesig", corymbosum:"doldentraubig (Kulturheidelbeere)",
  corymbosus:"doldentraubig", micrantha:"kleinblütig",
  micranthus:"kleinblütig", comosum:"schopftragend",
  comosa:"schopftragend", frutescens:"strauchig werdend",
  cucullata:"kapuzenförmig", cucullatum:"kapuzenförmig",
  acre:"scharf (brennend)", acris:"scharf",
  umbrosa:"schattenliebend", umbrosum:"schattenliebend",
  umbellatus:"doldig", umbellatum:"doldig",
  salicifolius:"weidenblättrig", salicifolia:"weidenblättrig",
  lanceolata:"lanzettlich (Blatt)", lanceolatum:"lanzettlich",
  lanceolatus:"lanzettlich", magnifica:"prächtig",
  magnificum:"prächtig", deltoides:"dreieckig",
  deltoideum:"dreieckig", hyemalis:"winterblühend (Winterling)",
  hiemalis:"winterblühend", lactiflora:"milchweiß blühend",
  lactiflorum:"milchweiß blühend", arguta:"scharf gesägt",
  argutus:"scharf gesägt", filamentosa:"fädig (Yucca)",
  splendens:"prächtig glänzend", procera:"hochgewachsen (Edel-Tanne)",
  procerus:"hochgewachsen", glutinosa:"klebrig (Schwarz-Erle)",
  glutinosus:"klebrig", altissima:"sehr hoch",
  altissimum:"sehr hoch", persicifolia:"pfirsichblättrig",
  persicifolius:"pfirsichblättrig", decapetalus:"zehnblättrig (Blüte)",
  superbum:"prächtig", superba:"prächtig",
  superbus:"prächtig", punctata:"punktiert",
  punctatum:"punktiert", salicaria:"weidenartig",
  denticulata:"kleingezähnt", denticulatum:"kleingezähnt",
  flavescens:"gelblich", lanatus:"wollig behaart",
  lanata:"wollig", reticulata:"netznervig",
  reticulatum:"netznervig", dulcis:"süß (Süßmandel)",
  dulce:"süß", triloba:"dreilappig (Mandelbäumchen)",
  trilobum:"dreilappig", trifoliata:"dreiblättrig",
  trifoliatum:"dreiblättrig", affinis:"verwandt, ähnlich",
  affine:"verwandt", glomerata:"geknäuelt (Blüten)",
  glomeratum:"geknäuelt", dealbata:"weiß bestäubt",
  dealbatum:"weiß bestäubt", ramosa:"ästig, verzweigt",
  ramosus:"verzweigt", cespitosa:"horstbildend",
  cespitosum:"horstbildend", plumarius:"gefranst (Feder-Nelke)",
  robustus:"kräftig", robusta:"kräftig",
  sylvaticum:"Wald-", regalis:"königlich",
  regale:"königlich (Königs-Lilie)", floriferum:"blütentragend",
  floriferus:"blütentragend", elatum:"hochgewachsen",
  elata:"hochgewachsen", elatus:"hochgewachsen",
  densiflorus:"dichtblütig", densiflora:"dichtblütig",
  variegatum:"buntlaubig", ovata:"eiförmig (Blatt)",
  ovatum:"eiförmig", ovatus:"eiförmig",
  elastica:"elastisch (Kautschuk-)", concolor:"einfarbig (Kolorado-Tanne)",
  aspera:"rau(haarig)", asperum:"rau",
  asper:"rau", incisa:"eingeschnitten (Fuji-Kirsche)",
  incisum:"eingeschnitten", laxa:"locker (Blütenstand)",
  laxum:"locker", laxus:"locker",
  gramineus:"grasartig", gramineum:"grasartig",
  acutifolia:"spitzblättrig", acutifolius:"spitzblättrig",
  buxifolia:"buchsblättrig", buxifolium:"buchsblättrig",
  octopetala:"achtblättrig (Silberwurz)", repanda:"geschweift (Blattrand)",
  repandens:"geschweift", axillaris:"achselständig (Blüten)",
  fallax:"täuschend (ähnlich einer anderen Art)", sericea:"seidig behaart",
  sericeum:"seidig", purpurascens:"purpurn überlaufen",
  suffruticosa:"halbstrauchig", suffruticosus:"halbstrauchig",
  bifolia:"zweiblättrig", bifolium:"zweiblättrig",
  fistulosum:"röhrig (Winterzwiebel)", fistulosa:"röhrig",
  perfoliata:"durchwachsen (Blatt umfasst Stängel)", perfoliatum:"durchwachsen",
  acuminata:"lang zugespitzt", acuminatum:"zugespitzt",
  acuminatus:"zugespitzt", corniculata:"gehörnt",
  corniculatum:"gehörnt", venustum:"anmutig",
  venusta:"anmutig", triplinervis:"dreinervig (Blatt)",
  procurrens:"vorlaufend (Ausläufer)", acutiflora:"spitzblütig",
  obliqua:"schief (Blattgrund)", obliquum:"schief",
  amplexicaulis:"stängelumfassend (Blatt)", eximia:"ausgezeichnet, hervorragend",
  fulva:"braungelb, rostgelb", fulvum:"braungelb",
  nivea:"schneeweiß", niveum:"schneeweiß",
  niveus:"schneeweiß", alcea:"malvenartig",
  aculeatum:"stachelig (Schildfarn)", aculeata:"stachelig",
  sexangulare:"sechskantig", fasciata:"gebändert (Aechmea)",
  fasciatum:"gebändert", caudatus:"geschwänzt (langes Anhängsel)",
  caudata:"geschwänzt", multifida:"vielspaltig",
  multifidum:"vielspaltig", cristata:"kammförmig, gekräuselt",
  cristatum:"kammförmig", miniata:"zinnoberrot",
  miniatum:"zinnoberrot", bipinnatus:"doppelt gefiedert",
  bipinnata:"doppelt gefiedert", revoluta:"zurückgerollt (Blattrand)",
  revolutum:"zurückgerollt", globulus:"kugelig (Frucht)",
  lyrata:"leierförmig (Blatt)", lyratum:"leierförmig",
  maculatum:"gefleckt (Taubnessel)", maculata:"gefleckt",
  sinuatum:"buchtig (Blattrand)", sinuata:"buchtig",
  virgatum:"rutenförmig", virgata:"rutenförmig",
  nudicaule:"nacktstängelig", caperata:"runzelig (Blatt)",
  erubescens:"errötend, rötlich", auriculata:"geöhrt",
  auriculatum:"geöhrt", roseum:"rosa",
  tricolor:"dreifarbig", bella:"schön",
  bellum:"schön", tetraphylla:"vierblättrig",
  tetraphyllum:"vierblättrig", thyrsoides:"thyrsusförmig (Blütenstand)",
  cyanea:"stahlblau", cyaneus:"blau",
  farinacea:"mehlig bestäubt", farinaceum:"mehlig",
  saligna:"weidenartig", salignus:"weidenartig",
  elegantissima:"sehr elegant", setaceus:"borstig",
  setiferum:"borstentragend (Schildfarn)", flabelliformis:"fächerförmig",
  hyssopifolia:"ysopblättrig", alternifolius:"wechselblättrig",
  alternifolia:"wechselblättrig", citrinus:"zitronengelb",
  citrina:"zitronengelb", isophylla:"gleichblättrig",
  hederacea:"efeuartig", hederaceum:"efeuartig",
  hederifolium:"efeublättrig (Alpenveilchen)", petiolaris:"langstielig",
  petiolare:"langstielig", scoparius:"besenartig (rutig)",
  scoparium:"besenartig", tristis:"trüb, düster (Farbe)",
  conica:"kegelförmig", conicum:"kegelförmig",
  flavum:"gelb", squarrosa:"sparrig (abstehend)",
  squarrosum:"sparrig", byzantina:"byzantinisch (kleinasiatisch)",
  urens:"brennend (Brennhaare)", rugosus:"runzelig",
  suendermannii:"nach dem Gärtner F. Sündermann", triacanthos:"dreidornig (Lederhülsenbaum)",
  siliquastrum:"schotentragend (Judasbaum)", mezereum:"vom pers. Namen (Seidelbast)",
  amabilis:"lieblich, anmutig", amabile:"lieblich",
  tulipifera:"tulpentragend (Tulpenbaum)", ligustrina:"ligusterartig",
  anomala:"abweichend, ungewöhnlich", anomalum:"abweichend",
  vernum:"Frühlings-", brizoides:"zittergrasähnlich",
  botryoides:"traubig (Trauben-Hyazinthe)", echiniformis:"igelförmig",
  chamaecyparissus:"zypressenähnlich niedrig (Heiligenkraut)", decumbens:"niederliegend, aufsteigend",
  scutellarioides:"helmkrautähnlich", alopecuroides:"fuchsschwanzähnlich",
  helianthoides:"sonnenblumenähnlich", plumbaginoides:"bleiwurzähnlich",
  ericoides:"heideähnlich (Myrten-Aster)", aizoides:"hauswurzähnlich",
  fuchsioides:"fuchsienähnlich", geoides:"nelkenwurzähnlich",
  tetragonioides:"neuseeländerspinatähnlich", amygdaloides:"mandelähnlich",
  epithymoides:"thymianähnlich", ocymoides:"basilikumähnlich",
  aloides:"aloeähnlich", abrotanoides:"eberrautenähnlich",
  tanacetifolia:"rainfarnblättrig", ferulifolia:"ferula-/fenchelblättrig",
  oleiformis:"ölbaumähnlich", fraxinifolia:"eschenblättrig",
  aesculifolia:"rosskastanienblättrig", artemisiifolia:"beifußblättrig",
  iberidifolia:"schleifenblumenblättrig", cochleariifolia:"löffelkrautblättrig",
  ficifolia:"feigenblättrig", pyrifolia:"birnenblättrig",
  trifasciata:"dreifach gebändert (Bogenhanf)", podophylla:"schildblättrig",
  "penna-marina":"‚Meeresfeder‘ (gefiederter Farn)", "filix-mas":"‚männlicher Farn‘ (Wurmfarn)",
  "filix-femina":"‚weiblicher Farn‘ (Frauenfarn)", scolopendrium:"‚Hundertfüßer‘ (Hirschzunge, Sori-Reihen)",
  spicant:"kammartig gefiedert (Rippenfarn)", trichomanes:"griech. Farnname (Streifenfarn)",
  struthiopteris:"‚Straußenfeder-Farn‘ (Straußenfarn)", sensibilis:"empfindlich (Perlfarn)",
  nidus:"Nest (Nestfarn, Blattrosette)", bulbiferum:"brutknospentragend",
  atrorubens:"dunkelrot", atropunicea:"dunkelpurpurn",
  brunnea:"braun", brunneus:"braun",
  incarnatum:"fleischrot", semperflorens:"immerblühend",
  pauciflora:"wenigblütig", pauciflorum:"wenigblütig",
  uniflora:"einblütig", biflorus:"zweiblütig",
  australis:"südlich", australe:"südlich",
  hibernica:"irisch", hollandica:"holländisch",
  nootkatensis:"aus Nootka (Nordwestamerika)", colchica:"aus Kolchis (Schwarzmeer)",
  colchicum:"aus Kolchis", pacifica:"pazifisch",
  islandica:"isländisch", danica:"dänisch",
  neapolitanum:"aus Neapel (Blattpetersilie)", alexandrinum:"aus Alexandria",
  carpatica:"aus den Karpaten", sabauda:"savoyisch (Wirsing)",
  gratianopolitanus:"aus Grenoble (Pfingst-Nelke)", bannaticus:"aus dem Banat",
  hungaricus:"ungarisch", canariensis:"von den Kanaren",
  azoricum:"von den Azoren", macedonica:"mazedonisch",
  hupehensis:"aus Hupeh (China)", yunnanensis:"aus Yunnan (China)",
  pekinensis:"aus Peking", africanus:"afrikanisch",
  africana:"afrikanisch", aethiopica:"‚aus Äthiopien/Afrika‘",
  "novi-belgii":"aus dem Raum New York (Aster)", "novae-angliae":"aus Neuengland (Aster)",
  liwanensis:"aus dem Libanon", hachijoensis:"von der Insel Hachijō (Japan)",
  richmondensis:"aus Richmond", europea:"europäisch",
  siberica:"aus Sibirien", scopulorum:"von Felsklippen",
  lacustris:"Seen-, im See", lucustris:"See-",
  sepium:"an Hecken/Zäunen", rusticana:"ländlich (Meerrettich)",
  umbraticola:"an schattigen Orten", vesuv:"nach dem Vesuv (Sortenname)",
  gemmifera:"knospentragend (Rosenkohl)", gongylodes:"knollig (Kohlrabi)",
  botrytis:"traubig, in Röschen (Blumenkohl)", sabellica:"aus Sabina (Grünkohl)",
  rapaceum:"rübig (Knollensellerie)", rapifera:"rüben­tragend",
  napobrassica:"Kohlrübe", carota:"Möhre (griech. Name)",
  melo:"Melone", pepo:"Kürbis (griech. ‚reif‘)",
  lycopersicum:"‚Wolfspfirsich‘ (Tomate)", cerasiforme:"kirschförmig (Kirschtomate)",
  melongena:"Aubergine (vom ital. Namen)", faba:"Bohne (Ackerbohne)",
  culinaris:"Küchen- (Linse)", culta:"kultiviert",
  ananassa:"ananasartig (Erdbeere, Duft)", vesca:"schmackhaft, klein (Wald-Erdbeere)",
  nucipersica:"Nektarine (‚Nuss-Pfirsich‘)", mahaleb:"vom arab. Namen (Weichsel-Kirsche)",
  insititia:"veredelt (Kriechen-Pflaume)", padus:"griech. Name (Traubenkirsche)",
  amygdalus:"Mandel", idaeus:"vom Berg Ida (Himbeere)",
  "uva-crispa":"‚krause Traube‘ (Stachelbeere)", "vitis-idaea":"‚Ida-Rebe‘ (Preiselbeere)",
  macrocarpon:"großfrüchtig (Cranberry)", myrtillus:"kleine Myrte (Heidelbeere)",
  carica:"aus Karien (Feige)", limon:"Zitrone",
  aurantium:"Orange (‚goldgelb‘)", kaki:"vom japan. Namen (Kaki)",
  betacea:"beteartig (Baumtomate)", lotus:"Lotus (griech./ägypt. Name)",
  granatum:"‚kernreich‘ (Granatapfel)", ficus:"Feige",
  rhabarbarum:"‚fremder Rha‘ (Rhabarber)", rhaponticum:"pontischer Rhabarber",
  cardunculus:"kleine Distel (Artischocke/Cardy)", scolymus:"griech. Distelname (Artischocke)",
  locusta:"Feldsalat (‚Heuschrecke‘?)", basilicum:"‚königlich‘ (Basilikum)",
  majorana:"Majoran (vom arab. Namen)", dracunculus:"‚Drachen-‘ (Estragon)",
  absinthium:"griech. Name (Wermut)", abrotanum:"griech. Name (Eberraute)",
  archangelica:"‚Erzengel-‘ (Engelwurz)", carvi:"Kümmel (vom arab. Namen)",
  anisum:"Anis (griech. Name)", recutita:"‚beschnitten‘ (Echte Kamille)",
  rosmarinus:"‚Meertau‘ (Rosmarin)", serpyllum:"kriechend (Sand-Thymian)",
  ursinum:"‚der Bären‘ (Bärlauch)", ampeloprasum:"‚Rebenlauch‘ (Porree-Gruppe)",
  acetosa:"sauer (Sauerampfer)", acetosella:"kleiner Sauerampfer",
  arachnoideum:"spinnwebig (Hauswurz)", chamaedrys:"‚Zwerg-Eiche‘ (Ehrenpreis)",
  teucrium:"gamanderähnlich", napellus:"‚kleine Rübe‘ (Eisenhut, Knolle)",
  cheiri:"vom arab. Namen (Goldlack)", pseudacorus:"‚falscher Kalmus‘ (Sumpf-Schwertlilie)",
  meleagris:"perlhuhnartig gescheckt (Schachblume)", martagon:"‚Türkenbund‘ (Türkenbund-Lilie)",
  quamash:"aus einem indian. Namen (Prärielilie)", hyacinthoides:"hyazinthenähnlich",
  elwesii:"nach dem Sammler H. J. Elwes", eranthis:"Frühlingsblume",
  denudata:"nackt, kahl", liliiflora:"lilienblütig",
  soulangeana:"nach dem Züchter Soulange-Bodin", kobus:"vom japan. Namen (Kobushi-Magnolie)",
  aria:"griech. Name (Mehlbeere)", torminalis:"‚gegen Bauchweh‘ (Elsbeere)",
  coggygria:"griech. Name (Perückenstrauch)", tinus:"lat. Name (Lorbeer-Schneeball)",
  lantana:"alter Name (Wolliger Schneeball)", rhytidophyllum:"runzelblättrig (Runzelblatt-Schneeball)",
  carlesii:"nach dem Sammler W. R. Carles", chenaultii:"nach der Baumschule Chenault",
  buddleja:"nach A. Buddle", omorika:"vom serb. Namen (Serbische Fichte)",
  koraiensis:"aus Korea", kousa:"vom japan. Namen (Japan. Blüten-Hartriegel)",
  pisifera:"erbsentragend (Sawara-Scheinzypresse)", leylandii:"nach dem Züchter C. Leyland",
  pfitzeriana:"nach der Baumschule Pfitzer", sabina:"vom lat. Namen (Sadebaum)",
  franchetii:"nach dem Botaniker A. Franchet", divaricatus:"sparrig",
  lacteus:"milchweiß (Blüten)", microphyllus:"kleinblättrig",
  simonsii:"nach dem Sammler Simons", integerrimus:"ganzrandig",
  indicum:"aus Indien", simsii:"nach dem Botaniker J. Sims (Azalee)",
  yakushimanum:"von der Insel Yakushima", catawbiense:"vom Catawba-Fluss (Rhododendron)",
  ponticum:"aus Pontus (Schwarzmeer)", impeditum:"‚verwickelt‘ (dichtbuschig)",
  williamsianum:"nach J. C. Williams", peduncularis:"langstielig",
  longifolia:"langblättrig", latifolia:"breitblättrig",
  gentianoides:"enzianähnlich", pectinata:"kammförmig",
  faassenii:"nach der Baumschule Faassen", subsessilis:"fast sitzend",
  cordifolia:"herzblättrig", macrophylla:"großblättrig",
  sieboldiana:"nach P. F. von Siebold", plantaginea:"wegerichblättrig (Funkie)",
  ventricosa:"bauchig (Blüte)", undulata:"gewellt (Blattrand)",
  tardiana:"spätblühend", lancifolia:"lanzettblättrig",
  galeobdolon:"‚Wiesel-Gestank‘ (Goldnessel)", orvala:"vom ital. Namen (Riesen-Taubnessel)",
  cardinalis:"scharlachrot (Kardinals-Lobelie)", siphilitica:"‚gegen Syphilis‘ (Blaue Lobelie, Heilpflanze)",
  cordifolius:"herzblättrig", linosyris:"‚Lein-Färberröte‘ (Goldhaar-Aster)",
  tongolensis:"aus Tongolo (China)", sieboldii:"nach dem Arzt P. F. von Siebold",
  menziesii:"nach dem Arzt A. Menzies", forrestii:"nach dem Sammler G. Forrest",
  veitchii:"nach Veitch", brownii:"nach dem Botaniker R. Brown",
  jamesonii:"nach R. Jameson", drummondii:"nach dem Sammler T. Drummond",
  przewalskii:"nach dem Forscher N. Przewalski", gesneriana:"nach dem Gelehrten C. Gessner (Tulpe)",
  wallichiana:"nach dem Botaniker N. Wallich", mariesii:"nach dem Sammler C. Maries",
  christophii:"nach dem Sammler? (Zier-Lauch)", burkwoodii:"nach den Züchtern Burkwood",
  andersonii:"nach einem Sammler Anderson", griffithii:"nach dem Botaniker W. Griffith",
  tommasinianus:"nach M. Tommasini (Krokus)", greigii:"nach dem Förderer S. Greig",
  kaufmanniana:"nach dem Förderer v. Kaufmann (Tulpe)", schmidtiana:"nach dem Gärtner J. Schmidt",
  poscharskyana:"nach dem Gärtner G. Poscharsky", portenschlagiana:"nach F. v. Portenschlag (Glockenblume)",
  wittrockiana:"nach dem Botaniker V. Wittrock (Garten-Stiefmütterchen)", mantegazzianum:"nach dem Forscher P. Mantegazza (Riesen-Bärenklau)",
  houstonianum:"nach dem Botaniker W. Houstoun", gunnii:"nach dem Sammler R. Gunn (Eukalyptus)",
  blossfeldiana:"nach dem Sammler R. Blossfeld (Flammendes Käthchen)", sanderiana:"nach der Gärtnerei Sander",
  sanderi:"nach der Gärtnerei Sander", sanderae:"nach der Gärtnerei Sander",
  makoyana:"nach Gärtnerei Makoy", cadierei:"nach dem Missionar Cadière (Kanonierblume)",
  scherzerianum:"nach dem Diplomaten K. v. Scherzer (Flamingoblume)", wallisii:"nach dem Sammler G. Wallis (Einblatt)",
  milii:"nach Baron Milius (Christusdorn)", martinii:"nach einem Sammler Martin",
  grusonii:"nach dem Industriellen H. Gruson (Goldkugelkaktus)", buckleyi:"nach dem Sammler Buckley",
  gaertneri:"nach dem Botaniker J. Gaertner (Osterkaktus)", fournieri:"nach dem Botaniker E. Fournier (Torenie)",
  soleirolii:"nach dem Sammler J. Soleirol (Bubikopf)", reginae:"‚der Königin‘ (Paradiesvogelblume)",
  seguine:"aus einem karib. Namen (Dieffenbachie)", andraeanum:"nach dem Botaniker É. André (Flamingoblume)",
  degronianum:"nach einem Sammler Degron", pruhoniciana:"nach dem Park Průhonice",
  vossii:"nach dem Gärtner A. Voss", purpusii:"nach dem Sammler C. Purpus",
  wiltonii:"nach dem Sammler Wilton", heckrottii:"nach einem Gärtner Heckrott",
  watereri:"nach der Baumschule Waterer", clandonensis:"aus dem Garten Clandon",
  hillieri:"nach der Baumschule Hillier", sargentiana:"nach C. Sargent",
  giraldii:"nach dem Missionar G. Giraldi", dielsianus:"nach dem Botaniker L. Diels",
  aubertii:"nach dem Missionar G. Aubert", heldreichii:"nach dem Botaniker T. Heldreich",
  tagliabueana:"nach der Baumschule Tagliabue", carmichaelii:"nach dem Sammler D. Carmichael",
  ecklonis:"nach dem Sammler C. Ecklon (Kapkörbchen)", gautieri:"nach einem Sammler Gautier",
  sullivantii:"nach dem Botaniker W. Sullivant (Sonnenhut)", russeliana:"nach dem Förderer Herzog v. Bedford (Russell)",
  endressii:"nach dem Sammler P. Endress (Storchschnabel)", cantabrigiense:"aus Cambridge",
  himalayense:"aus dem Himalaya", nodosum:"knotig",
  forsteri:"nach dem Naturforscher G. Forster", buchananii:"nach dem Botaniker J. Buchanan",
  morrowii:"nach dem Arzt J. Morrow (Japan-Segge)", oshimensis:"von der Insel Ōshima (Segge)",
  muskingumensis:"vom Muskingum-Fluss (Palmwedel-Segge)", flagellifera:"peitschentragend",
  atkinsiana:"nach einem Züchter Atkins", "rosa-sinensis":"‚chinesische Rose‘ (Roseneibisch)",
  ionantha:"veilchenblütig (Tillandsie/Usambara-V.)", surfinia:"Handelsname (Petunie)",
  arboricola:"an Bäumen wachsend (Kletter-Schefflera)", zamiifolia:"zamienblättrig (Glücksfeder)",
  elephantipes:"‚Elefantenfuß‘ (Yucca)", gloriosa:"prachtvoll (Yucca)",
  flaccida:"schlaff (Yucca)", bifurcatum:"zweigabelig (Geweihfarn)",
  raddianum:"nach dem Botaniker G. Raddi (Frauenhaarfarn)", exaltata:"hochwachsend (Schwertfarn)",
  lingulata:"zungenförmig (Guzmanie)", zebrina:"gestreift (Zebra-Ampelkraut)",
  fluminensis:"‚vom Fluss‘ (aus Rio, Dreimasterblume)", leuconeura:"weißnervig (Korbmarante)",
  andreanum:"nach É. André", warscewiczii:"nach dem Sammler Warscewicz",
  pumilio:"zwergig (Berg-Kiefer)", balsamea:"balsamduftend (Balsam-Tanne)",
  grandis:"groß (Küsten-Tanne)", cephalonica:"von Kefalonia (Griech. Tanne)",
  pinsapo:"vom span. Namen (Spanische Tanne)", deodara:"‚Baum der Götter‘ (Himalaya-Zeder)",
  libani:"aus dem Libanon (Zeder)", glyptostroboides:"glyptostrobus-ähnlich (Urwelt-Mammutbaum)",
  distichum:"zweizeilig (Sumpfzypresse)", pensylvanica:"aus Pennsylvania",
  dolabrata:"beilförmig (Hiba-Lebensbaum)", cuspidata:"stachelspitzig (Japan-Eibe)",
  harringtonia:"nach dem Earl of Harrington (Kopfeibe)", buergerianum:"nach dem Sammler H. Bürger (Dreispitz-Ahorn)",
  ginnala:"vom Amur-Namen (Feuer-Ahorn)", griseum:"grau (Zimt-Ahorn)",
  monspessulanum:"aus Montpellier (Burgen-Ahorn)", negundo:"aus einem ind. Namen (Eschen-Ahorn)",
  saccharinum:"zuckerhaltig (Silber-Ahorn)", tataricum:"tatarisch",
  cappadocicum:"aus Kappadokien", julibrissin:"vom pers. Namen (Seidenbaum)",
  araucana:"aus dem Arauco-Gebiet (Andentanne)", unedo:"lat. ‚ich esse eins‘ (Erdbeerbaum)",
  tubulosa:"röhrig (Hülle der Nuss)", ornus:"lat. Name (Blumen-Esche)",
  pennsylvanica:"aus Pennsylvania", babylonica:"‚babylonisch‘ (Trauer-Weide)",
  fragilis:"brüchig (Bruch-Weide)", daphnoides:"seidelbastähnlich (Reif-Weide)",
  canescens:"graubehaart (Grau-Pappel)", ostrya:"Hopfenbuche",
  petraea:"Felsen- (Trauben-Eiche)", cerris:"lat. Name (Zerr-Eiche)",
  ilex:"Stech- (Stein-Eiche)", suber:"lat. ‚Kork‘ (Kork-Eiche)",
  frainetto:"vom ital. Namen (Ungar. Eiche)", lusitanica:"portugiesisch (Portug. Lorbeerkirsche)",
  glandulosa:"drüsig (Mandelkirsche)", subhirtella:"etwas rauhaarig (Winter-Kirsche)",
  yedoensis:"aus Edo/Tokio (Yoshino-Kirsche)", hispida:"borstig (Rosen-Robinie)",
  dioca:"zweihäusig", serphyllum:"kriechend (Sand-Thymian)",
  vinvifera:"weintragend (Tippfehler)", retoflexus:"zurückgebogen",
  retroflexus:"zurückgebogen", supsp:"Unterart (Rangkürzel)",
  nothof:"Nothofagus (Südbuche)", cneorum:"griech. Name (Steinröschen)",
  dryas:"Silberwurz (Baumnymphe)", camara:"aus einem südamerik. Namen (Wandelröschen)",
  "plantago-aquatica":"‚Wasser-Wegerich‘ (Froschlöffel)", oleander:"vom mittellat. Namen (Oleander)",
  armeniacum:"aus Armenien (Trauben-Hyazinthe)", pulcherrima:"sehr schön, prächtig (Weihnachtsstern)",
  benjamina:"vom Namen (Birkenfeige)", asiaticus:"asiatisch",
  asiatica:"asiatisch", alkekengi:"vom arab. Namen (Lampionblume)",
  xylosteum:"‚Knochenholz‘ (hartes Holz, Heckenkirsche)", typhina:"kolbig behaart wie Typha (Essigbaum)",
  mays:"vom Taíno ‚mahiz‘ (Mais)", "crus-galli":"‚Hahnensporn‘ (dornig)",
  cicla:"alter Name für Mangold", "bursa-pastoris":"‚Hirtentasche‘ (Frucht)",
  rhoeas:"griech. Name (Klatsch-Mohn)", vera:"echt, wahr",
  ebbingei:"nach dem Gärtner S. Ebbinge", lydia:"aus Lydien (Kleinasien)",
  tobira:"vom japan. Namen (Klebsame)", calleryana:"nach dem Missionar J. Callery",
  pendulina:"überhängend", complexa:"verschlungen, verwickelt",
  ligtu:"aus einem chilen. Namen (Inkalilie)", "ferdinandi-coburgi":"nach Zar Ferdinand von Sachsen-Coburg",
  trifurcata:"dreigabelig", squalida:"unscheinbar, schmutzig-grün",
  cooperi:"nach dem Sammler T. Cooper", erythrosora:"rotsporig (Farn)",
  rigens:"steif (Mittagsgold)", baldschuanica:"aus Baldschuan (Zentralasien, Schling-Knöterich)",
  lindheimeri:"nach dem Sammler F. Lindheimer", urbanum:"städtisch, an Wegen (Nelkenwurz)",
  patulum:"ausgebreitet", olympicum:"vom Olymp (Johanniskraut)",
  secalinum:"roggenartig (Schnittsellerie)", fimbriata:"gefranst",
  fimbriatum:"gefranst", discoidea:"scheibenförmig (strahllos)",
  viscosus:"klebrig", viscosa:"klebrig",
  viciifolia:"wickenblättrig (Esparsette)", cereale:"Getreide- (Roggen)",
  resupinatum:"umgewendet (Persischer Klee)", farfara:"lat. Name (Huflattich)",
  ptarmica:"‚Nieskraut‘ (Sumpf-Schafgarbe)", liliago:"lilienartig (Astlose Graslilie)",
  aethusifolius:"hundspetersilienblättrig (Zwerg-Geißbart)", pansus:"ausgebreitet",
  tabularis:"flach ausgebreitet, tafelförmig", brachytricha:"kurzhaarig (Diamant-Reitgras)",
  nepeta:"katzenminzenartig (Bergminze)", belladonna:"‚schöne Frau‘ (Belladonna-Lilie)",
  asclepiadea:"schwalbenwurzblättrig (Schwalbenwurz-Enzian)", "sino-ornata":"chinesisch-geschmückt (Herbst-Enzian)",
  maximum:"sehr groß", arenarius:"Sand- (Strandhafer)",
  purpurocaeruleum:"purpurblau (Steinsame)", chalcedonica:"aus Chalkedon (Brennende Liebe)",
  bombyciferum:"seidig-wollig (Königskerze)", commutatum:"vertauscht, verwechselt",
  commutata:"verwechselt", recurvata:"zurückgekrümmt",
  sabatius:"aus Savona (Ligurien)", vigilis:"Herkunft unklar",
  damascena:"aus Damaskus (Jungfer im Grünen)", obconica:"verkehrt-kegelförmig (Becher-Primel)",
  podophyllum:"schildblättrig (Purpurtute)", lizei:"nach der Baumschule Lizé",
  julianae:"nach Juliana (Großblättrige Berberitze)", myrsinites:"myrtenartig (Walzen-Wolfsmilch)",
  nidiformis:"nestförmig (Nest-Fichte)", cauticola:"an Felsen wachsend (Fetthenne)",
  pachyclados:"dickästig (Zwerg-Fetthenne)", blanda:"lieblich, reizend (Balkan-Anemone)",
  perralchicum:"Kreuzungs-Epitheton (Elternarten)", ascomycota:"Schlauchpilze (Abteilung; Flechte)",
});
Object.assign(LAT_PRE, {
  salici:"weiden", tanaceti:"rainfarn",
  oleae:"ölbaum", persici:"pfirsich",
  buxi:"buchs", ilici:"stechpalmen",
  querci:"eichen", populi:"pappel",
  fraxini:"eschen", aesculi:"rosskastanien",
  lauri:"lorbeer", myrti:"myrten",
  hederi:"efeu", plantagini:"wegerich",
  graminei:"gras", hyssopi:"ysop",
  rosmarini:"rosmarin", thymi:"thymian",
});
Object.assign(LAT_SUF, {
  oides:"-ähnlich", odes:"-ähnlich",
  oideus:"-ähnlich", petalum:"blütenblättrig",
  sperma:"samig", spermum:"samig",
  stemon:"staubfädig", glossum:"zungenförmig",
  stigma:"narbig",
});
Object.assign(LAT_GEN, {
  Abelia:"nach dem Arzt C. Abel (Abelie)", Actaea:"griech. ‚Holunder‘ (Christophskraut/Silberkerze)",
  Adonis:"nach dem griech. Jüngling Adonis (Adonisröschen)", Aegopodium:"griech. ‚Ziegenfuß‘ (Giersch, Blattform)",
  Aeschynanthus:"griech. ‚Scham-Blume‘ (Schamblume)", Alcea:"griech. Malvenname (Stockrose)",
  Alchemilla:"vom arab. ‚al-kimiya‘ (Frauenmantel, Alchemie)", Alyssum:"griech. ‚gegen Tollwut‘ (Steinkraut)",
  Anethum:"griech. Name (Dill)", Antennaria:"lat. ‚Fühler‘ (Katzenpfötchen, Haarkrone)",
  Anthriscus:"griech. Name (Kerbel)", Antirrinum:"griech. ‚Nasenähnlich‘ (Löwenmäulchen)",
  Aristolochia:"griech. ‚gute Geburt‘ (Pfeifenwinde, Heilpflanze)", Armeria:"altfranz./kelt. Name (Grasnelke)",
  Aronia:"griech. Name (Apfelbeere)", Arum:"griech. Name (Aronstab)",
  Asarum:"griech. Name (Haselwurz)", Asphodeline:"von Asphodelus (Junkerlilie)",
  Atriplex:"lat. Name (Melde/Gartenmelde)", Astrantia:"vom lat. ‚astrum‘ = Stern (Sterndolde, sternförmige Hülle)",
  Aucuba:"vom japan. ‚aokiba‘ (Aukube)", Aurinia:"lat. ‚golden‘ (Felsen-Steinkraut)",
  Borago:"vom lat. Namen (Borretsch)", Bougainvillea:"nach dem Seefahrer L. de Bougainville (Drillingsblume)",
  Briza:"griech. Name (Zittergras)", Brugmansia:"nach dem Botaniker S. Brugmans (Engelstrompete)",
  Calla:"griech. ‚schön‘ (Sumpf-Calla)", Callistephus:"griech. ‚schöner Kranz‘ (Sommeraster)",
  Calluna:"griech. ‚reinigen, kehren‘ (Besenheide)", Caltha:"lat./griech. Name (Sumpfdotterblume)",
  Calycanthus:"griech. ‚Kelch-Blume‘ (Gewürzstrauch)", Carlina:"nach Karl dem Großen? (Eberwurz/Silberdistel)",
  Catalpa:"aus einem indian. Namen (Trompetenbaum)", Celosia:"griech. ‚brennend‘ (Brandschopf/Hahnenkamm)",
  Centranthus:"griech. ‚Sporn-Blume‘ (Spornblume)", Cerastium:"griech. ‚gehörnt‘ (Hornkraut, Kapselform)",
  Cercidiphyllum:"griech. ‚Judasbaum-Blatt‘ (Kuchenbaum)", Chamaedorea:"griech. ‚niedrige Gabe‘ (Bergpalme)",
  Chameacyparis:"griech. ‚Zwerg-Zypresse‘ (Scheinzypresse)", Chameacypris:"griech. ‚Zwerg-Zypresse‘ (Scheinzypresse)",
  Choisya:"nach dem Botaniker J. D. Choisy (Orangenblume)", Cirsium:"griech. Distelname (Kratzdistel)",
  Cissus:"griech. ‚Efeu‘ (Klimme)", Cobaea:"nach dem Missionar B. Cobo (Glockenrebe)",
  Columnea:"nach dem Botaniker F. Colonna", Cordyline:"griech. ‚Keule‘ (Keulenlilie, Wurzeln)",
  Coreopsis:"griech. ‚wanzenähnlich‘ (Mädchenauge, Samen)", Coriandrum:"griech. Name (Koriander)",
  Cortaderia:"span. ‚schneiden‘ (Pampasgras, scharfe Blätter)", Corydalis:"griech. ‚Haubenlerche‘ (Lerchensporn)",
  Corylopsis:"griech. ‚haselähnlich‘ (Scheinhasel)", Cupressus:"lat. für Zypresse",
  Dasiphora:"griech. ‚dicht tragend‘ (Strauch-Fingerkraut)", Dendranthema:"griech. ‚Baum-Blume‘ (Garten-Chrysantheme)",
  Dictamnus:"griech. Name (Diptam)", Diplotaxis:"griech. ‚doppelte Reihe‘ (Rauke/Rucola, Samen)",
  Doronicum:"vom arab. Namen (Gämswurz)", Elymus:"griech. Getreidename (Quecke)",
  Empetrum:"griech. ‚auf Steinen‘ (Krähenbeere)", Epipremnum:"griech. ‚auf Stämmen‘ (Efeutute)",
  Equisetum:"lat. ‚Pferdehaar‘ (Schachtelhalm)", Eruca:"lat. Name (Salatrauke/Rucola)",
  Eryngium:"griech. Name (Mannstreu/Edeldistel)", Eupatorium:"nach König Mithridates Eupator (Wasserdost)",
  Eustoma:"griech. ‚schöner Mund‘ (Prärieenzian/Lisianthus)", Fagopyrum:"griech. ‚Buchen-Weizen‘ (Buchweizen)",
  Fatsia:"vom japan. Namen (Zimmeraralie)", Filipendula:"lat. ‚Faden-hängend‘ (Mädesüß, Wurzelknöllchen)",
  Foeniculum:"lat. ‚Heuchen‘ (Fenchel, Duft)", Gaillardia:"nach dem Förderer Gaillard de Marentonneau (Kokardenblume)",
  Galinsoga:"nach dem Botaniker M. Galinsoga (Franzosenkraut)", Galium:"griech. ‚Milch‘ (Labkraut, gerinnt Milch)",
  Gardenia:"nach dem Naturforscher A. Garden (Gardenie)", Gaultheria:"nach dem Arzt J.-F. Gaulthier (Scheinbeere)",
  Globularia:"lat. ‚Kügelchen‘ (Kugelblume)", Gypsohila:"griech. ‚Gips liebend‘ (Schleierkraut)",
  Gypsophila:"griech. ‚Gips liebend‘ (Schleierkraut)", Hamamelis:"griech. ‚zugleich mit Früchten‘ (Zaubernuss)",
  Helictotrichon:"griech. ‚gedrehtes Haar‘ (Blauhafer)", Heliotropium:"griech. ‚Sonnenwende‘ (Vanilleblume)",
  Hepatica:"lat. ‚Leber‘ (Leberblümchen, Blattform)", Hippophae:"griech. Name (Sanddorn)",
  Hippuris:"griech. ‚Pferdeschwanz‘ (Tannenwedel)", Hyssopus:"griech./hebr. Name (Ysop)",
  Iberis:"‚aus Iberien‘ (Schleifenblume)", Jasminum:"vom pers. ‚yasmin‘ (Jasmin)",
  Kerria:"nach dem Gärtner W. Kerr (Ranunkelstrauch)", Koeleria:"nach dem Botaniker G. Koeler (Schillergras)",
  Lagererstroemia:"nach dem Kaufmann M. von Lagerström (Kreppmyrte)", Lagerstroemia:"nach dem Kaufmann M. von Lagerström (Kreppmyrte)", Lathyrus:"griech. Name (Platterbse/Wicke)",
  Laurus:"lat. für Lorbeer", Leontopodium:"griech. ‚Löwenfüßchen‘ (Edelweiß)",
  Lepidium:"griech. ‚Schüppchen‘ (Kresse, Früchte)", Levisticum:"aus lat. ligusticum (Liebstöckel)",
  Liatris:"Herkunft unklar (Prachtscharte)", Lobelia:"nach dem Botaniker M. de l’Obel",
  Lobularia:"lat. ‚kleine Schote‘ (Duftsteinrich)", Lolium:"lat. Name (Lolch/Weidelgras)",
  Macleaya:"nach dem Zoologen A. Macleay (Federmohn)", Matthiola:"nach dem Arzt P. A. Mattioli (Levkoje)",
  Medicago:"griech. ‚Kraut aus Medien‘ (Luzerne/Schneckenklee)", Melilotus:"griech. ‚Honig-Klee‘ (Steinklee)",
  Melissa:"griech. ‚Biene‘ (Zitronenmelisse)", Mespilus:"griech./lat. Name (Mispel)",
  Miscanthus:"griech. ‚Stiel-Blume‘ (Chinaschilf)", Mitchella:"nach dem Botaniker J. Mitchell (Rebhuhnbeere)",
  Molinia:"nach dem Naturforscher J. I. Molina (Pfeifengras)", Monstera:"lat. ‚Ungeheuer‘ (Fensterblatt, große löchrige Blätter)",
  Myosotis:"griech. ‚Mausohr‘ (Vergissmeinnicht)", Myrtus:"griech./lat. Name (Myrte)",
  Nandina:"vom japan. ‚nanten‘ (Himmelsbambus)", Nasturtium:"lat. ‚Nasenzwinger‘ (Brunnenkresse, scharf)",
  Nothofagus:"griech. ‚Schein-Buche‘ (Südbuche)", Nuphar:"vom arab. Namen (Teichrose)",
  Oenothera:"griech. Name (Nachtkerze)", Omphalodes:"griech. ‚nabelähnlich‘ (Gedenkemein, Samen)",
  Ophiopogon:"griech. ‚Schlangenbart‘ (Schlangenbart)", Pallenis:"griech. Name (Sternauge)",
  Parrotia:"nach dem Naturforscher F. Parrot (Eisenholzbaum)", Parthenocissus:"griech. ‚Jungfern-Efeu‘ (Wilder Wein)",
  Passiflora:"lat. ‚Passionsblume‘ (an die Passion Christi)", Pastinaca:"lat. Name (Pastinak)",
  Paulownia:"nach der Zarentochter Anna Pawlowna (Blauglockenbaum)", Penstemon:"griech. ‚fünf Staubfäden‘ (Bartfaden)",
  Pericallis:"griech. ‚ringsum schön‘ (Zineraria)", Photinia:"griech. ‚glänzend‘ (Glanzmispel)",
  Phyllostachys:"griech. ‚Blatt-Ähre‘ (Flachrohrbambus)", Physostegia:"griech. ‚Blasen-Dach‘ (Gelenkblume)",
  Pieris:"nach den Musen (Pieriden) (Lavendelheide/Schattenglöckchen)", Platycodon:"griech. ‚breite Glocke‘ (Ballonblume)",
  Podocarpus:"griech. ‚Stiel-Frucht‘ (Steineibe)", Podophyllum:"griech. ‚Fuß-Blatt‘ (Fußblatt/Maiapfel)",
  Polemonium:"griech. Name (Jakobsleiter/Himmelsleiter)", Polygonatum:"griech. ‚vielknotig‘ (Salomonssiegel, Rhizom)",
  Polypodium:"griech. ‚Vielfuß‘ (Tüpfelfarn)", Pontederia:"nach dem Botaniker G. Pontedera (Hechtkraut)",
  Prunella:"vom dt. ‚Bräune‘ (Braunelle, Heilpflanze)", Pulsatilla:"lat. ‚läuten‘ (Küchenschelle, glockig)",
  Raphanus:"griech. ‚schnell keimend‘ (Rettich/Radieschen)", Rosmarinus:"lat. ‚Meertau‘ (Rosmarin)",
  Sagina:"lat. ‚Mast, Futter‘ (Mastkraut)", Sagittaria:"lat. ‚Pfeil‘ (Pfeilkraut, Blattform)",
  Sanguisorba:"lat. ‚Blut aufsaugend‘ (Wiesenknopf, blutstillend)", Sanvitalia:"nach der Familie Sanvitali (Husarenknopf)",
  Satureja:"lat. Name (Bohnenkraut)", Scabiosa:"lat. ‚Krätze‘ (Skabiose, Heilpflanze)",
  Scandosorbus:"Gattungshybride (× Sorbaronia-nah, Mehlbeere)", Sciadopitys:"griech. ‚Schirm-Fichte‘ (Schirmtanne)",
  Scorzonera:"vom altfranz./ital. Namen (Schwarzwurzel)", Sinapis:"griech. Name (Senf)",
  Sinningia:"nach dem Gärtner W. Sinning (Gloxinie)", Skimmia:"vom japan. ‚shikimi‘ (Skimmie)",
  Sonchus:"griech. Name (Gänsedistel)", Sophora:"vom arab. Namen (Schnurbaum)",
  Sparganium:"griech. ‚Band‘ (Igelkolben, Blätter)", Stellaria:"lat. ‚Stern‘ (Sternmiere, Blütenform)",
  Stephanotis:"griech. ‚Kranz-Ohr‘ (Kranzschlinge)", Stipa:"griech. ‚Werg‘ (Federgras)",
  Styphnolobium:"griech. ‚herbe Hülse‘ (Schnurbaum, früher Sophora)", Sutera:"nach dem Botaniker J. R. Suter (Schneeflockenblume)",
  Symphytum:"griech. ‚zusammenwachsen‘ (Beinwell, heilt)", Tamarix:"lat. Name (Tamariske)",
  Thlaspi:"griech. Name (Hellerkraut/Täschelkraut)", Thunbergia:"nach dem Botaniker C. P. Thunberg (Schwarzäugige Susanne)",
  Tiarella:"griech. ‚kleiner Turban‘ (Schaumblüte, Fruchtform)", Trachycarpus:"griech. ‚raue Frucht‘ (Hanfpalme)",
  Trollius:"vom dt. ‚Trollblume‘ (Trollblume)", Tropaeolum:"griech. ‚Siegeszeichen‘ (Kapuzinerkresse)",
  Tsuga:"vom japan. Namen (Hemlocktanne)", Typha:"griech. Name (Rohrkolben)",
  Vitis:"lat. für Weinrebe", Washingtonia:"nach G. Washington (Washingtonpalme)",
  Zelkova:"vom kaukas. Namen (Zelkove)", Zinnia:"nach dem Botaniker J. G. Zinn (Zinnie)",
});

function renderWiki(host, d){
  host.innerHTML =
    (d.note ? `<div class="wp-taxon">${d.note}</div>` : "")+                       // Sorte/Varietät: Artikel nur zur Art (gekennzeichnet)
    (d.thumb ? `<img src="${esc(d.thumb)}" alt="${esc(d.title)}" loading="lazy">` : "")+
    `<div class="wp-text">${esc(d.extract)}</div>`+
    `<div class="wp-src">Quelle: <a href="${esc(d.url)}" target="_blank" rel="noopener">Wikipedia – ${esc(d.title)}</a> · Text unter CC BY-SA</div>`;
  lbWire(host.querySelector("img"), "Vorschaubild vergrößern");
}
/* Sorte/Varietät, aber nur der Artikel der Art gefunden (»Seidiger Hartriegel« für
   'Flaviramea')? Der Text passt, das Artikelbild zeigt die Art in ihrer typischen
   Form – das sagt die Karte jetzt klar. (Das Lern-Tool zeigt zusätzlich das
   Sortenfoto; das Prüfungswerkzeug hat keine Bildsuche.) */
function taxonNote(card, pg, data){
  const inf = infraEpithet(card.a), cv = cultivarName(card.a), epi = binomEpithet(card.a);
  if(!inf && (!cv || /^sorten?$/i.test(cv))) return;                            // Art oder Platzhalter 'Sorte'
  if(inf && inf===epi.toLowerCase()) return;                                     // Autonym = die Art selbst
  const sub = (inf || cv).toLowerCase();
  if(!sub || ((pg.title||"")+" "+(pg.extract||"")).toLowerCase().indexOf(sub) >= 0) return;
  const rang = epi ? "Art" : "Gattung", taxon = epi ? norm(card.g+" "+epi) : card.g;
  const m = /\b(?:var|subsp|ssp|convar|f|cv)\.\s*[a-zäöüß-]+/i.exec(norm(card.a));
  const was = !inf ? `die Sorte '${esc(cv)}'` : `die ${/subsp|ssp/i.test(m?m[0]:"") ? "Unterart" : "Varietät"} »${esc(m ? m[0].replace(/\s+/g," ") : inf)}«`;
  data.note = `Artikel zur ${rang} <i>${esc(taxon)}</i> – das Bild zeigt die ${rang}, nicht ${was}.`;
}
/* Bilder eines Artikels für die Galerie in der Vollbild-Ansicht (JSONP, kein fetch).
   Karten/Wappen/Logos fliegen raus; botanische Tafeln bleiben – beim Nachschlagen
   sind sie hilfreich. */
function wikiGallery(title){                           // iiurlwidth rundet der Server auf seine Standardstufe auf (1200 → 1280 px)
  return jsonp("https://de.wikipedia.org/w/api.php?action=query&format=json&generator=images"+
      "&gimlimit=20&redirects=1&prop=imageinfo&iiprop=url%7Cmime%7Csize&iiurlwidth=1200&titles="+
      encodeURIComponent(title))
    .then(d=>{
      const pg = (d && d.query && d.query.pages) || {};
      return Object.keys(pg).map(k=>pg[k])
        .filter(p=>{
          const f = String(p.title||"").replace(/^(File|Datei):/i,"");
          const ii = p.imageinfo && p.imageinfo[0];
          if(!ii || !(ii.thumburl||ii.url)) return false;
          if(ii.mime && !/^image\/(jpeg|png|webp)$/i.test(ii.mime)) return false;
          if(/\.svg$/i.test(f)) return false;
          const fn = f.replace(/[_\-.]+/g," ");          // Wortgrenzen: »map« traf sonst »maple«, »range« jede Hydrangea (Audit-Fund)
          return !/(\bmaps?\b|karten?\b|verbreitung|\bdistribution\b|\branges?\b|\bwappen\b|\blogos?\b|\bicons?\b|commons logo|disambig)/i.test(fn);
        })
        .map(p=>{ const ii=p.imageinfo[0];
          return { src: ii.thumburl||ii.url, file: String(p.title||"").replace(/^(File|Datei):/i,""), w: ii.width||0 }; })   // w: Originalbreite (Großansicht nie darüber hinaus)
        .slice(0,12);
    })
    .catch(()=>[]);
}
document.addEventListener("keydown",e=>{                // Capture: Esc gilt zuerst der Lightbox
  if(!document.querySelector(".lbscrim")) return;
  if(e.key==="Escape"){ e.stopPropagation(); e.preventDefault(); return closeLightbox(); }
  if(lbList.length>1 && (e.key==="ArrowLeft"||e.key==="ArrowRight")){    // Galerie blättern
    e.stopPropagation(); e.preventDefault(); lbShow(lbIdx + (e.key==="ArrowRight"?1:-1));
  }
}, true);
/* Gattungs-Notnagel kennzeichnen: Text UND Bild beschreiben die Gattung (eine Bildsuche
   hat das Prüfungswerkzeug nicht – das Lern-Tool zeigt dort das Foto der Art). */
function genusNote(card, pg, data){
  const full = norm(card.g+" "+card.a), gen = norm(card.g||"");
  const titel = pg.title && pg.title.toLowerCase()!==gen.toLowerCase() ? ` (${esc(pg.title)})` : "";
  data.note = `<b>Kein eigener Wikipedia-Artikel</b> zu <i>${esc(full)}</i> – stattdessen der Artikel zur <b>Gattung</b> <i>${esc(gen)}</i>${titel}. Text und Bild beschreiben die Gattung – nicht unbedingt diese Art.`;
}
async function loadWiki(card, host, btn){
  if(navigator.onLine===false){
    host.innerHTML='<div class="wp-note">Offline – für Online-Infos ist Internet nötig. Die Links oben funktionieren, sobald du online bist.</div>'; return;
  }
  btn.disabled=true; btn.textContent="lädt …";
  // »Nicht gefunden« darf nur heißen: JEDE Anfrage wurde beantwortet und keine traf. Blieb
  // auch nur eine ohne Antwort (Zeitüberschreitung, Drosselung, API-Fehler), ist das ein
  // Verbindungsproblem – nicht cachen, Wiederholung anbieten. (Realfall: »kein Artikel – auch
  // nicht zur Gattung« für Lonicera nitida 'Elegant', obwohl »Lonicera« → Heckenkirschen existiert.)
  let pg=null, antworten=0, fehler=0, gattung=false;
  const frag = async t=>{ try{ const d=await wikiJSONP(t); antworten++; return wikiFirstPage(d); }catch(e){ fehler++; return null; } };
  for(const t of wikiCandidates(card)){
    pg = await frag(t);
    if(pg && !/\s/.test(t) && !plantArticle(pg)) pg = null;   // Ein-Wort-Titel: nur ein Pflanzenartikel (»Canna« ist die Hebriden-Insel)
    if(pg) break;
  }
  if(!pg){                                              // Gattungs-Notnagel: nur ein echter Gattungsartikel, deutlich gekennzeichnet
    for(const t of wikiGenusCandidates(card)){
      const p = await frag(t); if(p && genusArticleOk(p, card)){ pg=p; gattung=true; break; }
    }
  }
  if(!pg){
    if(fehler===0 && antworten>0){                      // echte „nicht gefunden" – cachen, Knopf weg
      wikiCache.set(card.key, null);
      host.innerHTML='<div class="wp-note">'+WP_NONE+'</div>';
      if(btn.parentNode) btn.remove();
    } else {                                            // offline/gedrosselt/Zeitüberschreitung – nicht cachen, Wiederholung anbieten
      host.innerHTML='<div class="wp-note">Online-Infos konnten nicht geladen werden – '+fehler+' von '+(antworten+fehler)+
        ' Anfragen an Wikipedia blieben ohne Antwort (offline, langsam oder gedrosselt). Die Links oben funktionieren weiterhin.</div>';
      btn.disabled=false; btn.innerHTML=ico("globe")+" Erneut versuchen";
    }
    return;
  }
  const data = { title:pg.title, extract:shortenExtract(pg.extract),
    thumb: pg.thumbnail && pg.thumbnail.source,
    url: "https://de.wikipedia.org/wiki/"+encodeURIComponent(pg.title.replace(/ /g,"_")) };
  if(gattung) genusNote(card, pg, data);                // Gattungs-Notnagel → kennzeichnen
  else taxonNote(card, pg, data);                       // Sorte/Varietät, aber nur Artikel der Art? → kennzeichnen
  wikiCache.set(card.key, data); renderWiki(host, data); if(btn.parentNode) btn.remove();
  wikiGallery(pg.title).then(list=>{                    // weitere Artikelbilder für die Vollbild-Galerie
    if(!list.length) return;
    data.gallery = list; wikiCache.set(card.key, data);
    const img = host.querySelector("img"); if(img) lbWire(img, "Bilder ansehen", list);
  }).catch(()=>{});
}

function openInfo(card){
  if(!card) return;
  closeInfo();
  const links = deepLinks(card).map(l=>
    `<a href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.n)}<span class="ext">${ico("ext")}</span></a>`).join("");
  const fam = [card.fam, card.thema].filter(Boolean).join(" · ");
  const ety = nameEtymology(card.g, card.a);                       // Namensherleitung (Merkhilfe, offline)
  // Standardmäßig aufgeklappt; klappt man sie zu, merkt sich das Gerät den Zustand
  // global – alle folgenden Infokarten öffnen dann zugeklappt (und umgekehrt).
  const etyOpen = store.get(LS_PREFIX+"etyopen")!=="0";
  const etyHTML = ety.length ? `<details class="etym"${etyOpen?" open":""}>
       <summary>${ico("book","etym-ic")} Name-Herkunft · Merkhilfe</summary>
       <ul class="etym-list">${ety.map(p=>`<li><i>${esc(p.t)}</i> — ${esc(p.d)}</li>`).join("")}</ul>
       <div class="etym-note">Kurzherleitung (Latein/Griechisch → Deutsch), kuratiert – ohne Gewähr.</div>
     </details>` : "";
  const scrim = el("div","infoscrim"); scrim.id="infoScrim";
  scrim.innerHTML = `<div class="infobox" role="dialog" aria-modal="true" aria-label="Pflanzen-Info">
     <button class="infobox-x" id="infoClose" aria-label="Schließen" title="Schließen">${ico("x")}</button>
     <div class="modal-head">
       <div class="mh-bot">${esc(norm(card.g+" "+card.a))}</div>
       ${card.de?`<div class="mh-de">${esc(card.de)}</div>`:""}
       ${fam?`<div class="mh-fam">${esc(fam)}</div>`:""}
     </div>
     ${etyHTML}
     <div class="srcblock">
       <div class="srclabel">Nachschlagen · öffnet neuen Tab</div>
       <div class="srcgrid">${links}</div>
     </div>
     <div class="wpblock">
       <button class="btn primary" id="wpLoad" title="Kurztext und Bild von der deutschen Wikipedia laden (nur online)">${ico("globe")}Online-Infos laden (Wikipedia)</button>
       <div class="wphost" id="wpHost"></div>
     </div>
   </div>`;
  document.body.appendChild(scrim); infoEl=scrim;
  scrim.addEventListener("click", e=>{ if(e.target===scrim) closeInfo(); });
  const etyD = scrim.querySelector("details.etym");                // Auf-/Zuklappen global merken
  if(etyD) etyD.addEventListener("toggle", ()=>store.set(LS_PREFIX+"etyopen", etyD.open?"1":"0"));
  $("#infoClose").onclick = closeInfo;
  const host = scrim.querySelector("#wpHost"), btn = scrim.querySelector("#wpLoad");
  const cached = wikiCache.get(card.key);
  if(cached){ renderWiki(host, cached); btn.remove(); }
  else if(cached===null){ host.innerHTML='<div class="wp-note">'+WP_NONE+'</div>'; btn.remove(); }
  else btn.onclick = ()=>loadWiki(card, host, btn);
  document.addEventListener("keydown", infoKey);
  infoReturnFocus = document.activeElement;                       // Fokus nach dem Schließen zurückgeben
  try{ $("#infoClose").focus(); }catch(e){}
}

/* ============================================================
   Einstellungen (global, nicht profilgebunden)
   Damit auch andere zuständige Stellen als das RP Freiburg das Werkzeug nutzen.
   ============================================================ */
const SETTINGS_KEY = LS_PREFIX+"settings";
function defaultSettings(){ return {
  stelle1:"Regierungspräsidien Baden-Württemberg",
  stelle2:"",
  pruefendeNote:"Nur für Prüfende",
  sheetTitle:"Abschlussprüfung Pflanzenbestimmung"
}; }
function loadSettings(){
  let s=null; try{ const raw=store.get(SETTINGS_KEY); if(raw) s=JSON.parse(raw); }catch(e){}
  // Migration auf die offiziellen Leerbögen: unverändert gespeicherte alte
  // Standardwerte gelten als »nicht angepasst« und bekommen die neuen Defaults.
  const OLD={sheetTitle:"Pflanzenkenntnisse",stelle1:"Regierungspräsidium Freiburg",stelle2:"Zuständige Stelle Grüne Berufe"};
  if(s&&typeof s==="object") Object.keys(OLD).forEach(k=>{ if(s[k]===OLD[k]) delete s[k]; });
  settings=Object.assign(defaultSettings(), (s&&typeof s==="object")?s:{});
}
function saveSettings(){ store.set(SETTINGS_KEY, JSON.stringify(settings)); }
const SETTINGS_FIELDS=[
  {key:"sheetTitle",   label:"Titel des Bogens",                        ph:"Abschlussprüfung Pflanzenbestimmung"},
  {key:"stelle1",      label:"Fußzeile – zuständige Stelle (Zeile 1)",  ph:"z. B. Regierungspräsidien Baden-Württemberg"},
  {key:"stelle2",      label:"Fußzeile (Zeile 2, optional)",            ph:"z. B. Abteilung / Ort"},
  {key:"pruefendeNote",label:"Vermerk auf der Musterlösung",            ph:"z. B. Nur für Prüfende"}
];
function openSettings(){
  renderSettings();
  $("#settingsScrim").classList.add("open"); syncPanelButtons();
}
function renderSettings(){
  const host=$("#setFields"); host.innerHTML="";
  SETTINGS_FIELDS.forEach(f=>{
    const row=el("div","setrow");
    row.innerHTML=`<label for="set_${f.key}">${esc(f.label)}</label>
      <input id="set_${f.key}" type="text" value="${esc(settings[f.key]||"")}" placeholder="${esc(f.ph)}" data-k="${f.key}">`;
    host.appendChild(row);
  });
  host.querySelectorAll("input[data-k]").forEach(inp=>inp.onchange=updateSettings);
}
function updateSettings(){
  $("#setFields").querySelectorAll("input[data-k]").forEach(inp=>{ settings[inp.dataset.k]=norm(inp.value); });
  if(!norm(settings.sheetTitle)) settings.sheetTitle=defaultSettings().sheetTitle;
  saveSettings();
  toast("Einstellungen gespeichert");
}
function resetSettings(){
  if(!confirm("Alle Einstellungen auf die Standardwerte (Regierungspräsidien Baden-Württemberg) zurücksetzen?")) return;
  settings=defaultSettings(); saveSettings(); renderSettings();
  toast("Einstellungen zurückgesetzt");
}

/* ============================================================
   Notenrechner
   ============================================================ */
function openGrader(){
  if(!$("#gMax").dataset.touched) $("#gMax").value=(selection.length||drawTarget())*ptsPer();
  renderGrader();
  $("#graderScrim").classList.add("open"); syncPanelButtons();
  setTimeout(()=>$("#gPts").focus(),60);
}
function renderGrader(){
  const max=Math.max(1, Math.round(parseFloat($("#gMax").value)||0));
  $("#gScaleMax").textContent="· "+max+" P.";
  // Baden-Württemberg rechnet immer linear; ein alter (gespeicherter) IHK-Modus heilt sich hier zu linear.
  if(scaleCfg.mode!=="linear"){ scaleCfg.mode="linear"; saveCfg(); }

  const bands = linBands(scaleCfg.lin);
  // Skalenleiste
  const bar=$("#gBar"); bar.innerHTML="";
  [...bands].reverse().forEach(b=>{ const s=el("div","seg"); s.style.flexGrow=Math.max(1,b.hi-b.lo); s.style.background=b.color; s.textContent=b.stufe; bar.appendChild(s); });

  // Ergebnis
  const raw=parseFloat($("#gPts").value);
  const res=$("#gRes"), mark=$("#gMark");
  let hitStufe=null;
  if(isNaN(raw)){ res.innerHTML='<div class="gempty">Punkte eingeben …</div>'; mark.innerHTML=""; }
  else{
    const r=computeGrade(raw,max); hitStufe=r.stufe;
    const over = raw>max ? ` <span style="color:var(--madder)">(auf ${max} begrenzt)</span>`:"";
    res.innerHTML=`<div class="badge" style="background:${r.color}"><span class="num">${r.dez}</span><span class="z">NOTE</span></div>
      <div class="txt"><div class="word" style="color:${r.color}">${r.label}</div>
        <div class="detail">${fmtPts(r.p)} / ${max} P.${over}</div>
        <div class="detail">${r.pct.toFixed(1).replace('.',',')} % · Notenstufe ${r.stufe} (${DEZ_RANGE[r.stufe-1]})</div></div>`;
    mark.innerHTML=`<div class="pin" style="left:${r.pct}%" data-pct="${r.pct.toFixed(0)} %"></div>`;
  }

  // Schwellen-Tabelle (Grenzen editierbar)
  // »über«: genau auf der Grenze ergibt der Schlüssel x,5 – und x,5 gehört zur schlechteren Stufe (§ 12 VOAPLandw)
  const rows=bands.map(b=>{
    const hi=b.stufe===1?max:edgePts(bands[b.stufe-2].lo,max);
    const range=b.stufe===6?`0 bis ${edgePts(bands[4].lo,max)}`:`über ${edgePts(b.lo,max)} bis ${hi}`;
    const pctCell = b.stufe<=5
      ? `über <input class="gedge" type="number" min="1" max="99" step="1" value="${b.lo}" data-i="${b.stufe-1}" aria-label="Note ${b.stufe}: Untergrenze in Prozent"> %`
      : `bis ${bands[4].lo} %`;
    return `<tr class="${b.stufe===hitStufe?'hit':''}">
      <td class="g"><span class="swatch" style="background:${b.color}"></span>${DEZ_RANGE[b.stufe-1]}</td>
      <td>${b.label}</td><td class="pct">${pctCell}</td><td class="pts">${range}</td></tr>`;
  }).join("");
  $("#gTable").innerHTML=`<thead><tr><th>Note</th><th></th><th>Prozent</th><th style="text-align:right">Punkte (${max})</th></tr></thead><tbody>${rows}</tbody>`;
  $("#gTable").querySelectorAll(".gedge").forEach(inp=>inp.onchange=()=>{
    let v=Math.round(parseFloat(inp.value)); const i=+inp.dataset.i;
    if(isNaN(v)) return;
    // Monotonie sichern: g1>g2>…>g5
    const G=scaleCfg.lin.slice(); G[i]=Math.max(1,Math.min(99,v));
    for(let k=1;k<5;k++) if(G[k]>=G[k-1]) G[k]=G[k-1]-1;
    for(let k=3;k>=0;k--) if(G[k]<=G[k+1]) G[k]=G[k+1]+1;
    scaleCfg.lin=G.map(x=>Math.max(1,Math.min(99,x))); saveCfg(); renderGrader();
  });

  $("#gNote").innerHTML = (linDefault(scaleCfg.lin)
      ? "Linearer Punkteschlüssel: <b>Note = 6 − 5 × Punkte ÷ Höchstpunkte</b>, die zweite Dezimale entfällt. "
      : "Eigene Grenzen eingestellt: Die Dezimalnote verläuft zwischen den Grenzen linear, die zweite Dezimale entfällt. ")
    + "Genau auf einer Grenze gilt die schlechtere Stufe (90 % = 1,5 = gut). "
    + "Grundlage: "+esc(NOTE_LAW)+". "
    + "Zur gleichmäßigen Zuordnung: VGH Baden-Württemberg, Urt. v. 24.1.1979 – XI 1690/76.";
}

/* ============================================================
   Verdrahtung
   ============================================================ */
/* Barrierefreiheit für ALLE Modale (.scrim), zentral und additiv – ohne Eingriff in
   die verstreuten Öffnen-/zentralen Schließen-Wege: setzt role/aria-modal/aria-labelledby,
   legt beim Öffnen den Fokus ins Modal (sofern nicht schon dort), gibt ihn beim Schließen
   an den Auslöser zurück und hält Tab im Dialog (Fokusfalle). */
function wireModalA11y(){
  const FOC='input:not([type=hidden]):not([disabled]),select,textarea,button,[href],[tabindex]:not([tabindex="-1"])';
  const ret=[];
  document.querySelectorAll(".scrim").forEach(s=>{
    const dlg = s.querySelector(".modal,.grader,[id$='Panel']") || s.firstElementChild;
    if(dlg){
      dlg.setAttribute("role","dialog"); dlg.setAttribute("aria-modal","true");
      const t = dlg.querySelector(".gtitle,h3,h2");
      if(t){ if(!t.id) t.id=(dlg.id||s.id||"dlg")+"Ttl"; dlg.setAttribute("aria-labelledby",t.id); }
    }
    new MutationObserver(()=>{
      if(s.classList.contains("open")){
        if(!s.__a11yOpen){ s.__a11yOpen=true; ret.push(document.activeElement);
          if(!s.contains(document.activeElement)){ const f=s.querySelector(FOC);
            if(f) setTimeout(()=>{ if(s.classList.contains("open") && !s.contains(document.activeElement)){ try{f.focus();}catch(e){} } }, 20); } }
      } else if(s.__a11yOpen){ s.__a11yOpen=false; const p=ret.pop(); if(p && p.focus){ try{p.focus();}catch(e){} } }
    }).observe(s,{attributes:true, attributeFilter:["class"]});
  });
  document.addEventListener("keydown",e=>{
    if(e.key!=="Tab") return;
    const open=[...document.querySelectorAll(".scrim.open")].pop(); if(!open) return;
    const f=[...open.querySelectorAll(FOC)].filter(x=>!x.disabled && x.offsetParent!==null);
    if(!f.length) return;
    const first=f[0], last=f[f.length-1];
    if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
  });
}
function wire(){
  wireModalA11y();
  if($("#tabExam")) $("#tabExam").onclick=()=>vt(()=>setMode("exam"));     // Moduswechsel blendet weich über
  if($("#tabManage")) $("#tabManage").onclick=()=>vt(()=>setMode("manage"));
  setMode(store.get(LS_PREFIX+"examMode")||"exam");
  const fb=$(".findbar");   // Suchleiste klebt beim Scrollen oben; »stuck« nur, wenn wirklich angepinnt (dezenter Schatten)
  if(fb){ const upd=()=>fb.classList.toggle("stuck", fb.getBoundingClientRect().top<=0.5);
    window.addEventListener("scroll", upd, {passive:true}); window.addEventListener("resize", upd, {passive:true}); upd(); }
  // »Verwaltung«: seltene Funktionen (Liste/Schema/Einstellungen/Sicherung) auf-/zuklappen
  // Wo die Plattform es kann (Popover + Anchor-Positioning), wird die Leiste ein echtes
  // Popover im Top-Layer: Klick daneben und Esc schließen von selbst, die Position hängt
  // am Knopf. Sonst bleibt exakt das bisherige Auf-/Zuklappen – der »hidden«-Zustand
  // (und damit alles Bestehende) stimmt in beiden Fällen.
  const admPop = (()=>{ try{ return ("popover" in HTMLElement.prototype) && window.CSS && CSS.supports("anchor-name: --a"); }catch(e){ return false; } })();
  const admSync=(on)=>{ $("#btnAdmin").classList.toggle("active",on); $("#btnAdmin").setAttribute("aria-expanded",String(on)); };
  if(admPop){
    const bar=$("#adminBar");
    bar.setAttribute("popover","auto");
    bar.addEventListener("toggle",e=>{                 // deckt auch Light-Dismiss/Esc ab
      const on = e.newState==="open";
      if(!on) bar.hidden=true;
      admSync(on);
    });
  }
  $("#btnAdmin").onclick=()=>{
    const bar=$("#adminBar"), open=bar.hidden;
    if(admPop){                                        // hidden zuerst lösen, sonst bleibt display:none
      if(open){ bar.hidden=false; try{ bar.showPopover(); }catch(e){} }
      else { try{ bar.hidePopover(); }catch(e){} bar.hidden=true; }
      admSync(open);                                   // sofort spiegeln (das toggle-Event kommt erst später)
      return;
    }
    bar.hidden=!open;
    admSync(open);
  };
  // Menüpunkt gewählt → Menü zu. Im Popover-Modus lag die Leiste sonst im Top-Layer ÜBER dem
  // geöffneten Dialog (»Neue Art«, Schema, Einstellungen) und verdeckte dessen Felder (Audit-Fund).
  $("#adminBar").addEventListener("click",e=>{
    if(!e.target.closest("button")) return;
    const bar=$("#adminBar");
    if(admPop){ try{ bar.hidePopover(); }catch(e2){} }
    bar.hidden=true; admSync(false);
  });
  $("#btnImport").onclick=pickExcel;
  $("#btnExport").onclick=exportListXlsx;   // Gesamt-Export der Profil-Liste als Excel
  $("#btnAdd").onclick=()=>openEdit(null);
  $("#btnGrade").onclick=openGrader;
  $("#gPts").addEventListener("input",renderGrader);
  $("#gMax").addEventListener("input",()=>{ $("#gMax").dataset.touched="1"; renderGrader(); });
  $("#gSync").onclick=()=>{ $("#gMax").value=(selection.length||drawTarget())*ptsPer(); delete $("#gMax").dataset.touched; renderGrader(); };
  $("#btnOpen").onclick=importJsonFile;
  $("#btnSave").onclick=exportBackup;
  $("#btnReset").onclick=resetToDefault;
  $("#q").addEventListener("input",()=>{ renderList(); syncFilterSummary(); });   // Audit: die Zeilen kommen aus renderList bereits mit Auswahl-Zustand – syncSelUI (inkl. »Aktuelle Prüfung«) muss nicht bei jedem Tastendruck mitrendern
  $("#cat").addEventListener("change",()=>{ vt(()=>{ renderList(); syncSelUI(); }); syncFilterSummary(); });   // Gefiltertes gleitet heraus/herein
  $("#onlyzp").addEventListener("change",()=>{ vt(()=>{ renderList(); syncSelUI(); }); syncFilterSummary(); });
  $("#drawCount").addEventListener("input",()=>{ const v=parseInt($("#drawCount").value,10); $("#selTarget").textContent=v>0?v:drawTarget(); });
  $("#btnDraw").onclick=()=>vt(drawRandom);   // gezogene Prüfung gleitet ins Panel
  $("#btnShuffle").onclick=shuffleSel;
  $("#btnClear").onclick=clearSel;
  $("#btnPrint").onclick=()=>askPrintMode();
  // Auswahl-/Bogen-Vorschau
  $("#btnPreview").onclick=openPreview;
  $("#pvAddBtn").onclick=pvAddExisting;
  $("#pvAdd").addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); pvAddExisting(); } });
  $("#pvAddNew").onclick=pvAddNew;
  $("#pvPrint").onclick=()=>askPrintMode();
  // Gespeicherte Prüfungen
  $("#btnExams").onclick=openExams;
  $("#exSave").onclick=saveExam;
  $("#exUpdate").onclick=updateLoadedExam;
  $("#exImport").onclick=importJsonFile;
  // Einstellungen
  $("#btnSettings").onclick=openSettings;
  $("#setReset").onclick=resetSettings;
  // Hilfe
  $("#btnHelp").onclick=openHelp;
  // Profil-Auswahl
  $("#frSelect").addEventListener("change",()=>vt(applyProfileSelect));
  $("#nivSelect").addEventListener("change",()=>vt(applyProfileSelect));
  $("#btnSchema").onclick=openSchema;

  // Import-Dialog
  $("#importCancel").onclick=()=>{ $("#importScrim").classList.remove("open"); pendingImport=null; };
  $("#importConfirm").onclick=doImport;
  document.querySelectorAll('input[name="impmode"]').forEach(r=>r.addEventListener("change",e=>{
    document.querySelectorAll("#importChoice .rcard").forEach(c=>c.classList.remove("sel"));
    e.target.closest(".rcard").classList.add("sel");
  }));
  // Druck-Dialog (mit »Als Prüfung speichern«)
  $("#printBlank").onclick=()=>{ const ex=maybeSaveFromPrint(); $("#printScrim").classList.remove("open"); if(printChoose) printChoose("blank",ex); };
  $("#printSolution").onclick=()=>{ const ex=maybeSaveFromPrint(); $("#printScrim").classList.remove("open"); if(printChoose) printChoose("solution",ex); };
  $("#printXlsx").onclick=()=>{ const ex=maybeSaveFromPrint(); $("#printScrim").classList.remove("open"); if(printChoose) printChoose("xlsx",ex); };   // Excel-Liste (.xlsx)
  $("#printCancel").onclick=()=>$("#printScrim").classList.remove("open");
  const pe=$("#prEco"); if(pe){ pe.checked=printEcoOn(); pe.onchange=()=>store.set(LS_PREFIX+"printeco", pe.checked?"1":"0"); }   // sparsam drucken (Musterlösung)
  // Edit-Dialog
  $("#editCancel").onclick=()=>{ selectNewAfterSave=false; $("#editScrim").classList.remove("open"); };
  $("#editSave").onclick=saveEdit;
  // ×-Knopf der Modul-Modals
  document.querySelectorAll(".pclose").forEach(b=>b.onclick=()=>{ b.closest(".scrim").classList.remove("open"); syncPanelButtons(); });
  // Scrim-Klick schließt das jeweilige Modal
  document.querySelectorAll(".scrim").forEach(s=>s.addEventListener("mousedown",e=>{ if(e.target===s){ s.classList.remove("open"); selectNewAfterSave=false; syncPanelButtons(); } }));
  // Escape schließt nur das oberste offene Modal. Das Info-Modal (.infoscrim) liegt
  // darüber und bringt sein eigenes Esc mit (infoKey → closeInfo) – solange es offen
  // ist, fasst dieser Handler die Panels nicht an (sonst schlösse ein Esc beides).
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape") return;
    if(document.querySelector(".infoscrim")) return;
    const open=[...document.querySelectorAll(".scrim.open")];
    if(open.length){ open[open.length-1].classList.remove("open"); selectNewAfterSave=false; syncPanelButtons(); }
  });
}

/* Druck-Dialog (Prüfungsbogen / Musterlösung) mit Callback statt window.prompt.
   Beim Druck der aktuellen Auswahl (ohne cb) kann sie direkt als Prüfung
   gespeichert werden; eine geladene Prüfung wird stattdessen aktualisiert. */
let printChoose=null;
function askPrintMode(cb){
  printChoose = cb || ((m,ex)=>printSheet(m,ex));
  const row=$("#prSaveRow");
  if(row){
    const forSelection=!cb; // cb gesetzt = Druck einer gespeicherten Prüfung (Snapshot)
    row.hidden=!forSelection||!selection.length;
    if(!row.hidden){
      const ex=exams.find(e=>e.id===loadedExamId);
      $("#prDate").value = ex ? (ex.date||todayISO()) : todayISO();
      $("#prLabel").value = ex ? (ex.label||"") : "";
      $("#prSaveLbl").textContent = ex ? `Geladene Prüfung (${fmtDate(ex.date)}) aktualisieren` : "Als Prüfung speichern";
      $("#prSaveChk").checked = true;
    }
  }
  const pe=$("#prEco"); if(pe) pe.checked=printEcoOn();
  $("#printScrim").classList.add("open");
}
function maybeSaveFromPrint(){
  const row=$("#prSaveRow");
  if(!row||row.hidden||!$("#prSaveChk").checked||!selection.length) return null;
  const date=$("#prDate").value||todayISO(), label=$("#prLabel").value;
  const hatte=!!exams.find(e=>e.id===loadedExamId);
  const ex=hatte?updateExamData(date,label):saveExamData(date,label);
  if(ex) toast(hatte?`Prüfung aktualisiert (${fmtDate(ex.date)})`:`Als Prüfung gespeichert (${fmtDate(ex.date)})`);
  return ex||null;
}

/* Modul-Panels öffnen als Modal-Fenster (Scrim); Buttons zeigen den Zustand */
const PANEL_BUTTONS=[
  ["#btnHelp","#helpScrim"],["#btnGrade","#graderScrim"],["#btnSchema","#schemaScrim"],
  ["#btnExams","#examsScrim"],["#btnSettings","#settingsScrim"],["#btnPreview","#previewScrim"]
];
function panelOpen(sel){ const s=$(sel); return !!s&&s.classList.contains("open"); }
function closePanel(sel){ const s=$(sel); if(s) s.classList.remove("open"); syncPanelButtons(); }
function openHelp(){
  $("#helpScrim").classList.add("open"); syncPanelButtons();
}
function syncPanelButtons(){
  PANEL_BUTTONS.forEach(([b,p])=>{
    const btn=$(b), pan=$(p); if(!btn||!pan) return;
    const open=pan.classList.contains("open");
    btn.classList.toggle("active",open);
    btn.setAttribute("aria-pressed",open?"true":"false");
  });
}
function renderAll(){
  syncProfileUI(); refreshKatList(); renderList(); syncSelUI(); syncFilterSummary();
  if(panelOpen("#graderScrim")) renderGrader();
  if(panelOpen("#schemaScrim")) renderSchema();
  if(panelOpen("#examsScrim")){ renderExams(); syncExamControls(); }
  if(panelOpen("#settingsScrim")) renderSettings();
  if(panelOpen("#previewScrim")) renderPreview();
  syncPanelButtons();
}

/* ---------- Fachrichtungs-/Profil-Auswahl ---------- */
function populateSelectors(){
  $("#frSelect").innerHTML=FR_LIST.map(f=>`<option value="${slug(f)}">${esc(f)}</option>`).join("");
  $("#nivSelect").innerHTML=NIVEAUS.map(n=>`<option value="${n.key}">${esc(n.label)}</option>`).join("");
}
function syncProfileUI(){
  const def=PROFILE_DEFS[profileId];
  $("#frSelect").value=slug(def.fr); $("#nivSelect").value=def.niveauKey;
  $("#profSub").textContent=`${drawTarget()} Pflanzen · max. ${fmtPts(drawTarget()*ptsPer())} P.`;
}
function applyProfileSelect(){
  const id=$("#frSelect").value+"_"+$("#nivSelect").value;
  if(PROFILE_DEFS[id]) switchProfile(id);
}
function applyDrawDefault(){ $("#drawCount").value=drawTarget(); $("#selTarget").textContent=drawTarget(); }

/* ---------- Prüfungsschema (Spalten/Punkte/Anzahl) ---------- */
function openSchema(){
  renderSchema();
  $("#schemaScrim").classList.add("open"); syncPanelButtons();
}
/* Editor-Reihenfolge: erst bewertete Spalten (cols-Reihenfolge = Spaltenfolge auf
   dem Bogen), dann die restlichen Felder (0 Punkte) in Standardreihenfolge. */
function ensureSchemaOrder(){
  if(!schemaOrder){
    const inCols=schema.cols.map(c=>c.key);
    schemaOrder=inCols.concat(FIELD_ORDER.filter(k=>!inCols.includes(k)));
  }
  // genau die vier bekannten Felder, keine Dubletten
  schemaOrder=schemaOrder.filter((k,i)=>FIELD_ORDER.includes(k)&&schemaOrder.indexOf(k)===i);
  FIELD_ORDER.forEach(k=>{ if(!schemaOrder.includes(k)) schemaOrder.push(k); });
}
function renderSchema(){
  $("#scAnzahl").value=schema.anzahl;
  ensureSchemaOrder();
  const host=$("#scFields"); host.innerHTML="";
  schemaOrder.forEach((k,idx)=>{
    const col=schema.cols.find(c=>c.key===k); const pts=col?col.pts:0;
    const row=el("div","scrow");
    row.innerHTML=`<span class="scorder">
        <button class="scmove" data-mv="up" data-i="${idx}" title="nach oben" aria-label="${FIELD_LABEL[k]} nach oben"${idx===0?" disabled":""}>▲</button>
        <button class="scmove" data-mv="down" data-i="${idx}" title="nach unten" aria-label="${FIELD_LABEL[k]} nach unten"${idx===schemaOrder.length-1?" disabled":""}>▼</button>
      </span>
      <span class="scname">${FIELD_LABEL[k]}</span>
      <input class="scpts" type="text" inputmode="decimal" value="${fmtPts(pts)}" data-k="${k}" aria-label="Punkte ${FIELD_LABEL[k]}"><span class="scp">P.</span>`;
    host.appendChild(row);
  });
  host.querySelectorAll(".scpts").forEach(inp=>inp.onchange=updateSchema);
  host.querySelectorAll(".scmove").forEach(b=>b.onclick=()=>moveSchemaField(+b.dataset.i,b.dataset.mv));
  $("#scAnzahl").onchange=updateSchema;
  $("#scSum").textContent=`${fmtPts(ptsPer())} P. je Pflanze · max. ${fmtPts(schema.anzahl*ptsPer())} P. gesamt`;
}
function moveSchemaField(i,dir){
  ensureSchemaOrder();
  const j=dir==="up"?i-1:i+1;
  if(j<0||j>=schemaOrder.length) return;
  [schemaOrder[i],schemaOrder[j]]=[schemaOrder[j],schemaOrder[i]];
  updateSchema();
}
function updateSchema(){
  ensureSchemaOrder();
  const anzahl=Math.max(1,Math.round(parseFloat($("#scAnzahl").value)||drawTarget()));
  const ptsByKey={};
  $("#scFields").querySelectorAll(".scpts").forEach(inp=>{
    let v=parseFloat(String(inp.value).replace(",",".")); if(isNaN(v)) v=0;
    ptsByKey[inp.dataset.k]=Math.max(0,Math.min(20,Math.round(v*100)/100));
  });
  const cols=schemaOrder.map(k=>({key:k,pts:ptsByKey[k]!=null?ptsByKey[k]:0})).filter(c=>c.pts>0);
  if(!cols.length){ toast("Mindestens ein Bewertungsfeld mit Punkten nötig",true); renderSchema(); return; }
  schema.anzahl=anzahl; schema.cols=cols; scaleCfg=schema.scale;
  markDirty(); applyDrawDefault(); renderSchema(); syncProfileUI(); renderList(); syncSelUI();
  if(panelOpen("#graderScrim")) renderGrader();
}

/* ---------- Start ---------- */
(function boot(){
  try{
    populateSelectors();
    loadSettings();
    try{ localStorage.removeItem("pbw.theme"); }catch(e){}   // Design folgt nur noch dem System – eine alte gespeicherte Wahl entfernen
    loadExams();
    const pid=store.get(LS_PREFIX+"profile");
    loadProfile(pid&&PROFILE_DEFS[pid]?pid:"gemuesebau_gaertner");
    applyDrawDefault();
    refresh(); wire(); renderAll();
  }catch(e){
    document.body.innerHTML='<div style="max-width:640px;margin:80px auto;font-family:sans-serif;color:#22352b">'+
      '<h2>Start fehlgeschlagen</h2><pre>'+esc(e.message)+'</pre></div>';
  }
})();
window.pickExcel=pickExcel;
window.resetToDefault=resetToDefault;
window.importJsonData=importJsonData; // für Datei-Import und Smoke-Test
window.importJsonText=importJsonText; // Smoke-Test: Lernstand-Datei des Lern-Tools wird abgewiesen
window.exportXlsx=exportXlsx;           // Excel-Export der Prüfung (Druck-Dialog), Smoke-Test
window.exportListXlsx=exportListXlsx;   // Gesamt-Export der Liste (Verwaltung), Smoke-Test
function swIdle(){ return selection.length===0 && !document.querySelector(".scrim.open, .infoscrim, .lbscrim") && document.visibilityState!=="hidden"; }
window.__swUpdate=swUpdate; window.__swReloadHook=fn=>{ swReload = fn || (()=>{ try{ location.reload(); }catch(e){} }); };
window.__setJsonp=fn=>{ jsonp = fn || ((...a)=>jsonpGet(...a)); };   // Smoke-Test: Wikipedia-Antworten ohne Netz vorgeben
window.wikiCache=wikiCache;
window.wikiCandidates=wikiCandidates; window.wikiGenusCandidates=wikiGenusCandidates;   // Smoke-Test: Gattungs-Notnagel, Rang-Kürzel
window.genusArticleOk=genusArticleOk; window.taxonName=taxonName; window.binomEpithet=binomEpithet; window.synCards=synCards; window.plantArticle=plantArticle;
