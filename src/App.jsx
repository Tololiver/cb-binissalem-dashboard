// TOLOLIVER DASHBOARD v3 — Supabase + Todas las mejoras
import { useState, useRef, useEffect, useCallback, useContext, createContext, Fragment, Component } from "react";

class ErrorBoundary extends Component{
  constructor(p){super(p);this.state={error:null};}
  static getDerivedStateFromError(e){return{error:e};}
  render(){
    if(this.state.error){
      return <div style={{padding:24,color:"#ef4444",fontFamily:"DM Mono",fontSize:13}}>
        <p style={{fontWeight:700,marginBottom:8}}>Error en componente:</p>
        <p style={{color:"#94a3b8"}}>{this.state.error?.message}</p>
        <button onClick={()=>this.setState({error:null})} style={{marginTop:14,padding:"6px 14px",borderRadius:7,border:"1px solid #ef4444",background:"transparent",color:"#ef4444",cursor:"pointer"}}>Reintentar</button>
      </div>;
    }
    return this.props.children;
  }
}
import { createClient } from "@supabase/supabase-js";
import {
  LayoutDashboard, Calendar, BarChart2, Dumbbell, Users, BookOpen, PenTool,
  Sun, Moon, Plus, Check, X, Activity, Target, Upload, ChevronRight, ChevronLeft,
  Trash2, RotateCcw, Edit2, Trophy, Shield, Wifi, WifiOff, Loader, Link,
  Search, ExternalLink, Globe, Save, Star, Zap, Image, FileText, Printer,
  Copy, Brain, ChevronDown, Camera, BookmarkPlus
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import * as XLSX from "xlsx";

/* ── SUPABASE ─────────────────────────────────────────────── */
const sb = createClient(
  "https://ckznrzmuxwbuixrbjsnw.supabase.co",
  "sb_publishable_Tz9Qvz8a-FxqN3Vp0PdbKw_Qzzp4cZ5"
);

/* ── BIBLIOTECA DE EJERCICIOS (tablas Supabase) ──────────────── */
const BIB_BUCKET="ejercicios-media";
const BIB_MAX_IMG=4;
const BIB_CATS=["Mini","Cadet","Senior"];
const BIB_FASES=[["calentamiento","Calentamiento"],["principal","Parte principal"],["final","Final"],["cualquiera","Cualquiera"]];
const bibIntToDiff=n=>!n?"":n<=2?"Básico":n===3?"Medio":"Alto";
const bibTeamCat=c=>{const s=String(c||"").toLowerCase();if(!s)return"";if(s.startsWith("cad"))return"Cadet";if(s.startsWith("mini"))return"Mini";if(s.startsWith("sen")||s.startsWith("sén"))return"Senior";return c;};
const bibSlug=name=>String(name||"ejercicio").normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")+"-"+Date.now().toString(36);
function bibMap(r,tipMap,mediaMap){
  const tipos=(r.tipologia_ids||[]).map(id=>tipMap[id]).filter(Boolean);
  const media=mediaMap[r.id]||[];
  return{id:r.id,name:r.nombre,cat:tipos[0]||"Sin clasificar",tipos,dur:r.duracion_min?r.duracion_min+"'":"",min:r.duracion_min||"",
    diff:bibIntToDiff(r.intensidad),desc:r.descripcion||"",images:media.map(m=>m.url),media,estado:r.estado,
    categorias:r.categorias||[],fase:r.fase_sesion||"",row:r};
}
async function bibLoad(){
  const[r1,r2,r3]=await Promise.all([
    sb.from("ejercicios").select("*").order("nombre"),
    sb.from("tipologias").select("*").order("id"),
    sb.from("ejercicio_media").select("*").order("orden"),
  ]);
  const err=r1.error||r2.error||r3.error;if(err)throw err;
  const tipMap=Object.fromEntries((r2.data||[]).map(t=>[t.id,t.nombre]));
  const mediaMap={};
  (r3.data||[]).forEach(m=>{const url=sb.storage.from(BIB_BUCKET).getPublicUrl(m.storage_path).data.publicUrl;(mediaMap[m.ejercicio_id]=mediaMap[m.ejercicio_id]||[]).push({...m,url});});
  return{tipologias:r2.data||[],list:(r1.data||[]).map(r=>bibMap(r,tipMap,mediaMap))};
}
async function bibSave(id,fields,mediaItems=[],removedMedia=[]){
  let exId=id;
  if(id){const{error}=await sb.from("ejercicios").update(fields).eq("id",id);if(error)throw error;}
  else{const{data,error}=await sb.from("ejercicios").insert({...fields,slug:bibSlug(fields.nombre)}).select("id").single();if(error)throw error;exId=data.id;}
  for(const m of removedMedia){
    const{error}=await sb.from("ejercicio_media").delete().eq("id",m.id);if(error)throw error;
    await sb.storage.from(BIB_BUCKET).remove([m.storage_path]);
  }
  for(let i=0;i<mediaItems.length;i++){
    const it=mediaItems[i];const orden=i+1;const pie=(it.pie||"").trim()||null;
    if(it.id){
      if(it.orden!==orden||(it.pieOrig||null)!==pie){
        const{error}=await sb.from("ejercicio_media").update({orden,pie}).eq("id",it.id);if(error)throw error;
      }
    }else{
      const blob=await (await fetch(it.dataUrl)).blob();
      const ext=blob.type==="image/png"?"png":"jpg";
      const path=`${exId}/${Date.now()}_${i}.${ext}`;
      const up=await sb.storage.from(BIB_BUCKET).upload(path,blob,{contentType:blob.type||"image/jpeg"});
      if(up.error)throw up.error;
      const{error}=await sb.from("ejercicio_media").insert({ejercicio_id:exId,tipo:"pizarra",storage_path:path,orden,pie});
      if(error)throw error;
    }
  }
  return exId;
}

/* ── CONTEXTS ─────────────────────────────────────────────── */
const ThemeCtx = createContext();
const AppCtx   = createContext();
const DataCtx  = createContext();
const useTheme      = () => useContext(ThemeCtx);
const useAppContext = () => useContext(AppCtx)||{teamId:"mini_masc",teamsConfig:{"mini_masc":{nombre:"Mini Masculino",reglamento:"FBIB_MINI",color:"#f97316"},"cadete_masc":{nombre:"Cadete Masculino",reglamento:"FIBA",color:"#8b5cf6"}}};
const useData       = () => useContext(DataCtx);

const DARK  = { bg:"#07070f",card:"#111120",card2:"#181828",nav:"#09091a",border:"#1f1f38",border2:"#252542",text:"#e2e8f0",sub:"#64748b",muted:"#374151",accent:"#f97316",mode:"dark",tableHead:"#0e0e1f",rowHover:"rgba(249,115,22,.04)",inputBg:"#181828" };
const LIGHT = { bg:"#f0f2f5",card:"#ffffff",card2:"#f8fafc",nav:"#1e293b",border:"#e2e8f0",border2:"#cbd5e1",text:"#0f172a",sub:"#64748b",muted:"#94a3b8",accent:"#f97316",mode:"light",tableHead:"#f8fafc",rowHover:"rgba(249,115,22,.04)",inputBg:"#ffffff" };

/* ── DEFAULT DATA ─────────────────────────────────────────── */
// Campos: pj=partidos jugados, pt=puntos totales, min=minutos totales
// tl_i/tl_m=tiros libres intentados/metidos, t2_i/t2_m=tiros 2, t3_i/t3_m=tiros 3
// fc=faltas cometidas totales
// Calculados: min_p=min/pj, pts_p=pt/pj, tl%=tl_m/tl_i, t2%=t2_m/t2_i, t3%=t3_m/t3_i, fc_p=fc/pj
const emptyStats=()=>({pj:0,pt:0,min:0,tl_i:0,tl_m:0,t2_i:0,t2_m:0,t3_i:0,t3_m:0,fc:0});
const calcStats=p=>{
  const pj=p.pj||0;
  const tl_m=p.tl_m||0,tl_i=p.tl_i||0,tl_f=tl_i-tl_m;
  const t2_m=p.t2_m||0,t2_i=p.t2_i||0,t2_f=t2_i-t2_m;
  const t3_m=p.t3_m||0,t3_i=p.t3_i||0,t3_f=t3_i-t3_m;
  const tc_i=t2_i+t3_i;
  const pt=p.pt||0;
  // PIR (FIBA): PT + RD + RO + AST + ROB + TAP + FC_rec - TL_f - T2_f - T3_f - TO - FC_com
  // Since we don't have rebounds/assists yet, use scoring efficiency contribution
  const pir=pj?+(( pt + t2_m + t3_m + tl_m - tl_f - t2_f - t3_f ) / pj ).toFixed(1):0;
  // eFG% = (T2M + 1.5xT3M) / (T2I + T3I)  — effective field goal %
  const efg=tc_i?+(((t2_m+1.5*t3_m)/tc_i)*100).toFixed(1):0;
  // TS% = PT / (2 x (TC_i + 0.44xTL_i))  — true shooting %
  const tsDen=2*(tc_i+0.44*tl_i);
  const ts=tsDen?+((pt/tsDen)*100).toFixed(1):0;
  return{
    min_p:pj?+(p.min/pj).toFixed(1):0,
    pts_p:pj?+(pt/pj).toFixed(1):0,
    tl_pct:tl_i?+((tl_m/tl_i)*100).toFixed(1):0,
    t2_pct:t2_i?+((t2_m/t2_i)*100).toFixed(1):0,
    t3_pct:t3_i?+((t3_m/t3_i)*100).toFixed(1):0,
    fc_p:pj?+(p.fc/pj).toFixed(1):0,
    pir,efg,ts,
  };
};
const DP = [
  {id:1, name:"Joan Mir Crespí",      num:4,  pos:"Base",      active:true,  lesionado:false,equipo:"A",pj:18,pt:223,min:486,tl_i:42,tl_m:34,t2_i:78,t2_m:52,t3_i:38,t3_m:14,fc:32},
  {id:2, name:"Toni Alcover Pons",    num:7,  pos:"Escolta",   active:true,  lesionado:false,equipo:"A",pj:17,pt:173,min:425,tl_i:28,tl_m:20,t2_i:64,t2_m:40,t3_i:45,t3_m:17,fc:28},
  {id:3, name:"Marc Rosselló Vich",   num:11, pos:"Alero",     active:true,  lesionado:false,equipo:"A",pj:18,pt:157,min:392,tl_i:22,tl_m:16,t2_i:55,t2_m:34,t3_i:32,t3_m:11,fc:35},
  {id:4, name:"Pau Vicens Fiol",      num:14, pos:"Ala-Pívot", active:true,  lesionado:false,equipo:"A",pj:16,pt:120,min:368,tl_i:38,tl_m:28,t2_i:72,t2_m:48,t3_i:8, t3_m:2, fc:42},
  {id:5, name:"Biel Moyà Llull",      num:21, pos:"Pívot",     active:true,  lesionado:false,equipo:"A",pj:18,pt:113,min:340,tl_i:52,tl_m:38,t2_i:68,t2_m:48,t3_i:2, t3_m:0, fc:48},
  {id:6, name:"Andreu Pons Amengual", num:8,  pos:"Base",      active:true,  lesionado:false,equipo:"A",pj:17,pt:155,min:408,tl_i:30,tl_m:22,t2_i:58,t2_m:36,t3_i:42,t3_m:15,fc:30},
  {id:7, name:"Miquel Bestard Sans",  num:15, pos:"Escolta",   active:true,  lesionado:false,equipo:"A",pj:16,pt:138,min:372,tl_i:24,tl_m:18,t2_i:62,t2_m:40,t3_i:36,t3_m:13,fc:26},
  {id:8, name:"Rafel Perelló Reus",   num:3,  pos:"Alero",     active:true,  lesionado:false,equipo:"A",pj:15,pt:102,min:318,tl_i:18,tl_m:13,t2_i:48,t2_m:30,t3_i:28,t3_m:9, fc:22},
  {id:9, name:"Arnau Sastre Munar",   num:23, pos:"Ala-Pívot", active:true,  lesionado:false,equipo:"A",pj:14,pt:76, min:280,tl_i:16,tl_m:11,t2_i:44,t2_m:28,t3_i:10,t3_m:3, fc:30},
  {id:10,name:"Tomeu Ramis Fiol",     num:33, pos:"Pívot",     active:true,  lesionado:false,equipo:"A",pj:15,pt:63, min:255,tl_i:24,tl_m:16,t2_i:40,t2_m:26,t3_i:0, t3_m:0, fc:38},
  {id:11,name:"Xavi Colom Ferrer",    num:9,  pos:"Escolta",   active:false, lesionado:false,equipo:"A",pj:8, pt:46, min:182,tl_i:10,tl_m:7, t2_i:22,t2_m:13,t3_i:18,t3_m:6, fc:12},
  {id:12,name:"Jaume Morro Pujol",    num:17, pos:"Alero",     active:true,  lesionado:false,equipo:"A",pj:16,pt:126,min:348,tl_i:20,tl_m:14,t2_i:52,t2_m:32,t3_i:30,t3_m:10,fc:24},
];
const DS = [
  {id:1,date:"2025-04-08",type:"Técnico-Táctico",dur:90,title:"Presentación + Ataque posicional",notes:"",exs:["Calentamiento 15'","Sistemas ofensivos 40'","5v5 restringido 25'","Vuelta calma 10'"]},
  {id:2,date:"2025-04-10",type:"Físico",          dur:75,title:"Fuerza general + Resistencia",    notes:"",exs:["Activación 10'","Circuito fuerza 30'","Carrera aeróbica 20'","Estiramientos 15'"]},
  {id:3,date:"2025-04-11",type:"Técnico",         dur:60,title:"Tiro individual + Bote",          notes:"",exs:["Calentamiento 10'","Spot shooting 20'","Bote y finalizaciones 20'","Tiro libre 10'"]},
  {id:4,date:"2025-04-15",type:"Táctico",         dur:90,title:"Defensa individual + Press 2-2-1",notes:"",exs:["Calentamiento 10'","1v1 defensivo 20'","Press 2-2-1 25'","Situaciones partido 30'","Vuelta 5'"]},
];
const DM = [
  {id:1,date:"2025-04-12",rival:"CB Inca A",       location:"Casa",  pts_us:78,pts_them:65},
  {id:2,date:"2025-04-19",rival:"Bàsquet Lloseta", location:"Fuera", pts_us:72,pts_them:70},
  {id:3,date:"2025-04-26",rival:"CB Pollença A",   location:"Casa",  pts_us:81,pts_them:75},
];
// attDates: { "YYYY-MM-DD": [playerId, ...] }
const DA = {};
const DEFAULT_QUINTETS = [
  {id:1,name:"Quinteto 1",lineup:{}},
  {id:2,name:"Quinteto 2",lineup:{}},
  {id:3,name:"Quinteto 3",lineup:{}},
  {id:4,name:"Quinteto 4",lineup:{}},
  {id:5,name:"Quinteto 5",lineup:{}},
];
const DEFAULT_RECURSOS = [
  {id:1,title:"FastModel Sports",        url:"https://fastmodelsports.com",        desc:"Base de datos de jugadas NBA/FIBA con diagramas interactivos",tags:["jugadas","NBA","FIBA","diagramas"]},
  {id:2,title:"Breakthrough Basketball", url:"https://breakthroughbasketball.com", desc:"Ejercicios, drills y sistemas de juego para todos los niveles",tags:["ejercicios","sistemas","educación"]},
  {id:3,title:"FBIB",                   url:"https://fbib.es",                     desc:"Federació de Bàsquet de les Illes Balears",                   tags:["federación","Baleares","estadísticas"]},
  {id:4,title:"FEB",                    url:"https://feb.es",                      desc:"Federación Española de Baloncesto",                           tags:["federación","España","noticias"]},
  {id:5,title:"ACB",                    url:"https://acb.com",                     desc:"Liga ACB — resultados, estadísticas y clasificación",         tags:["ACB","estadísticas","resultados"]},
];

/* ── STATIC DATA ──────────────────────────────────────────── */
const MESOS=[
  {id:1,name:"Preparación General",    s:"Sem 1", e:"Sem 4", type:"Pretemporada",weeks:4, color:"#3b82f6",goal:"Base física y adaptación motriz"},
  {id:2,name:"Preparación Específica", s:"Sem 5", e:"Sem 8", type:"Pretemporada",weeks:4, color:"#8b5cf6",goal:"Trabajo técnico-táctico intensivo"},
  {id:3,name:"Competición I",          s:"Sem 9", e:"Sem 20",type:"Temporada",   weeks:12,color:"#f97316",goal:"Rendimiento competitivo sostenido"},
  {id:4,name:"Recuperación Activa",    s:"Sem 21",e:"Sem 22",type:"Transición",  weeks:2, color:"#10b981",goal:"Descarga y regeneración"},
  {id:5,name:"Playoffs",               s:"Sem 23",e:"Sem 34",type:"Playoffs",    weeks:12,color:"#ef4444",goal:"Pico de forma – Fase final"},
];
// Mar=2 Mié=3 Jue=4 Vie=5
const TRAIN_DAYS = [1,2,4];
const TRAIN_DAY_NAMES = {1:"Lun",2:"Mar",4:"Jue"};
const SEASON_START = new Date(2025,8,1);  // Sep 1 2025 local time
const SEASON_END   = new Date(2027,5,30); // Jun 30 2027 local time
function generateTrainingDates(){
  const dates=[];
  const cur=new Date(SEASON_START.getFullYear(),SEASON_START.getMonth(),SEASON_START.getDate());
  const endDate=new Date(SEASON_END.getFullYear(),SEASON_END.getMonth(),SEASON_END.getDate());
  while(cur<=endDate){
    if(TRAIN_DAYS.includes(cur.getDay())){
      const y=cur.getFullYear(),mo=String(cur.getMonth()+1).padStart(2,"0"),d=String(cur.getDate()).padStart(2,"0");
      dates.push(`${y}-${mo}-${d}`);
    }
    cur.setDate(cur.getDate()+1);
  }
  return dates;
}
const ALL_TRAINING_DATES = generateTrainingDates();

const MICRO_DAYS=["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
const MICRO=[
  {type:"Libre",           intens:"—",          focus:"Descanso activo",           color:"#4b5563"},
  {type:"Técnico-Táctico", intens:"Media-Alta", focus:"Ataque + sistemas",         color:"#f97316"},
  {type:"Técnico",         intens:"Media",      focus:"Tiro y bote",               color:"#f59e0b"},
  {type:"Físico",          intens:"Alta",       focus:"Fuerza / Potencia",         color:"#3b82f6"},
  {type:"Táctico",         intens:"Media",      focus:"Defensa / Sistemas",        color:"#8b5cf6"},
  {type:"Partido",         intens:"Máxima",     focus:"Competición",               color:"#ef4444"},
  {type:"Recuperación",    intens:"Mínima",     focus:"Regenerativo post-partido", color:"#10b981"},
];
const ML=[10,85,65,75,60,100,15];
const DEFAULT_PLAYS=[
  {id:1,name:"Horns Flex",     cat:"Ataque",  desc:"Dos pívots en codo, base arriba. Múltiples opciones de corte, bloqueo y penetración.",tags:["Pick & Roll","Bloqueos"],images:[]},
  {id:2,name:"Box BLOB",       cat:"Especial",desc:"Saque de banda desde zona. Formación en caja con múltiples opciones de corte y tiro.",tags:["Lateral","Zona baja"],images:[]},
  {id:3,name:"Match-Up Zone",  cat:"Defensa", desc:"Zona híbrida adaptativa. Alta comunicación entre jugadores.",tags:["Zona","Comunicación"],images:[]},
  {id:4,name:"Princeton Base", cat:"Ataque",  desc:"Sistema de bajo poste con backdoors continuos y bloqueos cruzados en esquina.",tags:["Sistema","Backdoor"],images:[]},
  {id:5,name:"ATO #14",        cat:"Especial",desc:"After timeout. Bloqueo doble para tirador de 3 en esquina.",tags:["ATO","Tiro 3"],images:[]},
  {id:6,name:"Press 1-2-1-1",  cat:"Defensa", desc:"Press full court con trampa lateral. Ideal para recuperar partido en últimos minutos.",tags:["Press","Trampa"],images:[]},
];
const DEFAULT_EJS=[
  {id:1, name:"Tiro en forma",         cat:"Técnico",     dur:"15'",diff:"Básico",desc:"Mecánica de tiro con corrección de follow-through.",images:[]},
  {id:2, name:"1v1 desde cono",        cat:"Técnico",     dur:"20'",diff:"Medio", desc:"Bote desde cono lateral, finalización variada.",images:[]},
  {id:3, name:"Pick & Roll 2v2",       cat:"Táctico",     dur:"25'",diff:"Medio", desc:"Bloqueador y base ejecutan P&R. Progresión a 3v3.",images:[]},
  {id:4, name:"Defensa 1v1 perímetro", cat:"Táctico",     dur:"20'",diff:"Medio", desc:"Posición defensiva, footwork, no ceder línea de base.",images:[]},
  {id:5, name:"Circuito de fuerza",    cat:"Físico",      dur:"30'",diff:"Alto",  desc:"6 estaciones: sentadillas, prensa, peso muerto, dominadas, abdominales, saltos.",images:[]},
  {id:6, name:"Series 4x30m",          cat:"Físico",      dur:"20'",diff:"Alto",  desc:"Sprint a máxima intensidad con recuperación de 2' entre series.",images:[]},
  {id:7, name:"Movilidad y Stretching",cat:"Recuperación",dur:"30'",diff:"Básico",desc:"Movilidad articular, estiramientos dinámicos y estáticos.",images:[]},
  {id:8, name:"TL bajo presión",       cat:"Mental",      dur:"15'",diff:"Medio", desc:"Tiro libre tras ejercicio físico intenso. Series 2+2.",images:[]},
  {id:9, name:"3v2 – 2v1 continuo",   cat:"Táctico",     dur:"20'",diff:"Medio", desc:"Transición ofensiva y defensiva en continuidad.",images:[]},
  {id:10,name:"Spot Shooting",         cat:"Técnico",     dur:"20'",diff:"Básico",desc:"5 posiciones fijas, 5 tiros por posición, 3 series.",images:[]},
  {id:11,name:"4v4 restringido",       cat:"Táctico",     dur:"25'",diff:"Alto",  desc:"Juego con restricciones: máx. 2 botes, pase interior obligatorio.",images:[]},
  {id:12,name:"Foam Roller + PNF",     cat:"Recuperación",dur:"20'",diff:"Básico",desc:"2 minutos por grupo muscular. Estiramientos PNF.",images:[]},
];
const CS=[
  {id:"PG",abbr:"B", name:"Base",      x:200,y:105},
  {id:"SG",abbr:"E", name:"Escolta",   x:345,y:185},
  {id:"SF",abbr:"A", name:"Alero",     x:55, y:185},
  {id:"PF",abbr:"AP",name:"Ala-Pívot", x:305,y:285},
  {id:"C", abbr:"P", name:"Pívot",     x:95, y:285},
];
const TC={"Técnico-Táctico":"#f97316","Físico":"#3b82f6","Técnico":"#f59e0b","Táctico":"#8b5cf6","Recuperación":"#10b981","Partido":"#ef4444","Mental":"#06b6d4","Libre":"#4b5563"};
const CC={"Técnico":"#f59e0b","Táctico":"#8b5cf6","Físico":"#3b82f6","Recuperación":"#10b981","Mental":"#06b6d4"};
const DC={"Básico":"#10b981","Medio":"#f59e0b","Alto":"#ef4444"};
const PC={"Ataque":"#f97316","Defensa":"#3b82f6","Especial":"#8b5cf6"};
const POC={"Base":"#3b82f6","Escolta":"#8b5cf6","Alero":"#f97316","Ala-Pívot":"#10b981","Pívot":"#ef4444"};
const DC2=["#f97316","#ef4444","#3b82f6","#10b981","#f8fafc","#111120"];
const TAG_COLORS=["#f97316","#3b82f6","#8b5cf6","#10b981","#ef4444","#f59e0b","#06b6d4","#ec4899"];
const tagColor=t=>TAG_COLORS[Math.abs([...String(t)].reduce((a,c)=>a+c.charCodeAt(0),0))%TAG_COLORS.length];

/* ── GLOBAL STYLES ────────────────────────────────────────── */
function GS({th}){return <style>{`
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}html,body,#root{height:100%}
  html,body{overflow-x:hidden}  body{font-family:'Inter',sans-serif;background:${th.bg};color:${th.text}}
  ::-webkit-scrollbar{width:5px;height:5px}::-webkit-scrollbar-track{background:${th.card}}
  ::-webkit-scrollbar-thumb{background:${th.border2};border-radius:3px}::-webkit-scrollbar-thumb:hover{background:#f97316}
  input,select,textarea{background:${th.inputBg}!important;border:1px solid ${th.border2}!important;color:${th.text}!important;border-radius:8px;padding:8px 12px;outline:none;font-family:'Inter',sans-serif;font-size:13px;width:100%;transition:border-color .15s}
  input:focus,select:focus,textarea:focus{border-color:#f97316!important;box-shadow:0 0 0 3px rgba(249,115,22,.15)}
  option{background:${th.card};color:${th.text}}
  .card{background:${th.card};border:1px solid ${th.border};border-radius:14px}
  .card2{background:${th.card2};border:1px solid ${th.border};border-radius:10px}
  .hrow:hover{background:${th.rowHover}!important}
  .nav-item{display:flex;align-items:center;gap:10px;padding:9px 20px;cursor:pointer;border-right:3px solid transparent;transition:all .15s}
  .nav-item:hover{background:rgba(249,115,22,.07);border-right-color:rgba(249,115,22,.3)}
  .nav-item.active{background:rgba(249,115,22,.13);border-right-color:#f97316}
  .cl{transition:transform .2s,box-shadow .2s;cursor:pointer}.cl:hover{transform:translateY(-2px);box-shadow:0 10px 30px rgba(0,0,0,.2)}
  @keyframes spin{to{transform:rotate(360deg)}}
  @media print{.no-print{display:none!important}.print-only{display:block!important}}

  /* ── RESPONSIVE ── */
  .close-sidebar{display:none}
  /* iOS safe areas — Dynamic Island / notch / home indicator */
  @supports(padding-top: env(safe-area-inset-top)){
    .sidebar{padding-top: env(safe-area-inset-top)!important;}
  }
  .mobile-topbar{display:none!important}

  /* Tablet ≤900px */
  @media(max-width:900px){
    .sidebar{
      position:fixed!important;left:0;top:0;width:250px!important;
      height:100dvh!important;z-index:200;
      transform:translateX(-100%);transition:transform .28s cubic-bezier(.4,0,.2,1);
      box-shadow:4px 0 24px rgba(0,0,0,.35)!important;
    }
    .sidebar.open{transform:translateX(0)!important;}
    .mobile-topbar{display:flex!important;}
    .close-sidebar{display:flex!important;}
    main{padding:14px 12px!important;}
    .card{border-radius:10px!important;}
    /* Overlay when sidebar open */
    .sidebar-overlay{display:block!important;}
  }

  /* Móvil ≤600px */
  @media(max-width:600px){
    .sidebar{width:82vw!important;max-width:300px!important;}
    main{padding:10px 8px!important;}
    h2{font-size:22px!important;}
    /* Tables get horizontal scroll */
    .card table{min-width:500px;}
    /* Stack all 2-col grids */
    .r2col{grid-template-columns:1fr!important;}
    /* KPI grids: 2 col on mobile */
    .kpi4{grid-template-columns:1fr 1fr!important;}
    .kpi3{grid-template-columns:1fr 1fr!important;}
    /* Sections headers */
    .sh-right{display:none!important;}
  }

  /* Named responsive grid classes */
  .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
  .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
  .g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  @media(max-width:900px){
    .g4{grid-template-columns:1fr 1fr!important;}
    .g3{grid-template-columns:1fr 1fr!important;}
    .g2{grid-template-columns:1fr!important;}
  }
  @media(max-width:600px){
    .g4{grid-template-columns:1fr 1fr!important;}
    .g3{grid-template-columns:1fr!important;}
    .g2{grid-template-columns:1fr!important;}
  }

  /* Overlay */
  .sidebar-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:199;backdrop-filter:blur(2px)}
  
  /* Touch-friendly buttons on mobile */
  @media(max-width:600px){
    button{min-height:36px;}
    input,select,textarea{font-size:16px!important;} /* prevent iOS zoom */
  }
`}</style>;}

/* ── SHARED UI ────────────────────────────────────────────── */
function Badge({children,color="#f97316",sm}){return <span style={{background:color+"1e",color,border:`1px solid ${color}40`,borderRadius:5,padding:sm?"1px 6px":"2px 9px",fontSize:sm?10:11,fontWeight:700,fontFamily:"Barlow Condensed,sans-serif",letterSpacing:.4,whiteSpace:"nowrap",display:"inline-block"}}>{children}</span>;}
function Btn({children,onClick,variant="primary",sm,icon,disabled,style:sx}){
  const S={primary:{bg:"#f97316",color:"#fff",border:"none"},ghost:{bg:"transparent",color:"#64748b",border:"1px solid #374151"},danger:{bg:"rgba(239,68,68,.1)",color:"#ef4444",border:"1px solid rgba(239,68,68,.3)"},success:{bg:"rgba(16,185,129,.1)",color:"#10b981",border:"1px solid rgba(16,185,129,.3)"}}[variant]||{bg:"#f97316",color:"#fff",border:"none"};
  return <button disabled={disabled} onClick={onClick} style={{display:"flex",alignItems:"center",gap:6,padding:sm?"5px 12px":"8px 18px",background:S.bg,color:S.color,border:S.border,borderRadius:8,cursor:disabled?"not-allowed":"pointer",fontWeight:700,fontSize:sm?12:14,letterSpacing:.4,opacity:disabled?.45:1,whiteSpace:"nowrap",fontFamily:"Barlow Condensed,sans-serif",...sx}}>{icon}{children}</button>;
}
function SH({title,sub,right}){const{th}=useTheme();return <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}><div><h2 style={{fontFamily:"Barlow Condensed,sans-serif",fontSize:30,fontWeight:800,color:th.text,letterSpacing:1,textTransform:"uppercase",lineHeight:1}}>{title}</h2>{sub&&<p style={{color:th.muted,fontSize:12,marginTop:4}}>{sub}</p>}</div>{right&&<div style={{flexShrink:0,marginLeft:16}}>{right}</div>}</div>;}
function TB({tabs,active,onChange}){const{th}=useTheme();return <div style={{display:"flex",gap:6,marginBottom:20,flexWrap:"wrap"}}>{tabs.map(([id,lbl])=><button key={id} onClick={()=>onChange(id)} style={{padding:"7px 20px",borderRadius:8,border:"none",cursor:"pointer",fontWeight:700,fontSize:13,fontFamily:"Barlow Condensed,sans-serif",background:active===id?"#f97316":th.card2,color:active===id?"#fff":th.sub,transition:"all .15s"}}>{lbl}</button>)}</div>;}
function Lbl({children}){return <label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:5,fontFamily:"Barlow Condensed,sans-serif",textTransform:"uppercase",letterSpacing:.5}}>{children}</label>;}
function SyncBadge({status}){const cfg={saving:{icon:<Loader size={11} style={{animation:"spin 1s linear infinite"}}/>,label:"Guardando…",color:"#f59e0b"},saved:{icon:<Wifi size={11}/>,label:"Sincronizado ✓",color:"#10b981"},offline:{icon:<WifiOff size={11}/>,label:"Sin conexión",color:"#ef4444"},loading:{icon:<Loader size={11} style={{animation:"spin 1s linear infinite"}}/>,label:"Cargando…",color:"#64748b"}}[status]||{};return <div style={{display:"flex",alignItems:"center",gap:5,padding:"4px 10px",borderRadius:20,background:cfg.color+"18",border:`1px solid ${cfg.color}35`}}><span style={{color:cfg.color}}>{cfg.icon}</span><span style={{fontSize:11,color:cfg.color,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700,letterSpacing:.3}}>{cfg.label}</span></div>;}

/* ── IMAGE UPLOAD HELPER ──────────────────────────────────── */
function ImageUploader({images,setImages,max=4}){
  const{th}=useTheme();
  const ref=useRef();
  const handleFiles=files=>{
    const arr=[...files].slice(0,max-images.length);
    arr.forEach(f=>{
      if(!f.type.startsWith("image/"))return;
      if(f.size>2*1024*1024){alert("La imagen es demasiado grande. Máximo 2MB. Usa una imagen más pequeña o comprimida.");return;}
      const r=new FileReader();
      r.onload=e=>setImages(prev=>[...prev,e.target.result].slice(0,max));
      r.onerror=()=>alert("Error leyendo la imagen. Prueba con otro archivo.");
      r.readAsDataURL(f);
    });
  };
  return <div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:8}}>
      {images.map((img,i)=><div key={i} style={{position:"relative",width:80,height:80,borderRadius:8,overflow:"hidden",border:`1px solid ${th.border}`}}>
        <img src={img} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>
        <button onClick={()=>setImages(prev=>prev.filter((_,j)=>j!==i))} style={{position:"absolute",top:2,right:2,width:18,height:18,borderRadius:9,background:"rgba(239,68,68,.9)",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:10}}>x</button>
      </div>)}
      {images.length<max&&<div onClick={()=>ref.current?.click()} style={{width:80,height:80,borderRadius:8,border:`2px dashed ${th.border2}`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",cursor:"pointer",gap:4,color:th.muted}}>
        <Image size={18}/><span style={{fontSize:10}}>Añadir</span>
      </div>}
    </div>
    <input ref={ref} type="file" accept="image/jpeg,image/png" multiple style={{display:"none"}} onChange={e=>handleFiles(e.target.files)}/>
    <p style={{fontSize:10,color:th.muted}}>Hasta {max} imágenes JPG/PNG · Usa imágenes pequeñas (&lt;500KB)</p>
  </div>;
}

/* ── LOGO + SHARED PDF STYLES ────────────────────────────── */
const LOGO_B64="/tololiver_logo_pdf.png";

const PDF_CSS=`@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800&display=swap');
*{box-sizing:border-box}
body{font-family:'Montserrat',Arial,sans-serif;color:#1e293b;font-size:13px;line-height:1.6;background:#fff;margin:0;padding:0}
.page{max-width:740px;margin:0 auto;padding:32px 36px}
.pdf-header{display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:3px solid #1d4ed8;margin-bottom:22px}
.pdf-header-left{display:flex;flex-direction:column;gap:2px}
.pdf-club{font-size:10px;font-weight:700;color:#1d4ed8;text-transform:uppercase;letter-spacing:1.5px}
.pdf-title{font-size:21px;font-weight:800;color:#1e293b;line-height:1.1;margin-top:4px}
.pdf-subtitle{font-size:11px;color:#64748b;margin-top:4px}
.pdf-logo{width:60px;height:60px;object-fit:contain;flex-shrink:0}
.section{margin-bottom:16px}
.section-title{font-size:12px;font-weight:700;color:#1d4ed8;text-transform:uppercase;letter-spacing:.8px;margin-bottom:5px;padding-bottom:3px;border-bottom:1.5px solid #dbeafe}
.section-body{font-size:13px;color:#334155;line-height:1.65}
.section-body p{margin-bottom:3px}
.item{display:flex;gap:8px;align-items:flex-start;margin-bottom:4px}
.item-dot{width:6px;height:6px;border-radius:50%;background:#f97316;flex-shrink:0;margin-top:6px}
.item-text{flex:1;font-size:13px;color:#334155}
.item-text strong,.section-body strong{color:#1e293b;font-weight:700}
table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}
thead tr{background:#1d4ed8}
thead th{padding:7px 8px;text-align:center;color:#fff;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.5px}
tbody tr:nth-child(even){background:#f8fafc}
td{padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#334155;text-align:center}
td.left{text-align:left;font-weight:600;color:#1e293b}
td.note{text-align:left;font-size:11px;color:#64748b}
.kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:8px 0 16px}
.kpi{background:#f8fafc;border:1px solid #dbeafe;border-radius:7px;padding:10px;text-align:center}
.kpi-val{font-size:22px;font-weight:800;color:#1d4ed8;line-height:1;margin-bottom:2px}
.kpi-lbl{font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px;font-weight:600}
.pdf-footer{margin-top:28px;padding-top:10px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between}
.pdf-footer span{font-size:10px;color:#94a3b8}
@media print{body{padding:0}.page{padding:18px 22px}}`;

function pdfOpen(title){return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>${PDF_CSS}</style></head><body><div class="page">`;}
function pdfClose(){return `<div class="pdf-footer"><span>Tololiver Basketball Coach</span><span>${new Date().toLocaleDateString("es")}</span></div></div></body></html>`;}
function pdfHeader(title,subtitle){return `<div class="pdf-header"><div class="pdf-header-left"><div class="pdf-club">Tololiver Basketball Coach</div><div class="pdf-title">${title}</div><div class="pdf-subtitle">${subtitle}</div></div><img class="pdf-logo" src="${LOGO_B64}" alt="Logo"/></div>`;}
function mdToHtml(text){
  if(!text)return"";
  const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>");
  let html="";let inSec=false;
  const lines=text.split("\n");
  for(const line of lines){
    const hm=line.match(/^#+\s*(.+)/);
    if(hm){if(inSec){html+="</div></div>";inSec=false;}html+=`<div class="section"><div class="section-title">${fmt(hm[1])}</div><div class="section-body">`;inSec=true;continue;}
    const bm=line.match(/^[-*]\s+(.+)/)||line.match(/^\d+\.\s+(.+)/);
    if(bm){if(!inSec){html+='<div class="section"><div class="section-body">';inSec=true;}html+=`<div class="item"><div class="item-dot"></div><div class="item-text">${fmt(bm[1])}</div></div>`;continue;}
    if(line.trim()){if(!inSec){html+='<div class="section"><div class="section-body">';inSec=true;}html+=`<p>${fmt(line)}</p>`;}
    else{if(inSec){html+="</div></div>";inSec=false;}}
  }
  if(inSec)html+="</div></div>";
  return html;
}

/* ── PDF EXPORT FOR TRAINING ─────────────────────────────── */
/* ── CALENDARIO DE ENTRENOS · nombre automático de sesiones ──────────
   "N Sessió d'entrenament": N = días de entreno desde el inicio del equipo
   hasta la fecha, sin contar los días sin entreno (festivos, vacaciones). */
const CAL_DEFAULT={
  trainDays:[1,2,4],                                   // 0=domingo … 1=lunes, 2=martes, 4=jueves
  starts:{cadete_masc:"2026-08-24",mini_masc:"2026-09-02"},
  noTrain:[
    {from:"2026-10-12",to:"2026-10-12",label:"Festa Nacional"},
    {from:"2026-12-08",to:"2026-12-08",label:"Immaculada Concepció"},
    {from:"2026-12-23",to:"2027-01-06",label:"Vacances de Nadal (calendari escolar)"},
    {from:"2027-02-26",to:"2027-02-26",label:"Festa escolar unificada"},
    {from:"2027-03-01",to:"2027-03-01",label:"Dia de les Illes Balears"},
    {from:"2027-03-25",to:"2027-04-04",label:"Vacances de Pasqua (calendari escolar)"},
    {from:"2027-05-01",to:"2027-05-01",label:"Festa del Treball"},
    {from:"2027-06-24",to:"2027-06-24",label:"Sant Joan (festa local Muro)"},
  ],
};
const CAL_DAYS=[[1,"L"],[2,"M"],[3,"X"],[4,"J"],[5,"V"],[6,"S"],[0,"D"]];
const calToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
const calUTC=s=>{const[y,m,d]=String(s).split("-").map(Number);return Date.UTC(y,m-1,d);};
const calStr=t=>new Date(t).toISOString().slice(0,10);
const calIsNoTrain=(s,cal)=>(cal?.noTrain||[]).some(r=>r.from&&s>=r.from&&s<=(r.to||r.from));
// Número de sesión para una fecha: días de entreno en [inicio, fecha) + 1. El día de inicio cuenta siempre como 1.
function sesNumber(dateStr,cal,teamId){
  const start=cal?.starts?.[teamId];
  if(!start||!dateStr||!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)||dateStr<start)return null;
  const days=cal.trainDays||[];let n=0;
  for(let t=calUTC(start),end=calUTC(dateStr);t<end;t+=86400000){
    const s=calStr(t);
    if((s===start||days.includes(new Date(t).getUTCDay()))&&!calIsNoTrain(s,cal))n++;
  }
  return n+1;
}
const SES_AUTO_RE=/^\d+ Sessió d'entrenament$/;
const sesAutoTitle=(dateStr,cal,teamId)=>{const n=sesNumber(dateStr,cal,teamId);return n?`${n} Sessió d'entrenament`:"";};

function CalendarioEntrenos({onClose}){
  const{th}=useTheme();const{calendario,saveCalendario}=useData();const{teamId,teamsConfig}=useAppContext();
  const[c,setC]=useState(()=>JSON.parse(JSON.stringify(calendario||CAL_DEFAULT)));
  const[busy,setBusy]=useState(false);const[msg,setMsg]=useState("");
  const toggleDay=d=>setC(x=>({...x,trainDays:x.trainDays.includes(d)?x.trainDays.filter(y=>y!==d):[...x.trainDays,d]}));
  const setRow=(i,k,v)=>setC(x=>({...x,noTrain:x.noTrain.map((r,j)=>j===i?{...r,[k]:v}:r)}));
  const save=async()=>{
    setBusy(true);setMsg("");
    try{
      const clean={...c,noTrain:c.noTrain.filter(r=>r.from).map(r=>({...r,to:r.to&&r.to>=r.from?r.to:r.from})).sort((a,b)=>a.from.localeCompare(b.from))};
      await saveCalendario(clean);setMsg("✓ Guardado");setTimeout(onClose,600);
    }catch(e){console.error(e);setMsg("❌ "+(e?.message||"No se ha podido guardar"));}
    finally{setBusy(false);}
  };
  const hoy=calToday();const teams=Object.entries(teamsConfig||{});
  const chip=on=>({width:32,height:32,borderRadius:7,border:`1px solid ${on?"#f97316":th.border2}`,background:on?"#f97316":th.card2,color:on?"#fff":th.sub,fontWeight:700,cursor:"pointer",fontFamily:"Barlow Condensed"});
  return <div className="card" style={{padding:20,marginBottom:18,borderColor:"#f9731640"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",textTransform:"uppercase"}}>Calendario de entrenos</p>
      <button onClick={onClose} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:8,cursor:"pointer",color:th.muted,padding:"4px 10px"}}>✕</button>
    </div>
    <p style={{fontSize:12,color:th.sub,marginBottom:14,lineHeight:1.6}}>Sirve para poner el nombre automático <strong>"N Sessió d'entrenament"</strong>. N cuenta los días de entreno desde el inicio de cada equipo, sin contar los días sin entreno. Común para todos los equipos.</p>
    <div style={{display:"grid",gridTemplateColumns:"auto 1fr",gap:20,marginBottom:16,alignItems:"start"}}>
      <div><Lbl>Días de entreno</Lbl><div style={{display:"flex",gap:5}}>{CAL_DAYS.map(([d,l])=><button key={d} type="button" onClick={()=>toggleDay(d)} style={chip(c.trainDays.includes(d))}>{l}</button>)}</div></div>
      <div><Lbl>Primer entreno de cada equipo (sesión nº 1)</Lbl>
        <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>{teams.map(([id,t])=><div key={id} style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:12,color:th.text,whiteSpace:"nowrap"}}>{t.nombre}</span>
          <input type="date" value={c.starts?.[id]||""} onChange={e=>{const v=e.target.value;setC(x=>({...x,starts:{...x.starts,[id]:v}}));}} style={{width:160}}/>
        </div>)}</div>
      </div>
    </div>
    <Lbl>Días sin entreno (festivos, vacaciones…)</Lbl>
    <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:8}}>
      {c.noTrain.map((r,i)=><div key={i} style={{display:"grid",gridTemplateColumns:"150px 150px 1fr 32px",gap:8,alignItems:"center"}}>
        <input type="date" value={r.from||""} onChange={e=>setRow(i,"from",e.target.value)}/>
        <input type="date" value={r.to||""} onChange={e=>setRow(i,"to",e.target.value)} title="Hasta (opcional)"/>
        <input value={r.label||""} onChange={e=>setRow(i,"label",e.target.value)} placeholder="Motivo"/>
        <button type="button" onClick={()=>setC(x=>({...x,noTrain:x.noTrain.filter((_,j)=>j!==i)}))} style={{height:32,borderRadius:6,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",color:"#ef4444",cursor:"pointer"}}>✕</button>
      </div>)}
    </div>
    <Btn sm variant="ghost" icon={<Plus size={12}/>} onClick={()=>setC(x=>({...x,noTrain:[...x.noTrain,{from:"",to:"",label:""}]}))}>Añadir día o periodo</Btn>
    <div style={{marginTop:16,padding:"10px 12px",background:th.card2,borderRadius:8,fontSize:12,color:th.sub}}>
      Hoy ({hoy}): {teams.map(([id,t])=><span key={id} style={{marginRight:14}}><strong style={{color:th.text}}>{t.nombre}</strong> → {sesAutoTitle(hoy,c,id)||"sin fecha de inicio"}{calIsNoTrain(hoy,c)?" (hoy es día sin entreno)":""}</span>)}
    </div>
    {msg&&<p style={{fontSize:12,marginTop:10,color:msg.startsWith("❌")?"#ef4444":"#10b981"}}>{msg}</p>}
    <div style={{display:"flex",gap:8,marginTop:14}}><Btn onClick={save} disabled={busy}>{busy?"Guardando…":"Guardar"}</Btn><Btn variant="ghost" onClick={onClose}>Cancelar</Btn></div>
  </div>;
}

/* ── IMPORTADOR DE EJERCICIOS (PDF · URL · texto) ───────────────
   Claude extrae los ejercicios → los revisas → se guardan como borradores. */
const PDFJS_URL="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const PDFJS_WORKER="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
async function pdfPageImages(file,pages){
  // Devuelve {numPágina: dataURL JPEG}. Si pdf.js no carga, devuelve {} y el resto sigue funcionando.
  try{
    const pdfjs=await import(/* @vite-ignore */ PDFJS_URL);
    pdfjs.GlobalWorkerOptions.workerSrc=PDFJS_WORKER;
    const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
    const out={};
    for(const n of pages){
      if(!n||n<1||n>doc.numPages)continue;
      const page=await doc.getPage(n);const vp=page.getViewport({scale:1.6});
      const cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;
      await page.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
      out[n]=cv.toDataURL("image/jpeg",0.82);
    }
    return out;
  }catch(e){console.warn("pdf.js:",e);return {};}
}
// Saca fotogramas de un vídeo en el navegador (sin subir el vídeo a ningún sitio)
const fmtMin=t=>`${String(Math.floor(t/60)).padStart(2,"0")}:${String(Math.floor(t%60)).padStart(2,"0")}`;
async function videoFrames(file,{every=10,max=30,width=768}={},onProgress){
  const url=URL.createObjectURL(file);
  const v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=url;
  try{
    await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=()=>rej(new Error("El navegador no puede leer este vídeo. Prueba con MP4 (H.264) o WEBM."));});
    const dur=v.duration;if(!isFinite(dur)||dur<=0)throw new Error("No se ha podido leer la duración del vídeo.");
    const n=Math.max(2,Math.min(max,Math.floor(dur/every)||2));
    const step=dur/n;const times=Array.from({length:n},(_,i)=>Math.min(dur-0.05,step*i+step/2));
    const scale=Math.min(1,width/(v.videoWidth||width));
    const cv=document.createElement("canvas");cv.width=Math.round((v.videoWidth||width)*scale);cv.height=Math.round((v.videoHeight||432)*scale);
    const ctx=cv.getContext("2d");const out=[];
    for(let i=0;i<times.length;i++){
      await new Promise((res,rej)=>{const to=setTimeout(()=>rej(new Error("El vídeo tarda demasiado en avanzar.")),15000);
        v.onseeked=()=>{clearTimeout(to);res();};v.currentTime=times[i];});
      ctx.drawImage(v,0,0,cv.width,cv.height);
      out.push({n:i+1,t:times[i],min:fmtMin(times[i]),dataUrl:cv.toDataURL("image/jpeg",0.72)});
      onProgress&&onProgress(i+1,times.length);
    }
    return {frames:out,duration:dur};
  }finally{URL.revokeObjectURL(url);}
}
const fileToB64=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(f);});
const bibNorm=s=>String(s||"").normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function bibExtractPrompt(tipos,idioma,esVideo){
  const extraVideo=esVideo?`
EN ESTE CASO LA FUENTE ES UN VÍDEO: te paso fotogramas numerados con su minuto (y, si hay, notas o transcripción).
- Describe cada ejercicio a partir de lo que se ve (posiciones, desplazamientos, pases, conos) y de las notas. Si algo no se ve claro, dilo en "deducciones" en vez de inventarlo.
- "pagina" y "grafico" no aplican: ponlos a null/false.
- Añade "minuto": el minuto (mm:ss) donde empieza el ejercicio, y "fotogramas": los números (máx. 4) de los fotogramas que mejor lo muestran, en orden.
`:"";
  return `Eres un asistente técnico de baloncesto. Te paso material de una fuente (PDF, página web, texto o vídeo). Extrae TODOS los ejercicios de entrenamiento que contenga y conviértelos en fichas.
${extraVideo}

Reglas:
1. Extrae solo lo que está en la fuente. Si un dato no aparece (duración, jugadores, material…), pon null. No lo inventes.
2. Si deduces algo que no está explícito (por ejemplo la categoría), añádelo y explícalo en "deducciones".
3. Idioma de nombre, descripción, reglas, variantes y puntos clave: ${idioma==="orig"?"el mismo de la fuente":idioma==="ca"?"català":"castellano"}. Mantén los términos técnicos que se usan así en la pista (pick and roll, closeout, spacing…).
4. "tipologias" solo puede contener valores EXACTOS de esta lista: ${JSON.stringify(tipos)}. Si ninguna encaja, deja [].
5. "categorias" solo puede contener: "Mini", "Cadet", "Senior".
6. "fase_sesion": "calentamiento", "principal", "final" o "cualquiera".
7. "pagina": número de página del PDF donde está el ejercicio (null si no es un PDF). "grafico": true si el ejercicio tiene un diagrama o dibujo en la fuente.
8. Si no hay ejercicios, devuelve {"ejercicios":[]}.

Responde SOLO con JSON válido, sin texto antes ni después:
{"titulo_fuente":"","ejercicios":[{"nombre":"","objetivo":null,"descripcion":"","reglas":null,"variantes":null,"puntos_clave":null,"tipologias":[],"categorias":[],"fase_sesion":"cualquiera","intensidad":null,"duracion_min":null,"duracion_max":null,"jugadores_min":null,"jugadores_max":null,"canastas":null,"material":[],"pagina":null,"grafico":false,"minuto":null,"fotogramas":[],"deducciones":[]}]}`;
}
function parseJsonLoose(txt){
  const s=txt.indexOf("{"),e=txt.lastIndexOf("}");
  if(s<0||e<s)throw new Error("La IA no ha devuelto JSON.");
  return JSON.parse(txt.slice(s,e+1));
}

function ImportadorEjercicios({onClose}){
  const{th}=useTheme();const{apiKey,biblio,reloadBiblio}=useData();
  const tipologias=biblio?.tipologias||[];
  const[modo,setModo]=useState("pdf");const[file,setFile]=useState(null);const[url,setUrl]=useState("");const[texto,setTexto]=useState("");
  const[idioma,setIdioma]=useState("ca");
  const[fase,setFase]=useState("input");// input · procesando · revisar · guardando · hecho
  const[msg,setMsg]=useState("");const[items,setItems]=useState([]);const[fuenteTitulo,setFuenteTitulo]=useState("");
  const[conImagen,setConImagen]=useState(true);
  const[video,setVideo]=useState(null);const[videoUrl,setVideoUrl]=useState("");const[videoNotas,setVideoNotas]=useState("");const[every,setEvery]=useState(10);
  const[frames,setFrames]=useState([]);

  const existentes=new Set((biblio?.list||[]).map(e=>bibNorm(e.name)));
  const extraer=async()=>{
    if(!apiKey){setMsg("❌ Falta la API Key de Anthropic (⚙️ en la barra lateral).");return;}
    setFase("procesando");setMsg("");
    try{
      const tipos=tipologias.map(t=>t.nombre);
      let content;let titulo="";
      if(modo==="pdf"){
        if(!file)throw new Error("Elige un PDF.");
        if(file.size>30*1024*1024)throw new Error("El PDF pesa más de 30 MB. Divídelo en partes.");
        setMsg("Enviando el PDF a la IA… (puede tardar 1-2 minutos si es largo)");
        content=[{type:"document",source:{type:"base64",media_type:"application/pdf",data:await fileToB64(file)}},{type:"text",text:bibExtractPrompt(tipos,idioma)}];
        titulo=file.name.replace(/\.pdf$/i,"");
      }else if(modo==="url"){
        if(!/^https?:\/\//.test(url.trim()))throw new Error("Pega una URL que empiece por http:// o https://");
        setMsg("Leyendo la página…");
        const r=await fetch("/.netlify/functions/fetch-url?url="+encodeURIComponent(url.trim()));
        if(!r.ok){let d="";try{d=(await r.json()).error||"";}catch{}throw new Error("No se ha podido leer la página"+(r.status===404?" (falta la función fetch-url en Netlify)":"")+(d?": "+d:""));}
        const page=await r.json();titulo=page.title||url;
        if(!page.text||page.text.length<200)throw new Error("La página no tiene texto suficiente (puede que necesite login o que cargue el contenido con JavaScript). Copia el texto y usa la pestaña Texto.");
        setMsg("Enviando el texto a la IA…");
        content=[{type:"text",text:`FUENTE: ${titulo}\nURL: ${url}\n\n${page.text.slice(0,120000)}`},{type:"text",text:bibExtractPrompt(tipos,idioma)}];
      }else if(modo==="video"){
        if(!video&&videoNotas.trim().length<50)throw new Error("Elige un vídeo (o pega al menos la transcripción o unas notas).");
        let fr=[];
        if(video){
          setMsg("Sacando fotogramas del vídeo…");
          const r=await videoFrames(video,{every:+every,max:30},(i,n)=>setMsg(`Sacando fotogramas del vídeo… ${i}/${n}`));
          fr=r.frames;
        }
        setFrames(fr);
        setMsg(`Enviando ${fr.length} fotogramas a la IA…`);
        content=[];
        fr.forEach(f=>{content.push({type:"text",text:`Fotograma ${f.n} · min ${f.min}`});content.push({type:"image",source:{type:"base64",media_type:"image/jpeg",data:f.dataUrl.split(",")[1]}});});
        if(videoNotas.trim())content.push({type:"text",text:"NOTAS / TRANSCRIPCIÓN DEL VÍDEO:\n"+videoNotas.slice(0,60000)});
        content.push({type:"text",text:bibExtractPrompt(tipos,idioma,true)});
        titulo=video?video.name.replace(/\.[^.]+$/,""):(videoUrl||"Vídeo");
      }else{
        if(texto.trim().length<50)throw new Error("Pega más texto.");
        setMsg("Enviando el texto a la IA…");
        content=[{type:"text",text:texto.slice(0,120000)},{type:"text",text:bibExtractPrompt(tipos,idioma)}];
        titulo="Texto pegado "+calToday();
      }
      const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:16000,messages:[{role:"user",content}]});
      const txt=(data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
      if(data.stop_reason==="max_tokens")throw new Error("La fuente tiene demasiados ejercicios para una sola pasada. Divide el PDF en partes más pequeñas.");
      const parsed=parseJsonLoose(txt);
      const tipMap=Object.fromEntries(tipologias.map(t=>[t.nombre,t.id]));
      const list=(parsed.ejercicios||[]).filter(x=>x&&x.nombre).map((x,i)=>{
        const dup=existentes.has(bibNorm(x.nombre));
        return{key:i,sel:!dup,dup,...x,tipologia_ids:(x.tipologias||[]).map(n=>tipMap[n]).filter(Boolean),
          categorias:(x.categorias||[]).filter(c=>BIB_CATS.includes(c))};
      });
      setFuenteTitulo(parsed.titulo_fuente||titulo);setItems(list);
      setFase("revisar");setMsg(list.length?"":"La IA no ha encontrado ejercicios en esta fuente.");
    }catch(e){console.error(e);setFase("input");setMsg("❌ "+(e.message||"Error"));}
  };

  const guardar=async()=>{
    const sel=items.filter(x=>x.sel);if(!sel.length)return;
    setFase("guardando");setMsg("Guardando…");
    try{
      const tipoFuente=modo==="texto"?"manual":modo==="video"?(video?"video_propio":"youtube"):modo;
      const urlFuente=modo==="url"?url.trim():modo==="video"&&videoUrl.trim()?videoUrl.trim():null;
      const{data:fu,error:fe}=await sb.from("fuentes").insert({tipo:tipoFuente,titulo:fuenteTitulo||null,url:urlFuente,estado:"procesada"}).select("id").single();
      if(fe)throw fe;
      let imgs={};
      if(modo==="pdf"&&conImagen){
        const pages=[...new Set(sel.filter(x=>x.grafico&&x.pagina).map(x=>+x.pagina))];
        if(pages.length){setMsg(`Generando imágenes de ${pages.length} página(s)…`);imgs=await pdfPageImages(file,pages);}
      }
      let n=0,nImg=0;
      for(const x of sel){
        const int=v=>{const k=parseInt(v,10);return isNaN(k)?null:k;};
        const txt=v=>v===null||v===undefined||String(v).trim()===""?null:String(v).trim();
        const esV=modo==="video";
        const ref=esV?(x.minuto?`min ${x.minuto}`:null):(x.pagina?`pàg. ${x.pagina}`:null);
        const notas=["Importat per IA de: "+(fuenteTitulo||"fuente")+(ref?` (${ref})`:"")+(esV&&urlFuente?` · ${urlFuente}`:"")+"."].concat((x.deducciones||[]).length?["Deduccions: "+x.deducciones.join("; ")]:[]).join(" ");
        const fields={nombre:String(x.nombre).trim(),estado:"borrador",objetivo:txt(x.objetivo),descripcion:txt(x.descripcion),reglas:txt(x.reglas),
          variantes:txt(x.variantes),puntos_clave:txt(x.puntos_clave),tipologia_ids:x.tipologia_ids,categorias:x.categorias,
          fase_sesion:["calentamiento","principal","final","cualquiera"].includes(x.fase_sesion)?x.fase_sesion:"cualquiera",
          intensidad:int(x.intensidad)&&int(x.intensidad)>=1&&int(x.intensidad)<=5?int(x.intensidad):null,
          duracion_min:int(x.duracion_min),duracion_max:int(x.duracion_max),jugadores_min:int(x.jugadores_min),jugadores_max:int(x.jugadores_max),
          canastas:int(x.canastas),material:Array.isArray(x.material)?x.material.map(String).filter(Boolean):[],
          fuente_id:fu.id,fuente_ref:ref,creado_por_ia:true,notas_migracion:notas};
        let media=[];
        if(esV){
          media=(x.fotogramas||[]).map(k=>frames.find(f=>f.n===+k)).filter(Boolean).slice(0,BIB_MAX_IMG).map(f=>({dataUrl:f.dataUrl,pie:`min ${f.min}`}));
        }else{
          const img=x.pagina&&imgs[+x.pagina];
          if(img)media=[{dataUrl:img,pie:`Pàgina ${x.pagina} de la font (retalla-la si cal)`}];
        }
        await bibSave(null,fields,media,[]);
        n++;if(media.length)nImg++;setMsg(`Guardando… ${n}/${sel.length}`);
      }
      await reloadBiblio();
      setFase("hecho");setMsg(`✓ ${n} ejercicios guardados como borradores${nImg?` · ${nImg} con imágenes (${modo==="video"?"fotogramas":"página del PDF"})`:""}.`+(modo==="pdf"&&conImagen&&sel.some(x=>x.grafico&&x.pagina)&&!Object.keys(imgs).length?" No se han podido generar las imágenes de las páginas.":""));
    }catch(e){console.error(e);setFase("revisar");setMsg("❌ "+(e.message||"Error al guardar"));}
  };

  const upd=(k,f,v)=>setItems(x=>x.map(y=>y.key===k?{...y,[f]:v}:y));
  const tab=on=>({padding:"6px 16px",borderRadius:7,border:"none",cursor:"pointer",fontWeight:700,fontSize:13,fontFamily:"Barlow Condensed",background:on?"#f97316":th.card2,color:on?"#fff":th.sub});
  const tipName=id=>tipologias.find(t=>t.id===id)?.nombre;
  return <div className="card" style={{padding:20,marginBottom:18,borderColor:"#f9731640"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",textTransform:"uppercase"}}>Importar ejercicios</p>
      <button onClick={onClose} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:8,cursor:"pointer",color:th.muted,padding:"4px 10px"}}>✕</button>
    </div>
    {(fase==="input"||fase==="procesando")&&<>
      <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
        <button style={tab(modo==="pdf")} onClick={()=>setModo("pdf")}>PDF</button>
        <button style={tab(modo==="url")} onClick={()=>setModo("url")}>URL</button>
        <button style={tab(modo==="video")} onClick={()=>setModo("video")}>Vídeo</button>
        <button style={tab(modo==="texto")} onClick={()=>setModo("texto")}>Texto</button>
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:11,color:th.muted}}>Idioma de las fichas</span>
          <select value={idioma} onChange={e=>setIdioma(e.target.value)} style={{width:"auto"}}><option value="ca">Català</option><option value="es">Castellano</option><option value="orig">El de la fuente</option></select></div>
      </div>
      {modo==="pdf"&&<div><input type="file" accept="application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/>
        <label style={{display:"flex",alignItems:"center",gap:6,fontSize:12,color:th.sub,marginTop:10,cursor:"pointer"}}><input type="checkbox" checked={conImagen} onChange={e=>setConImagen(e.target.checked)} style={{width:"auto"}}/>Añadir la imagen de la página a los ejercicios que tienen gráfico</label>
        <p style={{fontSize:11,color:th.muted,marginTop:6}}>Máx. 30 MB. Si el PDF es muy largo, mejor por partes (capítulos).</p></div>}
      {modo==="url"&&<div><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://… (página concreta del ejercicio o artículo)"/>
        <p style={{fontSize:11,color:th.muted,marginTop:6}}>Solo páginas públicas. Si la web pide login o no se puede leer, copia el texto y usa la pestaña Texto.</p></div>}
      {modo==="video"&&<div style={{display:"flex",flexDirection:"column",gap:10}}>
        <div><Lbl>Vídeo (archivo de tu ordenador o móvil)</Lbl><input type="file" accept="video/*" onChange={e=>setVideo(e.target.files?.[0]||null)}/></div>
        <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
          <span style={{fontSize:12,color:th.sub}}>Un fotograma cada</span>
          <select value={every} onChange={e=>setEvery(e.target.value)} style={{width:"auto"}}>{[3,5,10,20,30].map(s=><option key={s} value={s}>{s} s</option>)}</select>
          <span style={{fontSize:11,color:th.muted}}>(máx. 30 fotogramas; en vídeos largos se reparten a lo largo de todo el vídeo)</span>
        </div>
        <div><Lbl>Enlace del vídeo (opcional, p. ej. YouTube) — se guarda como fuente</Lbl><input value={videoUrl} onChange={e=>setVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…"/></div>
        <div><Lbl>Notas o transcripción (opcional, ayuda mucho)</Lbl><textarea rows={4} value={videoNotas} onChange={e=>setVideoNotas(e.target.value)} placeholder="Pega aquí la transcripción de YouTube (… → Mostrar transcripción) o tus notas: qué ejercicios salen, reglas, etc."/></div>
        <p style={{fontSize:11,color:th.muted}}>El vídeo no se sube a ningún sitio: los fotogramas se sacan en tu navegador y solo se envían las imágenes a la IA. La IA no oye el audio: si el vídeo explica cosas hablando, pega la transcripción.</p>
      </div>}
      {modo==="texto"&&<textarea rows={8} value={texto} onChange={e=>setTexto(e.target.value)} placeholder="Pega aquí el texto de los ejercicios…"/>}
      <div style={{display:"flex",gap:8,marginTop:14,alignItems:"center"}}>
        <Btn onClick={extraer} disabled={fase==="procesando"} icon={fase==="procesando"?<Loader size={14} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={14}/>}>{fase==="procesando"?"Analizando…":"Extraer ejercicios"}</Btn>
        {msg&&<span style={{fontSize:12,color:msg.startsWith("❌")?"#ef4444":th.sub}}>{msg}</span>}
      </div>
    </>}
    {(fase==="revisar"||fase==="guardando")&&<>
      <p style={{fontSize:13,color:th.sub,marginBottom:10}}><strong style={{color:th.text}}>{items.length}</strong> ejercicios encontrados en <em>{fuenteTitulo}</em>. Marca los que quieres guardar (se guardan como <strong>borrador</strong>). Los que ya existen con el mismo nombre salen desmarcados.</p>
      <div style={{display:"flex",gap:8,marginBottom:10}}>
        <Btn sm variant="ghost" onClick={()=>setItems(x=>x.map(y=>({...y,sel:true})))}>Marcar todos</Btn>
        <Btn sm variant="ghost" onClick={()=>setItems(x=>x.map(y=>({...y,sel:false})))}>Ninguno</Btn>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:"55vh",overflowY:"auto",paddingRight:4}}>
        {items.map(x=><div key={x.key} style={{display:"grid",gridTemplateColumns:"24px 1fr",gap:10,padding:12,borderRadius:8,border:`1px solid ${x.sel?"#f9731660":th.border}`,background:th.card2}}>
          <input type="checkbox" checked={x.sel} onChange={e=>upd(x.key,"sel",e.target.checked)} style={{width:18,height:18,marginTop:4}}/>
          <div>
            <input value={x.nombre} onChange={e=>upd(x.key,"nombre",e.target.value)} style={{fontWeight:700,marginBottom:6}}/>
            <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:6}}>
              {x.dup&&<Badge color="#ef4444" sm>Ya existe un ejercicio con este nombre</Badge>}
              {x.tipologia_ids.map(id=><Badge key={id} color={tagColor(tipName(id))} sm>{tipName(id)}</Badge>)}
              {!x.tipologia_ids.length&&<Badge color="#94a3b8" sm>Sin clasificar</Badge>}
              {x.categorias.map(c=><Badge key={c} color="#3b82f6" sm>{c}</Badge>)}
              {x.duracion_min&&<Badge color="#06b6d4" sm>{x.duracion_min}{x.duracion_max&&x.duracion_max!==x.duracion_min?"-"+x.duracion_max:""}'</Badge>}
              {x.pagina&&<Badge color="#64748b" sm>pàg. {x.pagina}{x.grafico?" · gràfic":""}</Badge>}
              {x.minuto&&<Badge color="#64748b" sm>min {x.minuto}</Badge>}
            </div>
            <p style={{fontSize:12,color:th.sub,lineHeight:1.5,whiteSpace:"pre-wrap"}}>{x.descripcion}</p>
            {modo==="video"&&(x.fotogramas||[]).length>0&&<div style={{display:"flex",gap:6,marginTop:6}}>{(x.fotogramas||[]).slice(0,BIB_MAX_IMG).map(k=>{const f=frames.find(z=>z.n===+k);return f?<div key={k} style={{textAlign:"center"}}><img src={f.dataUrl} alt="" style={{width:110,borderRadius:5,display:"block"}}/><span style={{fontSize:9,color:th.muted}}>min {f.min}</span></div>:null;})}</div>}
            {(x.deducciones||[]).length>0&&<p style={{fontSize:11,color:th.muted,fontStyle:"italic",marginTop:4}}>Deducido por la IA: {x.deducciones.join("; ")}</p>}
          </div>
        </div>)}
      </div>
      <div style={{display:"flex",gap:8,marginTop:14,alignItems:"center"}}>
        <Btn onClick={guardar} disabled={fase==="guardando"||!items.some(x=>x.sel)}>{fase==="guardando"?"Guardando…":`Guardar ${items.filter(x=>x.sel).length} como borradores`}</Btn>
        <Btn variant="ghost" onClick={()=>{setFase("input");setItems([]);setMsg("");}}>Volver</Btn>
        {msg&&<span style={{fontSize:12,color:msg.startsWith("❌")?"#ef4444":th.sub}}>{msg}</span>}
      </div>
    </>}
    {fase==="hecho"&&<div>
      <p style={{fontSize:13,color:"#10b981",marginBottom:12}}>{msg}</p>
      <p style={{fontSize:12,color:th.sub,marginBottom:12}}>Revísalos en la lista (filtro "Solo borradores") y apruébalos con ✓.</p>
      <div style={{display:"flex",gap:8}}><Btn onClick={()=>{setFase("input");setItems([]);setMsg("");setFile(null);setUrl("");setTexto("");}}>Importar otra fuente</Btn><Btn variant="ghost" onClick={onClose}>Cerrar</Btn></div>
    </div>}
  </div>;
}

/* ── PLANIFICADOR IA ─────────────────────────────────────────────
   Modo "Una sesión": la sesión se abre en el editor para retocarla.
   Modo "Semana": crea las sesiones de todos los días de entreno de la semana (según el Calendario).
   La IA solo usa ejercicios de tu biblioteca y tiene en cuenta tus valoraciones. */
const PIA_BLOCKS=[["calentamiento","Calentamiento"],["tecnico","Técnico"],["tactico","Táctico"],["fisico","Físico"],["mental","Mental"],["competitivo","Competitivo"],["vuelta_calma","Vuelta a la calma"],["otro","Otro"]];
const piaBlockName=t=>PIA_BLOCKS.find(x=>x[0]===t)?.[1]||t;
const DIAS_ES=["Diumenge","Dilluns","Dimarts","Dimecres","Dijous","Divendres","Dissabte"];
const calDow=s=>new Date(calUTC(s)).getUTCDay();
function calMonday(s){const t=calUTC(s);const d=new Date(t).getUTCDay();return calStr(t-((d+6)%7)*86400000);}
// Días de entreno de la semana que empieza en `monday`, según el calendario y el inicio del equipo
function calWeekDays(monday,cal,teamId){
  const start=cal?.starts?.[teamId]||"0000-00-00";const out=[];
  for(let i=0;i<7;i++){const s=calStr(calUTC(monday)+i*86400000);
    if((cal?.trainDays||[]).includes(calDow(s))&&!calIsNoTrain(s,cal)&&s>=start)out.push(s);}
  return out;
}
// Convierte la respuesta de la IA para una sesión en exObjs (minutos cuadrados por código)
function piaBuildExObjs(blocks,outBloques,byId,huecos,etiqueta=""){
  const exObjs=[];const usados=new Set();let t0=Date.now()+Math.floor(Math.random()*1000);
  blocks.forEach((b,i)=>{
    const its=((outBloques||[])[i]?.items||[]).filter(it=>byId[String(it.id)]&&!usados.has(String(it.id)));
    its.forEach(it=>usados.add(String(it.id)));
    exObjs.push({type:"block",id:"block_"+(t0++),blockType:b.blockType,desc:b.foco||"",sesMin:its.length?"":String(parseInt(b.min)||"")});
    const objetivoMin=parseInt(b.min)||0;const mins=its.map(it=>Math.max(1,parseInt(it.minutos)||0));
    const suma=mins.reduce((a,m)=>a+m,0);
    if(its.length&&suma!==objetivoMin)mins[mins.length-1]=Math.max(1,mins[mins.length-1]+objetivoMin-suma);
    if(!its.length)huecos.push(`${etiqueta}${piaBlockName(b.blockType)}: sin ejercicios adecuados en la biblioteca.`);
    its.forEach((it,k)=>{const e=byId[String(it.id)];
      exObjs.push({id:e.id,name:e.name,cat:e.cat,dur:e.dur,diff:e.diff,desc:e.desc,images:e.images||[],type:"catalog",sesMin:String(mins[k]),sesNotes:it.nota||""});});
  });
  return exObjs;
}

function PlanificadorIA({onClose,onResult,onEdit}){
  const{th}=useTheme();const{apiKey,ejercicios,sessions,setSessions,calendario}=useData();const{teamId,teamsConfig}=useAppContext();
  const teamCat=bibTeamCat(teamsConfig?.[teamId]?.categoria);
  const[modo,setModo]=useState("sesion");
  const[date,setDate]=useState(calToday());const[time,setTime]=useState("");
  const[week,setWeek]=useState(()=>calMonday(calToday()));
  const[focoDia,setFocoDia]=useState({});const[sobrescribir,setSobrescribir]=useState(false);
  const[blocks,setBlocks]=useState([
    {blockType:"calentamiento",min:15,foco:"Activació amb pilota"},
    {blockType:"tecnico",min:25,foco:""},
    {blockType:"competitivo",min:40,foco:""},
    {blockType:"vuelta_calma",min:10,foco:"Competició final"},
  ]);
  const[objetivo,setObjetivo]=useState("");const[jugadores,setJugadores]=useState("");const[canastas,setCanastas]=useState("");
  const[soloAprobados,setSoloAprobados]=useState(false);const[evitar,setEvitar]=useState(3);
  const[busy,setBusy]=useState(false);const[msg,setMsg]=useState("");const[creadas,setCreadas]=useState(null);
  const total=blocks.reduce((a,b)=>a+(parseInt(b.min)||0),0);
  const setB=(i,k,v)=>setBlocks(x=>x.map((b,j)=>j===i?{...b,[k]:v}:b));
  const diasSemana=calWeekDays(week,calendario,teamId);
  const diasConSesion=new Set((sessions||[]).map(s=>s.date));

  const candidatos=()=>{
    const n=parseInt(jugadores)||0;const c=parseInt(canastas)||0;
    return (ejercicios||[]).filter(e=>e.row&&e.estado!=="descartado"&&(!soloAprobados||e.estado==="aprobado")
      &&(!e.categorias.length||!teamCat||e.categorias.includes(teamCat))
      &&(!n||!e.row.jugadores_min||e.row.jugadores_min<=n)
      &&(!c||!e.row.canastas||e.row.canastas<=c));
  };
  const recientes=antesDe=>{
    const ses=[...(sessions||[])].filter(s=>s.date&&s.date<antesDe).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,parseInt(evitar)||0);
    return new Set(ses.flatMap(s=>(s.exObjs||[]).filter(e=>e.type==="catalog").map(e=>String(e.id))));
  };
  const listaIA=(cands,usados)=>cands.map(e=>({id:String(e.id),nombre:e.name,tipologias:e.tipos,fase:e.fase||"cualquiera",
    min:e.row.duracion_min||null,max:e.row.duracion_max||null,jugadores_min:e.row.jugadores_min||null,canastas:e.row.canastas||null,
    intensidad:e.row.intensidad||null,valoracion:e.row.valoracion??null,n_valoraciones:e.row.n_valoraciones||0,
    reciente:usados.has(String(e.id)),resumen:(e.desc||"").slice(0,160)}));
  const bloquesTxt=blocks.map((b,i)=>`${i+1}. ${piaBlockName(b.blockType)} · ${b.min} min${b.foco?` · foco: ${b.foco}`:""}`).join("\n");
  const reglas=`- Usa únicamente ids de la lista. No inventes ejercicios.
- En cada bloque, la suma de minutos debe ser exactamente la del bloque. Respeta min/max del ejercicio cuando existan.
- Valoraciones del entrenador (1-5): prioriza los ejercicios con valoración 4-5; evita los de valoración 1-2 salvo que no haya alternativa. Los que no tienen valoración son neutros.
- Evita los ejercicios con "reciente": true salvo que no haya alternativa.
- No repitas un ejercicio en la misma sesión.
- Progresión lógica: de menos a más intensidad y de lo analítico a lo competitivo, encajando la fase de cada ejercicio con el bloque.
- "nota": una frase corta en català con el énfasis o la variante para esa sesión (puede ir vacía).
- Si un bloque no se puede cubrir bien con la biblioteca, dilo en "huecos" (en castellano).`;
  const cabecera=()=>`Eres el preparador de Tololiver Basketball Coach. Equipo: ${teamsConfig?.[teamId]?.nombre||""} (categoría ${teamCat||"?"}).
JUGADORES DISPONIBLES: ${jugadores||"(no indicado)"} · CANASTAS: ${canastas||"(no indicado)"}
OBJETIVO: ${objetivo||"(no indicado)"}`;

  const generarSesion=async()=>{
    const cands=candidatos();
    if(cands.length<3)throw new Error("Hay muy pocos ejercicios en la biblioteca para este equipo y filtros.");
    const prompt=`${cabecera()}

Monta UNA sesión de ${total} minutos para el ${date}.
BLOQUES (en este orden, con sus minutos exactos):
${bloquesTxt}

EJERCICIOS DISPONIBLES (usa SOLO estos, por su id):
${JSON.stringify(listaIA(cands,recientes(date)))}

Reglas:
${reglas}

Responde SOLO con JSON:
{"bloques":[{"items":[{"id":"","minutos":0,"nota":""}]}],"huecos":[],"comentario":""}`;
    const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:4000,messages:[{role:"user",content:prompt}]});
    const out=parseJsonLoose((data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join(""));
    const byId=Object.fromEntries(cands.map(e=>[String(e.id),e]));const huecos=[...(out.huecos||[])];
    const exObjs=piaBuildExObjs(blocks,out.bloques,byId,huecos);
    const notas=[objetivo?`Objectiu: ${objetivo}`:"",out.comentario?`IA: ${out.comentario}`:"",huecos.length?`⚠️ Huecos: ${huecos.join(" · ")}`:""].filter(Boolean).join("\n");
    onResult({date,time,type:"Técnico-Táctico",dur:total,title:sesAutoTitle(date,calendario,teamId)||"Sessió d'entrenament",exObjs,notes:notas,images:[]});
  };

  const generarSemana=async()=>{
    const dias=diasSemana.filter(d=>sobrescribir||!diasConSesion.has(d));
    if(!diasSemana.length)throw new Error("Esta semana no hay días de entreno según el Calendario (festivos o vacaciones).");
    if(!dias.length)throw new Error("Todos los días de entreno de esta semana ya tienen sesión. Marca «Crear también en días que ya tienen sesión» si quieres otra.");
    const cands=candidatos();
    if(cands.length<6)throw new Error("Hay muy pocos ejercicios en la biblioteca para planificar una semana con estos filtros.");
    const prompt=`${cabecera()}

Planifica la SEMANA (microciclo) con ${dias.length} sesiones de ${total} minutos cada una, en estos días y con estos focos:
${dias.map((d,i)=>`Sesión ${i+1}: ${DIAS_ES[calDow(d)]} ${d}${focoDia[d]?` · foco del día: ${focoDia[d]}`:""}`).join("\n")}

BLOQUES de cada sesión (en este orden, con sus minutos exactos):
${bloquesTxt}

EJERCICIOS DISPONIBLES (usa SOLO estos, por su id):
${JSON.stringify(listaIA(cands,recientes(dias[0])))}

Reglas:
${reglas}
- Reparte el trabajo a lo largo de la semana con coherencia (progresión entre sesiones, variedad). Entre sesiones de la misma semana no repitas ejercicios de la parte principal; los de calentamiento sí se pueden repetir.

Responde SOLO con JSON (una entrada por sesión, en el mismo orden):
{"sesiones":[{"fecha":"","bloques":[{"items":[{"id":"","minutos":0,"nota":""}]}],"comentario":""}],"huecos":[]}`;
    const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:9000,messages:[{role:"user",content:prompt}]});
    if(data.stop_reason==="max_tokens")throw new Error("La respuesta de la IA se ha cortado. Prueba con menos bloques.");
    const out=parseJsonLoose((data.content||[]).filter(b=>b.type==="text").map(b=>b.text).join(""));
    const byId=Object.fromEntries(cands.map(e=>[String(e.id),e]));
    const nuevas=dias.map((d,i)=>{
      const s=(out.sesiones||[]).find(x=>x.fecha===d)||(out.sesiones||[])[i]||{};
      const huecos=i===0?[...(out.huecos||[])]:[];
      const exObjs=piaBuildExObjs(blocks,s.bloques,byId,huecos);
      const notas=[objetivo?`Objectiu setmana: ${objetivo}`:"",focoDia[d]?`Focus del dia: ${focoDia[d]}`:"",s.comentario?`IA: ${s.comentario}`:"",huecos.length?`⚠️ Huecos: ${huecos.join(" · ")}`:""].filter(Boolean).join("\n");
      return{id:Date.now()+i,date:d,time,type:"Técnico-Táctico",dur:total,title:sesAutoTitle(d,calendario,teamId)||"Sessió d'entrenament",exObjs,notes:notas,images:[],exs:[]};
    });
    setSessions(prev=>[...prev,...nuevas]);
    setCreadas(nuevas);
  };

  const generar=async()=>{
    if(!apiKey){setMsg("❌ Falta la API Key de Anthropic (⚙️ en la barra lateral).");return;}
    setBusy(true);setMsg(modo==="semana"?"La IA está planificando la semana…":"La IA está montando la sesión…");
    try{if(modo==="semana")await generarSemana();else await generarSesion();setMsg("");}
    catch(e){console.error(e);setMsg("❌ "+(e.message||"Error"));}
    finally{setBusy(false);}
  };

  const nC=candidatos().length;
  const tab=on=>({padding:"6px 16px",borderRadius:7,border:"none",cursor:"pointer",fontWeight:700,fontSize:13,fontFamily:"Barlow Condensed",background:on?"#8b5cf6":th.card2,color:on?"#fff":th.sub});
  const moveWeek=d=>{setWeek(w=>calStr(calUTC(w)+d*7*86400000));setCreadas(null);};

  if(creadas)return <div className="card" style={{padding:20,marginBottom:18,borderColor:"#8b5cf660"}}>
    <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#8b5cf6",textTransform:"uppercase",marginBottom:10}}>Semana creada · {creadas.length} sesiones</p>
    <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:14}}>
      {creadas.map(s=>{const n=(s.exObjs||[]).filter(e=>e.type!=="block").length;const hueco=(s.notes||"").includes("⚠️");
        return <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 12px",background:th.card2,borderRadius:8}}>
          <span style={{fontFamily:"DM Mono",fontSize:12,color:th.muted,minWidth:150}}>{DIAS_ES[calDow(s.date)]} {s.date}</span>
          <span style={{flex:1,fontSize:13,color:th.text,fontWeight:600}}>{s.title}</span>
          <span style={{fontSize:11,color:th.sub}}>{n} ejercicios · {s.dur} min</span>
          {hueco&&<Badge color="#f59e0b" sm>con huecos</Badge>}
          <Btn sm variant="ghost" icon={<Edit2 size={12}/>} onClick={()=>onEdit(s)}>Revisar</Btn>
        </div>;})}
    </div>
    <p style={{fontSize:12,color:th.sub,marginBottom:12}}>Las sesiones ya están guardadas en la lista. Revísalas y ajusta lo que quieras.</p>
    <div style={{display:"flex",gap:8}}><Btn onClick={()=>setCreadas(null)}>Planificar otra semana</Btn><Btn variant="ghost" onClick={onClose}>Cerrar</Btn></div>
  </div>;

  return <div className="card" style={{padding:20,marginBottom:18,borderColor:"#8b5cf660"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#8b5cf6",textTransform:"uppercase"}}>Planificar con IA</p>
      <button onClick={onClose} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:8,cursor:"pointer",color:th.muted,padding:"4px 10px"}}>✕</button>
    </div>
    <div style={{display:"flex",gap:6,marginBottom:10}}>
      <button style={tab(modo==="sesion")} onClick={()=>setModo("sesion")}>Una sesión</button>
      <button style={tab(modo==="semana")} onClick={()=>setModo("semana")}>Semana completa</button>
    </div>
    <p style={{fontSize:12,color:th.sub,marginBottom:14}}>La IA solo usa ejercicios de tu biblioteca ({nC} disponibles para {teamCat||"este equipo"} con estos filtros) y prioriza los que mejor has valorado. {modo==="sesion"?"La sesión se abre en el editor para que la retoques antes de guardarla.":"Las sesiones de la semana se crean directamente y luego las revisas una a una."}</p>

    {modo==="sesion"?<div style={{display:"grid",gridTemplateColumns:"160px 120px 120px 120px",gap:10,marginBottom:12}}>
      <div><Lbl>Fecha</Lbl><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></div>
      <div><Lbl>Hora</Lbl><input type="time" value={time} onChange={e=>setTime(e.target.value)}/></div>
      <div><Lbl>Jugadores</Lbl><input type="number" value={jugadores} onChange={e=>setJugadores(e.target.value)} placeholder="—"/></div>
      <div><Lbl>Canastas</Lbl><input type="number" value={canastas} onChange={e=>setCanastas(e.target.value)} placeholder="—"/></div>
    </div>
    :<div style={{marginBottom:12}}>
      <div style={{display:"flex",gap:10,alignItems:"flex-end",flexWrap:"wrap",marginBottom:10}}>
        <div><Lbl>Semana</Lbl><div style={{display:"flex",gap:6,alignItems:"center"}}>
          <button type="button" onClick={()=>moveWeek(-1)} style={{height:34,width:34,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,cursor:"pointer"}}>◀</button>
          <input type="date" value={week} onChange={e=>e.target.value&&setWeek(calMonday(e.target.value))} style={{width:160}}/>
          <button type="button" onClick={()=>moveWeek(1)} style={{height:34,width:34,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,cursor:"pointer"}}>▶</button>
        </div></div>
        <div><Lbl>Hora</Lbl><input type="time" value={time} onChange={e=>setTime(e.target.value)} style={{width:120}}/></div>
        <div><Lbl>Jugadores</Lbl><input type="number" value={jugadores} onChange={e=>setJugadores(e.target.value)} placeholder="—" style={{width:100}}/></div>
        <div><Lbl>Canastas</Lbl><input type="number" value={canastas} onChange={e=>setCanastas(e.target.value)} placeholder="—" style={{width:100}}/></div>
      </div>
      <Lbl>Días de entreno de la semana ({diasSemana.length}) · foco de cada día (opcional)</Lbl>
      {diasSemana.length===0&&<p style={{fontSize:12,color:"#f59e0b"}}>No hay días de entreno esta semana según el Calendario.</p>}
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {diasSemana.map(d=><div key={d} style={{display:"grid",gridTemplateColumns:"210px 1fr",gap:8,alignItems:"center"}}>
          <span style={{fontSize:12,color:th.text}}>{DIAS_ES[calDow(d)]} {d}{diasConSesion.has(d)&&<span style={{color:"#f59e0b"}}> · ya tiene sesión</span>}</span>
          <input value={focoDia[d]||""} onChange={e=>{const v=e.target.value;setFocoDia(x=>({...x,[d]:v}));}} placeholder="Ej: tir · defensa 1c1 · preparació partit…"/>
        </div>)}
      </div>
      {diasSemana.some(d=>diasConSesion.has(d))&&<label style={{display:"flex",alignItems:"center",gap:6,fontSize:12,color:th.sub,marginTop:8,cursor:"pointer"}}><input type="checkbox" checked={sobrescribir} onChange={e=>setSobrescribir(e.target.checked)} style={{width:"auto"}}/>Crear también en días que ya tienen sesión (no se borra la existente)</label>}
    </div>}

    <Lbl>Bloques {modo==="semana"?"de cada sesión":""} · total {total} min</Lbl>
    <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:8}}>
      {blocks.map((b,i)=><div key={i} style={{display:"grid",gridTemplateColumns:"170px 80px 1fr 28px 28px 28px",gap:6,alignItems:"center"}}>
        <select value={b.blockType} onChange={e=>setB(i,"blockType",e.target.value)}>{PIA_BLOCKS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
        <input type="number" value={b.min} onChange={e=>setB(i,"min",e.target.value)}/>
        <input value={b.foco} onChange={e=>setB(i,"foco",e.target.value)} placeholder="Foco del bloque (opcional)"/>
        <button type="button" disabled={i===0} onClick={()=>setBlocks(x=>{const a=[...x];[a[i-1],a[i]]=[a[i],a[i-1]];return a;})} style={{height:30,borderRadius:6,border:`1px solid ${th.border2}`,background:"transparent",color:th.sub,cursor:"pointer",opacity:i===0?.3:1}}>▲</button>
        <button type="button" disabled={i===blocks.length-1} onClick={()=>setBlocks(x=>{const a=[...x];[a[i+1],a[i]]=[a[i],a[i+1]];return a;})} style={{height:30,borderRadius:6,border:`1px solid ${th.border2}`,background:"transparent",color:th.sub,cursor:"pointer",opacity:i===blocks.length-1?.3:1}}>▼</button>
        <button type="button" onClick={()=>setBlocks(x=>x.filter((_,j)=>j!==i))} style={{height:30,borderRadius:6,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",color:"#ef4444",cursor:"pointer"}}>✕</button>
      </div>)}
    </div>
    <Btn sm variant="ghost" icon={<Plus size={12}/>} onClick={()=>setBlocks(x=>[...x,{blockType:"tecnico",min:10,foco:""}])}>Añadir bloque</Btn>
    <div style={{marginTop:12}}><Lbl>{modo==="semana"?"Objetivo de la semana":"Objetivo de la sesión"}</Lbl><textarea rows={2} value={objetivo} onChange={e=>setObjetivo(e.target.value)} placeholder="Ej: mejorar la selección de tiro tras pase de fondo y decidir bien en superioridad"/></div>
    <div style={{display:"flex",gap:18,marginTop:10,flexWrap:"wrap",fontSize:12,color:th.sub,alignItems:"center"}}>
      <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}><input type="checkbox" checked={soloAprobados} onChange={e=>setSoloAprobados(e.target.checked)} style={{width:"auto"}}/>Solo ejercicios aprobados</label>
      <label style={{display:"flex",alignItems:"center",gap:6}}>Evitar los de las últimas <input type="number" min={0} max={10} value={evitar} onChange={e=>setEvitar(e.target.value)} style={{width:56}}/> sesiones</label>
    </div>
    <div style={{display:"flex",gap:8,marginTop:14,alignItems:"center"}}>
      <Btn onClick={generar} disabled={busy||!total||(modo==="semana"&&!diasSemana.length)} icon={busy?<Loader size={14} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={14}/>}>{busy?"Generando…":modo==="semana"?`Planificar ${diasSemana.filter(d=>sobrescribir||!diasConSesion.has(d)).length} sesiones`:"Generar sesión"}</Btn>
      {msg&&<span style={{fontSize:12,color:msg.startsWith("❌")?"#ef4444":th.sub}}>{msg}</span>}
    </div>
  </div>;
}

/* ── VALORAR EJERCICIOS DESPUÉS DEL ENTRENO ─────────────────────
   Cada valoración (1-5) se guarda en la tabla "valoraciones"; la media
   y el número de valoraciones se actualizan solos en la biblioteca. */
function Estrellas({value,onChange,size=20}){
  const[hover,setHover]=useState(0);
  return <div style={{display:"flex",gap:2}} onMouseLeave={()=>setHover(0)}>
    {[1,2,3,4,5].map(n=><button key={n} type="button" onMouseEnter={()=>setHover(n)} onClick={()=>onChange(value===n?0:n)} title={["","Mal","Regular","Bien","Muy bien","Excelente"][n]}
      style={{background:"transparent",border:"none",cursor:"pointer",padding:1,lineHeight:0}}>
      <Star size={size} color="#f59e0b" fill={(hover||value)>=n?"#f59e0b":"transparent"}/>
    </button>)}
  </div>;
}
function ValorarSesion({session,onClose,onSaved}){
  const{th}=useTheme();const{biblio,reloadBiblio}=useData();const{teamId}=useAppContext();
  const lib=Object.fromEntries((biblio?.list||[]).map(e=>[String(e.id),e]));
  const items=(session.exObjs||[]).filter(e=>e.type==="catalog"&&lib[String(e.id)]);
  const libres=(session.exObjs||[]).filter(e=>e.type==="free"&&e.name);
  const[val,setVal]=useState({});const[com,setCom]=useState({});const[loading,setLoading]=useState(true);const[busy,setBusy]=useState(false);const[msg,setMsg]=useState("");
  useEffect(()=>{(async()=>{
    const{data,error}=await sb.from("valoraciones").select("ejercicio_id,nota,comentario").eq("equipo",teamId).eq("session_id",String(session.id));
    if(error){setMsg("❌ "+error.message+(error.code==="42P01"?" (falta ejecutar el SQL de valoraciones)":""));}
    else{setVal(Object.fromEntries((data||[]).map(r=>[r.ejercicio_id,r.nota])));setCom(Object.fromEntries((data||[]).map(r=>[r.ejercicio_id,r.comentario||""])));}
    setLoading(false);
  })();},[session.id,teamId]);
  const guardar=async()=>{
    setBusy(true);setMsg("");
    try{
      const filas=items.filter(e=>val[e.id]>0).map(e=>({ejercicio_id:e.id,equipo:teamId,session_id:String(session.id),fecha:session.date||null,nota:val[e.id],comentario:(com[e.id]||"").trim()||null}));
      const borrar=items.filter(e=>!val[e.id]).map(e=>e.id);
      if(filas.length){const{error}=await sb.from("valoraciones").upsert(filas,{onConflict:"equipo,session_id,ejercicio_id"});if(error)throw error;}
      if(borrar.length){const{error}=await sb.from("valoraciones").delete().eq("equipo",teamId).eq("session_id",String(session.id)).in("ejercicio_id",borrar);if(error)throw error;}
      await reloadBiblio();onSaved(filas.length);onClose();
    }catch(e){console.error(e);setMsg("❌ "+(e.message||"No se ha podido guardar"));}
    finally{setBusy(false);}
  };
  return <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div onClick={e=>e.stopPropagation()} style={{background:th.card,borderRadius:16,padding:24,maxWidth:640,width:"100%",maxHeight:"85vh",display:"flex",flexDirection:"column",border:`1px solid ${th.border}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,color:th.text}}>Valorar ejercicios</p>
        <button onClick={onClose} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:8,cursor:"pointer",color:th.muted,padding:"4px 10px"}}>✕</button>
      </div>
      <p style={{fontSize:12,color:th.muted,marginBottom:14}}>{session.title} · {session.date} — ¿cómo han funcionado? La IA priorizará los mejor valorados.</p>
      <div style={{overflowY:"auto",flex:1,display:"flex",flexDirection:"column",gap:8}}>
        {loading&&<p style={{fontSize:12,color:th.muted}}>Cargando…</p>}
        {!loading&&!items.length&&<p style={{fontSize:13,color:th.sub}}>Esta sesión no tiene ejercicios de la biblioteca (solo se pueden valorar los añadidos "Del catálogo").</p>}
        {!loading&&items.map(e=>{const cur=lib[String(e.id)];return <div key={e.id} style={{padding:"10px 12px",background:th.card2,borderRadius:8,border:`1px solid ${th.border}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <div><p style={{fontSize:14,fontWeight:700,color:th.text}}>{cur?.name||e.name}</p>
              <p style={{fontSize:11,color:th.muted}}>{e.sesMin?`${e.sesMin}' · `:""}{cur?.row?.n_valoraciones?`media actual ★ ${cur.row.valoracion} (${cur.row.n_valoraciones})`:"sin valoraciones todavía"}</p></div>
            <Estrellas value={val[e.id]||0} onChange={v=>setVal(x=>({...x,[e.id]:v}))}/>
          </div>
          {val[e.id]>0&&<input value={com[e.id]||""} onChange={ev=>{const v=ev.target.value;setCom(x=>({...x,[e.id]:v}));}} placeholder="Comentario (opcional): qué ha funcionado, qué cambiar…" style={{marginTop:8,fontSize:12}}/>}
        </div>;})}
        {!loading&&libres.length>0&&<p style={{fontSize:11,color:th.muted,marginTop:4}}>No se pueden valorar los ejercicios libres ({libres.map(e=>e.name).join(", ")}) porque no están en la biblioteca.</p>}
      </div>
      {msg&&<p style={{fontSize:12,color:"#ef4444",marginTop:10}}>{msg}</p>}
      <div style={{display:"flex",gap:8,marginTop:14}}>
        <Btn onClick={guardar} disabled={busy||loading||!items.length}>{busy?"Guardando…":"Guardar valoraciones"}</Btn>
        <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
      </div>
    </div>
  </div>;
}

/* ── PDF DE SESIÓN (diseño Tololiver) ─────────────────────────
   · Lee la versión actual de los ejercicios de la biblioteca
   · Tiempo por ejercicio y por bloque (suma automática)
   · Imágenes numeradas con pie, de izquierda a derecha        */
const SES_BLOCKS={
  calentamiento:{label:"Calentamiento",color:"#f59e0b"},tecnico:{label:"Técnico",color:"#3b82f6"},
  tactico:{label:"Táctico",color:"#8b5cf6"},fisico:{label:"Físico",color:"#10b981"},
  mental:{label:"Mental",color:"#06b6d4"},competitivo:{label:"Competitivo",color:"#f97316"},
  vuelta_calma:{label:"Vuelta a la calma",color:"#64748b"},otro:{label:"Otro",color:"#94a3b8"},
};
// Minutos de cada bloque = suma de sus ejercicios. Si un bloque no tiene ejercicios con minutos, se usa su valor manual.
function sesBlockInfo(exObjs){
  const out={};let cur=null;
  (exObjs||[]).forEach((e,i)=>{
    if(e.type==="block"){cur=i;out[i]={sum:0,count:0,exs:0,manual:parseInt(e.sesMin)||0};}
    else if(cur!==null){const m=parseInt(e.sesMin)||0;out[cur].sum+=m;out[cur].exs++;if(m>0)out[cur].count++;}
  });
  Object.values(out).forEach(b=>{b.auto=b.count>0;b.min=b.auto?b.sum:b.manual;});
  return out;
}
function sesTotalMin(exObjs){
  const bi=sesBlockInfo(exObjs);
  return (exObjs||[]).reduce((a,e,i)=>a+(e.type==="block"?(bi[i].auto?0:bi[i].manual):(parseInt(e.sesMin)||0)),0);
}
const sesEsc=t=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const sesNl=t=>sesEsc(t).replace(/\n/g,"<br/>");

function exportSessionPDF(s,biblioList=[],playersList=[]){
  const exObjs=s.exObjs||[];
  const bi=sesBlockInfo(exObjs);
  const lib=Object.fromEntries((biblioList||[]).map(x=>[String(x.id),x]));
  // Reloj: arranca en la hora de la sesión si existe
  const m0=/^(\d{1,2}):(\d{2})/.exec(s.time||"");
  let clock=m0?(+m0[1])*60+(+m0[2]):null;
  const hm=m=>m===null?"":`${Math.floor(m/60)%24}:${String(m%60).padStart(2,"0")}`;
  const range=(a,b)=>a===null?"":`${hm(a)} – ${hm(b)}`;

  let body="";let n=0;const bars=[];
  exObjs.forEach((e,i)=>{
    if(e.type==="block"){
      const cfg=SES_BLOCKS[e.blockType]||SES_BLOCKS.otro;const b=bi[i];
      if(b.min>0)bars.push({label:cfg.label,color:cfg.color,min:b.min});
      const start=clock;const end=clock===null?null:clock+b.min;
      body+=`<div style="margin:20px 0 8px;padding:9px 14px;background:${cfg.color}18;border-left:4px solid ${cfg.color};border-radius:0 6px 6px 0;break-inside:avoid;break-after:avoid;display:flex;justify-content:space-between;align-items:center;gap:12px">
        <div><span style="font-size:14px;font-weight:800;color:${cfg.color};text-transform:uppercase;letter-spacing:.5px">${cfg.label}</span>
        <p style="font-size:12px;color:#475569;margin:2px 0 0">${e.desc?sesEsc(e.desc)+" · ":""}${b.exs} ejercicio${b.exs!==1?"s":""}</p></div>
        ${b.min>0?`<div style="text-align:right;flex-shrink:0"><div style="font-size:20px;font-weight:800;color:${cfg.color};line-height:1">${b.min}'</div>${start!==null?`<div style="font-family:monospace;font-size:10px;color:#64748b">${range(start,end)}</div>`:""}</div>`:""}
      </div>`;
      // Un bloque sin ejercicios con minutos ocupa su propio tiempo en el reloj
      if(!b.auto&&clock!==null)clock+=b.manual;
      return;
    }
    n++;
    const cur=e.type==="catalog"?lib[String(e.id)]:null;   // versión actual de la biblioteca
    const name=cur?.name||e.name||(e.type==="free"?"Ejercicio libre":"Ejercicio");
    const desc=cur?cur.desc:(e.desc||"");
    const cat=cur?(cur.tipos?.length?cur.tipos.join(" · "):cur.cat):(e.cat||"");
    const imgs=cur?(cur.media||[]).map(m=>({url:m.url,pie:m.pie||""})):(e.images||[]).map(u=>({url:u,pie:""}));
    const mins=parseInt(e.sesMin)||0;
    const start=clock;const end=clock===null?null:clock+mins;
    if(clock!==null)clock+=mins;
    const gal=imgs.length?`<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">${imgs.slice(0,4).map((im,k)=>
      `<figure style="margin:0;width:190px"><img src="${im.url}" style="width:190px;height:auto;max-height:190px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;display:block;background:#fff"/>
       <figcaption style="font-size:9.5px;color:#64748b;margin-top:3px;text-align:center"><strong>${k+1}</strong>${im.pie?" · "+sesEsc(im.pie):""}</figcaption></figure>`).join("")}</div>`:"";
    body+=`<div style="padding:10px 12px;background:${n%2===0?"#f8fafc":"#fff"};border:1px solid #eef2f7;border-radius:6px;margin:6px 0;break-inside:avoid">
      <div style="display:flex;gap:10px;align-items:flex-start">
        <span style="font-family:monospace;font-size:11px;color:#94a3b8;min-width:18px;padding-top:2px">${n}.</span>
        <div style="flex:1">
          <span style="font-size:13px;font-weight:700;color:#1e293b">${sesEsc(name)}</span>
          ${cat?`<div style="font-size:10px;color:#94a3b8;margin-top:1px">${sesEsc(cat)}</div>`:""}
          ${desc?`<p style="font-size:11.5px;color:#475569;margin:5px 0 0;line-height:1.5">${sesNl(desc)}</p>`:""}
          ${e.sesNotes?`<p style="font-size:11px;color:#1d4ed8;margin:5px 0 0;line-height:1.5"><strong>Nota:</strong> ${sesNl(e.sesNotes)}</p>`:""}
        </div>
        ${mins>0?`<div style="text-align:right;flex-shrink:0;min-width:70px"><div style="display:inline-block;background:#fff7ed;color:#f97316;font-weight:800;font-size:13px;padding:3px 9px;border-radius:5px;font-family:monospace">⏱ ${mins}'</div>${start!==null?`<div style="font-family:monospace;font-size:9.5px;color:#94a3b8;margin-top:3px">${range(start,end)}</div>`:""}</div>`:""}
      </div>${gal}</div>`;
  });

  const total=sesTotalMin(exObjs);
  const barsHtml=bars.length?`<div class="section"><div class="section-title">Reparto del tiempo · ${total} min planificados</div><div style="display:flex;border-radius:6px;overflow:hidden">${bars.map(b=>`<div style="flex:${b.min};background:${b.color};color:#fff;font-size:10px;font-weight:700;padding:5px 6px;text-align:center">${b.label} ${b.min}'</div>`).join("")}</div></div>`:"";
  const legacy=(s.exs&&!exObjs.length)?(Array.isArray(s.exs)?s.exs:String(s.exs).split("\n")).filter(Boolean):[];
  const legacyHtml=legacy.length?`<div class="section"><div class="section-title">Ejercicios</div><div class="section-body">${legacy.map((e,i)=>`<div class="item"><div class="item-dot"></div><div class="item-text"><strong>${i+1}.</strong> ${sesEsc(e)}</div></div>`).join("")}</div></div>`:"";
  const sesImgs=(s.images||[]).length?`<div class="section"><div class="section-title">Imágenes de la sesión</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${s.images.map(img=>`<img src="${img}" style="height:120px;border-radius:8px;object-fit:cover;border:1px solid #e2e8f0"/>`).join("")}</div></div>`:"";
  const pMap=Object.fromEntries((playersList||[]).map(p=>[String(p.id),p]));
  const qsWithData=(s.quintetos||[]).filter(q=>q.some(v=>v));
  const quintHtml=qsWithData.length?`<div class="section" style="break-inside:avoid"><div class="section-title">Quintetos 5c5</div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px">${qsWithData.map((q,qi)=>`<div style="border:1px solid #fed7aa;border-radius:8px;padding:8px 12px;background:#fff7ed;min-width:130px"><div style="font-size:11px;font-weight:800;color:#f97316;text-transform:uppercase;letter-spacing:.6px;margin-bottom:6px">Q${qi+1}</div>${q.map((pid,pos)=>{const pl=pid&&pMap[String(pid)];return pl?`<div style="display:flex;align-items:center;gap:5px;margin-bottom:3px"><span style="font-family:monospace;font-size:9px;color:#f97316;min-width:12px">${pos+1}</span>${pl.dorsal?`<span style="font-weight:700;font-size:11px;color:#64748b">#${pl.dorsal}</span>`:"<span></span>"}<span style="font-size:12px;font-weight:600;color:#1e293b">${sesEsc(pl.name)}</span></div>`:"";}).join("")}</div>`).join("")}</div></div>`:"";
  const sub=[s.date,s.time?s.time+"h":"",s.dur?s.dur+" min":"",s.type].filter(Boolean).join(" · ");

  const w=window.open("","_blank");
  if(!w){alert("El navegador ha bloqueado la ventana del PDF. Permite las ventanas emergentes para esta web.");return;}
  w.document.write(pdfOpen("Sesión: "+(s.title||""))
    +pdfHeader(sesEsc(s.title||"Sesión"),sesEsc(sub))
    +(s.notes?`<div class="section"><div class="section-title">Notas y objetivos</div><div class="section-body">${mdToHtml(s.notes)}</div></div>`:"")
    +barsHtml
    +(body?`<div class="section"><div class="section-title">Contenido de la sesión</div><div class="section-body">${body}</div></div>`:"")
    +legacyHtml+quintHtml+sesImgs
    +pdfClose());
  w.document.close();
  // Espera a que carguen las imágenes (máx. 6 s) antes de imprimir
  const t0=Date.now();
  const iv=setInterval(()=>{
    const ims=[...w.document.images];
    if(ims.every(im=>im.complete)||Date.now()-t0>6000){clearInterval(iv);w.focus();w.print();}
  },250);
}

/* ══════════════════════════════════════════════════════════
   1. DASHBOARD
══════════════════════════════════════════════════════════ */
function Dashboard(){
  const{th}=useTheme();const{players,matches,sessions,attDates}=useData();
  const{teamId,teamsConfig}=useAppContext();
  const teamCfg=teamsConfig[teamId]||{nombre:"Sénior A",color:"#f97316",reglamento:"FBB"};
  const isMini=teamCfg.reglamento==="FBIB_MINI";
  const active=players.filter(p=>p.active);
  const wins=matches.filter(m=>m.pts_us!=null&&m.pts_us>m.pts_them).length;
  const losses=matches.filter(m=>m.pts_us!=null&&m.pts_us<=m.pts_them).length;
  const avgPts=active.length?(active.reduce((a,p)=>a+calcStats(p).pts_p,0)/active.length).toFixed(1):"—";
  const avgMin=active.length?(active.reduce((a,p)=>a+calcStats(p).min_p,0)/active.length).toFixed(1):"—";

  // Attendance summary
  const datesWithData=ALL_TRAINING_DATES.filter(d=>attDates[d]!==undefined);
  const avgAtt=datesWithData.length>0&&active.length>0
    ? Math.round(datesWithData.reduce((a,d)=>a+(attDates[d]||[]).filter(id=>active.some(p=>p.id===id)).length,0)/(datesWithData.length*active.length)*100)
    : 0;

  const kpis=[
    {label:"Record",    value:`${wins}–${losses}`,sub:"victorias–derrotas",color:"#f97316",icon:Trophy},
    {label:"PTS/P",     value:avgPts,             sub:"media equipo",      color:"#3b82f6",icon:Activity},
    {label:"Min/P",     value:avgMin+"'",          sub:"media equipo",      color:"#8b5cf6",icon:Target},
    {label:"Asistencia",value:`${avgAtt}%`,        sub:"media entrenos",    color:"#10b981",icon:Check},
  ];
  const chartData=matches.map(m=>({
    name:m.rival.split(" ")[0].slice(0,8),
    Nosotros:m.pts_us,
    Rival:m.pts_them,
  }));
  const allPts=matches.flatMap(m=>[m.pts_us,m.pts_them]);
  const minPts=allPts.length?Math.max(0,Math.min(...allPts)-10):0;
  const maxPts=allPts.length?Math.max(...allPts)+10:100;
  const top5=[...active].map(p=>({...p,...calcStats(p)})).sort((a,b)=>b.pts_p-a.pts_p).slice(0,5);
  const tt={background:th.card,border:`1px solid ${th.border}`,borderRadius:8,color:th.text,fontSize:12};

  // Player attendance rates for summary
  const topAttendees=[...active].map(p=>({
    ...p,
    rate:datesWithData.length?Math.round(datesWithData.filter(d=>(attDates[d]||[]).includes(p.id)).length/datesWithData.length*100):0
  })).sort((a,b)=>b.rate-a.rate).slice(0,5);

  return <div>
    <SH title="Panel Principal" sub={`${teamCfg.nombre} · C.B. Muro`} right={<div style={{display:"flex",alignItems:"center",gap:8,padding:"4px 12px",borderRadius:8,background:teamCfg.color+"18",border:`1px solid ${teamCfg.color}44`}}><div style={{width:8,height:8,borderRadius:4,background:teamCfg.color}}/><span style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:teamCfg.color}}>{teamCfg.nombre}</span></div>}/>

    {/* Team info banner */}
    <div className="card" style={{padding:"12px 18px",marginBottom:14,borderLeft:`4px solid ${teamCfg.color}`,display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:36,height:36,borderRadius:9,background:teamCfg.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          {isMini?<span style={{fontSize:18}}>🏀</span>:<span style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:900,color:"#fff"}}>TO</span>}
        </div>
        <div>
          <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:800,color:th.text,lineHeight:1}}>{teamCfg.nombre}</p>
          <p style={{fontSize:10,color:th.muted}}>{teamCfg.categoria} · {isMini?"FBIB Mini — 6 periodos x 8min":teamCfg.reglamento==="FIBA"?"FIBA — 4 cuartos x 10min":"FBB — 4 cuartos x 10min"}</p>
        </div>
      </div>
      {isMini&&<div style={{background:"rgba(249,115,22,.08)",border:"1px solid rgba(249,115,22,.25)",borderRadius:6,padding:"6px 12px",fontSize:11,color:"#f97316",fontFamily:"Barlow Condensed",fontWeight:700}}>
        ⚠️ P1-P5: mín 2 períodos jugando + 2 descansando por jugador
      </div>}
      <div style={{marginLeft:"auto",textAlign:"right"}}>
        <p style={{fontSize:10,color:th.muted}}>Tololiver Dashboard</p>
      </div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:18}}>
      {kpis.map(k=><div key={k.label} className="card" style={{padding:"20px 22px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>{k.label}</p>
            <p style={{fontFamily:"DM Mono",fontSize:34,fontWeight:700,color:k.color,lineHeight:1}}>{k.value}</p>
            <p style={{fontSize:11,color:th.muted,marginTop:5}}>{k.sub}</p>
          </div>
          <k.icon size={17} color={k.color} style={{opacity:.5}}/>
        </div>
      </div>)}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:14,marginBottom:18}}>
      <div className="card" style={{padding:22}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:16}}>Resultados de Partidos</p>
        {matches.length>0?<ResponsiveContainer width="100%" height={185}>
          <BarChart data={chartData} barCategoryGap="35%">
            <CartesianGrid strokeDasharray="3 3" stroke={th.border} vertical={false}/>
            <XAxis dataKey="name" tick={{fill:th.muted,fontSize:10}} axisLine={false} tickLine={false}/>
            <YAxis tick={{fill:th.muted,fontSize:10}} axisLine={false} tickLine={false} domain={[minPts,maxPts]}/>
            <Tooltip contentStyle={tt}/>
            <Bar dataKey="Nosotros" fill="#f97316" radius={[4,4,0,0]}/>
            <Bar dataKey="Rival"    fill={th.border2} radius={[4,4,0,0]}/>
          </BarChart>
        </ResponsiveContainer>:<div style={{height:185,display:"flex",alignItems:"center",justifyContent:"center"}}><p style={{color:th.muted,fontSize:13}}>Sin partidos registrados aún</p></div>}
      </div>
      <div className="card" style={{padding:22}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:14}}>Asistencia Top 5</p>
        {datesWithData.length===0?<p style={{color:th.muted,fontSize:12}}>Sin datos de asistencia aún</p>:
        topAttendees.map((p,i)=><div key={p.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
          <div style={{width:24,height:24,borderRadius:12,background:i===0?"#f97316":th.border2,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:"#fff",flexShrink:0}}>{p.num}</div>
          <div style={{flex:1}}>
            <p style={{fontSize:11,color:th.text,marginBottom:3}}>{p.name.split(" ")[0]}</p>
            <div style={{height:4,background:th.border2,borderRadius:2,overflow:"hidden"}}><div style={{width:`${p.rate}%`,height:"100%",background:p.rate>=80?"#10b981":p.rate>=60?"#f59e0b":"#ef4444",borderRadius:2}}/></div>
          </div>
          <span style={{fontFamily:"DM Mono",fontSize:11,color:th.sub,minWidth:32,textAlign:"right"}}>{p.rate}%</span>
        </div>)}
      </div>
    </div>
    <div className="card" style={{padding:22}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:16}}>Top Anotadores</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12}}>
        {top5.map((p,i)=><div key={p.id} style={{background:th.card2,borderRadius:12,padding:"16px 10px",textAlign:"center",border:`1px solid ${th.border}`}}>
          <div style={{width:40,height:40,borderRadius:20,background:i===0?"#f97316":th.border2,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 8px",fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:i===0?"#fff":th.sub}}>{p.num}</div>
          <p style={{fontSize:11,color:th.text,fontWeight:600,marginBottom:6}}>{p.name.split(" ")[0]}</p>
          <p style={{fontFamily:"DM Mono",fontSize:22,color:"#f97316",fontWeight:700,lineHeight:1}}>{p.pts_p}</p>
          <p style={{fontSize:10,color:th.muted,marginTop:3}}>pts/jgo</p>
        </div>)}
      </div>
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   2. PLANTILLA — con edición de estadísticas
══════════════════════════════════════════════════════════ */
/* ── PLAYER EDIT COMPONENTS — defined outside Plantilla to avoid focus loss ── */
function StatInput({label,field,state,setState}){
  return <div>
    <Lbl>{label}</Lbl>
    <input type="number" min="0" value={state[field]??0}
      onChange={e=>{const v=e.target.value;setState(f=>({...f,[field]:v}));}}
      style={{textAlign:"right"}}/>
  </div>;
}

const PLAYER_POS=["Base","Escolta","Alero","Ala-Pívot","Pívot"];

function PlayerEditPanel({state,setState}){
  const{th}=useTheme();
  return <>
    <div style={{display:"grid",gridTemplateColumns:"1fr 90px 150px",gap:12,marginBottom:12}}>
      <div><Lbl>Nombre completo</Lbl>
        <input value={state.name||""} onChange={e=>{const v=e.target.value;setState(f=>({...f,name:v}));}} placeholder="Nombre del jugador"/>
      </div>
      <div><Lbl>Dorsal</Lbl>
        <input type="number" value={state.num||""} onChange={e=>{const v=e.target.value;setState(f=>({...f,num:v}));}}/>
      </div>
      <div><Lbl>Posición</Lbl>
        <select value={state.pos||"Base"} onChange={e=>setState(f=>({...f,pos:e.target.value}))}>
          {PLAYER_POS.map(p=><option key={p}>{p}</option>)}
        </select>
      </div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:14}}>
      <div>
        <Lbl>Estado</Lbl>
        <div style={{display:"flex",gap:6}}>
          {[["activo","#10b981"],["lesionado","#f59e0b"],["baja","#ef4444"]].map(([v,c])=>{
            const active=(v==="activo"&&state.active&&!state.lesionado)||(v==="lesionado"&&state.lesionado)||(v==="baja"&&!state.active&&!state.lesionado);
            return <button key={v} type="button"
              onClick={()=>setState(f=>({...f,active:v==="activo",lesionado:v==="lesionado"}))}
              style={{flex:1,padding:"6px 4px",borderRadius:6,border:`1px solid ${active?c:th.border2}`,background:active?c+"18":"transparent",cursor:"pointer",fontSize:10,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700,color:active?c:th.muted,textTransform:"uppercase"}}>
              {v}
            </button>;
          })}
        </div>
      </div>
      <div>
        <Lbl>Equipo</Lbl>
        <div style={{display:"flex",gap:6}}>
          {[["A","#f97316"],["B","#3b82f6"],["Convocado","#8b5cf6"]].map(([v,c])=>(
            <button key={v} type="button"
              onClick={()=>setState(f=>({...f,equipo:v}))}
              style={{flex:1,padding:"6px 4px",borderRadius:6,border:`1px solid ${state.equipo===v?c:th.border2}`,background:state.equipo===v?c+"18":"transparent",cursor:"pointer",fontSize:10,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700,color:state.equipo===v?c:th.muted,textTransform:"uppercase"}}>
              {v}
            </button>
          ))}
        </div>
      </div>
    </div>
    <div style={{background:th.card2,borderRadius:10,padding:14,marginBottom:4}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Datos acumulados de temporada</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:10}}>
        <StatInput label="PJ (Partidos Jugados)" field="pj" state={state} setState={setState}/>
        <StatInput label="PT (Puntos Totales)" field="pt" state={state} setState={setState}/>
        <StatInput label="Min (Minutos Totales)" field="min" state={state} setState={setState}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:10}}>
        <div style={{background:th.card,borderRadius:8,padding:10,border:`1px solid ${th.border}`}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:"#f59e0b",fontWeight:700,textTransform:"uppercase",marginBottom:8}}>Tiros Libres (TL)</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <StatInput label="Intentados" field="tl_i" state={state} setState={setState}/>
            <StatInput label="Metidos" field="tl_m" state={state} setState={setState}/>
          </div>
        </div>
        <div style={{background:th.card,borderRadius:8,padding:10,border:`1px solid ${th.border}`}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:"#3b82f6",fontWeight:700,textTransform:"uppercase",marginBottom:8}}>Tiros de 2 (T2)</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <StatInput label="Intentados" field="t2_i" state={state} setState={setState}/>
            <StatInput label="Metidos" field="t2_m" state={state} setState={setState}/>
          </div>
        </div>
        <div style={{background:th.card,borderRadius:8,padding:10,border:`1px solid ${th.border}`}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:"#8b5cf6",fontWeight:700,textTransform:"uppercase",marginBottom:8}}>Tiros de 3 (T3)</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <StatInput label="Intentados" field="t3_i" state={state} setState={setState}/>
            <StatInput label="Metidos" field="t3_m" state={state} setState={setState}/>
          </div>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 2fr",gap:10}}>
        <StatInput label="FC (Faltas Cometidas)" field="fc" state={state} setState={setState}/>
        <div style={{padding:"8px 12px",background:th.card,borderRadius:8,border:`1px solid ${th.border}`}}>
          <p style={{fontSize:10,color:th.muted,fontFamily:"Barlow Condensed",textTransform:"uppercase",letterSpacing:.5,marginBottom:6}}>Preview calculado</p>
          <div style={{display:"flex",gap:14,flexWrap:"wrap"}}>
            {[
              ["Min/P",(state.pj?+(state.min/state.pj).toFixed(1):0)+"'"],
              ["PTS/P",(state.pj?+(state.pt/state.pj).toFixed(1):0)],
              ["TL%",(state.tl_i?+((state.tl_m/state.tl_i)*100).toFixed(1):0)+"%"],
              ["T2%",(state.t2_i?+((state.t2_m/state.t2_i)*100).toFixed(1):0)+"%"],
              ["T3%",(state.t3_i?+((state.t3_m/state.t3_i)*100).toFixed(1):0)+"%"],
              ["FC/P",(state.pj?+(state.fc/state.pj).toFixed(1):0)],
            ].map(([l,v])=><div key={l}>
              <p style={{fontSize:9,color:th.muted,fontFamily:"Barlow Condensed",textTransform:"uppercase"}}>{l}</p>
              <p style={{fontFamily:"DM Mono",fontSize:14,color:"#f97316",fontWeight:700}}>{v}</p>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </>;
}

function Plantilla(){
  const{th}=useTheme();const{players,setPlayers}=useData();
  const[ed,setEd]=useState(null);const[ef,setEf]=useState({});
  const[sa,setSa]=useState(false);const[xlsxMsg,setXlsxMsg]=useState(null);
  const[af,setAf]=useState({name:"",num:"",pos:"Base",active:true,lesionado:false,equipo:"A",...emptyStats()});
  const rawFields=["pj","pt","min","tl_i","tl_m","t2_i","t2_m","t3_i","t3_m","fc"];
  const xlsxRef=useRef();

  const se=p=>{setEd(p.id);setEf({name:p.name,num:p.num,pos:p.pos,active:p.active??true,lesionado:p.lesionado??false,equipo:p.equipo||"A",...Object.fromEntries(rawFields.map(k=>[k,p[k]??0]))});};
  const sv=()=>{setPlayers(prev=>prev.map(p=>p.id===ed?{...p,...ef,num:+ef.num,...Object.fromEntries(rawFields.map(k=>[k,+ef[k]]))}:p));setEd(null);};
  const dl=id=>setPlayers(prev=>prev.filter(p=>p.id!==id));
  const add=()=>{if(!af.name||!af.num)return;const id=Math.max(0,...players.map(p=>p.id))+1;setPlayers(prev=>[...prev,{id,...af,num:+af.num,...Object.fromEntries(rawFields.map(k=>[k,+af[k]]))}]);setAf({name:"",num:"",pos:"Base",active:true,lesionado:false,equipo:"A",...emptyStats()});setSa(false);};

  // Excel import — columnas esperadas: Nombre, Dorsal, Posicion, PJ, PT, Min, TL_i, TL_m, T2_i, T2_m, T3_i, T3_m, FC
  const handleXLSX=e=>{
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{
      try{
        const wb=XLSX.read(ev.target.result,{type:"array"});
        const ws=wb.Sheets[wb.SheetNames[0]];
        const rows=XLSX.utils.sheet_to_json(ws,{defval:0});
        let updated=0,added=0;
        const colMap={Nombre:"name",Dorsal:"num",Posicion:"pos",PJ:"pj",PT:"pt",Min:"min",TL_i:"tl_i",TL_m:"tl_m",T2_i:"t2_i",T2_m:"t2_m",T3_i:"t3_i",T3_m:"t3_m",FC:"fc"};
        setPlayers(prev=>{
          let next=[...prev];
          rows.forEach(row=>{
            const name=(row.Nombre||row.nombre||"").trim();if(!name)return;
            const patch=Object.fromEntries(Object.entries(colMap).map(([exk,stk])=>[stk,row[exk]??row[exk.toLowerCase()]??0]));
            patch.name=name;patch.num=+(row.Dorsal||row.dorsal||0);patch.pos=row.Posicion||row.posicion||"Base";
            const idx=next.findIndex(p=>p.name.toLowerCase()===name.toLowerCase()||p.num===patch.num);
            if(idx>=0){next[idx]={...next[idx],...patch,num:+patch.num,...Object.fromEntries(rawFields.map(k=>[k,+patch[k]]))};updated++;}
            else{next.push({id:Date.now()+Math.random(),...patch,active:true,...Object.fromEntries(rawFields.map(k=>[k,+patch[k]]))});added++;}
          });
          return next;
        });
        setXlsxMsg(`✅ ${updated} jugadores actualizados, ${added} nuevos añadidos`);
      }catch(err){setXlsxMsg(`❌ Error leyendo Excel: ${err.message}`);}
      e.target.value="";
      setTimeout(()=>setXlsxMsg(null),5000);
    };
    reader.readAsArrayBuffer(file);
  };

  return <div>
    <SH title="Plantilla" sub="Gestión de jugadores y estadísticas" right={<div style={{display:"flex",gap:8}}>
      <input ref={xlsxRef} type="file" accept=".xlsx,.xls,.csv" style={{display:"none"}} onChange={handleXLSX}/>
      <Btn onClick={()=>xlsxRef.current?.click()} variant="ghost" icon={<Upload size={14}/>} sm>Excel</Btn>
      <Btn onClick={()=>{setSa(!sa);setEd(null);}} icon={<Plus size={14}/>}>Añadir Jugador</Btn>
    </div>}/>
    {xlsxMsg&&<div style={{background:xlsxMsg.startsWith("✅")?"rgba(16,185,129,.07)":"rgba(239,68,68,.07)",border:`1px solid ${xlsxMsg.startsWith("✅")?"rgba(16,185,129,.3)":"rgba(239,68,68,.3)"}`,borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:13,color:th.text}}>{xlsxMsg}</div>}
    <div style={{background:"rgba(249,115,22,.06)",border:"1px solid rgba(249,115,22,.2)",borderRadius:8,padding:"8px 14px",marginBottom:14,fontSize:12,color:th.sub}}>
      💡 <strong style={{color:"#f97316"}}>Excel:</strong> columnas esperadas: <code style={{fontFamily:"DM Mono",fontSize:11}}>Nombre · Dorsal · Posicion · PJ · PT · Min · TL_i · TL_m · T2_i · T2_m · T3_i · T3_m · FC</code>
    </div>

    {sa&&<div className="card" style={{padding:20,marginBottom:14,borderColor:"#f9731640"}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>Nuevo Jugador</p>
      <PlayerEditPanel state={af} setState={setAf}/>
      <div style={{display:"flex",gap:8,marginTop:12}}><Btn onClick={add}>Guardar</Btn><Btn onClick={()=>setSa(false)} variant="ghost">Cancelar</Btn></div>
    </div>}

    {ed&&<div className="card" style={{padding:20,marginBottom:14,borderColor:"#f9731640",borderWidth:2}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>Editando: {ef.name} · #{ef.num}</p>
      <PlayerEditPanel state={ef} setState={setEf}/>
      <div style={{display:"flex",gap:8,alignItems:"center",marginTop:12}}>
        <Btn onClick={sv}>Guardar cambios</Btn>
        <Btn onClick={()=>setEd(null)} variant="ghost">Cancelar</Btn>
      </div>
    </div>}

    <div className="card" style={{overflow:"auto"}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:600}}>
        <thead><tr style={{background:th.tableHead}}>
          {["#","Jugador","Pos","PJ","Min/P","PTS/P","TL%","T2%","T3%","FC/P","Estado",""].map((h,i)=><th key={i} style={{padding:"10px 12px",textAlign:i>2?"right":"left",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,fontWeight:700,textTransform:"uppercase",letterSpacing:1,whiteSpace:"nowrap"}}>{h}</th>)}
        </tr></thead>
        <tbody>
          {players.map(p=>{const c=calcStats(p);
          const estadoColor=p.lesionado?"#f59e0b":p.active?"#10b981":"#ef4444";
          const estadoLabel=p.lesionado?"Lesión":p.active?"Activo":"Baja";
          const equipoColor={A:"#f97316",B:"#3b82f6",Convocado:"#8b5cf6"}[p.equipo||"A"]||"#f97316";
          return <tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`,background:ed===p.id?"rgba(249,115,22,.05)":p.lesionado?"rgba(245,158,11,.03)":"transparent"}}>
            <td style={{padding:"10px 12px"}}><div style={{width:30,height:30,borderRadius:15,background:p.lesionado?"#f59e0b":p.active?"#f97316":th.border2,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:"#fff"}}>{p.num}</div></td>
            <td style={{padding:"10px 12px",fontSize:13,color:p.active&&!p.lesionado?th.text:th.muted,whiteSpace:"nowrap"}}>{p.name}</td>
            <td style={{padding:"10px 12px"}}><Badge color={POC[p.pos]||"#64748b"} sm>{p.pos}</Badge></td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:th.sub}}>{p.pj??0}</td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:th.text}}>{c.min_p}'</td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:13,color:"#f97316",fontWeight:700}}>{c.pts_p}</td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:"#f59e0b"}}>{c.tl_pct}%</td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:"#3b82f6"}}>{c.t2_pct}%</td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:"#8b5cf6"}}>{c.t3_pct}%</td>
            <td style={{padding:"10px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:th.text}}>{c.fc_p}</td>
            <td style={{padding:"10px 10px"}}>
              <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                <Badge color={estadoColor} sm>{estadoLabel}</Badge>
                <Badge color={equipoColor} sm>{p.equipo||"A"}</Badge>
              </div>
            </td>
            <td style={{padding:"10px 12px"}}>
              <div style={{display:"flex",gap:10,alignItems:"center"}}>
                <button onClick={()=>ed===p.id?setEd(null):se(p)} style={{display:"flex",alignItems:"center",gap:4,padding:"4px 10px",borderRadius:6,border:`1px solid ${ed===p.id?"#f97316":th.border2}`,background:ed===p.id?"rgba(249,115,22,.1)":th.card2,cursor:"pointer",color:ed===p.id?"#f97316":th.sub,fontSize:11,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
                  <Edit2 size={11}/>{ed===p.id?"Cerrar":"Editar"}
                </button>
                <Trash2 size={14} color="#ef4444" style={{cursor:"pointer"}} onClick={()=>dl(p.id)}/>
              </div>
            </td>
          </tr>;})}
        </tbody>
      </table>
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   3. PARTIDOS
══════════════════════════════════════════════════════════ */
function Partidos(){
  const{th}=useTheme();
  const{matches,setMatches,players}=useData();
  const[sa,setSa]=useState(false);
  const[ed,setEd]=useState(null);const[ef,setEf]=useState({});
  const[exp,setExp]=useState(null); // expanded match id
  const[tab,setTab]=useState({}); // {matchId: "convocatoria"|"valoracion"}
  const[f,setF]=useState({date:"",time:"",rival:"",location:"Casa",pts_us:"",pts_them:"",notes:""});

  const availablePlayers=players.filter(p=>p.active&&!p.lesionado);
  const played=matches.filter(m=>m.pts_us!=null);
  const w=played.filter(m=>m.pts_us>m.pts_them).length;
  const l=played.filter(m=>m.pts_us<=m.pts_them).length;
  const af=played.length?(played.reduce((a,m)=>a+(m.pts_us||0),0)/played.length).toFixed(1):"—";
  const aa=played.length?(played.reduce((a,m)=>a+(m.pts_them||0),0)/played.length).toFixed(1):"—";

  const add=()=>{
    if(!f.date||!f.rival)return;
    const id=matches.length?Math.max(...matches.map(m=>m.id))+1:1;
    setMatches(prev=>[...prev,{id,...f,
      pts_us:f.pts_us!==""?+f.pts_us:null,
      pts_them:f.pts_them!==""?+f.pts_them:null,
      convocados:[],valoraciones:{},
    }]);
    setF({date:"",time:"",rival:"",location:"Casa",pts_us:"",pts_them:"",notes:""});setSa(false);
  };
  const startEdit=m=>{setEd(m.id);setEf({date:m.date,time:m.time||"",rival:m.rival,location:m.location,pts_us:m.pts_us??"",pts_them:m.pts_them??"",notes:m.notes||""});};
  const saveEdit=()=>{
    setMatches(prev=>prev.map(m=>m.id===ed?{...m,...ef,pts_us:ef.pts_us!==""?+ef.pts_us:null,pts_them:ef.pts_them!==""?+ef.pts_them:null}:m));
    setEd(null);
  };
  const toggleConv=(mid,pid)=>setMatches(prev=>prev.map(m=>{
    if(m.id!==mid)return m;
    const c=m.convocados||[];
    return{...m,convocados:c.includes(pid)?c.filter(x=>x!==pid):[...c,pid]};
  }));
  const setValoracion=(mid,pid,field,val)=>setMatches(prev=>prev.map(m=>{
    if(m.id!==mid)return m;
    const v={...(m.valoraciones||{})};
    v[pid]={...(v[pid]||{}),[field]:val};
    return{...m,valoraciones:v};
  }));
  const exportConvPDF=m=>{
    const conv=(m.convocados||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean);
    const w=window.open("","_blank");
    const rows=conv.map((p,i)=>`<tr><td>${i+1}</td><td class="left">#${p.num} ${p.name}</td><td>${p.pos}</td><td>${p.equipo||"A"}</td></tr>`).join("");
    w.document.write(pdfOpen(`Convocatoria vs ${m.rival}`)
      +pdfHeader(`Convocatoria vs ${m.rival}`,`${m.date} · ${m.location} · ${conv.length} jugadores`)
      +`<div class="section"><div class="section-title">Jugadores convocados</div>
        <table><thead><tr><th>#</th><th style="text-align:left">Jugador</th><th>Posición</th><th>Equipo</th></tr></thead>
        <tbody>${rows}</tbody></table></div>`
      +pdfClose()
    );
    w.document.close();setTimeout(()=>w.print(),400);
  };

  const ks=[{label:"Record",value:`${w}–${l}`,color:"#f97316"},{label:"Pts a favor",value:af,color:"#10b981"},{label:"Pts en contra",value:aa,color:"#ef4444"},{label:"Jugados/Total",value:`${played.length}/${matches.length}`,color:"#3b82f6"}];

  return <div>
    <SH title="Partidos" sub="Resultados · Convocatorias · Valoraciones" right={<Btn onClick={()=>{setSa(!sa);setEd(null);}} icon={<Plus size={14}/>}>Añadir Partido</Btn>}/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:18}}>
      {ks.map(k=><div key={k.label} className="card" style={{padding:"18px 20px"}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>{k.label}</p>
        <p style={{fontFamily:"DM Mono",fontSize:32,color:k.color,fontWeight:700,lineHeight:1}}>{k.value}</p>
      </div>)}
    </div>

    {/* Formulario nuevo partido */}
    {sa&&<div className="card" style={{padding:20,marginBottom:14,borderColor:"#f9731640"}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>Nuevo Partido</p>
      <div style={{display:"grid",gridTemplateColumns:"130px 100px 1fr 120px 80px 80px",gap:12,marginBottom:12}}>
        <div><Lbl>Fecha</Lbl><input type="date" value={f.date} onChange={e=>setF(x=>({...x,date:e.target.value}))}/></div>
        <div><Lbl>Hora</Lbl><input type="time" value={f.time||""} onChange={e=>setF(x=>({...x,time:e.target.value}))}/></div>
        <div><Lbl>Rival</Lbl><input value={f.rival} onChange={e=>setF(x=>({...x,rival:e.target.value}))} placeholder="Nombre del rival"/></div>
        <div><Lbl>Lugar</Lbl><select value={f.location} onChange={e=>setF(x=>({...x,location:e.target.value}))}><option>Casa</option><option>Fuera</option></select></div>
        <div><Lbl>Nos.</Lbl><input type="number" value={f.pts_us} onChange={e=>setF(x=>({...x,pts_us:e.target.value}))} placeholder="—"/></div>
        <div><Lbl>Riv.</Lbl><input type="number" value={f.pts_them} onChange={e=>setF(x=>({...x,pts_them:e.target.value}))} placeholder="—"/></div>
      </div>
      <div style={{marginBottom:14}}><Lbl>Notas</Lbl><textarea rows={2} value={f.notes} onChange={e=>setF(x=>({...x,notes:e.target.value}))} placeholder="Notas previas o post-partido…"/></div>
      <p style={{fontSize:11,color:th.muted,marginBottom:10}}>💡 Resultado opcional — puedes añadirlo después</p>
      <div style={{display:"flex",gap:8}}><Btn onClick={add}>Guardar</Btn><Btn onClick={()=>setSa(false)} variant="ghost">Cancelar</Btn></div>
    </div>}

    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      {matches.length===0&&<div className="card" style={{padding:48,textAlign:"center"}}>
        <Trophy size={36} color={th.muted} style={{margin:"0 auto 14px",display:"block"}}/>
        <p style={{color:th.muted,fontSize:14}}>No hay partidos registrados</p>
      </div>}

      {[...matches].sort((a,b)=>b.date?.localeCompare(a.date)).map(m=>{
        const hasResult=m.pts_us!=null&&m.pts_them!=null;
        const win=hasResult&&m.pts_us>m.pts_them;
        const c=hasResult?(win?"#10b981":"#ef4444"):"#6366f1";
        const d=hasResult?m.pts_us-m.pts_them:null;
        const isEditing=ed===m.id;
        const isExp=exp===m.id;
        const convocados=m.convocados||[];
        const valoraciones=m.valoraciones||{};
        const curTab=tab[m.id]||"convocatoria";
        const convPlayers=convocados.map(id=>players.find(p=>p.id===id)).filter(Boolean);

        if(isEditing)return(
          <div key={m.id} className="card" style={{padding:20,borderColor:"#f9731640"}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>Editar: {m.rival}</p>
            <div style={{display:"grid",gridTemplateColumns:"130px 100px 1fr 120px 80px 80px",gap:12,marginBottom:12}}>
              <div><Lbl>Fecha</Lbl><input type="date" value={ef.date} onChange={e=>setEf(x=>({...x,date:e.target.value}))}/></div>
              <div><Lbl>Hora</Lbl><input type="time" value={ef.time||""} onChange={e=>setEf(x=>({...x,time:e.target.value}))}/></div>
              <div><Lbl>Rival</Lbl><input value={ef.rival} onChange={e=>setEf(x=>({...x,rival:e.target.value}))}/></div>
              <div><Lbl>Lugar</Lbl><select value={ef.location} onChange={e=>setEf(x=>({...x,location:e.target.value}))}><option>Casa</option><option>Fuera</option></select></div>
              <div><Lbl>Nos.</Lbl><input type="number" value={ef.pts_us} onChange={e=>setEf(x=>({...x,pts_us:e.target.value}))} placeholder="—"/></div>
              <div><Lbl>Riv.</Lbl><input type="number" value={ef.pts_them} onChange={e=>setEf(x=>({...x,pts_them:e.target.value}))} placeholder="—"/></div>
            </div>
            <div style={{marginBottom:14}}><Lbl>Notas</Lbl><textarea rows={2} value={ef.notes} onChange={e=>setEf(x=>({...x,notes:e.target.value}))} placeholder="Análisis, aspectos a mejorar…"/></div>
            <div style={{display:"flex",gap:8}}><Btn onClick={saveEdit}>Guardar</Btn><Btn onClick={()=>setEd(null)} variant="ghost">Cancelar</Btn></div>
          </div>
        );

        return <div key={m.id} className="card" style={{borderLeft:`4px solid ${c}`,overflow:"hidden"}}>
          {/* Cabecera partido */}
          <div style={{padding:"16px 20px",display:"flex",alignItems:"center",gap:16}}>
            <div style={{minWidth:58,textAlign:"center",flexShrink:0}}>
              <p style={{fontFamily:"DM Mono",fontSize:10,color:th.muted,marginBottom:4}}>{m.date}</p>
              <Badge color={c} sm>{hasResult?(win?"VICTORIA":"DERROTA"):"PLANIF."}</Badge>
            </div>
            <div style={{flex:1}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,lineHeight:1,marginBottom:3}}>{m.rival}</p>
              <p style={{fontSize:11,color:th.muted}}>{m.location}{m.time?` · ${m.time}h`:""}
                {hasResult?` · ${d>0?"+":""}${d} pts`:" · Sin resultado"}
                {convocados.length>0&&<span style={{color:th.sub}}> · {convocados.length} convocados</span>}
              </p>
            </div>
            <p style={{fontFamily:"DM Mono",fontSize:28,fontWeight:700,color:c,lineHeight:1,flexShrink:0}}>
              {hasResult?<>{m.pts_us}<span style={{color:th.muted,fontSize:16}}>–</span>{m.pts_them}</>:<span style={{fontSize:16,color:th.muted}}>vs</span>}
            </p>
            {/* Botones de acción */}
            <div style={{display:"flex",gap:6,flexShrink:0}}>
              {/* Convocatoria */}
              <button onClick={()=>setExp(isExp&&curTab==="convocatoria"?null:m.id)&&setTab(t=>({...t,[m.id]:"convocatoria"}))||setExp(m.id)&&setTab(t=>({...t,[m.id]:"convocatoria"}))||(()=>{setExp(isExp&&curTab==="convocatoria"?null:m.id);setTab(t=>({...t,[m.id]:"convocatoria"}));})()}
                style={{padding:"5px 10px",borderRadius:7,border:`1px solid ${isExp&&curTab==="convocatoria"?"#6366f1":th.border2}`,background:isExp&&curTab==="convocatoria"?"rgba(99,102,241,.1)":th.card2,cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:12,fontWeight:700,color:isExp&&curTab==="convocatoria"?"#6366f1":th.sub,display:"flex",alignItems:"center",gap:4}}>
                <Users size={11}/>Conv.{convocados.length>0?` (${convocados.length})`:""}
              </button>
              {/* Valoración */}
              <button onClick={()=>{setExp(isExp&&curTab==="valoracion"?null:m.id);setTab(t=>({...t,[m.id]:"valoracion"}));}}
                style={{padding:"5px 10px",borderRadius:7,border:`1px solid ${isExp&&curTab==="valoracion"?"#f59e0b":th.border2}`,background:isExp&&curTab==="valoracion"?"rgba(245,158,11,.1)":th.card2,cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:12,fontWeight:700,color:isExp&&curTab==="valoracion"?"#f59e0b":th.sub,display:"flex",alignItems:"center",gap:4}}>
                <Star size={11}/>Val.
              </button>
              <button onClick={()=>startEdit(m)}
                style={{width:30,height:30,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}>
                <Edit2 size={13}/>
              </button>
              <Trash2 size={14} color="#ef4444" style={{cursor:"pointer"}} onClick={()=>setMatches(prev=>prev.filter(x=>x.id!==m.id))}/>
            </div>
          </div>

          {/* Notas del partido */}
          {m.notes&&!isExp&&<div style={{padding:"0 20px 14px",fontSize:12,color:th.sub,lineHeight:1.6,borderTop:`1px solid ${th.border}`}}>
            <span style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:c,textTransform:"uppercase",marginRight:8}}>Notas</span>{m.notes}
          </div>}

          {/* Panel expandido — Convocatoria o Valoración */}
          {isExp&&<div style={{borderTop:`1px solid ${th.border}`,padding:"16px 20px"}}>
            {/* Sub-tabs */}
            <div style={{display:"flex",gap:6,marginBottom:14}}>
              <button onClick={()=>setTab(t=>({...t,[m.id]:"convocatoria"}))}
                style={{padding:"5px 14px",borderRadius:7,border:`1px solid ${curTab==="convocatoria"?"#6366f1":th.border2}`,background:curTab==="convocatoria"?"rgba(99,102,241,.1)":"transparent",cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:13,fontWeight:700,color:curTab==="convocatoria"?"#6366f1":th.sub}}>
                Convocatoria {convocados.length>0&&`(${convocados.length})`}
              </button>
              <button onClick={()=>setTab(t=>({...t,[m.id]:"valoracion"}))}
                style={{padding:"5px 14px",borderRadius:7,border:`1px solid ${curTab==="valoracion"?"#f59e0b":th.border2}`,background:curTab==="valoracion"?"rgba(245,158,11,.1)":"transparent",cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:13,fontWeight:700,color:curTab==="valoracion"?"#f59e0b":th.sub}}>
                Valoración post-partido
              </button>
              {convocados.length>0&&<button onClick={()=>exportConvPDF(m)}
                style={{marginLeft:"auto",padding:"5px 12px",borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:12,color:th.sub,display:"flex",alignItems:"center",gap:5}}>
                <Printer size={12}/>PDF Convocatoria
              </button>}
              <button onClick={()=>setExp(null)} style={{width:28,height:28,borderRadius:7,border:`1px solid ${th.border2}`,background:"transparent",cursor:"pointer",color:th.muted,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>✕</button>
            </div>

            {/* CONVOCATORIA */}
            {curTab==="convocatoria"&&<div>
              <p style={{fontSize:11,color:th.muted,marginBottom:12}}>Selecciona los jugadores convocados — solo activos y no lesionados</p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6}}>
                {availablePlayers.map(p=>{
                  const sel=convocados.includes(p.id);
                  const equipoColor={A:"#f97316",B:"#3b82f6",Convocado:"#8b5cf6"}[p.equipo||"A"];
                  return <div key={p.id} onClick={()=>toggleConv(m.id,p.id)}
                    style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",borderRadius:8,border:`1px solid ${sel?"#6366f1":th.border}`,background:sel?"rgba(99,102,241,.08)":th.card2,cursor:"pointer",transition:"all .15s"}}>
                    <div style={{width:28,height:28,borderRadius:14,background:sel?"#6366f1":th.border2,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:"#fff",flexShrink:0}}>{p.num}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontSize:11,color:th.text,fontWeight:sel?600:400,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.name.split(" ")[0]} {p.name.split(" ")[1]||""}</p>
                      <p style={{fontSize:10,color:equipoColor}}>{p.pos}</p>
                    </div>
                    {sel&&<Check size={12} color="#6366f1"/>}
                  </div>;
                })}
              </div>
            </div>}

            {/* VALORACIÓN */}
            {curTab==="valoracion"&&<div>
              {convPlayers.length===0?
                <div style={{textAlign:"center",padding:"24px 0"}}>
                  <p style={{color:th.muted,fontSize:13,marginBottom:8}}>Primero define la convocatoria del partido</p>
                  <Btn onClick={()=>setTab(t=>({...t,[m.id]:"convocatoria"}))} variant="ghost" sm>Ir a Convocatoria</Btn>
                </div>
              :(
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {convPlayers.map(p=>{
                    const val=valoraciones[p.id]||{nota:5,notas:""};
                    const nc=val.nota>=8?"#10b981":val.nota>=6?"#f97316":"#ef4444";
                    return <div key={p.id} style={{background:th.card2,borderRadius:10,padding:"12px 14px",border:`1px solid ${th.border}`}}>
                      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:8}}>
                        <div style={{width:30,height:30,borderRadius:15,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:"#fff",flexShrink:0}}>{p.num}</div>
                        <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text,flex:1}}>{p.name}</p>
                        <div style={{display:"flex",alignItems:"center",gap:10}}>
                          <span style={{fontSize:11,color:th.muted}}>1</span>
                          <input type="range" min={1} max={10} value={val.nota||5}
                            onChange={e=>setValoracion(m.id,p.id,"nota",+e.target.value)}
                            style={{width:120,accentColor:"#f97316"}}/>
                          <span style={{fontSize:11,color:th.muted}}>10</span>
                          <div style={{width:38,height:38,borderRadius:8,background:nc+"20",border:`1px solid ${nc}40`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                            <span style={{fontFamily:"DM Mono",fontSize:18,fontWeight:700,color:nc}}>{val.nota||5}</span>
                          </div>
                        </div>
                      </div>
                      <input value={val.notas||""} onChange={e=>setValoracion(m.id,p.id,"notas",e.target.value)}
                        placeholder="Notas individuales: rendimiento, actitud, aspectos a mejorar…" style={{fontSize:12}}/>
                    </div>;
                  })}
                </div>
              )}
            </div>}
          </div>}
        </div>;
      })}
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   4. PLANIFICACIÓN — Totalmente editable
══════════════════════════════════════════════════════════ */
const TIPO_OPTIONS=["Pretemporada","Temporada","Transición","Playoffs","Otro"];
const SESSION_TYPES=["Técnico-Táctico","Físico","Técnico","Táctico","Recuperación","Partido","Libre","Otro"];
const INTENS_OPTIONS=["Mínima","Baja","Media-Baja","Media","Media-Alta","Alta","Máxima","—"];
const COLOR_OPTIONS=["#f97316","#3b82f6","#8b5cf6","#10b981","#ef4444","#f59e0b","#06b6d4","#ec4899","#4b5563","#64748b"];

const DEFAULT_MESOS_EDIT=[
  {id:1,name:"Preparación General",    s:"Sem 1", e:"Sem 4", type:"Pretemporada",weeks:4, color:"#3b82f6",goal:"Base física y adaptación motriz"},
  {id:2,name:"Preparación Específica", s:"Sem 5", e:"Sem 8", type:"Pretemporada",weeks:4, color:"#8b5cf6",goal:"Trabajo técnico-táctico intensivo"},
  {id:3,name:"Competición I",          s:"Sem 9", e:"Sem 20",type:"Temporada",   weeks:12,color:"#f97316",goal:"Rendimiento competitivo sostenido"},
  {id:4,name:"Recuperación Activa",    s:"Sem 21",e:"Sem 22",type:"Transición",  weeks:2, color:"#10b981",goal:"Descarga y regeneración"},
  {id:5,name:"Playoffs",               s:"Sem 23",e:"Sem 34",type:"Playoffs",    weeks:12,color:"#ef4444",goal:"Pico de forma – Fase final"},
];
const DEFAULT_MICRO_EDIT=[
  {day:"Lunes",    type:"Libre",            focus:"Descanso activo",           intens:"—",          color:"#4b5563",load:10},
  {day:"Martes",   type:"Técnico-Táctico",  focus:"Ataque + sistemas",         intens:"Media-Alta", color:"#f97316",load:85},
  {day:"Miércoles",type:"Técnico",          focus:"Tiro y bote",               intens:"Media",      color:"#f59e0b",load:65},
  {day:"Jueves",   type:"Físico",           focus:"Fuerza / Potencia",         intens:"Alta",       color:"#3b82f6",load:75},
  {day:"Viernes",  type:"Táctico",          focus:"Defensa / Sistemas",        intens:"Media",      color:"#8b5cf6",load:60},
  {day:"Sábado",   type:"Partido",          focus:"Competición",               intens:"Máxima",     color:"#ef4444",load:100},
  {day:"Domingo",  type:"Recuperación",     focus:"Regenerativo post-partido", intens:"Mínima",     color:"#10b981",load:15},
];

function Planificacion(){
  const{th}=useTheme();const{planMesos,setPlanMesos,planMicro,setPlanMicro}=useData();
  const[tab,setTab]=useState("meso");
  const[edMeso,setEdMeso]=useState(null);const[mf,setMf]=useState({});
  const[edMicro,setEdMicro]=useState(null);const[micf,setMicf]=useState({});
  const[addMeso,setAddMeso]=useState(false);
  const[newM,setNewM]=useState({name:"",s:"",e:"",type:"Temporada",weeks:4,color:"#f97316",goal:""});

  const mesos=planMesos||DEFAULT_MESOS_EDIT;
  const micro=planMicro||DEFAULT_MICRO_EDIT;

  const saveMeso=()=>{setPlanMesos(prev=>(prev||DEFAULT_MESOS_EDIT).map(m=>m.id===edMeso?{...m,...mf,weeks:+mf.weeks}:m));setEdMeso(null);};
  const delMeso=id=>setPlanMesos(prev=>(prev||DEFAULT_MESOS_EDIT).filter(m=>m.id!==id));
  const addNewMeso=()=>{if(!newM.name)return;const id=Date.now();setPlanMesos(prev=>[...(prev||DEFAULT_MESOS_EDIT),{...newM,id,weeks:+newM.weeks}]);setNewM({name:"",s:"",e:"",type:"Temporada",weeks:4,color:"#f97316",goal:""});setAddMeso(false);};
  const saveMicro=idx=>{setPlanMicro(prev=>{const n=[...(prev||DEFAULT_MICRO_EDIT)];n[idx]={...n[idx],...micf,load:+micf.load};return n;});setEdMicro(null);};
  const resetPlan=()=>{if(confirm("¿Resetear la planificación a los valores por defecto?")){{setPlanMesos(DEFAULT_MESOS_EDIT);setPlanMicro(DEFAULT_MICRO_EDIT);}}};

  return <div>
    <SH title="Planificación" sub="Estructura de temporada editable · Adáptala a tu realidad"
      right={<button onClick={resetPlan} style={{background:"transparent",border:`1px solid ${th.border2}`,color:th.muted,cursor:"pointer",padding:"6px 12px",borderRadius:7,fontSize:11,fontFamily:"Barlow Condensed,sans-serif"}}>Resetear valores</button>}/>
    <TB tabs={[["meso","Mesociclos"],["micro","Microciclo Semanal"]]} active={tab} onChange={setTab}/>

    {tab==="meso"?<>
      {/* Timeline */}
      <div className="card" style={{padding:22,marginBottom:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:14}}>Timeline de Temporada</p>
        <div style={{display:"flex",height:46,gap:2,borderRadius:8,overflow:"hidden"}}>
          {mesos.map(m=><div key={m.id} style={{flex:m.weeks,background:m.color+"22",border:`1px solid ${m.color}40`,display:"flex",alignItems:"center",justifyContent:"center",minWidth:30}}>
            <span style={{fontFamily:"Barlow Condensed",fontSize:10,color:m.color,fontWeight:700,textTransform:"uppercase",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",padding:"0 4px"}}>{m.name.split(" ")[0]}</span>
          </div>)}
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:6}}>
          {mesos.map(m=><span key={m.id} style={{fontFamily:"DM Mono",fontSize:9,color:th.muted}}>{m.s}</span>)}
          <span style={{fontFamily:"DM Mono",fontSize:9,color:th.muted}}>{mesos[mesos.length-1]?.e}</span>
        </div>
      </div>

      {/* Mesociclos editables */}
      {mesos.map((m,idx)=><div key={m.id}>
        {edMeso===m.id?(
          <div className="card" style={{padding:20,marginBottom:10,borderLeft:`4px solid ${mf.color||m.color}`}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:"#f97316",textTransform:"uppercase",marginBottom:14}}>Editando mesociclo</p>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
              <div><Lbl>Nombre</Lbl><input value={mf.name} onChange={e=>setMf(f=>({...f,name:e.target.value}))}/></div>
              <div><Lbl>Tipo</Lbl><select value={mf.type} onChange={e=>setMf(f=>({...f,type:e.target.value}))}>{TIPO_OPTIONS.map(t=><option key={t}>{t}</option>)}</select></div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 80px",gap:12,marginBottom:12}}>
              <div><Lbl>Semana inicio</Lbl><input value={mf.s} onChange={e=>setMf(f=>({...f,s:e.target.value}))} placeholder="Sem 1"/></div>
              <div><Lbl>Semana fin</Lbl><input value={mf.e} onChange={e=>setMf(f=>({...f,e:e.target.value}))} placeholder="Sem 8"/></div>
              <div><Lbl>Semanas</Lbl><input type="number" min="1" max="34" value={mf.weeks} onChange={e=>setMf(f=>({...f,weeks:e.target.value}))}/></div>
            </div>
            <div style={{marginBottom:12}}><Lbl>Objetivo principal</Lbl><input value={mf.goal} onChange={e=>setMf(f=>({...f,goal:e.target.value}))} placeholder="Describe el objetivo de este bloque…"/></div>
            <div style={{marginBottom:14}}>
              <Lbl>Color identificativo</Lbl>
              <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:4}}>
                {COLOR_OPTIONS.map(c=><div key={c} onClick={()=>setMf(f=>({...f,color:c}))} style={{width:28,height:28,borderRadius:14,background:c,cursor:"pointer",border:`3px solid ${mf.color===c?"#fff":"transparent"}`,outline:mf.color===c?`2px solid ${c}`:"none",outlineOffset:1}}/>)}
              </div>
            </div>
            <div style={{display:"flex",gap:8}}><Btn onClick={saveMeso}>Guardar</Btn><Btn onClick={()=>setEdMeso(null)} variant="ghost">Cancelar</Btn></div>
          </div>
        ):(
          <div className="card" style={{padding:20,marginBottom:10,borderLeft:`4px solid ${m.color}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
                  <h3 style={{fontFamily:"Barlow Condensed",fontSize:21,fontWeight:700,color:th.text}}>{m.name}</h3>
                  <Badge color={m.color}>{m.type}</Badge>
                </div>
                <p style={{fontSize:13,color:th.sub}}>{m.goal}</p>
              </div>
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8}}>
                <p style={{fontFamily:"DM Mono",fontSize:10,color:th.muted}}>{m.s} — {m.e}</p>
                <p style={{fontFamily:"DM Mono",fontSize:26,color:m.color,fontWeight:700,lineHeight:1}}>{m.weeks}<span style={{fontSize:12,color:th.muted}}> sem</span></p>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>{setEdMeso(m.id);setMf({name:m.name,s:m.s,e:m.e,type:m.type,weeks:m.weeks,color:m.color,goal:m.goal});}} style={{display:"flex",alignItems:"center",gap:4,padding:"4px 10px",borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.sub,fontSize:11,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}><Edit2 size={11}/>Editar</button>
                  {mesos.length>1&&<button onClick={()=>delMeso(m.id)} style={{width:26,height:26,borderRadius:6,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#ef4444"}}><Trash2 size={11}/></button>}
                </div>
              </div>
            </div>
            <div style={{display:"flex",gap:4,marginTop:14,flexWrap:"wrap"}}>
              {Array.from({length:m.weeks},(_,i)=><div key={i} style={{width:28,height:28,borderRadius:5,background:m.color+"18",border:`1px solid ${m.color}38`,display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontFamily:"DM Mono",fontSize:9,color:m.color}}>{i+1}</span></div>)}
            </div>
          </div>
        )}
      </div>)}

      {/* Añadir mesociclo */}
      {addMeso?(
        <div className="card" style={{padding:20,borderColor:"#f9731640"}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:"#f97316",textTransform:"uppercase",marginBottom:14}}>Nuevo Bloque</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
            <div><Lbl>Nombre</Lbl><input value={newM.name} onChange={e=>setNewM(f=>({...f,name:e.target.value}))} placeholder="Ej: Competición II"/></div>
            <div><Lbl>Tipo</Lbl><select value={newM.type} onChange={e=>setNewM(f=>({...f,type:e.target.value}))}>{TIPO_OPTIONS.map(t=><option key={t}>{t}</option>)}</select></div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 80px",gap:12,marginBottom:12}}>
            <div><Lbl>Semana inicio</Lbl><input value={newM.s} onChange={e=>setNewM(f=>({...f,s:e.target.value}))} placeholder="Sem 1"/></div>
            <div><Lbl>Semana fin</Lbl><input value={newM.e} onChange={e=>setNewM(f=>({...f,e:e.target.value}))} placeholder="Sem 8"/></div>
            <div><Lbl>Semanas</Lbl><input type="number" value={newM.weeks} onChange={e=>setNewM(f=>({...f,weeks:e.target.value}))}/></div>
          </div>
          <div style={{marginBottom:12}}><Lbl>Objetivo</Lbl><input value={newM.goal} onChange={e=>setNewM(f=>({...f,goal:e.target.value}))} placeholder="Objetivo principal de este bloque"/></div>
          <div style={{marginBottom:14}}><Lbl>Color</Lbl><div style={{display:"flex",gap:6,marginTop:4}}>{COLOR_OPTIONS.map(c=><div key={c} onClick={()=>setNewM(f=>({...f,color:c}))} style={{width:26,height:26,borderRadius:13,background:c,cursor:"pointer",border:`3px solid ${newM.color===c?"#fff":"transparent"}`,outline:newM.color===c?`2px solid ${c}`:"none",outlineOffset:1}}/>)}</div></div>
          <div style={{display:"flex",gap:8}}><Btn onClick={addNewMeso}>Añadir</Btn><Btn onClick={()=>setAddMeso(false)} variant="ghost">Cancelar</Btn></div>
        </div>
      ):(
        <button onClick={()=>setAddMeso(true)} style={{width:"100%",padding:"12px",borderRadius:10,border:`2px dashed ${th.border2}`,background:"transparent",cursor:"pointer",color:th.muted,fontSize:13,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700,marginTop:4}}>+ Añadir bloque de temporada</button>
      )}
    </>:<>
      {/* Microciclo editable */}
      <p style={{fontSize:12,color:th.muted,marginBottom:14}}>Haz clic en cualquier día para editarlo. Define el tipo de sesión, foco, intensidad y carga relativa para cada día de la semana.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:10,marginBottom:14}}>
        {micro.map((m,i)=><div key={m.day}>
          {edMicro===i?(
            <div className="card" style={{padding:14,borderTop:`3px solid ${micf.color||m.color}`,gridColumn:"span 1"}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:micf.color||m.color,textTransform:"uppercase",marginBottom:10}}>{m.day}</p>
              <div style={{marginBottom:8}}><Lbl>Tipo sesión</Lbl><select value={micf.type} onChange={e=>setMicf(f=>({...f,type:e.target.value}))} style={{fontSize:11}}>{SESSION_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
              <div style={{marginBottom:8}}><Lbl>Foco</Lbl><input value={micf.focus} onChange={e=>setMicf(f=>({...f,focus:e.target.value}))} placeholder="Descripción breve" style={{fontSize:11}}/></div>
              <div style={{marginBottom:8}}><Lbl>Intensidad</Lbl><select value={micf.intens} onChange={e=>setMicf(f=>({...f,intens:e.target.value}))} style={{fontSize:11}}>{INTENS_OPTIONS.map(t=><option key={t}>{t}</option>)}</select></div>
              <div style={{marginBottom:10}}><Lbl>Carga (1-100)</Lbl><input type="number" min="0" max="100" value={micf.load} onChange={e=>setMicf(f=>({...f,load:e.target.value}))} style={{fontSize:11}}/></div>
              <div style={{marginBottom:10}}><Lbl>Color</Lbl><div style={{display:"flex",gap:4,flexWrap:"wrap"}}>{COLOR_OPTIONS.map(c=><div key={c} onClick={()=>setMicf(f=>({...f,color:c}))} style={{width:20,height:20,borderRadius:10,background:c,cursor:"pointer",border:`2px solid ${micf.color===c?"#fff":"transparent"}`,outline:micf.color===c?`2px solid ${c}`:"none",outlineOffset:1}}/>)}</div></div>
              <div style={{display:"flex",gap:6}}><Btn onClick={()=>saveMicro(i)} sm>✓</Btn><Btn onClick={()=>setEdMicro(null)} variant="ghost" sm>✗</Btn></div>
            </div>
          ):(
            <div className="card" style={{padding:14,borderTop:`3px solid ${m.color}`,cursor:"pointer"}} onClick={()=>{setEdMicro(i);setMicf({type:m.type,focus:m.focus,intens:m.intens,color:m.color,load:m.load});}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>{m.day}</p>
              <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:m.color,marginBottom:4}}>{m.type}</p>
              <p style={{fontSize:11,color:th.sub,marginBottom:8,lineHeight:1.4}}>{m.focus}</p>
              <Badge color={m.color} sm>{m.intens}</Badge>
              <div style={{marginTop:8,height:4,background:th.border2,borderRadius:2,overflow:"hidden"}}><div style={{width:`${m.load}%`,height:"100%",background:m.color,borderRadius:2}}/></div>
              <p style={{fontSize:9,color:th.muted,marginTop:3,fontFamily:"DM Mono"}}>Carga: {m.load}%</p>
            </div>
          )}
        </div>)}
      </div>

      {/* Gráfico de carga */}
      <div className="card" style={{padding:20}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Distribución de Carga Semanal</p>
        <div style={{display:"flex",gap:4,alignItems:"flex-end",height:80}}>
          {micro.map((m,i)=><div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
            <span style={{fontFamily:"DM Mono",fontSize:9,color:m.color,fontWeight:600}}>{m.load}%</span>
            <div style={{width:"100%",background:m.color,height:`${m.load}%`,minHeight:4,borderRadius:"4px 4px 0 0",opacity:.8}}/>
          </div>)}
        </div>
        <div style={{display:"flex",marginTop:6}}>
          {micro.map(m=><div key={m.day} style={{flex:1,textAlign:"center",fontSize:9,color:th.muted,fontFamily:"DM Mono"}}>{m.day.slice(0,3)}</div>)}
        </div>
      </div>
      <p style={{fontSize:11,color:th.muted,marginTop:8}}>💡 Haz clic en cualquier día para editar su contenido</p>
    </>}
  </div>;
}

/* ══════════════════════════════════════════════════════════
   5. ESTADÍSTICAS
══════════════════════════════════════════════════════════ */
function Estadisticas(){
  const{th}=useTheme();const{players}=useData();
  const{teamId,teamsConfig}=useAppContext();
  const teamCfg=teamsConfig[teamId]||{nombre:"Sénior A",reglamento:"FBB",color:"#f97316"};
  const isMini=teamCfg.reglamento==="FBIB_MINI";
  const[sortBy,setSortBy]=useState("pir");
  const[view,setView]=useState("performance"); // performance | detailed
  const active=players.filter(p=>p.active&&p.pj);
  const withCalc=active.map(p=>({...p,...calcStats(p)}));
  const sorted=[...withCalc].sort((a,b)=>(b[sortBy]||0)-(a[sortBy]||0));
  const chartData=sorted.slice(0,8).map(p=>({name:"#"+p.num+" "+p.name.split(" ")[0].slice(0,7),val:+(p[sortBy]||0)}));
  const tt={background:th.card,border:`1px solid ${th.border}`,borderRadius:8,color:th.text,fontSize:12};

  const sortCols=[
    {key:"pir",   lbl:"PIR",   color:"#f97316", desc:"Valoración FIBA"},
    {key:"pts_p", lbl:"PTS/P", color:"#ef4444", desc:"Puntos por partido"},
    {key:"ts",    lbl:"TS%",   color:"#10b981", desc:"True Shooting %"},
    {key:"efg",   lbl:"eFG%",  color:"#3b82f6", desc:"Effective FG%"},
    {key:"min_p", lbl:"Min/P", color:"#64748b", desc:"Minutos por partido"},
    {key:"tl_pct",lbl:"TL%",   color:"#f59e0b", desc:"% Tiro libre"},
    {key:"t2_pct",lbl:"T2%",   color:"#3b82f6", desc:"% Tiro de 2"},
    {key:"t3_pct",lbl:"T3%",   color:"#8b5cf6", desc:"% Triple"},
    {key:"fc_p",  lbl:"FC/P",  color:"#ef4444", desc:"Faltas por partido"},
  ];

  const Th=({children,k,right})=><th onClick={()=>k&&setSortBy(k)} style={{padding:"10px 10px",textAlign:right?"right":"left",fontFamily:"Barlow Condensed",fontSize:10,color:sortBy===k?"#f97316":th.muted,fontWeight:700,textTransform:"uppercase",letterSpacing:.8,cursor:k?"pointer":"default",whiteSpace:"nowrap",borderBottom:`2px solid ${sortBy===k?"#f97316":"transparent"}`}}>{children}</th>;
  const Td=({children,accent,color})=><td style={{padding:"9px 10px",textAlign:"right",fontFamily:"DM Mono",fontSize:12,color:color||(accent?"#f97316":th.text),fontWeight:accent?700:400}}>{children}</td>;

  const curCol=sortCols.find(c=>c.key===sortBy)||sortCols[0];

  return <div>
    <SH title="Estadísticas" sub={`${teamCfg.nombre} · PIR · eFG% · TS%`} right={<div style={{display:"flex",alignItems:"center",gap:6,padding:"3px 10px",borderRadius:6,background:teamCfg.color+"18",border:`1px solid ${teamCfg.color}33`}}><div style={{width:7,height:7,borderRadius:4,background:teamCfg.color}}/><span style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:teamCfg.color}}>{teamCfg.nombre}</span></div>}/>
    {isMini&&<div style={{background:"rgba(249,115,22,.06)",border:"1px solid rgba(249,115,22,.2)",borderRadius:8,padding:"8px 14px",marginBottom:12,fontSize:11,color:"#f97316",fontFamily:"Barlow Condensed",fontWeight:700}}>
      🏀 Mini FBIB — Zona de triple diferente (todo el campo excepto zona rectangular 4m). Los porcentajes T3 reflejan tiros anotados, no la zona reglamentaria.
    </div>}

    {/* KPIs equipo — estilo CourtStat */}
    {(()=>{
      const tot=active;
      const totalPts=tot.reduce((a,p)=>a+(p.pt||0),0);
      const maxPJ=Math.max(0,...tot.map(p=>p.pj||0));
      const teamPtsPP=maxPJ?+(totalPts/maxPJ/tot.length*tot.length).toFixed(1):0;
      const avgPIR=tot.length?+(tot.reduce((a,p)=>a+calcStats(p).pir,0)/tot.length).toFixed(1):0;
      const allTi=tot.reduce((a,p)=>a+(p.t2_i||0)+(p.t3_i||0),0);
      const allTm=tot.reduce((a,p)=>a+(p.t2_m||0)+(p.t3_m||0),0);
      const allT3i=tot.reduce((a,p)=>a+(p.t3_i||0),0);
      const allT3m=tot.reduce((a,p)=>a+(p.t3_m||0),0);
      const teamEfg=allTi?+(((allTm+(allT3m*0.5))/allTi)*100).toFixed(1):0;
      const allTLi=tot.reduce((a,p)=>a+(p.tl_i||0),0);
      const allTLm=tot.reduce((a,p)=>a+(p.tl_m||0),0);
      const teamTL=allTLi?+((allTLm/allTLi)*100).toFixed(1):0;
      const kpis=[
        {lbl:"PIR Medio",val:avgPIR,color:"#f97316",sub:"Valoración FIBA/pj"},
        {lbl:"eFG% Equipo",val:teamEfg+"%",color:"#10b981",sub:"Eficiencia real de campo"},
        {lbl:"TL% Equipo",val:teamTL+"%",color:"#f59e0b",sub:"% Tiro libre total"},
        {lbl:"T3% Equipo",val:allT3i?+((allT3m/allT3i)*100).toFixed(1)+"%":"—",color:"#8b5cf6",sub:"% Triple total"},
      ];
      return <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:14}}>
        {kpis.map(k=>(
          <div key={k.lbl} className="card" style={{padding:"16px 18px",borderTop:`3px solid ${k.color}`}}>
            <p style={{fontFamily:"DM Mono",fontSize:28,fontWeight:700,color:k.color,lineHeight:1,marginBottom:4}}>{k.val}</p>
            <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:th.text,marginBottom:2}}>{k.lbl}</p>
            <p style={{fontSize:10,color:th.muted}}>{k.sub}</p>
          </div>
        ))}
      </div>;
    })()}

    {/* Selector de vista */}
    <div style={{display:"flex",gap:8,marginBottom:12,alignItems:"center",flexWrap:"wrap"}}>
      {[["performance","📊 Performance"],["detailed","📋 Estadísticas detalladas"]].map(([v,l])=>(
        <button key={v} onClick={()=>setView(v)} style={{padding:"5px 16px",borderRadius:7,border:"none",cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:700,fontSize:13,background:view===v?"#f97316":th.card2,color:view===v?"#fff":th.sub}}>{l}</button>
      ))}
      <div style={{marginLeft:"auto",display:"flex",gap:5,flexWrap:"wrap"}}>
        {sortCols.map(c=><button key={c.key} onClick={()=>setSortBy(c.key)} title={c.desc} style={{padding:"4px 10px",borderRadius:6,border:"none",cursor:"pointer",fontWeight:700,fontSize:11,fontFamily:"Barlow Condensed",background:sortBy===c.key?c.color:th.card2,color:sortBy===c.key?"#fff":th.sub}}>{c.lbl}</button>)}
      </div>
    </div>

    {/* Gráfico */}
    <div className="card" style={{padding:"16px 16px 8px",marginBottom:14}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>
        Ranking — <span style={{color:curCol.color}}>{curCol.lbl}</span> · {curCol.desc}
      </p>
      <ResponsiveContainer width="100%" height={130}>
        <BarChart data={chartData} barCategoryGap="30%">
          <CartesianGrid strokeDasharray="3 3" stroke={th.border} vertical={false}/>
          <XAxis dataKey="name" tick={{fill:th.muted,fontSize:9}} axisLine={false} tickLine={false}/>
          <YAxis tick={{fill:th.muted,fontSize:9}} axisLine={false} tickLine={false}/>
          <Tooltip contentStyle={tt} formatter={v=>[v,curCol.lbl]}/>
          <Bar dataKey="val" fill={curCol.color} radius={[4,4,0,0]}/>
        </BarChart>
      </ResponsiveContainer>
    </div>

    {/* Vista Performance — tabla tipo CourtStat */}
    {view==="performance"&&<div className="card" style={{overflow:"auto",padding:0}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:700}}>
        <thead>
          <tr style={{background:"#1e3a5f"}}>
            <th style={{padding:"10px 14px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(255,255,255,.6)",fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}>Jugador</th>
            <th style={{padding:"10px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(255,255,255,.6)",fontWeight:700,textTransform:"uppercase"}}>PJ</th>
            {[{k:"pir",l:"PIR",c:"#f97316"},{k:"pts_p",l:"PTS/P",c:"#ef4444"},{k:"efg",l:"eFG%",c:"#10b981"},{k:"ts",l:"TS%",c:"#3b82f6"},{k:"t3_pct",l:"T3%",c:"#8b5cf6"},{k:"tl_pct",l:"TL%",c:"#f59e0b"},{k:"fc_p",l:"FC/P",c:"#94a3b8"}].map(col=>(
              <th key={col.k} onClick={()=>setSortBy(col.k)} style={{padding:"10px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:sortBy===col.k?col.c:"rgba(255,255,255,.6)",fontWeight:700,textTransform:"uppercase",cursor:"pointer",borderBottom:sortBy===col.k?`2px solid ${col.c}`:"2px solid transparent"}}>{col.l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((p,i)=>{
            const isTop=i<3;
            const rowBg=i===0?"rgba(249,115,22,.06)":i%2===0?th.card:th.card2;
            const pir=p.pir||0;
            const pirColor=pir>12?"#f97316":pir>7?"#10b981":pir>3?"#3b82f6":th.muted;
            return <tr key={p.id} className="hrow" style={{background:rowBg,borderTop:`1px solid ${th.border}`,borderLeft:isTop?`3px solid #f97316`:"3px solid transparent"}}>
              <td style={{padding:"10px 14px"}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:32,height:32,borderRadius:16,background:isTop?"#f97316":"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:800,color:"#fff",flexShrink:0}}>{p.num}</div>
                  <div>
                    <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:isTop?"#f97316":th.text,lineHeight:1.2}}>{p.name.split(" ").slice(0,2).join(" ")}</p>
                    <p style={{fontSize:9,color:th.muted}}>{p.pos} · {p.min_p}' /pj</p>
                  </div>
                </div>
              </td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.muted}}>{p.pj}</td>
              {/* PIR — badge de color */}
              <td style={{padding:"10px",textAlign:"center"}}>
                <span style={{display:"inline-block",minWidth:38,padding:"3px 8px",borderRadius:6,background:pirColor+"22",color:pirColor,fontFamily:"DM Mono",fontSize:13,fontWeight:700}}>{pir}</span>
              </td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:13,fontWeight:700,color:"#ef4444"}}>{p.pts_p}</td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:"#10b981"}}>{p.efg}%</td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:"#3b82f6"}}>{p.ts}%</td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:"#8b5cf6"}}>{p.t3_pct}%</td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:"#f59e0b"}}>{p.tl_pct}%</td>
              <td style={{padding:"10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:"#ef4444"}}>{p.fc_p}</td>
            </tr>;
          })}
        </tbody>
      </table>
      <div style={{padding:"8px 16px",borderTop:`1px solid ${th.border}`,display:"flex",gap:16,flexWrap:"wrap"}}>
        {[{c:"#f97316",t:"PIR: Valoración FIBA — suma de contribuciones positivas menos negativas"},
          {c:"#10b981",t:"eFG%: Eficiencia real (pondera el triple x1.5)"},
          {c:"#3b82f6",t:"TS%: True Shooting — eficiencia total incluyendo TL"}].map(l=>(
          <span key={l.t} style={{fontSize:9,color:th.muted}}>
            <span style={{color:l.c,fontWeight:700}}>●</span> {l.t}
          </span>
        ))}
      </div>
    </div>}

    {/* Vista detallada — tabla original mejorada */}
    {view==="detailed"&&<div className="card" style={{overflow:"auto",padding:0}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:960}}>
        <thead>
          <tr style={{background:th.tableHead}}>
            <Th>Jug.</Th>
            <Th>Jugador</Th>
            <Th>Pos</Th>
            <Th k="pj" right>PJ</Th>
            <Th k="min_p" right>Min/P</Th>
            <Th k="pts_p" right>PTS/P</Th>
            <Th k="pir" right>PIR</Th>
            <Th k="efg" right>eFG%</Th>
            <Th k="ts" right>TS%</Th>
            <th colSpan={3} style={{padding:"6px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#f59e0b",fontWeight:700,textTransform:"uppercase",background:th.tableHead}}>TL</th>
            <th colSpan={3} style={{padding:"6px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#3b82f6",fontWeight:700,textTransform:"uppercase",background:th.tableHead}}>T2</th>
            <th colSpan={3} style={{padding:"6px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#8b5cf6",fontWeight:700,textTransform:"uppercase",background:th.tableHead}}>T3</th>
            <Th k="fc_p" right>FC/P</Th>
          </tr>
          <tr style={{background:th.tableHead}}>
            <th colSpan={9} style={{background:th.tableHead}}/>
            {["Int","Met","%"].map(h=><th key={"tl"+h} style={{padding:"4px 8px",textAlign:"right",fontFamily:"Barlow Condensed",fontSize:9,color:"#f59e0b",fontWeight:600,textTransform:"uppercase",background:th.tableHead}}>{h}</th>)}
            {["Int","Met","%"].map(h=><th key={"t2"+h} style={{padding:"4px 8px",textAlign:"right",fontFamily:"Barlow Condensed",fontSize:9,color:"#3b82f6",fontWeight:600,textTransform:"uppercase",background:th.tableHead}}>{h}</th>)}
            {["Int","Met","%"].map(h=><th key={"t3"+h} style={{padding:"4px 8px",textAlign:"right",fontFamily:"Barlow Condensed",fontSize:9,color:"#8b5cf6",fontWeight:600,textTransform:"uppercase",background:th.tableHead}}>{h}</th>)}
            <th style={{background:th.tableHead}}/>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p,i)=><tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`,background:i===0?"rgba(249,115,22,.04)":"transparent"}}>
            <td style={{padding:"9px 12px"}}><div style={{width:28,height:28,borderRadius:14,background:i===0?"#f97316":th.border2,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:"#fff"}}>{p.num}</div></td>
            <td style={{padding:"9px 12px",fontSize:12,color:th.text,whiteSpace:"nowrap"}}>{p.name}</td>
            <td style={{padding:"9px 10px"}}><Badge color={POC[p.pos]||"#64748b"} sm>{p.pos}</Badge></td>
            <Td color={th.sub}>{p.pj}</Td>
            <Td>{p.min_p}'</Td>
            <Td accent={sortBy==="pts_p"}>{p.pts_p}</Td>
            <td style={{padding:"9px 10px",textAlign:"right"}}>
              <span style={{display:"inline-block",padding:"2px 7px",borderRadius:5,background:(p.pir>12?"#f97316":p.pir>7?"#10b981":"#3b82f6")+"22",color:p.pir>12?"#f97316":p.pir>7?"#10b981":"#3b82f6",fontFamily:"DM Mono",fontSize:12,fontWeight:700}}>{p.pir}</span>
            </td>
            <Td color="#10b981" accent={sortBy==="efg"}>{p.efg}%</Td>
            <Td color="#3b82f6" accent={sortBy==="ts"}>{p.ts}%</Td>
            <Td color={th.muted}>{p.tl_i}</Td><Td color={th.muted}>{p.tl_m}</Td><Td accent={sortBy==="tl_pct"} color="#f59e0b">{p.tl_pct}%</Td>
            <Td color={th.muted}>{p.t2_i}</Td><Td color={th.muted}>{p.t2_m}</Td><Td accent={sortBy==="t2_pct"} color="#3b82f6">{p.t2_pct}%</Td>
            <Td color={th.muted}>{p.t3_i}</Td><Td color={th.muted}>{p.t3_m}</Td><Td accent={sortBy==="t3_pct"} color="#8b5cf6">{p.t3_pct}%</Td>
            <Td accent={sortBy==="fc_p"} color="#ef4444">{p.fc_p}</Td>
          </tr>)}
        </tbody>
      </table>
    </div>}
  </div>;
}

/* ══════════════════════════════════════════════════════════
   6. ENTRENAMIENTOS — con notas y exportar PDF
══════════════════════════════════════════════════════════ */
/* ── PDF para playbook ─────────────────────────────────────── */
function exportPlaybookPDF(plays,filter){
  const list=filter==="Todos"?plays:plays.filter(p=>p.cat===filter);
  const w=window.open("","_blank");
  const rows=list.map(p=>{
    const cat=PC[p.cat]||"#f97316";
    const tagsHtml=(p.tags||[]).length?'<div class="tags">'+p.tags.map(t=>'<span class="tag">'+t+'</span>').join("")+"</div>":"";
    const imgsHtml=(p.images||[]).length?'<div class="imgs">'+p.images.map(img=>'<img src="'+img+'" class="play-img"/>').join("")+"</div>":"";
    return '<div class="play">'
      +'<div class="play-header">'
      +'<span class="play-name">'+p.name+'</span>'
      +'<span class="play-cat" style="background:'+cat+'20;color:'+cat+'">'+p.cat+'</span>'
      +'</div>'
      +(p.desc?'<p class="play-desc">'+p.desc+'</p>':"")
      +tagsHtml+imgsHtml
      +'</div>';
  }).join("");
  w.document.write(pdfOpen("Playbook")
    +pdfHeader("Playbook",(filter!=="Todos"?filter+" · ":"")+list.length+" jugadas")
    +'<style>.play{margin-bottom:18px;padding:14px;border:1px solid #e2e8f0;border-radius:8px;page-break-inside:avoid}'
    +'.play-header{display:flex;align-items:center;gap:10px;margin-bottom:6px}'
    +'.play-name{font-weight:700;font-size:15px;color:#1e293b}'
    +'.play-cat{font-size:10px;font-weight:700;padding:2px 8px;border-radius:4px;text-transform:uppercase}'
    +'.play-desc{font-size:13px;color:#475569;line-height:1.6;margin-bottom:6px}'
    +'.tags{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px}'
    +'.tag{font-size:10px;background:#f8fafc;border:1px solid #e2e8f0;padding:2px 8px;border-radius:4px;color:#64748b}'
    +'.imgs{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}'
    +'.play-img{width:100px;height:80px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0}</style>'
    +rows+pdfClose());
  w.document.close();setTimeout(()=>w.print(),400);
}

/* ── PDF para ejercicios ───────────────────────────────────── */
function exportEjerciciosPDF(ejercicios,filter){
  const list=filter==="Todos"?ejercicios:ejercicios.filter(e=>e.cat===filter);
  const w=window.open("","_blank");
  const rows=list.map(ex=>{
    const cat=CC[ex.cat]||"#f97316";
    const imgsHtml=(ex.images||[]).length?'<div class="imgs">'+ex.images.map(img=>'<img src="'+img+'" class="ex-img"/>').join("")+"</div>":"";
    return '<div class="ex">'
      +'<div class="ex-header">'
      +'<span class="ex-name">'+ex.name+'</span>'
      +(ex.dur?'<span class="ex-dur">'+ex.dur+'</span>':"")
      +'<span class="ex-badge" style="background:'+cat+'20;color:'+cat+'">'+ex.cat+'</span>'
      +'<span class="ex-badge" style="background:#e0f2fe;color:#0284c7">'+(ex.diff||"Básico")+'</span>'
      +'</div>'
      +(ex.desc?'<p class="ex-desc">'+ex.desc+'</p>':"")
      +imgsHtml
      +'</div>';
  }).join("");
  w.document.write(pdfOpen("Biblioteca de Ejercicios")
    +pdfHeader("Biblioteca de Ejercicios",(filter!=="Todos"?filter+" · ":"")+list.length+" ejercicios")
    +'<style>.ex{margin-bottom:16px;padding:12px 14px;border-left:3px solid #1d4ed8;background:#f8fafc;border-radius:0 8px 8px 0;page-break-inside:avoid}'
    +'.ex-header{display:flex;align-items:center;gap:8px;margin-bottom:5px;flex-wrap:wrap}'
    +'.ex-name{font-weight:700;font-size:15px;color:#1e293b;flex:1}'
    +'.ex-dur{font-family:monospace;font-size:12px;color:#f97316;font-weight:700;background:#fff7ed;padding:2px 8px;border-radius:4px}'
    +'.ex-badge{font-size:10px;font-weight:700;padding:2px 8px;border-radius:4px;text-transform:uppercase}'
    +'.ex-desc{font-size:12px;color:#475569;line-height:1.6;margin-bottom:5px}'
    +'.imgs{display:flex;gap:8px;flex-wrap:wrap;margin-top:5px}'
    +'.ex-img{width:90px;height:70px;object-fit:cover;border-radius:5px;border:1px solid #e2e8f0}</style>'
    +rows+pdfClose());
  w.document.close();setTimeout(()=>w.print(),400);
}

/* ── Componente modal ejercicio ────────────────────────────── */
function EjercicioModal({ex,onClose}){
  const{th}=useTheme();
  const c=CC[ex.cat]||"#f97316";const dc=DC[ex.diff]||"#10b981";
  return <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div onClick={e=>e.stopPropagation()} style={{background:th.card,borderRadius:16,padding:28,maxWidth:580,width:"100%",maxHeight:"85vh",overflowY:"auto",border:`1px solid ${th.border}`,boxShadow:"0 24px 60px rgba(0,0,0,.4)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
        <div>
          <h2 style={{fontFamily:"Barlow Condensed",fontSize:24,fontWeight:800,color:th.text,marginBottom:6}}>{ex.name}</h2>
          <div style={{display:"flex",gap:6}}><Badge color={c}>{ex.cat}</Badge><Badge color={dc}>{ex.diff}</Badge>{ex.dur&&<Badge color="#3b82f6">{ex.dur}</Badge>}</div>
        </div>
        <button onClick={onClose} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:8,cursor:"pointer",color:th.muted,padding:"4px 10px",fontSize:16}}>✕</button>
      </div>
      {ex.desc&&<p style={{fontSize:14,color:th.sub,lineHeight:1.7,marginBottom:14,whiteSpace:"pre-wrap"}}>{ex.desc}</p>}
      {(ex.images||[]).length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:8}}>
        {ex.images.map((img,i)=><img key={i} src={img} alt="" style={{width:"100%",borderRadius:8,objectFit:"cover",border:`1px solid ${th.border}`}}/>)}
      </div>}
    </div>
  </div>;
}

/* ── Selector de ejercicios para entrenos ──────────────────── */
function EjercicioPicker({ejercicios,onAdd,onClose}){
  const{th}=useTheme();const{teamId,teamsConfig}=useAppContext();
  const teamCat=bibTeamCat(teamsConfig?.[teamId]?.categoria);
  const[filter,setFilter]=useState("Todos");
  const[sel,setSel]=useState([]);
  const[soloEquipo,setSoloEquipo]=useState(!!teamCat);
  const[q,setQ]=useState("");
  const tiposDe=e=>(e.tipos&&e.tipos.length?e.tipos:[e.cat]);
  const cats=["Todos",...Array.from(new Set(ejercicios.flatMap(tiposDe))).filter(Boolean)];
  const filtered=ejercicios.filter(e=>(filter==="Todos"||tiposDe(e).includes(filter))
    &&(!soloEquipo||!e.categorias||e.categorias.length===0||e.categorias.includes(teamCat))
    &&(!q||(e.name+" "+(e.desc||"")).toLowerCase().includes(q.toLowerCase())));
  const toggle=id=>setSel(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  return <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div onClick={e=>e.stopPropagation()} style={{background:th.card,borderRadius:16,padding:24,maxWidth:680,width:"100%",maxHeight:"85vh",display:"flex",flexDirection:"column",border:`1px solid ${th.border}`,boxShadow:"0 24px 60px rgba(0,0,0,.4)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,color:th.text}}>Añadir ejercicios al entreno</p>
        <button onClick={onClose} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:8,cursor:"pointer",color:th.muted,padding:"4px 10px",fontSize:16}}>✕</button>
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12}}>
        {cats.map(c=><button key={c} onClick={()=>setFilter(c)} style={{padding:"4px 14px",borderRadius:7,border:"none",cursor:"pointer",fontWeight:700,fontSize:12,fontFamily:"Barlow Condensed",background:filter===c?(CC[c]||"#f97316"):th.card2,color:filter===c?"#fff":th.sub}}>{c}</button>)}
      </div>
      <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:12}}>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar ejercicio…" style={{flex:1}}/>
        {teamCat&&<label style={{display:"flex",alignItems:"center",gap:6,fontSize:12,color:th.sub,whiteSpace:"nowrap",cursor:"pointer"}}>
          <input type="checkbox" checked={soloEquipo} onChange={e=>setSoloEquipo(e.target.checked)} style={{width:"auto"}}/>Solo {teamCat}
        </label>}
      </div>
      <div style={{overflowY:"auto",flex:1,display:"flex",flexDirection:"column",gap:6}}>
        {filtered.length===0&&<p style={{color:th.muted,fontSize:12,textAlign:"center",padding:24}}>Sin ejercicios en esta categoría</p>}
        {filtered.map(ex=>{
          const c=CC[ex.cat]||"#f97316";const isSel=sel.includes(ex.id);
          return <div key={ex.id} onClick={()=>toggle(ex.id)}
            style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",borderRadius:8,border:`1px solid ${isSel?c:th.border}`,background:isSel?c+"10":th.card2,cursor:"pointer",transition:"all .15s"}}>
            <div style={{width:22,height:22,borderRadius:4,border:`2px solid ${isSel?c:th.border2}`,background:isSel?c:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              {isSel&&<Check size={12} color="#fff"/>}
            </div>
            <div style={{flex:1,minWidth:0}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color:th.text}}>{ex.name}</p>
              <p style={{fontSize:11,color:th.muted}}>{[(ex.tipos&&ex.tipos.length?ex.tipos.join(", "):ex.cat),ex.diff,ex.dur].filter(Boolean).join(" · ")}{ex.estado==="borrador"?" · borrador":""}</p>
            </div>
            {(ex.images||[]).length>0&&<img src={ex.images[0]} alt="" style={{width:40,height:40,objectFit:"cover",borderRadius:6,flexShrink:0}}/>}
          </div>;
        })}
      </div>
      <div style={{marginTop:14,display:"flex",gap:8,justifyContent:"space-between",alignItems:"center"}}>
        <p style={{fontSize:12,color:th.muted}}>{sel.length} ejercicio{sel.length!==1?"s":""} seleccionado{sel.length!==1?"s":""}</p>
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={onClose} variant="ghost">Cancelar</Btn>
          <Btn onClick={()=>{onAdd(sel);onClose();}} disabled={sel.length===0}>Añadir al entreno</Btn>
        </div>
      </div>
    </div>
  </div>;
}

/* ── Formulario sesión (nuevo/editar) ──────────────────────── */
function SesionForm({session,ejercicios,onSave,onCancel}){
  const{th}=useTheme();
  const isEdit=!!session;
  const{teamId}=useAppContext();const{calendario,players}=useData();

  // Migrate legacy exs (textarea) to unified exObjs on load
  const migrateExObjs=()=>{
    const objs=(session?.exObjs||[]).map(e=>e.type?e:{...e,type:"catalog"});
    // Only migrate legacy exs if exObjs is empty (old sessions without unified list)
    if(objs.length>0)return objs;
    const legacy=Array.isArray(session?.exs)?session.exs:((session?.exs||"").split("\n").filter(Boolean));
    return legacy.map((line,i)=>{
      const parts=line.split("|");const hasTime=parts.length>1&&/^\d+$/.test(parts[0].trim());
      return{type:"free",id:"legacy_"+i,name:hasTime?parts.slice(1).join("|").trim():line.trim(),desc:"",sesMin:hasTime?parts[0].trim():""};
    });
  };

  const[f,setF]=useState({
    date:session?.date||(isEdit?"":calToday()),
    time:session?.time||"",
    type:session?.type||"Técnico",
    dur:session?.dur||90,
    title:session?.title||"",
    exObjs:migrateExObjs(),
    quintetos:session?.quintetos||[[null,null,null,null,null],[null,null,null,null,null],[null,null,null,null,null],[null,null,null,null,null]],
    notes:session?.notes||"",
    images:session?.images||[],
  });
  // Nombre automático "N Sessió d'entrenament" (solo si el título está vacío o ya es automático)
  const[dateTouched,setDateTouched]=useState(!isEdit);
  useEffect(()=>{
    if(!dateTouched||!(f.title===""||SES_AUTO_RE.test(f.title)))return;
    const t=sesAutoTitle(f.date,calendario,teamId);
    if(t&&t!==f.title)setF(p=>({...p,title:t}));
  },[f.date,calendario,teamId,dateTouched]);
  const[showPicker,setShowPicker]=useState(false);
  const[viewEx,setViewEx]=useState(null);
  const[archiveStatus,setArchiveStatus]=useState({});// {[exId]: "idle"|"saving"|"saved"|"error"}
  const archivarEjercicio=async(ex)=>{
    if(!ex.name?.trim()){alert("El ejercicio necesita un título para archivarse.");return;}
    setArchiveStatus(p=>({...p,[ex.id]:"saving"}));
    try{
      const fields={
        nombre:ex.name.trim(),
        estado:"borrador",
        descripcion:ex.desc?.trim()||null,
        objetivo:null,reglas:null,variantes:null,puntos_clave:null,
        tipologia_ids:[],categorias:[],fase_sesion:"cualquiera",
        intensidad:null,
        duracion_min:ex.sesMin?parseInt(ex.sesMin)||null:null,
        duracion_max:ex.sesMin?parseInt(ex.sesMin)||null:null,
        jugadores_min:null,jugadores_max:null,canastas:null,material:[],
        creado_por_ia:false,
      };
      const{error}=await sb.from("ejercicios").insert({...fields,slug:bibSlug(fields.nombre)});
      if(error)throw error;
      setArchiveStatus(p=>({...p,[ex.id]:"saved"}));
    }catch(e){console.error("Archivar ejercicio:",e);setArchiveStatus(p=>({...p,[ex.id]:"error"}));}
  };

  const addExFromCatalog=ids=>{
    const toAdd=ids.map(id=>ejercicios.find(e=>e.id===id)).filter(Boolean)
      .filter(e=>!f.exObjs.some(o=>o.id===e.id))
      .map(e=>({id:e.id,name:e.name,cat:e.cat,dur:e.dur,diff:e.diff,desc:e.desc,images:e.images||[],type:"catalog",sesMin:e.min?String(e.min):(e.dur||""),sesNotes:""}));
    setF(prev=>({...prev,exObjs:[...prev.exObjs,...toAdd]}));
  };
  const BLOCK_TYPES=[
    {id:"calentamiento", label:"Calentamiento",  icon:"🔥", color:"#f59e0b"},
    {id:"tecnico",       label:"Técnico",         icon:"⚙️", color:"#3b82f6"},
    {id:"tactico",       label:"Táctico",         icon:"🧠", color:"#8b5cf6"},
    {id:"fisico",        label:"Físico",          icon:"💪", color:"#10b981"},
    {id:"mental",        label:"Mental",          icon:"🎯", color:"#06b6d4"},
    {id:"competitivo",   label:"Competitivo",     icon:"🏀", color:"#f97316"},
    {id:"vuelta_calma",  label:"Vuelta a la calma",icon:"🧘",color:"#64748b"},
    {id:"otro",          label:"Otro",            icon:"📋", color:"#94a3b8"},
  ];
  const getBlockCfg=id=>BLOCK_TYPES.find(b=>b.id===id)||BLOCK_TYPES[7];

  const addBlock=()=>{
    const newBlock={type:"block",id:"block_"+Date.now(),blockType:"tecnico",desc:"",sesMin:""};
    setF(prev=>({...prev,exObjs:[...prev.exObjs,newBlock]}));
  };
  const addFreeEx=()=>{
    const newEx={type:"free",id:"free_"+Date.now(),name:"",desc:"",sesMin:"",sesNotes:""};
    setF(prev=>({...prev,exObjs:[...prev.exObjs,newEx]}));
  };
  const updateEx=(idx,field,val)=>setF(prev=>({...prev,exObjs:prev.exObjs.map((e,i)=>i===idx?{...e,[field]:val}:e)}));
  const removeEx=idx=>setF(prev=>({...prev,exObjs:prev.exObjs.filter((_,i)=>i!==idx)}));
  const moveEx=(idx,dir)=>setF(prev=>{
    const a=[...prev.exObjs];const t=idx+dir;
    if(t<0||t>=a.length)return prev;
    [a[idx],a[t]]=[a[t],a[idx]];return{...prev,exObjs:a};
  });

  const save=()=>{
    if(!f.title||!f.date)return;
    onSave({
      ...(session||{}),
      id:session?.id||Date.now(),
      date:f.date,time:f.time,type:f.type,dur:+f.dur,
      title:f.title,exs:[],exObjs:f.exObjs,
      quintetos:f.quintetos,
      notes:f.notes,images:f.images,
    });
  };

  const blockInfo=sesBlockInfo(f.exObjs);
  const totalMin=sesTotalMin(f.exObjs);
  const sesDur=parseInt(f.dur)||0;  const remaining=sesDur-totalMin;
  const pct=sesDur?Math.min(100,Math.round(totalMin/sesDur*100)):0;
  const timeColor=remaining<0?"#ef4444":remaining<=10?"#f59e0b":remaining<=20?"#3b82f6":"#10b981";

  return <div className="card" style={{padding:22,marginBottom:14,borderColor:"#f9731640",position:"relative"}}>
    {viewEx&&<EjercicioModal ex={viewEx} onClose={()=>setViewEx(null)}/>}
    {showPicker&&<EjercicioPicker ejercicios={ejercicios} onAdd={addExFromCatalog} onClose={()=>setShowPicker(false)}/>}
    <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",marginBottom:16,textTransform:"uppercase"}}>{isEdit?"Editar Sesión":"Nueva Sesión"}</p>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:12}}>
      <div><Lbl>Fecha</Lbl><input type="date" value={f.date} onChange={e=>{setDateTouched(true);setF(p=>({...p,date:e.target.value}));}}/></div>
      <div><Lbl>Hora inicio</Lbl><input type="time" value={f.time} onChange={e=>setF(p=>({...p,time:e.target.value}))}/></div>
      <div><Lbl>Tipo</Lbl><select value={f.type} onChange={e=>setF(p=>({...p,type:e.target.value}))}>{Object.keys(TC).map(t=><option key={t}>{t}</option>)}</select></div>
      <div><Lbl>Duración (min)</Lbl><input type="number" value={f.dur} onChange={e=>setF(p=>({...p,dur:e.target.value}))}/></div>
    </div>
    <div style={{marginBottom:12}}><Lbl>Título</Lbl><input type="text" value={f.title} onChange={e=>setF(p=>({...p,title:e.target.value}))} placeholder="Título de la sesión"/></div>

    {/* ── Widget tiempo restante ── */}
    {sesDur>0&&<div style={{marginBottom:14,padding:"12px 16px",borderRadius:10,
      background:remaining<0?"rgba(239,68,68,.06)":remaining<=10?"rgba(245,158,11,.06)":"rgba(16,185,129,.04)",
      border:`1px solid ${timeColor}33`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <span style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:timeColor}}>
            {remaining<0
              ?`⚠️ Tiempo excedido: ${Math.abs(remaining)} min de más`
              :remaining===0
              ?`✓ Sesión completa`
              :`⏱ Tiempo restante: ${remaining} min`}
          </span>
        </div>
        <span style={{fontFamily:"DM Mono",fontSize:12,color:th.muted}}>
          {totalMin} / {sesDur} min
        </span>
      </div>
      {/* Barra de progreso */}
      <div style={{height:8,background:th.border2,borderRadius:4,overflow:"hidden"}}>
        <div style={{width:`${pct}%`,height:"100%",borderRadius:4,
          background:remaining<0?"#ef4444":remaining<=10?"#f59e0b":"#10b981",
          transition:"width .3s ease"}}/>
      </div>
      {f.exObjs.length>0&&<div style={{display:"flex",gap:12,marginTop:8,flexWrap:"wrap"}}>
        {f.exObjs.map((e,idx)=>({...e,sesMin:e.type==="block"?String(blockInfo[idx]?.min||""):e.sesMin})).filter(e=>parseInt(e.sesMin)>0).map((e,i)=>{
          const isBlock=e.type==="block";
          const bc=isBlock?getBlockCfg(e.blockType):null;
          return <span key={i} style={{fontSize:10,color:isBlock?bc.color:th.muted,fontFamily:"DM Mono",
            background:isBlock?bc.color+"15":"transparent",padding:isBlock?"2px 6px":"0",borderRadius:4}}>
            {isBlock?bc.icon+" ":""}{e.name?.slice(0,12)||(isBlock?bc.label:"Libre")}: <strong style={{color:isBlock?bc.color:th.text}}>{e.sesMin}'</strong>
          </span>;
        })}
      </div>}
    </div>}

    {/* ── Lista unificada de ejercicios ── */}
    <div style={{marginBottom:12}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <Lbl style={{margin:0}}>Ejercicios</Lbl>
          {f.exObjs.length>0&&<span style={{fontSize:11,color:th.muted,fontFamily:"DM Mono"}}>
            {f.exObjs.length} ejerc. · {totalMin} min planificados
          </span>}
        </div>
        <div style={{display:"flex",gap:6}}>
          <button onClick={()=>setShowPicker(true)} style={{display:"flex",alignItems:"center",gap:5,padding:"4px 10px",borderRadius:6,border:"1px solid rgba(249,115,22,.4)",background:"rgba(249,115,22,.07)",cursor:"pointer",fontSize:11,color:"#f97316",fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            <Plus size={11}/>Del catálogo
          </button>
          <button onClick={addFreeEx} style={{display:"flex",alignItems:"center",gap:5,padding:"4px 10px",borderRadius:6,border:"1px solid rgba(59,130,246,.4)",background:"rgba(59,130,246,.07)",cursor:"pointer",fontSize:11,color:"#3b82f6",fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            <Plus size={11}/>Ejercicio libre
          </button>
          <button onClick={addBlock} style={{display:"flex",alignItems:"center",gap:5,padding:"4px 10px",borderRadius:6,border:"1px solid rgba(139,92,246,.4)",background:"rgba(139,92,246,.07)",cursor:"pointer",fontSize:11,color:"#8b5cf6",fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            <Plus size={11}/>Bloque
          </button>
        </div>
      </div>

      {f.exObjs.length===0
        ?<div style={{padding:"20px",textAlign:"center",background:th.card2,borderRadius:10,border:`1px dashed ${th.border2}`}}>
          <p style={{fontSize:12,color:th.muted,marginBottom:6}}>Sin ejercicios. Añade del catálogo o crea uno libre.</p>
          <p style={{fontSize:11,color:th.muted}}>Los ejercicios con tiempo asignado activan el <strong>Modo Gimnasio</strong> con timer automático.</p>
        </div>
        :<div style={{display:"flex",flexDirection:"column",gap:8}}>
          {f.exObjs.map((ex,idx)=>{
            // ── BLOQUE ─────────────────────────────────────────────
            if(ex.type==="block"){
              const bc=getBlockCfg(ex.blockType);
              return <div key={ex.id||idx} style={{borderRadius:10,border:`2px solid ${bc.color}`,overflow:"hidden",marginTop:4}}>
                {/* Cabecera del bloque */}
                <div style={{background:bc.color+"18",borderBottom:`1px solid ${bc.color}44`,padding:"8px 12px",display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:16}}>{bc.icon}</span>
                  <select value={ex.blockType} onChange={e=>updateEx(idx,"blockType",e.target.value)}
                    style={{flex:1,fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:bc.color,
                      background:"transparent",border:"none",outline:"none",cursor:"pointer",
                      width:"auto",minWidth:0,maxWidth:"100%"}}>
                    {BLOCK_TYPES.map(bt=><option key={bt.id} value={bt.id}>{bt.label}</option>)}
                  </select>
                  {blockInfo[idx]?.auto
                  ?<div title="Suma automática de los ejercicios del bloque" style={{display:"flex",alignItems:"center",gap:4}}>
                    <span style={{fontSize:10,color:bc.color,fontFamily:"Barlow Condensed"}}>auto</span>
                    <span style={{minWidth:40,textAlign:"center",fontFamily:"DM Mono",fontSize:14,fontWeight:700,color:bc.color,border:`1px dashed ${bc.color}55`,borderRadius:5,padding:"3px 4px"}}>{blockInfo[idx].min}'</span>
                  </div>
                  :<div style={{display:"flex",alignItems:"center",gap:4}}>
                    <span style={{fontSize:10,color:bc.color,fontFamily:"Barlow Condensed"}}>min</span>
                    <input type="text" inputMode="numeric" maxLength={3} value={ex.sesMin||""}
                      onChange={e=>{if(/^\d*$/.test(e.target.value))updateEx(idx,"sesMin",e.target.value);}}
                      placeholder="—"
                      style={{width:40,textAlign:"center",fontFamily:"DM Mono",fontSize:14,fontWeight:700,
                        color:bc.color,border:`1px solid ${bc.color}55`,borderRadius:5,
                        background:bc.color+"12",padding:"3px 2px"}}/>
                  </div>}
                  <div style={{display:"flex",gap:4}}>
                    <button onClick={()=>moveEx(idx,-1)} disabled={idx===0} style={{background:"transparent",border:"none",cursor:"pointer",color:bc.color,opacity:.6,padding:2}}>▲</button>
                    <button onClick={()=>moveEx(idx,1)} disabled={idx===f.exObjs.length-1} style={{background:"transparent",border:"none",cursor:"pointer",color:bc.color,opacity:.6,padding:2}}>▼</button>
                    <button onClick={()=>removeEx(idx)} style={{background:"transparent",border:"none",cursor:"pointer",color:"#ef4444",opacity:.7,padding:2,fontSize:14}}>✕</button>
                  </div>
                </div>
                {/* Descripción del bloque */}
                <div style={{padding:"8px 12px",background:bc.color+"08"}}>
                  <input value={ex.desc||""} onChange={e=>updateEx(idx,"desc",e.target.value)}
                    placeholder={`Descripción del bloque ${bc.label.toLowerCase()}…`}
                    style={{width:"100%",fontSize:12,color:th.text,background:"transparent",
                      border:"none",borderBottom:`1px solid ${bc.color}33`,outline:"none",padding:"2px 0",fontFamily:"inherit"}}/>
                </div>
              </div>;
            }

            const isFree=ex.type==="free";
            const c=isFree?"#3b82f6":(CC[ex.cat]||"#f97316");
            return <div key={ex.id||idx} style={{display:"grid",gridTemplateColumns:"56px 1fr 28px",gap:8,padding:"12px",background:th.card2,borderRadius:10,border:`1px solid ${c}35`,alignItems:"start"}}>

              {/* Timer */}
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                <p style={{fontSize:8,color:th.muted,fontFamily:"Barlow Condensed",textTransform:"uppercase",letterSpacing:.5}}>Min</p>
                <input type="text" inputMode="numeric" maxLength={3}
                  value={ex.sesMin||""}
                  onChange={e=>{if(/^\d*$/.test(e.target.value))updateEx(idx,"sesMin",e.target.value);}}
                  placeholder="—"
                  style={{width:48,textAlign:"center",fontFamily:"DM Mono",fontSize:18,fontWeight:700,color:c,borderRadius:7,border:`2px solid ${c}50`,background:c+"0d",padding:"6px 2px"}}/>
                {ex.sesMin&&<p style={{fontSize:8,color:th.muted,textAlign:"center"}}>⏱ timer</p>}
              </div>

              {/* Contenido */}
              <div style={{minWidth:0}}>
                {isFree
                  ? /* Ejercicio libre — inputs editables */
                    <div style={{display:"flex",flexDirection:"column",gap:6}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{fontSize:9,fontFamily:"Barlow Condensed",fontWeight:700,color:"#3b82f6",textTransform:"uppercase",background:"rgba(59,130,246,.1)",padding:"1px 6px",borderRadius:4,flexShrink:0}}>Libre</span>
                        <input
                          value={ex.name}
                          onChange={e=>updateEx(idx,"name",e.target.value)}
                          placeholder="Título del ejercicio…"
                          style={{flex:1,fontSize:13,fontWeight:700,fontFamily:"Barlow Condensed",color:th.text,border:"none",borderBottom:`1px solid ${th.border2}`,background:"transparent",padding:"2px 0",outline:"none"}}/>
                      </div>
                      <textarea
                        value={ex.desc||""}
                        onChange={e=>updateEx(idx,"desc",e.target.value)}
                        placeholder="Descripción, variantes, instrucciones…"
                        rows={2}
                        style={{width:"100%",fontSize:11,lineHeight:1.5,resize:"vertical",borderRadius:6,border:`1px solid ${th.border2}`,background:th.inputBg,color:th.text,padding:"5px 8px",fontFamily:"inherit"}}/>
                      {/* Botón archivar en biblioteca */}
                      {(()=>{const st=archiveStatus[ex.id]||"idle";return(
                        <button
                          onClick={()=>archivarEjercicio(ex)}
                          disabled={st==="saving"||st==="saved"}
                          title="Guardar como borrador en la biblioteca de ejercicios"
                          style={{alignSelf:"flex-start",display:"flex",alignItems:"center",gap:4,fontSize:10,fontFamily:"Barlow Condensed",fontWeight:700,textTransform:"uppercase",letterSpacing:.4,cursor:st==="saved"?"default":"pointer",background:"transparent",border:`1px solid ${st==="saved"?"#10b981":st==="error"?"#ef4444":"#3b82f6"}`,borderRadius:5,padding:"2px 8px",color:st==="saved"?"#10b981":st==="error"?"#ef4444":"#3b82f6",opacity:st==="saving"?.6:1,transition:"all .2s"}}>
                          {st==="saving"&&<span style={{fontSize:9}}>⏳</span>}
                          {st==="saved"&&<span style={{fontSize:9}}>✓</span>}
                          {st==="error"&&<span style={{fontSize:9}}>✗</span>}
                          {st==="idle"&&<BookmarkPlus size={10}/>}
                          {st==="idle"?"Archivar en biblioteca":st==="saving"?"Guardando…":st==="saved"?"Guardado como borrador":"Error al guardar"}
                        </button>
                      )})()}
                    </div>
                  : /* Ejercicio del catálogo */
                    <div>
                      <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:5,cursor:"pointer"}} onClick={()=>setViewEx(ex)}>
                        {(ex.images||[]).length>0&&<img src={ex.images[0]} alt="" style={{width:26,height:26,objectFit:"cover",borderRadius:4,flexShrink:0}}/>}
                        <div style={{minWidth:0}}>
                          <p style={{fontSize:13,color:th.text,fontWeight:700,fontFamily:"Barlow Condensed",lineHeight:1.1}}>{ex.name}</p>
                          <p style={{fontSize:10,color:c}}>{ex.cat}{ex.diff?` · ${ex.diff}`:""}</p>
                        </div>
                        <span style={{fontSize:9,fontFamily:"Barlow Condensed",fontWeight:700,color:c,textTransform:"uppercase",background:c+"12",padding:"1px 6px",borderRadius:4,flexShrink:0,marginLeft:"auto"}}>Catálogo</span>
                      </div>
                      <textarea
                        value={ex.sesNotes||""}
                        onChange={e=>updateEx(idx,"sesNotes",e.target.value)}
                        placeholder="Notas para esta sesión: variantes, énfasis, instrucciones…"
                        rows={2}
                        style={{width:"100%",fontSize:11,lineHeight:1.5,resize:"vertical",borderRadius:6,border:`1px solid ${th.border2}`,background:th.inputBg,color:th.text,padding:"5px 8px",fontFamily:"inherit"}}/>
                    </div>
                }
              </div>

              {/* Controles orden + borrar */}
              <div style={{display:"flex",flexDirection:"column",gap:3,alignItems:"center",paddingTop:4}}>
                <button onClick={()=>moveEx(idx,-1)} disabled={idx===0}
                  style={{width:22,height:22,border:`1px solid ${th.border2}`,borderRadius:5,background:th.card,cursor:"pointer",fontSize:11,color:th.muted,opacity:idx===0?.25:1,display:"flex",alignItems:"center",justifyContent:"center"}}>↑</button>
                <button onClick={()=>moveEx(idx,1)} disabled={idx===f.exObjs.length-1}
                  style={{width:22,height:22,border:`1px solid ${th.border2}`,borderRadius:5,background:th.card,cursor:"pointer",fontSize:11,color:th.muted,opacity:idx===f.exObjs.length-1?.25:1,display:"flex",alignItems:"center",justifyContent:"center"}}>↓</button>
                <button onClick={()=>removeEx(idx)}
                  style={{width:22,height:22,border:"none",background:"transparent",cursor:"pointer",color:"#ef4444",display:"flex",alignItems:"center",justifyContent:"center",marginTop:2}}><Trash2 size={11}/></button>
              </div>
            </div>;
          })}
          <p style={{fontSize:10,color:th.muted,marginTop:2}}>💡 Asigna minutos a cada ejercicio para activar el timer en el <strong>Modo Gimnasio</strong>. Usa ↑↓ para reordenar.</p>
        </div>}
    </div>

    {/* ── Quintetos 5c5 ──────────────────────────────────────── */}
    {(()=>{
      const activePl=(players||[]).filter(p=>!p.lesionado).sort((a,b)=>a.dorsal-b.dorsal);
      const setSlot=(qi,pos,pid)=>setF(prev=>{
        const qs=prev.quintetos.map((q,i)=>i===qi?q.map((v,j)=>j===pos?pid:v):q);
        return{...prev,quintetos:qs};
      });
      const usedIn=(qi,pid)=>f.quintetos.some((q,i)=>i!==qi&&q.includes(pid));
      return(
        <div style={{marginBottom:16}}>
          <Lbl>Quintetos 5c5</Lbl>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {f.quintetos.map((q,qi)=>(
              <div key={qi} style={{border:`1px solid ${th.border2}`,borderRadius:8,padding:"8px 10px",background:th.card}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                  <span style={{fontFamily:"Barlow Condensed",fontWeight:700,fontSize:12,color:"#f97316",background:"rgba(249,115,22,.12)",padding:"1px 8px",borderRadius:4}}>Q{qi+1}</span>
                  {q.some(v=>v)&&<button onClick={()=>setF(p=>({...p,quintetos:p.quintetos.map((x,i)=>i===qi?[null,null,null,null,null]:x)}))} style={{marginLeft:"auto",background:"transparent",border:"none",cursor:"pointer",fontSize:10,color:th.muted,fontFamily:"inherit"}}>✕ limpiar</button>}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:5}}>
                  {q.map((pid,pos)=>{
                    const pl=activePl.find(p=>p.id===pid);
                    const inOther=pid&&usedIn(qi,pid);
                    return(
                      <div key={pos} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                        <span style={{fontSize:9,fontFamily:"Barlow Condensed",fontWeight:700,color:th.muted}}>{pos+1}</span>
                        <select
                          value={pid||""}
                          onChange={e=>setSlot(qi,pos,e.target.value||null)}
                          style={{width:"100%",fontSize:10,borderRadius:5,border:`1px solid ${inOther?"#f59e0b":pl?"#f97316":th.border2}`,background:pl?"rgba(249,115,22,.08)":th.inputBg,color:th.text,padding:"3px 2px",fontFamily:"inherit",cursor:"pointer",textAlign:"center"}}>
                          <option value="">—</option>
                          {activePl.map(p=>(
                            <option key={p.id} value={p.id}>{p.dorsal?`#${p.dorsal} `:""}  {p.name}</option>
                          ))}
                        </select>
                        {pl&&<span style={{fontSize:9,color:"#f97316",fontFamily:"Barlow Condensed",fontWeight:700,lineHeight:1,textAlign:"center",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{pl.name.split(" ")[0]}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p style={{fontSize:10,color:th.muted,marginTop:4}}>💡 Define hasta 4 quintetos para los 5c5 del entreno. Los jugadores lesionados no aparecen.</p>
        </div>
      );
    })()}
    <div style={{marginBottom:12}}><Lbl>Notas de la sesión</Lbl><textarea rows={2} value={f.notes} onChange={e=>setF(p=>({...p,notes:e.target.value}))} placeholder="Objetivos, instrucciones, observaciones…"/></div>
    <div style={{marginBottom:16}}><Lbl>Imágenes de la sesión (hasta 4)</Lbl><ImageUploader images={f.images} setImages={imgs=>setF(p=>({...p,images:imgs}))}/></div>
    <div style={{display:"flex",gap:8}}><Btn onClick={save}>Guardar</Btn><Btn onClick={onCancel} variant="ghost">Cancelar</Btn></div>
  </div>;
}

function Entrenamientos(){
  const{th}=useTheme();const{sessions,setSessions,sesionTemplates,setSesionTemplates,ejercicios,biblio,players}=useData();
  const[showCal,setShowCal]=useState(false);const[showIA,setShowIA]=useState(false);const[rateSes,setRateSes]=useState(null);
  const[exp,setExp]=useState(null);
  const[showAdd,setShowAdd]=useState(false);
  const[editSes,setEditSes]=useState(null);
  const[showTemplates,setShowTemplates]=useState(false);
  const[saveAsTemplate,setSaveAsTemplate]=useState(null);const[tplName,setTplName]=useState("");
  const[viewEx,setViewEx]=useState(null);
  const[viewImg,setViewImg]=useState(null);
  // Gym Mode
  const[gymMode,setGymMode]=useState(false);
  const[gymIdx,setGymIdx]=useState(0);
  const[gymSec,setGymSec]=useState(0);
  const[gymRunning,setGymRunning]=useState(false);
  const[gymSessionId,setGymSessionId]=useState(null);
  const[gymAutoAdv,setGymAutoAdv]=useState(false); // transitioning to next
  const gymTimer=useRef(null);
  const wakeLock=useRef(null);
  const gymIdxRef=useRef(0); // ref to avoid stale closure in interval
  const gymExsRef=useRef([]);

  const acquireWakeLock=async()=>{
    if("wakeLock" in navigator){
      try{wakeLock.current=await navigator.wakeLock.request("screen");}catch(e){}
    }
  };
  const releaseWakeLock=()=>{
    if(wakeLock.current){try{wakeLock.current.release();}catch(e){}wakeLock.current=null;}
  };

  const getGymExs=s=>{const bi=sesBlockInfo(s?.exObjs);return (s?.exObjs||[]).filter((e,i)=>e.type==="block"?(!bi[i].auto&&parseInt(e.sesMin)>0):parseInt(e.sesMin||e.dur||0)>0);};

  const startGym=s=>{
    const exs=getGymExs(s);
    if(!exs.length){alert("Asigna tiempo (Min) a al menos un ejercicio para usar el Modo Gimnasio.");return;}
    gymExsRef.current=exs;gymIdxRef.current=0;
    setGymMode(true);setGymIdx(0);setGymRunning(false);setGymSessionId(s.id);setGymAutoAdv(false);
    setGymSec(parseInt(exs[0].sesMin||exs[0].dur||5)*60);
  };

  const stopGym=()=>{
    setGymMode(false);setGymRunning(false);setGymAutoAdv(false);
    clearInterval(gymTimer.current);releaseWakeLock();
  };

  // Play beep sound
  const playBeep=(freq=880,dur=0.8)=>{
    try{
      const ac=new AudioContext();const o=ac.createOscillator();const g=ac.createGain();
      o.connect(g);g.connect(ac.destination);o.frequency.value=freq;
      g.gain.setValueAtTime(0.4,ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+dur);
      o.start();o.stop(ac.currentTime+dur);
    }catch(e){}
  };

  // Auto-advance to next exercise
  const advanceToNext=()=>{
    const exs=gymExsRef.current;
    const next=gymIdxRef.current+1;
    if(next>=exs.length){
      // All done — play final beep pattern and exit
      playBeep(660,0.3);
      setTimeout(()=>playBeep(880,0.3),350);
      setTimeout(()=>playBeep(1100,0.6),700);
      setTimeout(()=>stopGym(),1800);
      return;
    }
    gymIdxRef.current=next;
    setGymIdx(next);setGymAutoAdv(false);
    setGymSec(parseInt(exs[next].sesMin||exs[next].dur||5)*60);
    setGymRunning(true); // auto-start next exercise
  };

  useEffect(()=>{
    if(gymRunning){
      acquireWakeLock();
      // Use Date-based timer to survive screen sleep
      const startTime=Date.now();
      const startSec=gymSec; // capture current remaining seconds
      gymTimer.current=setInterval(()=>{
        const elapsed=Math.floor((Date.now()-startTime)/1000);
        const remaining=startSec-elapsed;
        if(remaining<=0){
          clearInterval(gymTimer.current);
          setGymRunning(false);setGymAutoAdv(true);
          setGymSec(0);
          playBeep(880,0.5);
          setTimeout(()=>playBeep(1100,0.5),600);
          // Auto-advance after 2s pause
          setTimeout(()=>advanceToNext(),2000);
        } else {
          setGymSec(remaining);
        }
      },500); // poll every 500ms for accuracy after sleep
    } else {
      clearInterval(gymTimer.current);
      if(!gymMode)releaseWakeLock();
    }
    return()=>clearInterval(gymTimer.current);
  },[gymRunning]);

  // Sync ref when idx changes externally (manual nav)
  useEffect(()=>{gymIdxRef.current=gymIdx;},[gymIdx]);

  const gymNextEx=(s,exs)=>{
    const next=gymIdx+1;
    if(next>=exs.length){stopGym();return;}
    gymIdxRef.current=next;gymExsRef.current=exs;
    setGymIdx(next);setGymSec(parseInt(exs[next].sesMin||exs[next].dur||5)*60);
    setGymRunning(false);setGymAutoAdv(false);
  };
  const gymPrevEx=(s,exs)=>{
    const prev=gymIdx-1;if(prev<0)return;
    gymIdxRef.current=prev;gymExsRef.current=exs;
    setGymIdx(prev);setGymSec(parseInt(exs[prev].sesMin||exs[prev].dur||5)*60);
    setGymRunning(false);setGymAutoAdv(false);
  };
  const fmt=s=>`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;

  // Gym Mode overlay
  if(gymMode){
    const s=sessions.find(x=>x.id===gymSessionId);
    const exs=getGymExs(s);const ex=exs[gymIdx]||{};
    // Sync exsRef when session loads
    if(exs.length)gymExsRef.current=exs;
    const durSec=parseInt(ex.sesMin||ex.dur||5)*60;
    const pct=durSec>0?Math.max(0,gymSec/durSec*100):0;
    const exName=ex.name||(ex.type==="free"?"Ejercicio libre":"Ejercicio");
    const exDesc=ex.desc||ex.sesNotes||"";
    const arcColor=gymAutoAdv?"#10b981":gymSec<30&&gymSec>0?"#ef4444":"#f97316";
    return <div style={{position:"fixed",inset:0,background:"#0f172a",zIndex:9999,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      {/* Header */}
      <div style={{position:"absolute",top:20,left:20,right:20,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:"#64748b",textTransform:"uppercase",letterSpacing:2}}>Modo Gimnasio</p>
          {gymRunning&&<p style={{fontSize:10,color:"#10b981",marginTop:2}}>● Activo — pantalla bloqueada</p>}
        </div>
        <button onClick={stopGym} style={{padding:"6px 16px",borderRadius:8,border:"1px solid rgba(239,68,68,.4)",background:"rgba(239,68,68,.1)",color:"#ef4444",cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:700,fontSize:14}}>✕ Salir</button>
      </div>
      {/* Ejercicio */}
      <p style={{fontFamily:"Barlow Condensed",fontSize:20,color:"#f97316",fontWeight:700,textTransform:"uppercase",letterSpacing:2,marginBottom:8}}>Ejercicio {gymIdx+1} / {exs.length}</p>
      <h1 style={{fontFamily:"Barlow Condensed",fontSize:52,fontWeight:700,color:"#f8fafc",textAlign:"center",marginBottom:6,lineHeight:1}}>{exName}</h1>
      <p style={{fontSize:16,color:"#64748b",marginBottom:gymAutoAdv?16:32,textAlign:"center"}}>{ex.cat||""}{ex.diff?" · "+ex.diff:ex.type==="free"?"Ejercicio libre":""}</p>
      {/* Auto-advance banner */}
      {gymAutoAdv&&<div style={{background:"rgba(16,185,129,.15)",border:"1px solid rgba(16,185,129,.4)",borderRadius:10,padding:"8px 24px",marginBottom:24,color:"#10b981",fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,letterSpacing:1}}>
        ✓ Tiempo completado — pasando al siguiente…
      </div>}
      {/* Timer ring */}
      <div style={{position:"relative",width:200,height:200,marginBottom:32}}>
        <svg width="200" height="200" style={{transform:"rotate(-90deg)"}}>
          <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="8"/>
          <circle cx="100" cy="100" r="88" fill="none" stroke={arcColor} strokeWidth="8"
            strokeDasharray={2*Math.PI*88} strokeDashoffset={2*Math.PI*88*(1-pct/100)} strokeLinecap="round"
            style={{transition:"stroke-dashoffset 0.5s linear"}}/>
        </svg>
        <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
          <p style={{fontFamily:"DM Mono",fontSize:48,fontWeight:700,color:gymSec<30&&gymSec>0?"#ef4444":gymAutoAdv?"#10b981":"#f8fafc",lineHeight:1}}>
            {gymAutoAdv?"✓":fmt(gymSec)}
          </p>
          <p style={{fontSize:12,color:"#64748b",marginTop:4}}>{ex.sesMin?ex.sesMin+" min":ex.dur?ex.dur+" min":"sin límite"}</p>
        </div>
      </div>
      {/* Controles */}
      <div style={{display:"flex",gap:16,marginBottom:24,alignItems:"center"}}>
        <button onClick={()=>gymPrevEx(s,exs)} disabled={gymIdx===0} style={{width:56,height:56,borderRadius:28,border:"1px solid rgba(255,255,255,.15)",background:"rgba(255,255,255,.05)",color:"#fff",fontSize:22,cursor:"pointer",opacity:gymIdx===0?.3:1}}>‹</button>
        <button onClick={()=>{setGymRunning(r=>!r);setGymAutoAdv(false);}}
          style={{width:80,height:80,borderRadius:40,border:"none",
            background:gymRunning?"#10b981":gymAutoAdv?"#10b981":"rgba(249,115,22,.9)",
            color:"#fff",fontSize:28,cursor:"pointer",
            boxShadow:`0 0 30px ${gymRunning?"rgba(16,185,129,.5)":"rgba(249,115,22,.4)"}`,
            transition:"background .3s,box-shadow .3s"}}>
          {gymRunning?"⏸":"▶"}
        </button>
        <button onClick={()=>gymNextEx(s,exs)} disabled={gymIdx>=exs.length-1} style={{width:56,height:56,borderRadius:28,border:"1px solid rgba(255,255,255,.15)",background:"rgba(255,255,255,.05)",color:"#fff",fontSize:22,cursor:"pointer",opacity:gymIdx>=exs.length-1?.3:1}}>›</button>
      </div>
      {/* Siguiente */}
      {gymIdx<exs.length-1&&<div style={{padding:"10px 24px",borderRadius:10,border:"1px solid rgba(255,255,255,.08)",background:"rgba(255,255,255,.04)"}}>
        <p style={{fontSize:11,color:"#64748b",textAlign:"center",marginBottom:2}}>Siguiente</p>
        <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#94a3b8"}}>{exs[gymIdx+1]?.name||"Ejercicio libre"}</p>
      </div>}
      {exDesc&&<p style={{fontSize:13,color:"#475569",marginTop:20,maxWidth:400,textAlign:"center",lineHeight:1.6}}>{exDesc}</p>}
    </div>;
  }

  const saveSession=s=>{
    if(editSes?.id){
      // Editar sesión existente
      setSessions(prev=>prev.map(x=>x.id===s.id?s:x));
      setEditSes(null);
    } else {
      // Nueva sesión (o desde plantilla)
      const newId=Date.now();
      setSessions(prev=>[...prev,{...s,id:newId}]);
      setShowAdd(false);setEditSes(null);
    }
  };

  const loadTemplate=tpl=>{
    setShowAdd(true);setShowTemplates(false);
    // SesionForm will handle it via editSes=null with pre-filled values
    // We pass it as a "template" session (no id)
    setEditSes({...tpl,id:null,date:"",title:tpl.title});
  };
  const doSaveTemplate=sid=>{
    if(!tplName.trim())return;
    const s=sessions.find(x=>x.id===sid);if(!s)return;
    setSesionTemplates(prev=>[...prev,{
      id:Date.now(),name:tplName.trim(),
      type:s.type,dur:s.dur,title:s.title,
      exs:[],// deprecated, now all in exObjs
      exObjs:(s.exObjs||[]).map(e=>({...e,sesNotes:"",sesMin:e.sesMin||e.dur||""})),
      notes:s.notes||"",images:[],
    }]);
    setSaveAsTemplate(null);setTplName("");
  };
  const delTemplate=id=>setSesionTemplates(prev=>prev.filter(t=>t.id!==id));

  const exportPDF=s=>exportSessionPDF(s,biblio?.list||[],players||[]);

  return <div>
    {viewEx&&<EjercicioModal ex={viewEx} onClose={()=>setViewEx(null)}/>}
    {viewImg&&<div onClick={()=>setViewImg(null)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.85)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><img src={viewImg} alt="" style={{maxWidth:"90vw",maxHeight:"90vh",borderRadius:8}}/></div>}

    <SH title="Entrenamientos" sub="Sesiones · Ejercicios · Notas · PDF" right={<div style={{display:"flex",gap:8}}>
      <Btn onClick={()=>setShowCal(v=>!v)} variant="ghost" icon={<Calendar size={14}/>} sm>Calendario</Btn>
      <Btn onClick={()=>{setShowIA(v=>!v);setShowAdd(false);setEditSes(null);}} variant="ghost" icon={<Brain size={14}/>} sm>Planificar con IA</Btn>
      <Btn onClick={()=>setShowTemplates(!showTemplates)} variant="ghost" icon={<Copy size={14}/>} sm>Plantillas {sesionTemplates.length>0&&`(${sesionTemplates.length})`}</Btn>
      <Btn onClick={()=>{setShowAdd(true);setEditSes(null);setShowTemplates(false);}} icon={<Plus size={14}/>}>Nueva Sesión</Btn>
    </div>}/>
    {showCal&&<CalendarioEntrenos onClose={()=>setShowCal(false)}/>}
    {showIA&&<PlanificadorIA onClose={()=>setShowIA(false)} onResult={s=>{setShowIA(false);setEditSes({...s,id:null});setShowAdd(true);}} onEdit={s=>{setShowIA(false);setShowAdd(false);setEditSes(s);}}/>}
    {rateSes&&<ValorarSesion session={rateSes} onClose={()=>setRateSes(null)} onSaved={n=>setSessions(p=>p.map(x=>x.id===rateSes.id?{...x,valorada:n>0}:x))}/>}

    {/* Plantillas */}
    {showTemplates&&<div className="card" style={{padding:18,marginBottom:14,borderColor:"rgba(139,92,246,.3)"}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:"#8b5cf6",marginBottom:12,textTransform:"uppercase"}}>Plantillas guardadas</p>
      {sesionTemplates.length===0?<p style={{fontSize:12,color:th.muted}}>Aún no tienes plantillas. Guarda una sesión como plantilla para reutilizarla.</p>:(
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {sesionTemplates.map(t=>{const c=TC[t.type]||"#f97316";return <div key={t.id} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:th.card2,borderRadius:8,border:`1px solid ${th.border}`}}>
            <div style={{flex:1}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text}}>{t.name}</p>
              <p style={{fontSize:11,color:th.muted}}><Badge color={c} sm>{t.type}</Badge> · {t.dur}' · {t.title}</p>
            </div>
            <Btn onClick={()=>loadTemplate(t)} sm>Usar</Btn>
            <Trash2 size={13} color="#ef4444" style={{cursor:"pointer"}} onClick={()=>delTemplate(t.id)}/>
          </div>;})}
        </div>
      )}
    </div>}

    {/* Formulario nueva sesión */}
    {showAdd&&!editSes&&<SesionForm ejercicios={ejercicios} onSave={saveSession} onCancel={()=>setShowAdd(false)}/>}
    {/* Cargar desde plantilla (editSes sin id) */}
    {showAdd&&editSes&&!editSes.id&&<SesionForm session={{...editSes,id:null}} ejercicios={ejercicios} onSave={saveSession} onCancel={()=>{setShowAdd(false);setEditSes(null);}}/>}

    {/* Lista sesiones */}
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      {sessions.length===0&&<div className="card" style={{padding:48,textAlign:"center"}}><Dumbbell size={36} color={th.muted} style={{margin:"0 auto 14px",display:"block"}}/><p style={{color:th.muted}}>Sin sesiones registradas</p></div>}
      {[...sessions].sort((a,b)=>b.date.localeCompare(a.date)).map(s=>{
        const c=TC[s.type]||"#f97316";const op=exp===s.id;const isEditing=editSes?.id===s.id;

        if(isEditing)return <SesionForm key={s.id} session={s} ejercicios={ejercicios} onSave={s2=>{saveSession(s2);setExp(s.id);}} onCancel={()=>setEditSes(null)}/>;

        return <div key={s.id} style={{background:th.card,border:`1px solid ${th.border}`,borderLeft:`4px solid ${c}`,borderRadius:12}}>
          {/* Cabecera */}
          <div style={{padding:"14px 18px",display:"flex",alignItems:"center",cursor:"pointer"}} onClick={()=>setExp(op?null:s.id)}>
            <div style={{minWidth:64,textAlign:"center",flexShrink:0}}>
              <p style={{fontFamily:"DM Mono",fontSize:10,color:th.muted}}>{s.date}</p>
              {s.time&&<p style={{fontFamily:"DM Mono",fontSize:10,color:c,fontWeight:600}}>{s.time}h</p>}
              <p style={{fontFamily:"DM Mono",fontSize:13,color:c,fontWeight:700}}>{s.dur}'</p>
            </div>
            <div style={{flex:1,marginLeft:12}}>
              <h4 style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:th.text,marginBottom:4}}>{s.title}</h4>
              <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                <Badge color={c}>{s.type}</Badge>
                {(s.exObjs||[]).length>0&&<Badge color="#3b82f6" sm>{s.exObjs.length} ejerc.</Badge>}
                {s.notes&&<span style={{fontSize:10,color:th.muted}}>📝</span>}
                {(s.images||[]).length>0&&<span style={{fontSize:10,color:th.muted}}>🖼️ {s.images.length}</span>}
              </div>
            </div>
            <div style={{display:"flex",gap:6,flexShrink:0}} onClick={e=>e.stopPropagation()}>
              <button onClick={()=>setEditSes(s)} title="Editar" style={{width:30,height:30,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><Edit2 size={13}/></button>
              <button onClick={()=>setSaveAsTemplate(s.id)} title="Guardar como plantilla" style={{width:30,height:30,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#8b5cf6"}}><Copy size={13}/></button>
              <button onClick={()=>setRateSes(s)} title="Valorar ejercicios" style={{width:30,height:30,borderRadius:7,border:`1px solid ${s.valorada?"#f59e0b":th.border2}`,background:s.valorada?"rgba(245,158,11,.12)":th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#f59e0b"}}><Star size={13} fill={s.valorada?"#f59e0b":"transparent"}/></button>
              <button onClick={()=>exportPDF(s)} title="PDF" style={{width:30,height:30,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><Printer size={13}/></button>
              {(s.exObjs||[]).length>0&&<button onClick={()=>startGym(s)} title="Modo Gimnasio" style={{display:"flex",alignItems:"center",gap:5,padding:"0 10px",height:30,borderRadius:7,border:"1px solid rgba(16,185,129,.4)",background:"rgba(16,185,129,.1)",cursor:"pointer",color:"#10b981",fontFamily:"Barlow Condensed",fontWeight:700,fontSize:12}}>▶ Gimnasio {getGymExs(s).length>0?"("+getGymExs(s).length+"ex)":""}</button>}
              <Trash2 size={13} color="#ef4444" style={{cursor:"pointer"}} onClick={()=>setSessions(p=>p.filter(x=>x.id!==s.id))}/>
              <ChevronRight size={14} color={th.muted} style={{transform:op?"rotate(90deg)":"none",transition:"transform .2s"}}/>
            </div>
          </div>

          {/* Guardar plantilla */}
          {saveAsTemplate===s.id&&<div style={{padding:"10px 18px",borderTop:`1px solid ${th.border}`,display:"flex",gap:8,alignItems:"center"}}>
            <input value={tplName} onChange={e=>setTplName(e.target.value)} placeholder="Nombre de la plantilla…" style={{flex:1}}/>
            <Btn onClick={()=>doSaveTemplate(s.id)} sm>Guardar</Btn>
            <Btn onClick={()=>setSaveAsTemplate(null)} variant="ghost" sm>Cancelar</Btn>
          </div>}

          {/* Detalle expandido */}
          {op&&<div style={{padding:"0 18px 18px",borderTop:`1px solid ${th.border}`,marginTop:0,paddingTop:14}}>
            {/* Notas */}
            {s.notes&&<div style={{background:c+"0f",borderLeft:`3px solid ${c}`,padding:"8px 12px",borderRadius:4,marginBottom:12,fontSize:12,color:th.sub,lineHeight:1.6}}>
              <strong style={{color:c,fontFamily:"Barlow Condensed",fontSize:12}}>NOTAS</strong><br/>{s.notes}
            </div>}

            {/* Imágenes */}
            {(s.images||[]).length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12}}>
              {s.images.map((img,i)=><img key={i} src={img} alt="" onClick={()=>setViewImg(img)} style={{height:70,borderRadius:7,objectFit:"cover",cursor:"pointer",border:`1px solid ${th.border}`}}/>)}
            </div>}

            {/* Ejercicios del catálogo — clicables */}
            {(s.exObjs||[]).length>0&&<div style={{marginBottom:12}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:.8,marginBottom:6}}>Ejercicios del catálogo</p>
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {s.exObjs.map((ex,idx)=>{const ec=CC[ex.cat]||"#f97316";const min=ex.sesMin||ex.dur||null;return <div key={ex.id}
                  style={{display:"grid",gridTemplateColumns:"52px 1fr",gap:8,padding:"8px 10px",background:th.card2,borderRadius:8,border:`1px solid ${ec}30`}}>
                  {/* Tiempo */}
                  <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:ec+"12",borderRadius:6,padding:"4px 0",cursor:"default"}}>
                    <p style={{fontFamily:"DM Mono",fontSize:20,fontWeight:700,color:ec,lineHeight:1}}>{min||"—"}</p>
                    <p style={{fontSize:8,color:ec,opacity:.7,textTransform:"uppercase",letterSpacing:.5}}>min</p>
                  </div>
                  {/* Info */}
                  <div style={{minWidth:0}}>
                    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:ex.sesNotes?4:0,cursor:"pointer"}} onClick={()=>setViewEx(ex)}>
                      {(ex.images||[]).length>0&&<img src={ex.images[0]} alt="" style={{width:26,height:26,objectFit:"cover",borderRadius:4,flexShrink:0}}/>}
                      <div>
                        <p style={{fontSize:13,color:th.text,fontWeight:700,fontFamily:"Barlow Condensed"}}>{ex.name}</p>
                        <p style={{fontSize:10,color:ec}}>{ex.cat}{ex.diff?` · ${ex.diff}`:""}</p>
                      </div>
                    </div>
                    {ex.sesNotes&&<p style={{fontSize:11,color:th.sub,lineHeight:1.6,whiteSpace:"pre-wrap"}}>{ex.sesNotes}</p>}
                  </div>
                </div>;})}
              </div>
            </div>}

            {/* Quintetos 5c5 */}
            {(s.quintetos||[]).some(q=>q.some(v=>v))&&(()=>{
              const pMap=Object.fromEntries((players||[]).map(p=>[p.id,p]));
              return(
                <div style={{marginBottom:12}}>
                  <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:.8,marginBottom:6}}>Quintetos 5c5</p>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {(s.quintetos||[]).map((q,qi)=>q.some(v=>v)&&(
                      <div key={qi} style={{border:"1px solid rgba(249,115,22,.3)",borderRadius:8,padding:"6px 10px",background:"rgba(249,115,22,.05)",minWidth:120}}>
                        <p style={{fontFamily:"Barlow Condensed",fontWeight:700,fontSize:11,color:"#f97316",marginBottom:4}}>Q{qi+1}</p>
                        {q.map((pid,pos)=>{const pl=pid&&pMap[pid];return pl?(
                          <div key={pos} style={{display:"flex",alignItems:"center",gap:5,marginBottom:2}}>
                            <span style={{fontFamily:"DM Mono",fontSize:9,color:"#f97316",minWidth:12}}>{pos+1}</span>
                            {pl.dorsal&&<span style={{fontFamily:"Barlow Condensed",fontWeight:700,fontSize:11,color:th.sub}}>#{pl.dorsal}</span>}
                            <span style={{fontSize:11,color:th.text,fontFamily:"Barlow Condensed",fontWeight:600}}>{pl.name}</span>
                          </div>
                        ):null;})}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Ejercicios libres — soporta formato "min | descripción" */}
            {(s.exs||[]).length>0&&<div style={{display:"flex",flexDirection:"column",gap:5}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:.8,marginBottom:4}}>Ejercicios adicionales</p>
              {s.exs.map((ex,i)=>{
                const hasPipe=ex.includes("|");
                const min=hasPipe?ex.split("|")[0].trim():"";
                const desc=hasPipe?ex.split("|").slice(1).join("|").trim():ex;
                return <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8}}>
                  {hasPipe
                    ?<div style={{minWidth:44,background:"rgba(249,115,22,.08)",borderRadius:6,padding:"3px 6px",textAlign:"center",flexShrink:0}}>
                        <p style={{fontFamily:"DM Mono",fontSize:14,fontWeight:700,color:c,lineHeight:1}}>{min}</p>
                        <p style={{fontSize:8,color:c,opacity:.7}}>min</p>
                      </div>
                    :<div style={{width:22,height:22,borderRadius:11,background:c+"18",border:`1px solid ${c}35`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2}}><span style={{fontFamily:"DM Mono",fontSize:9,color:c}}>{i+1}</span></div>}
                  <span style={{fontSize:13,color:th.sub,lineHeight:1.6,whiteSpace:"pre-wrap"}}>{desc}</span>
                </div>;
              })}
            </div>}
          </div>}
        </div>;
      })}
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   7. ASISTENCIA — Todo el año, Mar+Mié+Jue+Vie, paginación mensual
══════════════════════════════════════════════════════════ */

// ── Exportar PDF de asistencia — format RESUM per jugador ────────────────────
async function exportAttPDF(mode, curMonthDate, players, ALL_TRAINING_DATES, attDates, attInjured, attNoShow){
  if(!window.jspdf){
    await new Promise((resolve,reject)=>{
      const s=document.createElement("script");
      s.src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      s.onload=resolve;s.onerror=reject;
      document.head.appendChild(s);
    });
  }
  const{jsPDF}=window.jspdf;
  const today=new Date();

  // ── Columnes de la taula ──────────────────────────────────────────────────
  // Temporada sempre Set 2026 – Jun 2027 (tots els mesos, fins i tot els futurs)
  // Mes: els dies reals d'aquell mes com a columnes
  const SEASON=[
    {k:"2026-09",lbl:"Set."},{k:"2026-10",lbl:"Oct."},{k:"2026-11",lbl:"Nov."},
    {k:"2026-12",lbl:"Des."},{k:"2027-01",lbl:"Gen."},{k:"2027-02",lbl:"Feb."},
    {k:"2027-03",lbl:"Mar."},{k:"2027-04",lbl:"Abr."},{k:"2027-05",lbl:"Mai."},
    {k:"2027-06",lbl:"Jun."},
  ];

  let cols, titlePeriod, fname, allDates;

  if(mode==="season"){
    cols=SEASON.map(({k,lbl})=>{
      const dates=ALL_TRAINING_DATES.filter(d=>d.startsWith(k));
      const[y,m]=k.split("-").map(Number);
      const isFuture=new Date(y,m-1,1)>today;
      return{lbl,dates,isFuture,isTotal:false};
    });
    // TOTAL: només dates d'aquesta temporada (≥ Set 2026) i fins avui
    const seasonStart=new Date("2026-09-01T00:00:00");
    allDates=ALL_TRAINING_DATES.filter(d=>{const dt=new Date(d+"T12:00:00");return dt>=seasonStart&&dt<=today;});
    titlePeriod="Temporada 2026-27";
    fname="Assistencia_Temporada_2026-27.pdf";
  } else {
    // Mode mes: columnes = dies entrenament d'aquell mes
    if(!curMonthDate){alert("Selecciona un mes.");return;}
    const y=curMonthDate.getFullYear(),m=curMonthDate.getMonth();
    const mk=`${y}-${String(m+1).padStart(2,"0")}`;
    const monthDates=ALL_TRAINING_DATES.filter(d=>d.startsWith(mk));
    if(!monthDates.length){alert("No hi ha entrenaments aquest mes.");return;}
    cols=monthDates.map(d=>{
      const dt=new Date(d+"T12:00:00");
      return{lbl:String(dt.getDate()).padStart(2,"0"),dates:[d],isFuture:false,isTotal:false};
    });
    allDates=monthDates;
    titlePeriod=curMonthDate.toLocaleDateString("ca",{month:"long",year:"numeric"});
    fname=`Assistencia_${mk}.pdf`;
  }
  // Afegim columna TOTAL al final
  cols.push({lbl:"TOTAL",dates:allDates,isFuture:false,isTotal:true});

  const activePlayers=[...players].filter(p=>p.active).sort((a,b)=>(+a.num||0)-(+b.num||0));
  if(!activePlayers.length){alert("No hi ha jugadors actius.");return;}

  // ── Colors ────────────────────────────────────────────────────────────────
  const C={
    orange:[249,115,22], dark:[15,15,20], white:[255,255,255],
    green:[16,185,129],  red:[239,68,68], gray:[165,165,172],
    lightgray:[245,245,248], altrow:[237,237,242],
    muted:[125,125,133], headbg:[28,28,34], totalbg:[20,20,28],
  };

  // ── Mides de la taula ─────────────────────────────────────────────────────
  const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
  const PW=297,PH=210;
  const ML=10,MR=10;
  const contentW=PW-ML-MR; // 277mm

  // Columna nom (esquerra fixa): nom + etiquetes de fila
  const nameColW=38;    // nom del jugador
  const statLblW=26;    // "Assistència", "Lesió"…
  const leftW=nameColW+statLblW; // 64mm

  // Columnes de dades (mesos o dies)
  const nCols=cols.length; // incl TOTAL
  const dataW=contentW-leftW; // 213mm
  // TOTAL col lleugerament més ampla; la resta es reparteix equitativament
  const totalColW=22;
  const colW=(dataW-totalColW)/(nCols-1); // amplada de cada col regular

  const getColX=(i)=>{
    if(i===nCols-1) return ML+leftW+(nCols-1)*colW; // TOTAL
    return ML+leftW+i*colW;
  };
  const getColW=(i)=>i===nCols-1?totalColW:colW;

  // Files per jugador: 5 files (dies + 4 stats) + gap
  const rowH=4.5;  // alçada de cada sub-fila
  const nameRowH=5.5; // primera fila (nom jugador) lleugerament més alta
  const playerH=nameRowH+rowH*4; // total per jugador (1 nom + 4 stats)
  const playerGap=1.5;

  // ── Funció per dibuixar la capçalera de la pàgina ─────────────────────────
  const HEADER_H=16;
  const COL_HEAD_H=8;
  const drawPageHeader=()=>{
    doc.setFillColor(...C.dark);
    doc.rect(0,0,PW,HEADER_H,"F");
    doc.setFillColor(...C.orange);
    doc.rect(0,HEADER_H,PW,1,"F");

    doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(...C.orange);
    doc.text("TOLOLIVER BASKETBALL COACH",ML,11);
    doc.setFontSize(8.5);doc.setTextColor(...C.white);
    doc.text(`Resum Assistència · ${titlePeriod}`,PW/2,11,{align:"center"});
    doc.setFontSize(7);doc.setTextColor(...C.muted);
    doc.text(today.toLocaleDateString("ca",{day:"2-digit",month:"2-digit",year:"numeric"}),PW-MR,11,{align:"right"});

    // Capçalera de columnes
    const chy=HEADER_H+1;
    doc.setFillColor(...C.headbg);
    doc.rect(ML,chy,contentW,COL_HEAD_H,"F");

    doc.setFont("helvetica","bold");doc.setFontSize(6);doc.setTextColor(...C.muted);
    doc.text("JUGADOR",ML+1,chy+5.5);
    doc.text("",ML+nameColW+1,chy+5.5); // stat label col header empty

    cols.forEach(({lbl,isTotal},i)=>{
      const x=getColX(i);const w=getColW(i);
      if(isTotal){doc.setTextColor(...C.orange);}
      else{doc.setTextColor(...C.white);}
      doc.text(lbl,x+w/2,chy+5.5,{align:"center"});
    });

    doc.setDrawColor(...C.orange);doc.setLineWidth(0.4);
    doc.line(ML,chy+COL_HEAD_H,ML+contentW,chy+COL_HEAD_H);

    return chy+COL_HEAD_H; // Y de inici de dades
  };

  // ── Dibuixar jugadors ─────────────────────────────────────────────────────
  const STAT_ROWS=[
    {key:"days",  lbl:"Dies entren.",  color:C.muted,      bold:false, isDays:true,
      val:(dates,pid)=>dates.filter(d=>new Date(d+"T12:00:00")<=today).length},
    {key:"pr",    lbl:"Assistencia",   color:C.green,      bold:true,
      val:(dates,pid)=>dates.filter(d=>(attDates[d]||[]).includes(pid)).length},
    {key:"inj",   lbl:"Lesio",         color:[230,130,30], bold:false,
      val:(dates,pid)=>dates.filter(d=>(attInjured[d]||[]).includes(pid)).length},
    {key:"ns",    lbl:"No justificat", color:C.red,        bold:true,
      val:(dates,pid)=>dates.filter(d=>(attNoShow[d]||[]).includes(pid)).length},
    {key:"ab",    lbl:"Absent just.",  color:C.gray,       bold:false,
      val:(dates,pid)=>dates.filter(d=>
        !(attDates[d]||[]).includes(pid)&&
        !(attInjured[d]||[]).includes(pid)&&
        !(attNoShow[d]||[]).includes(pid)
      ).length},
  ];

  let currentY=drawPageHeader();
  let pageNum=1;

  activePlayers.forEach((p,pi)=>{
    const blockH=playerH+playerGap;
    if(currentY+blockH>PH-14){
      doc.addPage(); pageNum++;
      currentY=drawPageHeader();
    }

    const isAlt=pi%2!==0;
    const baseBg=isAlt?C.altrow:C.lightgray;
    const statBg=isAlt?[230,230,236]:[238,238,244];

    STAT_ROWS.forEach((row,ri)=>{
      const ry=currentY+(ri===0?0:nameRowH+(ri-1)*rowH);
      const rh=ri===0?nameRowH:rowH;

      // Fons fila
      doc.setFillColor(...(ri===0?baseBg:statBg));
      doc.rect(ML,ry,contentW,rh,"F");

      // Columna esquerra: nom + etiqueta stat
      if(ri===0){
        // Dorsal petit
        doc.setFillColor(...C.orange);
        doc.roundedRect(ML+1,ry+1,5.5,3.5,0.6,0.6,"F");
        doc.setFont("helvetica","bold");doc.setFontSize(5.5);doc.setTextColor(...C.white);
        doc.text(String(p.num),ML+3.75,ry+3.3,{align:"center"});
        // Nom
        doc.setFont("helvetica","bold");doc.setFontSize(7);doc.setTextColor(...C.dark);
        const nm=p.name.split(" ").slice(0,2).join(" ");
        doc.text(nm,ML+8,ry+rh-1.2);
      }
      // Etiqueta stat
      doc.setFont("helvetica",row.bold?"bold":"normal");
      doc.setFontSize(6);
      doc.setTextColor(...row.color);
      doc.text(row.lbl,ML+nameColW+1,ry+rh-1.2);

      // Valors per columna
      cols.forEach(({dates,isFuture,isTotal},ci)=>{
        const x=getColX(ci);const w=getColW(ci);
        const val=row.val(dates,p.id);

        // Fons TOTAL lleugerament diferent
        if(isTotal){
          doc.setFillColor(...(ri===0?[220,225,235]:[210,215,228]));
          doc.rect(x,ry,w,rh,"F");
        }

        if(row.isDays&&isFuture&&!isTotal){
          // Mes futur: guió també a "Dies entren."
          doc.setFont("helvetica","normal");doc.setFontSize(6.5);doc.setTextColor(...C.gray);
          doc.text("-",x+w/2,ry+rh-1.2,{align:"center"});
        } else if(row.isDays){
          // Fila "Dies entren.": dies celebrats fins avui
          doc.setFont("helvetica",isTotal?"bold":"normal");
          doc.setFontSize(isTotal?7:6.5);
          doc.setTextColor(...C.muted);
          doc.text(String(val),x+w/2,ry+rh-1.2,{align:"center"});
        } else if(isFuture&&!isTotal){
          // Mes futur: guió per a totes les stats
          doc.setFont("helvetica","normal");doc.setFontSize(6.5);doc.setTextColor(...C.gray);
          doc.text("-",x+w/2,ry+rh-1.2,{align:"center"});
        } else {
          // Stats de mes passat/actual o TOTAL
          const valColor=val>0?row.color:C.gray;
          doc.setFont("helvetica",isTotal?"bold":"normal");
          doc.setFontSize(isTotal?7.5:7);
          doc.setTextColor(...valColor);
          doc.text(String(val),x+w/2,ry+rh-1.2,{align:"center"});
        }
      });
    });

    // Línia separadora entre jugadors (lleugera)
    const endY=currentY+playerH;
    doc.setDrawColor(...C.gray);doc.setLineWidth(0.1);
    doc.line(ML,endY,ML+contentW,endY);

    currentY+=blockH;
  });

  // ── Llegenda ──────────────────────────────────────────────────────────────
  const legY=Math.min(currentY+4,PH-18);
  doc.setFont("helvetica","bold");doc.setFontSize(6.5);doc.setTextColor(...C.dark);
  doc.text("LLEGENDA:",ML,legY);
  const legItems=[
    {color:C.green,     txt:"Assistencia — present a l'entrenament"},
    {color:[230,130,30],txt:"Lesio — baixa per lesio (no compta al %)"},
    {color:C.red,       txt:"No justificat — absent sense avis previ"},
    {color:C.gray,      txt:"Absent just. — falta justificada o no registrada"},
  ];
  let lx=ML+22;
  legItems.forEach(({color,txt})=>{
    doc.setFillColor(...color);
    doc.circle(lx-5,legY-1.5,1.8,"F");
    doc.setFont("helvetica","normal");doc.setFontSize(6);doc.setTextColor(...C.dark);
    doc.text(txt,lx,legY);
    lx+=66;
  });
  doc.setFont("helvetica","italic");doc.setFontSize(5.5);doc.setTextColor(...C.muted);
  doc.text("* El % no es mostra al PDF pero el calcul exclou els dies de lesio del denominador.",ML,legY+5);

  // ── Footer ────────────────────────────────────────────────────────────────
  doc.setFillColor(...C.dark);
  doc.rect(0,PH-11,PW,11,"F");
  doc.setFont("helvetica","normal");doc.setFontSize(6.5);doc.setTextColor(...C.muted);
  doc.text(`${titlePeriod}  ·  Generat el ${today.toLocaleDateString("ca",{day:"2-digit",month:"long",year:"numeric"})}  ·  Pag. ${pageNum}`,ML,PH-4);
  doc.setTextColor(...C.orange);
  doc.text("tololiver.com",PW-MR,PH-4,{align:"right"});

  doc.save(fname);
}
function Asistencia(){
  const{th}=useTheme();const{players,attDates,setAttDates,attInjured,setAttInjured,attNoShow,setAttNoShow}=useData();
  const today=new Date();
  const[monthIdx,setMonthIdx]=useState(()=>{
    const start=new Date(SEASON_START);
    return Math.max(0,(today.getFullYear()-start.getFullYear())*12+(today.getMonth()-start.getMonth()));
  });
  const startMonth=new Date(SEASON_START.getFullYear(),SEASON_START.getMonth(),1);
  const endMonth=new Date(SEASON_END.getFullYear(),SEASON_END.getMonth(),1);
  const totalMonths=Math.floor((endMonth-startMonth)/(30.44*24*3600*1000))+1;

  const curMonthDate=new Date(startMonth.getFullYear(),startMonth.getMonth()+monthIdx,1);
  const curMonthDates=ALL_TRAINING_DATES.filter(d=>{const[y,m]=d.split("-").map(Number);return y===curMonthDate.getFullYear()&&(m-1)===curMonthDate.getMonth();});

  // Cycle: ausente(gris) → presente(verde) → lesionado(naranja) → no-show(rojo) → ausente
  const toggle=(date,pid)=>{
    const pr =(attDates[date] ||[]).includes(pid);
    const inj=(attInjured[date]||[]).includes(pid);
    const ns =(attNoShow[date] ||[]).includes(pid);
    if(!pr&&!inj&&!ns){
      // ausente → presente
      setAttDates(prev=>{const c=prev[date]||[];return{...prev,[date]:[...c,pid]};});
    } else if(pr){
      // presente → lesionado
      setAttDates(prev=>{const c=prev[date]||[];return{...prev,[date]:c.filter(id=>id!==pid)};});
      setAttInjured(prev=>{const c=prev[date]||[];return{...prev,[date]:[...c,pid]};});
    } else if(inj){
      // lesionado → no-show (rojo)
      setAttInjured(prev=>{const c=prev[date]||[];return{...prev,[date]:c.filter(id=>id!==pid)};});
      setAttNoShow(prev=>{const c=prev[date]||[];return{...prev,[date]:[...c,pid]};});
    } else {
      // no-show → ausente (gris)
      setAttNoShow(prev=>{const c=prev[date]||[];return{...prev,[date]:c.filter(id=>id!==pid)};});
    }
  };
  // % excluye días de lesión del denominador; no-show cuenta como ausente
  const rate=pid=>{
    const withData=ALL_TRAINING_DATES.filter(d=>attDates[d]!==undefined||(attInjured[d]||[]).includes(pid)||(attNoShow[d]||[]).includes(pid));
    const eligible=withData.filter(d=>!(attInjured[d]||[]).includes(pid));
    return eligible.length?Math.round(eligible.filter(d=>(attDates[d]||[]).includes(pid)).length/eligible.length*100):0;
  };

  const monthName=curMonthDate.toLocaleDateString("es",{month:"long",year:"numeric"});
  const allPresent=pid=>curMonthDates.every(d=>(attDates[d]||[]).includes(pid));
  const toggleAll=pid=>{
    if(allPresent(pid)){
      setAttDates(prev=>{const n={...prev};curMonthDates.forEach(d=>{n[d]=(n[d]||[]).filter(id=>id!==pid);});return n;});
    } else {
      setAttDates(prev=>{const n={...prev};curMonthDates.forEach(d=>{if(!(n[d]||[]).includes(pid))n[d]=[...(n[d]||[]),pid];});return n;});
      setAttInjured(prev=>{const n={...prev};curMonthDates.forEach(d=>{n[d]=(n[d]||[]).filter(id=>id!==pid);});return n;});
      setAttNoShow(prev=>{const n={...prev};curMonthDates.forEach(d=>{n[d]=(n[d]||[]).filter(id=>id!==pid);});return n;});
    }
  };

  return <div>
    <SH title="Asistencia" sub="Control de presencia · Lun · Mar · Jue"/>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
      <button onClick={()=>setMonthIdx(m=>Math.max(0,m-1))} disabled={monthIdx===0} style={{width:34,height:34,borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub,opacity:monthIdx===0?.35:1}}><ChevronLeft size={16}/></button>
      <p style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,color:th.text,textTransform:"capitalize",flex:1,textAlign:"center"}}>{monthName}</p>
      <button onClick={()=>setMonthIdx(m=>Math.min(totalMonths-1,m+1))} disabled={monthIdx>=totalMonths-1} style={{width:34,height:34,borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub,opacity:monthIdx>=totalMonths-1?.35:1}}><ChevronRight size={16}/></button>
    </div>
    {curMonthDates.length===0?<div className="card" style={{padding:32,textAlign:"center"}}><p style={{color:th.muted}}>No hay días de entrenamiento en este mes</p></div>:
    <div className="card" style={{overflow:"auto"}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:600}}>
        <thead><tr style={{background:th.tableHead}}>
          <th style={{padding:"10px 14px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,fontWeight:700,textTransform:"uppercase",letterSpacing:1,position:"sticky",left:0,background:th.tableHead,minWidth:170,zIndex:1}}>Jugador</th>
          {curMonthDates.map(d=>{const dt=new Date(d+"T12:00:00");const dow=TRAIN_DAY_NAMES[dt.getDay()]||"?";return <th key={d} style={{padding:"10px 8px",textAlign:"center",minWidth:52}}>
            <span style={{display:"block",fontFamily:"DM Mono",fontSize:9,color:th.muted}}>{dow}</span>
            <span style={{display:"block",fontFamily:"DM Mono",fontSize:10,color:th.accent,fontWeight:600}}>{dt.getDate()}</span>
          </th>;})}
          <th style={{padding:"10px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,fontWeight:700,textTransform:"uppercase",letterSpacing:1,minWidth:80}}>Total</th>
        </tr></thead>
        <tbody>{[...players].filter(p=>p.active).sort((a,b)=>(+a.num||0)-(+b.num||0)).map(p=>{const r=rate(p.id);const rc=r>=80?"#10b981":r>=60?"#f59e0b":"#ef4444";return <tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`}}>
          <td style={{padding:"8px 14px",position:"sticky",left:0,background:th.card,zIndex:1}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{width:26,height:26,borderRadius:13,background:th.border2,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:12,color:th.sub,fontWeight:700,flexShrink:0}}>{p.num}</div>
              <span style={{fontSize:12,color:p.active?th.text:th.muted,cursor:"pointer"}} onClick={()=>toggleAll(p.id)} title="Clic para marcar/desmarcar todos">{p.name.split(" ")[0]} {p.name.split(" ")[1]||""}</span>
              {!p.active&&<Badge color="#ef4444" sm>Baja</Badge>}
            </div>
          </td>
          {curMonthDates.map(d=>{
            const pr=(attDates[d] ||[]).includes(p.id);
            const inj=(attInjured[d]||[]).includes(p.id);
            const ns=(attNoShow[d] ||[]).includes(p.id);
            const bg=pr?"#10b981":inj?"rgba(249,115,22,.2)":ns?"rgba(239,68,68,.15)":"transparent";
            const border=pr?"#10b981":inj?"#f97316":ns?"#ef4444":th.border2;
            const title=pr?"Presente — clic: lesionado":inj?"Lesionado — clic: no-show":ns?"No avisó — clic: quitar":"Ausente — clic: presente";
            return <td key={d} style={{padding:"8px 8px",textAlign:"center"}}>
              <div onClick={()=>toggle(d,p.id)} title={title} style={{width:26,height:26,borderRadius:6,cursor:"pointer",margin:"auto",display:"flex",alignItems:"center",justifyContent:"center",background:bg,border:`1px solid ${border}`,transition:"all .15s"}}>
                {pr?<Check size={12} color="#fff"/>:inj?<span style={{fontSize:13,lineHeight:1}}>🩹</span>:ns?<span style={{fontSize:13,lineHeight:1,color:"#ef4444",fontWeight:700}}>✕</span>:<span style={{fontSize:11,color:th.border2}}>–</span>}
              </div>
            </td>;
          })}
          <td style={{padding:"8px 10px",textAlign:"center"}}>
            <div style={{display:"flex",alignItems:"center",gap:5}}>
              <div style={{flex:1,height:4,background:th.border2,borderRadius:2,overflow:"hidden"}}><div style={{width:`${r}%`,height:"100%",background:rc,borderRadius:2}}/></div>
              <span style={{fontFamily:"DM Mono",fontSize:10,color:rc,minWidth:28,fontWeight:600}}>{r}%</span>
            </div>
          </td>
        </tr>;})}
        </tbody>
      </table>
    </div>}
    <div style={{display:"flex",gap:16,marginTop:8,flexWrap:"wrap",alignItems:"center"}}>
      <p style={{fontSize:11,color:th.muted}}>✓ verde = presente &nbsp;·&nbsp; 🩹 naranja = lesionado &nbsp;·&nbsp; ✕ <span style={{color:"#ef4444"}}>rojo = no avisó</span> &nbsp;·&nbsp; – = ausente</p>
      <p style={{fontSize:11,color:th.muted}}>El % excluye días de lesión · Clic en nombre: marcar/desmarcar todo el mes</p>
      <div style={{marginLeft:"auto",display:"flex",gap:8}}>
        <button onClick={()=>exportAttPDF("month",curMonthDate,players,ALL_TRAINING_DATES,attDates,attInjured,attNoShow)} style={{display:"flex",alignItems:"center",gap:6,padding:"6px 12px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,fontSize:11,cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:600,letterSpacing:.5}}>
          <span>📄</span> PDF Mes
        </button>
        <button onClick={()=>exportAttPDF("season",null,players,ALL_TRAINING_DATES,attDates,attInjured,attNoShow)} style={{display:"flex",alignItems:"center",gap:6,padding:"6px 12px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,fontSize:11,cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:600,letterSpacing:.5}}>
          <span>📄</span> PDF Temporada
        </button>
      </div>
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   8. QUINTETO — 5 configuraciones + IA
══════════════════════════════════════════════════════════ */
function Quinteto(){
  const{th}=useTheme();const{players,quintets,setQuintets,apiKey}=useData();
  const{teamId,teamsConfig}=useAppContext();
  const teamCfg=teamsConfig[teamId]||{reglamento:"FBB"};
  const isMini=teamCfg.reglamento==="FBIB_MINI";
  const PERIODOS=isMini?6:4;
  const PERIODO_LABEL=isMini?"Período":"Cuarto";

  // Mini participation state: {pid: [true/false x 6]} true=jugó, false=descansó, null=pendiente
  const[partLog,setPartLog]=useState({});
  const[partPeriodo,setPartPeriodo]=useState(1); // periodo actual que se está planificando

  const setPartida=(pid,per,jugado)=>{
    setPartLog(prev=>({...prev,[pid]:{...(prev[pid]||{}),[per]:jugado}}));
  };

  const getPartStatus=(pid)=>{
    const log=partLog[pid]||{};
    const jugados=Object.values(log).filter(v=>v===true).length;
    const descansados=Object.values(log).filter(v=>v===false).length;
    return{jugados,descansados,log};
  };

  // Para un periodo P (1-5), puede jugar este jugador?
  const puedeJugar=(pid,periodo)=>{
    if(periodo===6||periodo>5)return true; // periodo 6 libre
    const{jugados,descansados,log}=getPartStatus(pid);
    if(log[periodo]!==undefined)return log[periodo]; // ya asignado
    // No puede jugar si ya lleva 4 períodos jugados (máx: 6-2=4)
    if(jugados>=4)return false;
    // No puede descansar si ya lleva 4 periodos descansados
    // Debe garantizar 2 mínimos de cada: si quedan (5-periodo+1) periodos y aun no llegó al mínimo...
    return true;
  };

  const getAlerta=(pid)=>{
    if(!isMini||partPeriodo>5)return null;
    const{jugados,descansados}=getPartStatus(pid);
    const restantes=5-partPeriodo+1;
    if(jugados+restantes<2)return "⚠️ No podrá cumplir mínimo de juego";
    if(descansados+restantes<2)return "⚠️ No podrá cumplir mínimo de descanso";
    return null;
  };
  const[activeQ,setActiveQ]=useState(0);
  const[aiLoading,setAiLoading]=useState(false);
  const[aiResult,setAiResult]=useState(null);
  const[selected,setSelected]=useState(null);
  const[editName,setEditName]=useState(false);
  const[nameVal,setNameVal]=useState("");

  const q=quintets[activeQ]||DEFAULT_QUINTETS[0];
  const lineup=q.lineup||{};

  const setLineup=newLineup=>{
    setQuintets(prev=>prev.map((qt,i)=>i===activeQ?{...qt,lineup:newLineup}:qt));
  };
  const onSpot=id=>setSelected(s=>s===id?null:id);
  const assign=player=>{
    if(!selected)return;
    const n={...lineup};
    Object.keys(n).forEach(k=>{if(n[k]?.id===player.id)delete n[k];});
    n[selected]=player;
    setLineup(n);setSelected(null);
  };
  const si=CS.find(s=>s.id===selected);

  const saveQuintetName=()=>{
    setQuintets(prev=>prev.map((qt,i)=>i===activeQ?{...qt,name:nameVal}:qt));
    setEditName(false);
  };

  const generateAIQuintets=async()=>{
    if(!apiKey){setAiResult({error:"Introduce tu API Key de Anthropic en ⚙️ Ajustes (sidebar inferior)."});return;}
    setAiLoading(true);setAiResult(null);
    const activePl=players.filter(p=>p.active&&!p.lesionado&&(p.equipo||"A")!=="B"&&(p.pj||0)>0);
    if(activePl.length<5){setAiResult({error:"Necesitas al menos 5 jugadores con PJ > 0 para generar quintetos."});setAiLoading(false);return;}
    const statsStr=activePl.map(p=>{const c=calcStats(p);return `${p.name} (${p.pos}): PJ ${p.pj}, PTS/P ${c.pts_p}, Min/P ${c.min_p}', TL% ${c.tl_pct}%, T2% ${c.t2_pct}%, T3% ${c.t3_pct}%, FC/P ${c.fc_p}`;}).join("\n");
    try{
      const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:900,messages:[{role:"user",content:`Eres analista de baloncesto. Jugadores del equipo:\n\n${statsStr}\n\nSugiere 2 quintetos basándote SOLO en estos datos:\n1. OFENSIVO: mayores PTS/P, T2%, T3%, Min/P\n2. DEFENSIVO: equilibrio posicional, FC/P bajo, al menos 1 pívot\n\nResponde SOLO JSON sin texto extra:\n{"ofensivo":["nombre 1","nombre 2","nombre 3","nombre 4","nombre 5"],"defensivo":["nombre 1","nombre 2","nombre 3","nombre 4","nombre 5"],"razon_ofensivo":"15 palabras max","razon_defensivo":"15 palabras max"}`}]});
      const txt=data.content?.find(b=>b.type==="text")?.text||"{}";
      setAiResult(JSON.parse(txt.replace(/```json|```/g,"").trim()));
    }catch(e){console.error(e);setAiResult({error:`Error: ${e.message}. Verifica tu API Key.`});}
    setAiLoading(false);
  };

  return <div>
    <SH title="Quinteto" sub={isMini?"Mini FBIB · 6 períodos · Control de participación obligatoria":"Hasta 5 configuraciones · Sugerencias por IA"}/>

    {/* Mini participation tracker */}
    {isMini&&<div className="card" style={{padding:16,marginBottom:14}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
        <div>
          <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5}}>Control de Participación — Mini FBIB</p>
          <p style={{fontSize:10,color:th.muted}}>P1-P5: cada jugador mínimo 2 períodos jugando y 2 descansando · P6 libre</p>
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          <span style={{fontSize:11,color:th.muted,fontFamily:"Barlow Condensed"}}>Planificando:</span>
          {[1,2,3,4,5,6].map(p=>(
            <button key={p} onClick={()=>setPartPeriodo(p)}
              style={{width:28,height:28,borderRadius:6,border:"none",cursor:"pointer",fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,
                background:partPeriodo===p?"#f97316":th.card2,color:partPeriodo===p?"#fff":th.muted}}>
              {p}
            </button>
          ))}
          <button onClick={()=>setPartLog({})} style={{padding:"4px 8px",borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:10,color:th.muted,fontFamily:"Barlow Condensed"}}>Reset</button>
        </div>
      </div>

      <div style={{overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",minWidth:500}}>
          <thead>
            <tr style={{background:th.tableHead}}>
              <th style={{padding:"8px 12px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,fontWeight:700,textTransform:"uppercase"}}>Jugador</th>
              {[1,2,3,4,5,6].map(p=>(
                <th key={p} style={{padding:"8px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,
                  color:p===partPeriodo?"#f97316":p===6?"#10b981":th.muted,fontWeight:700}}>
                  P{p}{p===6?" (libre)":""}
                </th>
              ))}
              <th style={{padding:"8px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,fontWeight:700}}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {players.filter(p=>p.active).map((p,i)=>{
              const{jugados,descansados,log}=getPartStatus(p.id);
              const alerta=getAlerta(p.id);
              const cumpleMin=jugados>=2&&descansados>=2;
              const statusColor=alerta?"#f59e0b":jugados+descansados===5?cumpleMin?"#10b981":"#ef4444":th.muted;
              return <tr key={p.id} style={{borderTop:`1px solid ${th.border}`,background:alerta?"rgba(245,158,11,.04)":"transparent"}}>
                <td style={{padding:"8px 12px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <div style={{width:24,height:24,borderRadius:12,background:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>{p.num}</div>
                    <span style={{fontSize:12,color:th.text,fontFamily:"Barlow Condensed",fontWeight:600}}>{p.name.split(" ")[0]}</span>
                  </div>
                </td>
                {[1,2,3,4,5,6].map(per=>{
                  const val=log[per];
                  const esCurrent=per===partPeriodo;
                  return <td key={per} style={{padding:"6px 6px",textAlign:"center"}}>
                    {per<=5
                      ?<div style={{display:"flex",gap:3,justifyContent:"center"}}>
                        <button onClick={()=>setPartida(p.id,per,true)}
                          title="Juega" style={{width:22,height:22,borderRadius:4,border:"none",cursor:"pointer",fontSize:11,
                            background:val===true?"#10b981":(esCurrent?"rgba(16,185,129,.15)":th.card2),
                            color:val===true?"#fff":"#10b981",fontWeight:700,opacity:esCurrent||val!==undefined?1:.5}}>▶</button>
                        <button onClick={()=>setPartida(p.id,per,false)}
                          title="Descansa" style={{width:22,height:22,borderRadius:4,border:"none",cursor:"pointer",fontSize:11,
                            background:val===false?"#f97316":(esCurrent?"rgba(249,115,22,.15)":th.card2),
                            color:val===false?"#fff":"#f97316",fontWeight:700,opacity:esCurrent||val!==undefined?1:.5}}>■</button>
                      </div>
                      :<span style={{fontSize:13,color:"#10b981"}}>★</span>}
                  </td>;
                })}
                <td style={{padding:"8px 6px",textAlign:"center"}}>
                  <div style={{fontSize:10,color:statusColor,fontFamily:"Barlow Condensed",fontWeight:700}}>
                    {alerta?alerta:`▶${jugados} ■${descansados}`}
                  </div>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <div style={{marginTop:10,display:"flex",gap:16,flexWrap:"wrap"}}>
        {[["▶ Juega","#10b981"],["■ Descansa","#f97316"],["★ Período 6 libre","#f59e0b"],["⚠️ Alerta participación","#ef4444"]].map(([l,c])=>(
          <span key={l} style={{fontSize:10,color:c}}>{l}</span>
        ))}
      </div>
    </div>}
    {/* Quintet tabs */}
    <div style={{display:"flex",gap:6,marginBottom:16,flexWrap:"wrap"}}>
      {quintets.map((qt,i)=><button key={qt.id} onClick={()=>setActiveQ(i)} style={{padding:"7px 16px",borderRadius:8,border:`1px solid ${activeQ===i?"#f97316":th.border2}`,background:activeQ===i?"rgba(249,115,22,.1)":th.card2,cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:13,fontWeight:activeQ===i?700:500,color:activeQ===i?"#f97316":th.sub,transition:"all .15s"}}>{qt.name}</button>)}
      <Btn onClick={generateAIQuintets} disabled={aiLoading} variant="ghost" sm icon={aiLoading?<Loader size={12} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={12}/>}>
        {aiLoading?"Generando…":"Sugerencia IA"}
      </Btn>
    </div>

    {/* AI Result */}
    {aiResult&&<div className="card" style={{padding:18,marginBottom:16,borderColor:"rgba(139,92,246,.3)"}}>
      {aiResult.error?<p style={{color:"#ef4444",fontSize:13}}>{aiResult.error}</p>:<>
        <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:"#8b5cf6",textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Sugerencias IA</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          {[{key:"ofensivo",label:"⚡ Ofensivo",color:"#f97316",razon:"razon_ofensivo"},{key:"defensivo",label:"🛡 Defensivo",color:"#3b82f6",razon:"razon_defensivo"}].map(({key,label,color,razon})=><div key={key} style={{background:color+"0d",border:`1px solid ${color}30`,borderRadius:10,padding:14}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color,marginBottom:8}}>{label}</p>
            {(aiResult[key]||[]).map((n,i)=><p key={i} style={{fontSize:12,color:th.text,marginBottom:4}}>• {n}</p>)}
            {aiResult[razon]&&<p style={{fontSize:11,color:th.muted,marginTop:8,fontStyle:"italic"}}>{aiResult[razon]}</p>}
          </div>)}
        </div>
      </>}
      <button onClick={()=>setAiResult(null)} style={{marginTop:10,background:"transparent",border:"none",color:th.muted,cursor:"pointer",fontSize:11}}>Cerrar</button>
    </div>}

    {/* Court + roster */}
    <div style={{display:"grid",gridTemplateColumns:"1fr 270px",gap:20}}>
      <div className="card" style={{padding:22,display:"flex",flexDirection:"column",alignItems:"center"}}>
        {/* Quintet name edit */}
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
          {editName?<>
            <input value={nameVal} onChange={e=>setNameVal(e.target.value)} style={{width:160,fontSize:13}}/>
            <Btn onClick={saveQuintetName} sm>Guardar</Btn>
            <Btn onClick={()=>setEditName(false)} variant="ghost" sm>✗</Btn>
          </>:<>
            <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text}}>{q.name}</p>
            <button onClick={()=>{setNameVal(q.name);setEditName(true);}} style={{background:"transparent",border:"none",cursor:"pointer",color:th.muted}}><Edit2 size={13}/></button>
          </>}
        </div>
        <div style={{marginBottom:12,padding:"8px 16px",borderRadius:8,background:selected?"rgba(249,115,22,.1)":th.card2,border:`1px solid ${selected?"#f97316":th.border}`,transition:"all .2s",width:"100%",textAlign:"center"}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:13,color:selected?"#f97316":th.muted,fontWeight:700}}>{selected?`▶ Asigna jugador: ${si?.name}`:"Toca una posición en la cancha"}</p>
        </div>
        <svg viewBox="0 0 400 365" style={{width:"100%",display:"block"}}>
          <defs><linearGradient id="wg2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#c8841a"/><stop offset="100%" stopColor="#b06610"/></linearGradient></defs>
          <rect width="400" height="365" rx="6" fill="url(#wg2)"/><rect x="6" y="6" width="388" height="353" rx="4" fill="none" stroke="rgba(255,255,255,.8)" strokeWidth="2.2"/><rect x="136" y="196" width="128" height="155" fill="rgba(0,0,0,.12)" stroke="rgba(255,255,255,.8)" strokeWidth="2"/><path d="M 145 196 A 55 22 0 0 0 255 196" fill="none" stroke="rgba(255,255,255,.8)" strokeWidth="2"/><rect x="178" y="346" width="44" height="6" rx="1" fill="rgba(255,255,255,.92)"/><ellipse cx="200" cy="344" rx="13" ry="6" fill="none" stroke="#ff6b00" strokeWidth="3"/><path d="M 22 238 C 22 95 378 95 378 238" fill="none" stroke="rgba(255,255,255,.8)" strokeWidth="2"/><line x1="22" y1="353" x2="22" y2="238" stroke="rgba(255,255,255,.8)" strokeWidth="2"/><line x1="378" y1="353" x2="378" y2="238" stroke="rgba(255,255,255,.8)" strokeWidth="2"/>
          {CS.map(sp=>{const pl=lineup[sp.id];const is=selected===sp.id;return <g key={sp.id} onClick={()=>onSpot(sp.id)} style={{cursor:"pointer"}}><circle cx={sp.x} cy={sp.y} r="23" fill={pl?"#f97316":is?"rgba(249,115,22,.4)":"rgba(8,8,18,.65)"} stroke={pl||is?"#f97316":"rgba(255,255,255,.5)"} strokeWidth={is?2.5:1.8}/>{pl?<><text x={sp.x} y={sp.y-3} textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="14" fontWeight="bold" fontFamily="'Barlow Condensed',sans-serif">{pl.num}</text><text x={sp.x} y={sp.y+12} textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,.85)" fontSize="8.5" fontFamily="sans-serif">{pl.name.split(" ")[0].slice(0,9)}</text></>:<text x={sp.x} y={sp.y} textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,.55)" fontSize="13" fontWeight="bold" fontFamily="'Barlow Condensed',sans-serif">{sp.abbr}</text>}</g>;})}
        </svg>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        <div className="card" style={{padding:16}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Quinteto Actual</p>
          {CS.map(sp=>{const pl=lineup[sp.id];return <div key={sp.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${th.border}`}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}><Badge color={selected===sp.id?"#f97316":"#64748b"} sm>{sp.abbr}</Badge><span style={{fontSize:12,color:pl?th.text:th.muted}}>{pl?pl.name:"—"}</span></div>
            {pl&&<X size={12} color="#ef4444" style={{cursor:"pointer"}} onClick={()=>{const n={...lineup};delete n[sp.id];setLineup(n);}}/>}
          </div>;})}
          {Object.keys(lineup).length>0&&<button onClick={()=>setLineup({})} style={{marginTop:8,width:"100%",padding:"5px",borderRadius:6,border:`1px solid ${th.border2}`,background:"transparent",color:"#ef4444",cursor:"pointer",fontSize:11,fontFamily:"Barlow Condensed"}}>Limpiar quinteto</button>}
        </div>
        <div className="card" style={{padding:16,flex:1}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>Plantilla disponible</p>
          <div style={{display:"flex",flexDirection:"column",gap:4,maxHeight:280,overflowY:"auto"}}>
            {players.filter(p=>p.active).map(p=>{
              const a2=Object.values(lineup).some(l=>l?.id===p.id);
              const isLes=p.lesionado;
              const equipoColor={A:"#f97316",B:"#3b82f6",Convocado:"#8b5cf6"}[p.equipo||"A"];
              return <div key={p.id} onClick={()=>!a2&&!isLes&&selected&&assign(p)} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 10px",borderRadius:8,background:a2?"rgba(16,185,129,.07)":isLes?"rgba(245,158,11,.05)":th.card2,border:`1px solid ${a2?"rgba(16,185,129,.3)":isLes?"rgba(245,158,11,.3)":th.border}`,cursor:selected&&!a2&&!isLes?"pointer":"default",opacity:a2||isLes?.5:1,transition:"all .15s"}}>
                <div style={{width:24,height:24,borderRadius:12,background:isLes?"#f59e0b":th.border2,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:12,color:"#fff",fontWeight:700,flexShrink:0}}>{p.num}</div>
                <div style={{flex:1}}>
                  <p style={{fontSize:12,color:isLes?th.muted:th.text}}>{p.name}</p>
                  <p style={{fontSize:10,color:th.muted}}>{p.pos} · <span style={{color:equipoColor,fontWeight:700}}>{p.equipo||"A"}</span>{isLes&&<span style={{color:"#f59e0b"}}> · Lesión</span>}</p>
                </div>
                {a2&&<Check size={12} color="#10b981"/>}
              </div>;
            })}
          </div>
        </div>
      </div>
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   9. PLAYBOOK — con añadir jugadas + imágenes
══════════════════════════════════════════════════════════ */
/* ─ helper: llamada a Claude API con api key ─ */
async function callClaude(apiKey, body){
  const res=await fetch("https://api.anthropic.com/v1/messages",{
    method:"POST",
    headers:{"Content-Type":"application/json","x-api-key":apiKey,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify(body)
  });
  if(!res.ok){
    let detail="";
    try{const j=await res.json();detail=j?.error?.message||"";}catch{}
    if(res.status===429) throw new Error("Límite de requests (429). Espera 30s.");
    if(res.status===401) throw new Error("API Key incorrecta (401). Revisa en Ajustes.");
    if(res.status===403) throw new Error("Sin permisos (403). Verifica tu plan.");
    throw new Error(`API error ${res.status}${detail?" — "+detail.slice(0,80):""}` );
  }
  return res.json();
}

/* ── 9. PLAYBOOK ── */
function PlaybookEditForm({play,onSave,onCancel}){
  const{th}=useTheme();
  const cats=["Ataque","Defensa","Especial"];
  const[f,setF]=useState({name:play?.name||"",cat:play?.cat||"Ataque",desc:play?.desc||"",tags:(play?.tags||[]).join(", "),images:play?.images||[]});
  const save=()=>{if(!f.name)return;const tags=f.tags.split(",").map(t=>t.trim()).filter(Boolean);onSave({...(play||{}),id:play?.id||Date.now(),...f,tags});};
  return <div className="card" style={{padding:20,marginBottom:14,borderColor:"#f9731640"}}>
    <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>{play?"Editar Jugada":"Nueva Jugada"}</p>
    <div style={{display:"grid",gridTemplateColumns:"1fr 150px",gap:12,marginBottom:12}}>
      <div><Lbl>Nombre</Lbl><input value={f.name} onChange={e=>setF(x=>({...x,name:e.target.value}))} placeholder="Nombre de la jugada"/></div>
      <div><Lbl>Categoría</Lbl><select value={f.cat} onChange={e=>setF(x=>({...x,cat:e.target.value}))}>{cats.map(c=><option key={c}>{c}</option>)}</select></div>
    </div>
    <div style={{marginBottom:12}}><Lbl>Descripción</Lbl><textarea rows={3} value={f.desc} onChange={e=>setF(x=>({...x,desc:e.target.value}))} placeholder="Explica cómo funciona la jugada…"/></div>
    <div style={{marginBottom:12}}><Lbl>Etiquetas (separadas por comas)</Lbl><input value={f.tags} onChange={e=>setF(x=>({...x,tags:e.target.value}))} placeholder="Pick & Roll, Bloqueo, Corte…"/></div>
    <div style={{marginBottom:16}}><Lbl>Imágenes (hasta 4)</Lbl><ImageUploader images={f.images} setImages={imgs=>setF(x=>({...x,images:imgs}))}/></div>
    <div style={{display:"flex",gap:8}}><Btn onClick={save}>Guardar</Btn><Btn onClick={onCancel} variant="ghost">Cancelar</Btn></div>
  </div>;
}

function Playbook(){
  const{th}=useTheme();const{plays,setPlays,apiKey}=useData();
  const[filter,setFilter]=useState("Todos");
  const[showAdd,setShowAdd]=useState(false);
  const[editPlay,setEditPlay]=useState(null);
  const[viewImg,setViewImg]=useState(null);
  const[pdfLoading,setPdfLoading]=useState(false);const[pdfMsg,setPdfMsg]=useState(null);
  const cats=["Todos","Ataque","Defensa","Especial"];
  const filtered=filter==="Todos"?plays:plays.filter(p=>p.cat===filter);
  const fr=useRef();

  const savePlay=p=>{
    if(!editPlay){setPlays(prev=>[...prev,{...p,id:Date.now()}]);}
    else{setPlays(prev=>prev.map(x=>x.id===editPlay.id?{...x,...p}:x));}
    setEditPlay(null);setShowAdd(false);
  };
  const delPlay=id=>setPlays(prev=>prev.filter(p=>p.id!==id));

  const[pdfProgress,setPdfProgress]=useState(""); // progress text for multi-pass

  const handlePDF=async e=>{
    const file=e.target.files[0];if(!file)return;
    if(!apiKey){setPdfMsg("❌ Introduce primero tu API Key de Anthropic en Ajustes (⚙️ en el sidebar).");e.target.value="";return;}
    setPdfLoading(true);setPdfMsg("Preparando análisis por bloques…");setPdfProgress("");

    try{
      const base64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=ev=>res(ev.target.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(file);});

      // Multi-pass: ask for plays in batches by index range
      // Pass 1: jugadas 1-25, Pass 2: 26-50, Pass 3: 51+
      const passes=[
        {label:"Bloque 1/3 (jugadas 1-25)…",   from:1,  to:25},
        {label:"Bloque 2/3 (jugadas 26-50)…",  from:26, to:50},
        {label:"Bloque 3/3 (jugadas 51+)…",    from:51, to:999},
      ];

      const makePrompt=(from,to)=>
        "Analiza este playbook de baloncesto. "
        +"Extrae las jugadas numeradas "+from+" a "+to+" del documento (o las que existan en ese rango). "
        +"Para cada jugada incluye nombre, categoría, descripción completa, variantes y puntos clave. "
        +"Si en el documento no hay numeración explícita, trátalas en orden de aparición. "
        +"Si el rango pedido supera las jugadas existentes, extrae las que queden. "
        +"Devuelve ÚNICAMENTE JSON en una sola línea sin markdown:\n"
        +'{"jugadas":[{"nombre":"nombre","categoria":"Ataque|Defensa|Especial","descripcion":"descripción completa","etiquetas":["tag1"]}]}\n'
        +"Si no hay jugadas en ese rango devuelve: {\"jugadas\":[]}";

      let todas=[];
      for(const pass of passes){
        setPdfProgress(pass.label);
        try{
          const data=await callClaude(apiKey,{
            model:"claude-sonnet-4-6",max_tokens:5000,
            messages:[{role:"user",content:[
              {type:"document",source:{type:"base64",media_type:"application/pdf",data:base64}},
              {type:"text",text:makePrompt(pass.from,pass.to)}
            ]}]
          });
          const txt=data.content?.find(b=>b.type==="text")?.text||"{}";
          const jStart=txt.indexOf("{");const jEnd=txt.lastIndexOf("}");
          if(jStart<0||jEnd<0)continue;
          const parsed=JSON.parse(txt.slice(jStart,jEnd+1).replace(/[\r\n]+/g," "));
          const batch=(parsed.jugadas||[]).filter(j=>j.nombre||j.name);
          todas=[...todas,...batch];
          setPdfProgress(pass.label.replace("…","")+" → "+batch.length+" jugadas encontradas");
          // Small delay between passes
          await new Promise(r=>setTimeout(r,800));
        }catch(passErr){
          console.warn("Pass error:",passErr.message);
          // Continue with next pass even if one fails
        }
      }

      // Deduplicate by name (in case passes overlap)
      const seen=new Set();
      const deduped=todas.filter(j=>{
        const key=(j.nombre||j.name||"").toLowerCase().trim();
        if(!key||seen.has(key))return false;
        seen.add(key);return true;
      });

      if(deduped.length===0){
        setPdfMsg("⚠️ No se encontraron jugadas. El PDF puede estar escaneado sin texto seleccionable.");
        setPdfLoading(false);setPdfProgress("");e.target.value="";return;
      }

      const nuevas=deduped.map((j,i)=>({
        id:Date.now()+i,
        name:j.nombre||j.name||`Jugada ${i+1}`,
        cat:j.categoria||j.cat||"Ataque",
        desc:j.descripcion||j.desc||"",
        tags:(j.etiquetas||j.tags||[]).slice(0,6),
        images:[]
      }));
      setPlays(prev=>[...prev,...nuevas]);
      setPdfMsg(`✅ ${nuevas.length} jugada${nuevas.length!==1?"s":""} importada${nuevas.length!==1?"s":""} en 3 pasadas.`);
    }catch(err){
      console.error(err);
      setPdfMsg(`❌ Error: ${err.message?.slice(0,60)||"Inténtalo de nuevo"}.`);
    }
    setPdfLoading(false);setPdfProgress("");e.target.value="";
    setTimeout(()=>setPdfMsg(null),10000);
  };

  return <div>
    <SH title="Playbook" sub="Jugadas y sistemas · Todas editables" right={<div style={{display:"flex",gap:8}}>
      <input ref={fr} type="file" accept=".pdf" style={{display:"none"}} onChange={handlePDF}/>
      <Btn onClick={()=>exportPlaybookPDF(plays,filter)} variant="ghost" icon={<Printer size={14}/>} sm>PDF</Btn>
      <Btn onClick={()=>fr.current?.click()} variant="ghost" icon={pdfLoading?<Loader size={14} style={{animation:"spin 1s linear infinite"}}/>:<FileText size={14}/>} disabled={pdfLoading}>
        {pdfLoading?"Analizando…":"Importar PDF"}
      </Btn>
      <Btn onClick={()=>{setShowAdd(true);setEditPlay("new");}} icon={<Plus size={14}/>}>Nueva Jugada</Btn>
    </div>}/>
    {(pdfMsg||pdfProgress)&&<div style={{background:pdfMsg?.startsWith("✅")?"rgba(16,185,129,.07)":pdfMsg?.startsWith("⚠️")?"rgba(245,158,11,.07)":"rgba(239,68,68,.07)",border:`1px solid ${pdfMsg?.startsWith("✅")?"rgba(16,185,129,.3)":pdfMsg?.startsWith("⚠️")?"rgba(245,158,11,.3)":"rgba(239,68,68,.3)"}`,borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:13,color:th.text}}>
      {pdfProgress&&!pdfMsg&&<div style={{display:"flex",alignItems:"center",gap:8,color:th.sub}}><Loader size={13} style={{animation:"spin 1s linear infinite",flexShrink:0}}/>{pdfProgress}</div>}
      {pdfMsg&&pdfMsg}
    </div>}
    {(showAdd)&&<PlaybookEditForm play={null} onSave={savePlay} onCancel={()=>setShowAdd(false)}/>}
    <div style={{display:"flex",gap:8,marginBottom:20}}>
      {cats.map(c=><button key={c} onClick={()=>setFilter(c)} style={{padding:"6px 18px",borderRadius:8,border:"none",cursor:"pointer",fontWeight:700,fontSize:13,fontFamily:"Barlow Condensed",background:filter===c?(PC[c]||"#f97316"):th.card2,color:filter===c?"#fff":th.sub,transition:"all .15s"}}>{c}</button>)}
    </div>
    {viewImg&&<div onClick={()=>setViewImg(null)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.85)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><img src={viewImg} alt="" style={{maxWidth:"90vw",maxHeight:"90vh",borderRadius:8,objectFit:"contain"}}/></div>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
      {filtered.map(play=>{
        const c=PC[play.cat]||"#f97316";
        if(editPlay&&editPlay.id===play.id)return <div key={play.id} style={{gridColumn:"1/-1"}}><PlaybookEditForm play={editPlay} onSave={savePlay} onCancel={()=>setEditPlay(null)}/></div>;
        return <div key={play.id} className="card" style={{padding:20,borderTop:`3px solid ${c}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
            <h3 style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,color:th.text,flex:1,marginRight:8}}>{play.name}</h3>
            <div style={{display:"flex",gap:6,alignItems:"center",flexShrink:0}}>
              <Badge color={c}>{play.cat}</Badge>
              <button onClick={()=>{setEditPlay(play);setShowAdd(false);}} title="Editar" style={{width:26,height:26,borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><Edit2 size={11}/></button>
              <button onClick={()=>delPlay(play.id)} title="Eliminar" style={{width:26,height:26,borderRadius:6,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#ef4444"}}><Trash2 size={11}/></button>
            </div>
          </div>
          <p style={{fontSize:12,color:th.sub,lineHeight:1.65,marginBottom:12}}>{play.desc}</p>
          {(play.images||[]).length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>{play.images.map((img,i)=><img key={i} src={img} alt="" onClick={()=>setViewImg(img)} style={{width:60,height:60,objectFit:"cover",borderRadius:6,cursor:"pointer",border:`1px solid ${th.border}`}}/>)}</div>}
          <div style={{display:"flex",flexWrap:"wrap",gap:5}}>{(play.tags||[]).map(t=><span key={t} style={{fontSize:10,color:th.muted,background:th.card2,padding:"2px 8px",borderRadius:4,border:`1px solid ${th.border}`}}>{t}</span>)}</div>
        </div>;
      })}
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   10. EJERCICIOS — con añadir ejercicios + imágenes
══════════════════════════════════════════════════════════ */
/* EjercicioEditForm is defined inside the Ejercicios section below */

/* ── Biblioteca de ejercicios (tablas: ejercicios, tipologias, ejercicio_media) ── */
const BIB_ESTADO_COLOR={borrador:"#f59e0b",aprobado:"#10b981",descartado:"#64748b"};
function Ejercicios(){
  const{th}=useTheme();const{biblio,reloadBiblio}=useData();
  const list=biblio?.list||[];const tipologias=biblio?.tipologias||[];
  const[fEstado,setFEstado]=useState("activos");
  const[fTipo,setFTipo]=useState("Todos");
  const[fCat,setFCat]=useState("Todas");
  const[q,setQ]=useState("");
  const[editEx,setEditEx]=useState(null);const[showAdd,setShowAdd]=useState(false);
  const[viewImg,setViewImg]=useState(null);const[busy,setBusy]=useState(false);const[msg,setMsg]=useState("");
  const[openDesc,setOpenDesc]=useState({});const[showImport,setShowImport]=useState(false);const[orden,setOrden]=useState("nombre");

  if(!biblio?.loaded)return <div><SH title="Ejercicios" sub="Biblioteca"/><p style={{color:th.muted,fontSize:13}}>Cargando biblioteca…</p></div>;
  if(biblio.error)return <div><SH title="Ejercicios" sub="Biblioteca"/>
    <div className="card" style={{padding:20}}>
      <p style={{color:"#ef4444",fontSize:13,marginBottom:10}}>No se ha podido cargar la biblioteca: {String(biblio.error.message||biblio.error)}</p>
      <Btn sm variant="ghost" onClick={reloadBiblio} icon={<RotateCcw size={12}/>}>Reintentar</Btn>
    </div></div>;

  const count=st=>list.filter(e=>e.estado===st).length;
  const filtered=list.filter(e=>
    (fEstado==="activos"?e.estado!=="descartado":e.estado===fEstado)
    &&(fTipo==="Todos"||(fTipo==="__sin"?e.tipos.length===0:e.tipos.includes(fTipo)))
    &&(fCat==="Todas"||(fCat==="__sin"?e.categorias.length===0:e.categorias.includes(fCat)))
    &&(!q||(e.name+" "+e.desc).toLowerCase().includes(q.toLowerCase())))
    .sort((a,b)=>orden==="valoracion"?((b.row.valoracion??-1)-(a.row.valoracion??-1))||((b.row.n_valoraciones||0)-(a.row.n_valoraciones||0)):orden==="uso"?String(b.row.ultimo_uso||"").localeCompare(String(a.row.ultimo_uso||"")):a.name.localeCompare(b.name));

  const run=async(fn,ok)=>{
    setBusy(true);setMsg("");
    try{await fn();await reloadBiblio();if(ok)setMsg(ok);}
    catch(err){console.error(err);setMsg("❌ "+(err?.message||"Error al guardar"));}
    finally{setBusy(false);}
  };
  const setEstado=(ex,estado)=>run(async()=>{const{error}=await sb.from("ejercicios").update({estado}).eq("id",ex.id);if(error)throw error;});
  const saveEx=p=>run(async()=>{await bibSave(p.id,p.fields,p.mediaItems,p.removedMedia);setEditEx(null);setShowAdd(false);},"✓ Guardado");

  const selStyle={width:"auto",minWidth:150};
  return <div>
    <SH title="Ejercicios" sub={`Biblioteca común a todos los equipos · ${count("aprobado")} aprobados · ${count("borrador")} borradores`}
      right={<div style={{display:"flex",gap:8}}>
        <Btn onClick={()=>setShowImport(v=>!v)} variant="ghost" icon={<Upload size={14}/>} sm>Importar</Btn>
        <Btn onClick={()=>exportEjerciciosPDF(filtered,"Todos")} variant="ghost" icon={<Printer size={14}/>} sm>PDF</Btn>
        <Btn onClick={()=>{setShowAdd(true);setEditEx(null);}} icon={<Plus size={14}/>}>Nuevo Ejercicio</Btn>
      </div>}/>
    {msg&&<p style={{fontSize:12,marginBottom:12,color:msg.startsWith("❌")?"#ef4444":"#10b981"}}>{msg}</p>}
    {showImport&&<ImportadorEjercicios onClose={()=>setShowImport(false)}/>}
    {showAdd&&<EjercicioEditForm ex={null} tipologias={tipologias} busy={busy} onSave={saveEx} onCancel={()=>setShowAdd(false)}/>}

    <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap",alignItems:"center"}}>
      <select value={fEstado} onChange={e=>setFEstado(e.target.value)} style={selStyle}>
        <option value="activos">Borradores + aprobados</option>
        <option value="borrador">Solo borradores ({count("borrador")})</option>
        <option value="aprobado">Solo aprobados ({count("aprobado")})</option>
        <option value="descartado">Descartados ({count("descartado")})</option>
      </select>
      <select value={fTipo} onChange={e=>setFTipo(e.target.value)} style={selStyle}>
        <option value="Todos">Todas las tipologías</option>
        {tipologias.map(t=><option key={t.id} value={t.nombre}>{t.nombre}</option>)}
        <option value="__sin">Sin clasificar</option>
      </select>
      <select value={fCat} onChange={e=>setFCat(e.target.value)} style={selStyle}>
        <option value="Todas">Todas las categorías</option>
        {BIB_CATS.map(c=><option key={c} value={c}>{c}</option>)}
        <option value="__sin">Sin categoría</option>
      </select>
      <select value={orden} onChange={e=>setOrden(e.target.value)} style={{width:"auto",minWidth:150}}>
        <option value="nombre">Orden: nombre</option><option value="valoracion">Orden: mejor valorados</option><option value="uso">Orden: usados recientemente</option>
      </select>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar…" style={{flex:1,minWidth:160}}/>
      <span style={{fontSize:12,color:th.muted}}>{filtered.length} resultados</span>
    </div>

    {viewImg&&<div onClick={()=>setViewImg(null)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.85)",zIndex:1000,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",cursor:"pointer",gap:10}}>
      <img src={viewImg.url} alt="" style={{maxWidth:"90vw",maxHeight:"82vh",borderRadius:8,objectFit:"contain",background:"#fff"}}/>
      <p style={{color:"#fff",fontSize:14}}><strong>{viewImg.n}</strong>{viewImg.pie?" · "+viewImg.pie:""}</p>
    </div>}

    <div className="g3">
      {filtered.map(ex=>{
        const c=CC[ex.cat]||"#f97316";const ec=BIB_ESTADO_COLOR[ex.estado]||"#64748b";
        if(editEx&&editEx.id===ex.id)return <div key={ex.id} style={{gridColumn:"1/-1"}}><EjercicioEditForm ex={editEx} tipologias={tipologias} busy={busy} onSave={saveEx} onCancel={()=>setEditEx(null)}/></div>;
        const longDesc=ex.desc.length>220;const showAll=openDesc[ex.id];
        const iconBtn={width:28,height:28,borderRadius:6,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"};
        return <div key={ex.id} className="card" style={{padding:20,borderTop:`3px solid ${c}`,opacity:ex.estado==="descartado"?.6:1}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
            <div style={{flex:1,marginRight:8}}>
              <h3 style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:th.text,marginBottom:6}}>{ex.name}</h3>
              <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                <Badge color={ec} sm>{ex.estado}</Badge>
                {ex.tipos.length?ex.tipos.map(t=><Badge key={t} color={tagColor(t)} sm>{t}</Badge>):<Badge color="#94a3b8" sm>Sin clasificar</Badge>}
                {ex.categorias.map(k=><Badge key={k} color="#3b82f6" sm>{k}</Badge>)}
                {ex.row.n_valoraciones>0&&<Badge color="#f59e0b" sm>★ {ex.row.valoracion} ({ex.row.n_valoraciones})</Badge>}
                {ex.dur&&<Badge color="#06b6d4" sm>{ex.row.duracion_max&&ex.row.duracion_max!==ex.row.duracion_min?`${ex.row.duracion_min}-${ex.row.duracion_max}'`:ex.dur}</Badge>}
              </div>
            </div>
            <div style={{display:"flex",gap:4,flexShrink:0}}>
              {ex.estado!=="aprobado"&&<button disabled={busy} onClick={()=>setEstado(ex,"aprobado")} title="Aprobar" style={{...iconBtn,border:"1px solid rgba(16,185,129,.3)",background:"rgba(16,185,129,.08)",color:"#10b981"}}><Check size={13}/></button>}
              <button disabled={busy} onClick={()=>{setEditEx(ex);setShowAdd(false);}} title="Editar" style={{...iconBtn,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub}}><Edit2 size={12}/></button>
              {ex.estado!=="descartado"
                ?<button disabled={busy} onClick={()=>setEstado(ex,"descartado")} title="Descartar" style={{...iconBtn,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",color:"#ef4444"}}><X size={13}/></button>
                :<button disabled={busy} onClick={()=>setEstado(ex,"borrador")} title="Recuperar" style={{...iconBtn,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub}}><RotateCcw size={12}/></button>}
            </div>
          </div>
          {ex.desc&&<p style={{fontSize:12,color:th.sub,lineHeight:1.6,marginBottom:8,whiteSpace:"pre-wrap"}}>
            {longDesc&&!showAll?ex.desc.slice(0,220)+"…":ex.desc}
            {longDesc&&<span onClick={()=>setOpenDesc(o=>({...o,[ex.id]:!showAll}))} style={{color:"#f97316",cursor:"pointer",marginLeft:4}}>{showAll?"ver menos":"ver más"}</span>}
          </p>}
          {ex.estado==="borrador"&&ex.row.notas_migracion&&<p style={{fontSize:11,color:th.muted,fontStyle:"italic",lineHeight:1.5,marginBottom:8}}>{ex.row.notas_migracion}</p>}
          {ex.media.length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {ex.media.slice(0,BIB_MAX_IMG).map((m,i)=><div key={m.id} onClick={()=>setViewImg({url:m.url,pie:m.pie,n:i+1})} title={m.pie||""} style={{position:"relative",cursor:"pointer"}}>
              <img src={m.url} alt="" style={{width:60,height:60,objectFit:"cover",borderRadius:6,border:`1px solid ${th.border}`,display:"block"}}/>
              <span style={{position:"absolute",top:2,left:2,width:16,height:16,borderRadius:8,background:"#f97316",color:"#fff",fontSize:9,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center"}}>{i+1}</span>
            </div>)}
          </div>}
        </div>;
      })}
    </div>
    {filtered.length===0&&<p style={{color:th.muted,fontSize:13,textAlign:"center",padding:30}}>No hay ejercicios con estos filtros.</p>}
  </div>;
}

function EjercicioEditForm({ex,tipologias,busy,onSave,onCancel}){
  const{th}=useTheme();
  const r=ex?.row||{};
  const s=v=>v===null||v===undefined?"":String(v);
  const[f,setF]=useState({
    nombre:r.nombre||"",estado:r.estado||"aprobado",objetivo:s(r.objetivo),descripcion:s(r.descripcion),
    reglas:s(r.reglas),variantes:s(r.variantes),puntos_clave:s(r.puntos_clave),
    tipologia_ids:r.tipologia_ids||[],categorias:r.categorias||[],fase_sesion:r.fase_sesion||"cualquiera",
    intensidad:s(r.intensidad),duracion_min:s(r.duracion_min),duracion_max:s(r.duracion_max),
    jugadores_min:s(r.jugadores_min),jugadores_max:s(r.jugadores_max),canastas:s(r.canastas),
    material:(r.material||[]).join(", "),
  });
  const[items,setItems]=useState((ex?.media||[]).slice(0,BIB_MAX_IMG).map(m=>({key:m.id,id:m.id,url:m.url,pie:m.pie||"",pieOrig:m.pie||null,orden:m.orden,storage_path:m.storage_path})));
  const[removed,setRemoved]=useState([]);
  const fileRef=useRef();
  const set=(k,v)=>setF(x=>({...x,[k]:v}));
  const toggle=(k,v)=>setF(x=>({...x,[k]:x[k].includes(v)?x[k].filter(y=>y!==v):[...x[k],v]}));
  const int=v=>{const n=parseInt(v,10);return isNaN(n)?null:n;};
  const txt=v=>v.trim()?v.trim():null;
  const save=()=>{
    if(!f.nombre.trim()||busy)return;
    onSave({id:ex?.id||null,mediaItems:items,removedMedia:removed,fields:{
      nombre:f.nombre.trim(),estado:f.estado,objetivo:txt(f.objetivo),descripcion:txt(f.descripcion),
      reglas:txt(f.reglas),variantes:txt(f.variantes),puntos_clave:txt(f.puntos_clave),
      tipologia_ids:f.tipologia_ids,categorias:f.categorias,fase_sesion:f.fase_sesion,
      intensidad:int(f.intensidad),duracion_min:int(f.duracion_min),duracion_max:int(f.duracion_max),
      jugadores_min:int(f.jugadores_min),jugadores_max:int(f.jugadores_max),canastas:int(f.canastas),
      material:f.material.split(",").map(x=>x.trim()).filter(Boolean),
    }});
  };
  const chip=(on,color="#f97316")=>({padding:"4px 12px",borderRadius:7,border:`1px solid ${on?color:th.border2}`,cursor:"pointer",fontWeight:700,fontSize:12,fontFamily:"Barlow Condensed",background:on?color+"22":th.card2,color:on?color:th.sub});
  return <div className="card" style={{padding:20,marginBottom:14,borderColor:"#f9731640"}}>
    <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>{ex?"Editar Ejercicio":"Nuevo Ejercicio"}</p>
    <div style={{display:"grid",gridTemplateColumns:"1fr 150px",gap:12,marginBottom:12}}>
      <div><Lbl>Nombre</Lbl><input value={f.nombre} onChange={e=>set("nombre",e.target.value)} placeholder="Nombre del ejercicio"/></div>
      <div><Lbl>Estado</Lbl><select value={f.estado} onChange={e=>set("estado",e.target.value)}><option value="borrador">Borrador</option><option value="aprobado">Aprobado</option><option value="descartado">Descartado</option></select></div>
    </div>
    <div style={{marginBottom:12}}><Lbl>Tipologías</Lbl>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{tipologias.map(t=><button key={t.id} type="button" onClick={()=>toggle("tipologia_ids",t.id)} style={chip(f.tipologia_ids.includes(t.id),tagColor(t.nombre))}>{t.nombre}</button>)}</div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
      <div><Lbl>Categorías</Lbl><div style={{display:"flex",gap:6}}>{BIB_CATS.map(c=><button key={c} type="button" onClick={()=>toggle("categorias",c)} style={chip(f.categorias.includes(c),"#3b82f6")}>{c}</button>)}</div></div>
      <div><Lbl>Fase de la sesión</Lbl><select value={f.fase_sesion} onChange={e=>set("fase_sesion",e.target.value)}>{BIB_FASES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:10,marginBottom:12}}>
      <div><Lbl>Min. mín.</Lbl><input type="number" value={f.duracion_min} onChange={e=>set("duracion_min",e.target.value)}/></div>
      <div><Lbl>Min. máx.</Lbl><input type="number" value={f.duracion_max} onChange={e=>set("duracion_max",e.target.value)}/></div>
      <div><Lbl>Jug. mín.</Lbl><input type="number" value={f.jugadores_min} onChange={e=>set("jugadores_min",e.target.value)}/></div>
      <div><Lbl>Jug. máx.</Lbl><input type="number" value={f.jugadores_max} onChange={e=>set("jugadores_max",e.target.value)}/></div>
      <div><Lbl>Canastas</Lbl><input type="number" value={f.canastas} onChange={e=>set("canastas",e.target.value)}/></div>
      <div><Lbl>Intensidad</Lbl><select value={f.intensidad} onChange={e=>set("intensidad",e.target.value)}><option value="">—</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></div>
    </div>
    <div style={{marginBottom:12}}><Lbl>Material (separado por comas)</Lbl><input value={f.material} onChange={e=>set("material",e.target.value)} placeholder="conos, petos, balón por jugador"/></div>
    <div style={{marginBottom:12}}><Lbl>Objetivo</Lbl><input value={f.objetivo} onChange={e=>set("objetivo",e.target.value)} placeholder="Qué se trabaja, en una frase"/></div>
    <div style={{marginBottom:12}}><Lbl>Descripción</Lbl><textarea rows={4} value={f.descripcion} onChange={e=>set("descripcion",e.target.value)} placeholder="Desarrollo del ejercicio…"/></div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:12}}>
      <div><Lbl>Reglas</Lbl><textarea rows={3} value={f.reglas} onChange={e=>set("reglas",e.target.value)}/></div>
      <div><Lbl>Variantes</Lbl><textarea rows={3} value={f.variantes} onChange={e=>set("variantes",e.target.value)}/></div>
      <div><Lbl>Puntos clave</Lbl><textarea rows={3} value={f.puntos_clave} onChange={e=>set("puntos_clave",e.target.value)}/></div>
    </div>
    <div style={{marginBottom:16}}><Lbl>Imágenes y pizarras (hasta {BIB_MAX_IMG}) · se muestran numeradas y en este orden</Lbl>
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
        {items.map((it,k)=><div key={it.key} style={{width:170,border:`1px solid ${th.border}`,borderRadius:8,overflow:"hidden",background:th.card2}}>
          <div style={{position:"relative",height:110,background:"#fff"}}>
            <img src={it.url} alt="" style={{width:"100%",height:"100%",objectFit:"contain"}}/>
            <span style={{position:"absolute",top:4,left:4,width:20,height:20,borderRadius:10,background:"#f97316",color:"#fff",fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center"}}>{k+1}</span>
            <button type="button" title="Quitar" onClick={()=>{setItems(x=>x.filter(y=>y.key!==it.key));if(it.id)setRemoved(x=>[...x,it]);}} style={{position:"absolute",top:4,right:4,width:20,height:20,borderRadius:10,background:"rgba(239,68,68,.9)",border:"none",cursor:"pointer",color:"#fff",fontSize:11}}>✕</button>
          </div>
          <div style={{padding:6,display:"flex",flexDirection:"column",gap:5}}>
            <input value={it.pie} onChange={e=>{const v=e.target.value;setItems(x=>x.map(y=>y.key===it.key?{...y,pie:v}:y));}} placeholder={`Pie de la imagen ${k+1}`} style={{fontSize:11,padding:"5px 7px"}}/>
            <div style={{display:"flex",justifyContent:"space-between"}}>
              <button type="button" disabled={k===0} onClick={()=>setItems(x=>{const a=[...x];[a[k-1],a[k]]=[a[k],a[k-1]];return a;})} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:5,cursor:k===0?"default":"pointer",color:th.sub,opacity:k===0?.3:1,fontSize:11,padding:"1px 8px"}}>◀</button>
              <button type="button" disabled={k===items.length-1} onClick={()=>setItems(x=>{const a=[...x];[a[k+1],a[k]]=[a[k],a[k+1]];return a;})} style={{background:"transparent",border:`1px solid ${th.border2}`,borderRadius:5,cursor:k===items.length-1?"default":"pointer",color:th.sub,opacity:k===items.length-1?.3:1,fontSize:11,padding:"1px 8px"}}>▶</button>
            </div>
          </div>
        </div>)}
        {items.length<BIB_MAX_IMG&&<div onClick={()=>fileRef.current?.click()} style={{width:170,height:170,borderRadius:8,border:`2px dashed ${th.border2}`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",cursor:"pointer",gap:4,color:th.muted}}>
          <Image size={20}/><span style={{fontSize:11}}>Añadir imagen</span><span style={{fontSize:10}}>{items.length}/{BIB_MAX_IMG}</span>
        </div>}
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png" multiple style={{display:"none"}} onChange={e=>{
        const files=[...e.target.files].slice(0,BIB_MAX_IMG-items.length);e.target.value="";
        files.forEach(file=>{
          if(!file.type.startsWith("image/"))return;
          if(file.size>2*1024*1024){alert(`"${file.name}" pesa más de 2 MB. Usa una imagen más pequeña.`);return;}
          const r=new FileReader();
          r.onload=ev=>setItems(x=>x.length>=BIB_MAX_IMG?x:[...x,{key:"new_"+Date.now()+Math.random(),dataUrl:ev.target.result,url:ev.target.result,pie:""}]);
          r.readAsDataURL(file);
        });
      }}/>
      <p style={{fontSize:10,color:th.muted,marginTop:6}}>JPG o PNG, máximo 2 MB cada una. Usa ◀ ▶ para cambiar el orden.</p>
    </div>
    <div style={{display:"flex",gap:8}}><Btn onClick={save} disabled={busy||!f.nombre.trim()}>{busy?"Guardando…":"Guardar"}</Btn><Btn onClick={onCancel} variant="ghost">Cancelar</Btn></div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   11. PIZARRA — Guardar jugadas + 4 pasos
══════════════════════════════════════════════════════════ */
const CW=820,CH=500;
function dCourt(ctx){
  const g=ctx.createLinearGradient(0,0,CW,CH);g.addColorStop(0,"#c8841a");g.addColorStop(1,"#b06610");ctx.fillStyle=g;ctx.fillRect(0,0,CW,CH);
  const W="rgba(255,255,255,.88)",m=14;ctx.strokeStyle=W;ctx.lineWidth=2.5;ctx.strokeRect(m,m,CW-m*2,CH-m*2);ctx.lineWidth=2;
  const CX=CW/2,BL=CH-m,KW=190,KH=235,KX=CX-KW/2,KY=BL-KH;
  ctx.strokeStyle=W;ctx.strokeRect(KX,KY,KW,KH);
  [.28,.54,.78].forEach(r=>{const hy=KY+KH*r;ctx.beginPath();ctx.moveTo(KX,hy);ctx.lineTo(KX-13,hy);ctx.stroke();ctx.beginPath();ctx.moveTo(KX+KW,hy);ctx.lineTo(KX+KW+13,hy);ctx.stroke();});
  const FTR=KW/2;ctx.beginPath();ctx.arc(CX,KY,FTR,Math.PI,0,true);ctx.stroke();
  ctx.setLineDash([9,7]);ctx.beginPath();ctx.arc(CX,KY,FTR,Math.PI,0,false);ctx.stroke();ctx.setLineDash([]);
  const RY=BL-42;ctx.beginPath();ctx.arc(CX,RY,13,0,Math.PI*2);ctx.strokeStyle="#ff6300";ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle=W;ctx.lineWidth=2;
  ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(CX-38,BL-20);ctx.lineTo(CX+38,BL-20);ctx.stroke();ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(CX,RY,38,Math.PI,0,false);ctx.stroke();
  const C3=m+80;ctx.beginPath();ctx.moveTo(C3,BL);ctx.lineTo(C3,BL-140);ctx.stroke();ctx.beginPath();ctx.moveTo(CW-C3,BL);ctx.lineTo(CW-C3,BL-140);ctx.stroke();
  const dx=CX-C3,dy=RY-(BL-140),R3=Math.round(Math.sqrt(dx*dx+dy*dy));
  const a1=Math.atan2((BL-140)-RY,C3-CX),a2=Math.atan2((BL-140)-RY,(CW-C3)-CX);
  ctx.beginPath();ctx.arc(CX,RY,R3,a1,a2,false);ctx.stroke();
}
function rEl(ctx,el,pv){
  ctx.globalAlpha=pv?.5:1;ctx.lineCap="round";ctx.lineJoin="round";
  if(el.type==="line"||el.type==="dash"||el.type==="arrow"){
    if(el.type==="dash")ctx.setLineDash([14,9]);ctx.strokeStyle=el.color;ctx.lineWidth=2.8;ctx.beginPath();ctx.moveTo(el.x1,el.y1);ctx.lineTo(el.x2,el.y2);ctx.stroke();ctx.setLineDash([]);
    if(el.type==="arrow"){const a=Math.atan2(el.y2-el.y1,el.x2-el.x1);ctx.beginPath();ctx.moveTo(el.x2,el.y2);ctx.lineTo(el.x2-16*Math.cos(a-Math.PI/6),el.y2-16*Math.sin(a-Math.PI/6));ctx.lineTo(el.x2-16*Math.cos(a+Math.PI/6),el.y2-16*Math.sin(a+Math.PI/6));ctx.closePath();ctx.fillStyle=el.color;ctx.fill();}
  }else if(el.type==="player"){
    ctx.beginPath();ctx.arc(el.x,el.y,16,0,Math.PI*2);ctx.fillStyle=el.color;ctx.fill();ctx.strokeStyle="rgba(255,255,255,.9)";ctx.lineWidth=2.2;ctx.stroke();ctx.fillStyle="#fff";ctx.font="bold 13px 'Barlow Condensed',sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(el.num),el.x,el.y+.5);
  }
  ctx.globalAlpha=1;
}

function Pizarra(){
  const{th}=useTheme();const{savedDrawings,setSavedDrawings}=useData();
  const cr=useRef(null);
  const[tool,setTool]=useState("arrow");
  const[color,setColor]=useState("#f97316");
  const[playerMode,setPlayerMode]=useState("atk"); // "atk" | "def"
  const[atkNum,setAtkNum]=useState(1);
  const[defNum,setDefNum]=useState(1);
  const[step,setStep]=useState(0);
  const[steps,setSteps]=useState([[],[],[],[]]);
  const[hist,setHist]=useState([[],[],[],[]]);
  const dr=useRef(false),or=useRef(null);
  const[showSave,setShowSave]=useState(false);const[saveName,setSaveName]=useState("");
  const[selPlay,setSelPlay]=useState(null);

  const els=steps[step];
  const setEls=fn=>setSteps(prev=>{const n=[...prev];n[step]=typeof fn==="function"?fn(prev[step]):fn;return n;});

  // ── Helpers de dibujo ──────────────────────────────────────
  const drawArrowHead=(ctx,x1,y1,x2,y2,color)=>{
    const a=Math.atan2(y2-y1,x2-x1);const s=16;
    ctx.beginPath();ctx.moveTo(x2,y2);
    ctx.lineTo(x2-s*Math.cos(a-Math.PI/6),y2-s*Math.sin(a-Math.PI/6));
    ctx.lineTo(x2-s*Math.cos(a+Math.PI/6),y2-s*Math.sin(a+Math.PI/6));
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  };
  const drawWavy=(ctx,x1,y1,x2,y2,color,withArrow)=>{
    const dx=x2-x1,dy=y2-y1;const len=Math.sqrt(dx*dx+dy*dy);
    if(len<2)return;
    const ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
    const waves=Math.max(3,Math.floor(len/30));const seg=len/waves;
    ctx.strokeStyle=color;ctx.lineWidth=2.8;ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(x1,y1);
    for(let i=0;i<waves;i++){
      const t1=(i+.33)*seg;const t2=(i+.67)*seg;const t3=(i+1)*seg;
      const side=i%2===0?1:-1;const amp=8;
      ctx.bezierCurveTo(
        x1+ux*t1+nx*side*amp, y1+uy*t1+ny*side*amp,
        x1+ux*t2+nx*side*amp, y1+uy*t2+ny*side*amp,
        x1+ux*Math.min(t3,len), y1+uy*Math.min(t3,len)
      );
    }
    ctx.stroke();
    if(withArrow)drawArrowHead(ctx,x1,y1,x2,y2,color);
  };
  const drawCurve=(ctx,x1,y1,x2,y2,color,withArrow,dashed)=>{
    const mx=(x1+x2)/2,my=(y1+y2)/2;
    const dx=x2-x1,dy=y2-y1;
    const cx=mx-dy*0.35,cy=my+dx*0.35;
    if(dashed)ctx.setLineDash([12,8]);
    ctx.strokeStyle=color;ctx.lineWidth=2.8;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(cx,cy,x2,y2);
    ctx.stroke();ctx.setLineDash([]);
    if(withArrow)drawArrowHead(ctx,cx+(x2-cx)*.5,cy+(y2-cy)*.5,x2,y2,color);
  };
  // Bloqueo (Screen) — rectángulo perpendicular a la dirección de llegada
  const drawScreen=(ctx,x1,y1,x2,y2)=>{
    const dx=x2-x1,dy=y2-y1;const len=Math.sqrt(dx*dx+dy*dy)||1;
    const nx=-dy/len,ny=dx/len;const hw=14;
    ctx.strokeStyle="#fff";ctx.lineWidth=3.5;
    ctx.beginPath();
    ctx.moveTo(x2+nx*hw,y2+ny*hw);ctx.lineTo(x2-nx*hw,y2-ny*hw);
    ctx.stroke();
    // Line from x1,y1 to x2,y2
    ctx.strokeStyle="#f59e0b";ctx.lineWidth=2;ctx.setLineDash([8,5]);
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
    ctx.stroke();ctx.setLineDash([]);
  };
  // Tiro — arco semicircular + línea
  const drawShot=(ctx,x1,y1,x2,y2,color)=>{
    ctx.strokeStyle=color;ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    // Arco parabólico simulando trayectoria
    const mx=(x1+x2)/2,my=(y1+y2)/2;
    const dx=x2-x1,dy=y2-y1;
    const cx=mx-dy*0.5,cy=my+dx*0.5-30;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(cx,cy,x2,y2);
    ctx.setLineDash([6,5]);ctx.strokeStyle=color+"aa";ctx.lineWidth=2;
    ctx.stroke();ctx.setLineDash([]);
    // Circle at destination (basket area)
    ctx.beginPath();ctx.arc(x2,y2,7,0,Math.PI*2);
    ctx.fillStyle=color+"33";ctx.fill();
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
  };

  const rElCustom=(ctx,el,pv=false)=>{
    ctx.globalAlpha=pv?.4:1;ctx.lineCap="round";ctx.lineJoin="round";
    switch(el.type){
      case"player_atk":
        ctx.beginPath();ctx.arc(el.x,el.y,15,0,Math.PI*2);
        ctx.fillStyle="#f97316";ctx.fill();
        ctx.strokeStyle="rgba(255,255,255,.9)";ctx.lineWidth=2;ctx.stroke();
        ctx.fillStyle="#fff";ctx.font="bold 13px 'Barlow Condensed',sans-serif";
        ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(el.num),el.x,el.y+.5);
        break;
      case"player_def":
        ctx.beginPath();ctx.arc(el.x,el.y,15,0,Math.PI*2);
        ctx.fillStyle=th.mode==="dark"?"#1e293b":"#f1f5f9";
        ctx.fill();ctx.strokeStyle="#3b82f6";ctx.lineWidth=2.5;ctx.stroke();
        {const s=7;ctx.strokeStyle="#3b82f6";ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(el.x-s+3,el.y-s+3);ctx.lineTo(el.x+s-3,el.y+s-3);ctx.stroke();
        ctx.beginPath();ctx.moveTo(el.x+s-3,el.y-s+3);ctx.lineTo(el.x-s+3,el.y+s-3);ctx.stroke();
        ctx.fillStyle="#3b82f6";ctx.font="bold 9px 'Barlow Condensed',sans-serif";
        ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(el.num),el.x,el.y+6);}
        break;
      case"arrow": drawCurve(ctx,el.x1,el.y1,el.x2,el.y2,el.color,true,false); break;
      case"curve_arrow": drawCurve(ctx,el.x1,el.y1,el.x2,el.y2,el.color,true,false); break;
      case"line": drawCurve(ctx,el.x1,el.y1,el.x2,el.y2,el.color,false,false); break;
      case"dash": drawCurve(ctx,el.x1,el.y1,el.x2,el.y2,el.color,true,true); break;
      case"wavy": drawWavy(ctx,el.x1,el.y1,el.x2,el.y2,el.color,true); break;
      case"screen": drawScreen(ctx,el.x1,el.y1,el.x2,el.y2); break;
      case"shot": drawShot(ctx,el.x1,el.y1,el.x2,el.y2,el.color); break;
      case"cone":
        {ctx.beginPath();ctx.moveTo(el.x,el.y-12);ctx.lineTo(el.x-10,el.y+10);ctx.lineTo(el.x+10,el.y+10);ctx.closePath();
        ctx.fillStyle="#f59e0b";ctx.fill();ctx.strokeStyle="#d97706";ctx.lineWidth=1.5;ctx.stroke();}break;
      case"ball":
        {ctx.beginPath();ctx.arc(el.x,el.y,9,0,Math.PI*2);ctx.fillStyle="#f97316";ctx.fill();
        ctx.strokeStyle="#ea580c";ctx.lineWidth=1.5;ctx.stroke();
        ctx.strokeStyle="#ea580c90";ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(el.x-9,el.y);ctx.lineTo(el.x+9,el.y);ctx.stroke();
        ctx.beginPath();ctx.arc(el.x,el.y,9,0,Math.PI);ctx.stroke();}break;
      case"ladder":
        {const w=18,h=36,rungs=4;ctx.strokeStyle="#64748b";ctx.lineWidth=2;
        ctx.strokeRect(el.x-w/2,el.y-h/2,w,h);
        for(let i=1;i<rungs;i++){const ry=el.y-h/2+i*(h/rungs);
        ctx.beginPath();ctx.moveTo(el.x-w/2,ry);ctx.lineTo(el.x+w/2,ry);ctx.stroke();}}break;
      default: rEl(ctx,el,false);
    }
    ctx.globalAlpha=1;
  };

  const gp=e=>{const r=cr.current.getBoundingClientRect();return{x:(e.clientX-r.left)*(CW/r.width),y:(e.clientY-r.top)*(CH/r.height)};};
  const rd=useCallback((es,pv=null)=>{const ctx=cr.current?.getContext("2d");if(!ctx)return;ctx.clearRect(0,0,CW,CH);dCourt(ctx);es.forEach(el=>rElCustom(ctx,el,false));if(pv)rElCustom(ctx,pv,true);},[th.mode]);
  useEffect(()=>rd(els),[els,rd,step]);

  const oD=e=>{
    const p=gp(e);
    if(tool==="player"){
      const isAtk=playerMode==="atk";
      const el={type:isAtk?"player_atk":"player_def",x:p.x,y:p.y,num:isAtk?atkNum:defNum};
      setHist(h=>{const n=[...h];n[step]=[...n[step],els];return n;});
      setEls(ps=>[...ps,el]);
      if(isAtk)setAtkNum(n=>n<5?n+1:1);
      else setDefNum(n=>n<5?n+1:1);
      return;
    }
    if(["cone","ball","ladder"].includes(tool)){
      const el={type:tool,x:p.x,y:p.y};
      setHist(h=>{const n=[...h];n[step]=[...n[step],els];return n;});
      setEls(ps=>[...ps,el]);
      return;
    }
    or.current=p;dr.current=true;
  };
  const oM=e=>{if(!dr.current||!or.current)return;const p=gp(e);rd(els,{type:tool,x1:or.current.x,y1:or.current.y,x2:p.x,y2:p.y,color});};
  const oU=e=>{if(!dr.current||!or.current)return;const p=gp(e);if(Math.abs(p.x-or.current.x)>5||Math.abs(p.y-or.current.y)>5){const el={type:tool,x1:or.current.x,y1:or.current.y,x2:p.x,y2:p.y,color};setHist(h=>{const n=[...h];n[step]=[...n[step],els];return n;});setEls(ps=>[...ps,el]);}dr.current=false;or.current=null;};
  const undo=()=>{const h=hist[step];if(!h||!h.length)return;const prev=h[h.length-1];setHist(hh=>{const n=[...hh];n[step]=n[step].slice(0,-1);return n;});setEls(prev);};
  const clr=()=>{setHist(hh=>{const n=[...hh];n[step]=[...n[step],els];return n;});setEls([]);};

  const savePlay=()=>{if(!saveName)return;const id=Date.now();setSavedDrawings(prev=>[...prev,{id,name:saveName,steps:steps.map(s=>[...s])}]);setSaveName("");setShowSave(false);};
  const loadPlay=play=>{setSteps(play.steps.map(s=>[...s]));setHist([[],[],[],[]]);setSelPlay(null);};

  const[animating,setAnimating]=useState(false);
  const[animStep,setAnimStep]=useState(0);
  const animRef=useRef(null);
  const[animSpeed,setAnimSpeed]=useState(800);// ms per step

  const playAnimation=()=>{
    if(animating){clearInterval(animRef.current);setAnimating(false);setAnimStep(0);return;}
    const nonEmpty=steps.map((s,i)=>({s,i})).filter(({s})=>s.length>0);
    if(nonEmpty.length<2){alert("Necesitas al menos 2 pasos con elementos para animar");return;}
    setAnimating(true);setAnimStep(0);let cur=0;
    animRef.current=setInterval(()=>{
      cur++;if(cur>=steps.length){clearInterval(animRef.current);setAnimating(false);setAnimStep(0);return;}
      setAnimStep(cur);setStep(cur);
    },animSpeed);
  };
  useEffect(()=>()=>clearInterval(animRef.current),[]);

  const lineTools=[
    {id:"arrow",  label:"Flecha",   icon:"→",  desc:"Movimiento"},
    {id:"dash",   label:"Pase",     icon:"⤑",  desc:"Pase (curvo)"},
    {id:"wavy",   label:"Bote",     icon:"〰",  desc:"Con bote"},
    {id:"line",   label:"Línea",    icon:"—",  desc:"Continua"},
    {id:"screen", label:"Bloqueo",  icon:"⊣",  desc:"Screen/Block"},
    {id:"shot",   label:"Tiro",     icon:"⊙",  desc:"Tiro a canasta"},
  ];
  const equipTools=[
    {id:"cone",   label:"Cono",     icon:"△",  desc:"Cono"},
    {id:"ball",   label:"Balón",    icon:"●",  desc:"Balón"},
    {id:"ladder", label:"Escalera", icon:"⊞",  desc:"Escalera agilidad"},
  ];

  return <div>
    <SH title="Pizarra" sub="Atacantes · Defensores · 4 pasos por jugada · Equipamiento · Animación"/>
    <div style={{display:"grid",gridTemplateColumns:"1fr 200px",gap:16}}>
      <div className="card" style={{padding:16}}>
        {/* Pasos + Animar */}
        <div style={{display:"flex",gap:6,marginBottom:12,alignItems:"center"}}>
          <span style={{fontSize:11,color:th.muted,fontFamily:"Barlow Condensed,sans-serif",textTransform:"uppercase",marginRight:4}}>Paso:</span>
          {[0,1,2,3].map(i=><button key={i} onClick={()=>{if(!animating)setStep(i);}} style={{width:32,height:32,borderRadius:8,border:`1px solid ${step===i?"#f97316":th.border2}`,background:step===i?"rgba(249,115,22,.15)":th.card2,cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontWeight:700,fontSize:14,color:step===i?"#f97316":th.sub,position:"relative"}}>
            {i+1}{steps[i].length>0&&<span style={{position:"absolute",top:-3,right:-3,width:8,height:8,borderRadius:4,background:"#f97316"}}/>}
          </button>)}
          {/* Animate */}
          <button onClick={playAnimation} style={{display:"flex",alignItems:"center",gap:5,padding:"5px 12px",borderRadius:7,border:`1px solid ${animating?"#ef4444":"rgba(139,92,246,.4)"}`,background:animating?"rgba(239,68,68,.1)":"rgba(139,92,246,.07)",cursor:"pointer",color:animating?"#ef4444":"#8b5cf6",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            {animating?"⏹ Parar":"▶ Animar"}
          </button>
          {!animating&&<select value={animSpeed} onChange={e=>setAnimSpeed(Number(e.target.value))} style={{fontSize:10,padding:"3px 6px",borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub}}>
            <option value={400}>Rápido</option>
            <option value={800}>Normal</option>
            <option value={1500}>Lento</option>
          </select>}
          <div style={{flex:1}}/>
          <button onClick={()=>{setSaveName("");setShowSave(!showSave);}} style={{display:"flex",alignItems:"center",gap:5,padding:"5px 12px",borderRadius:7,border:"1px solid rgba(16,185,129,.4)",background:"rgba(16,185,129,.07)",cursor:"pointer",color:"#10b981",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}><Save size={12}/>Guardar</button>
        </div>
        {showSave&&<div style={{display:"flex",gap:8,marginBottom:12}}>
          <input value={saveName} onChange={e=>setSaveName(e.target.value)} placeholder="Nombre de la jugada…" style={{flex:1}}/>
          <Btn onClick={savePlay} sm>Guardar</Btn><Btn onClick={()=>setShowSave(false)} variant="ghost" sm>✗</Btn>
        </div>}

        {/* Toolbar principal */}
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,flexWrap:"wrap"}}>

          {/* Atacante / Defensor */}
          <div style={{display:"flex",gap:0,borderRadius:8,overflow:"hidden",border:`1px solid ${th.border2}`}}>
            <button onClick={()=>{setTool("player");setPlayerMode("atk");}} style={{padding:"6px 12px",border:"none",background:tool==="player"&&playerMode==="atk"?"rgba(249,115,22,.2)":th.card2,cursor:"pointer",display:"flex",alignItems:"center",gap:5,borderRight:`1px solid ${th.border2}`}}>
              <div style={{width:18,height:18,borderRadius:9,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:10,fontWeight:700,color:"#fff"}}>{atkNum}</div>
              <span style={{fontFamily:"Barlow Condensed,sans-serif",fontSize:12,fontWeight:700,color:tool==="player"&&playerMode==="atk"?"#f97316":th.sub}}>ATK</span>
            </button>
            <button onClick={()=>{setTool("player");setPlayerMode("def");}} style={{padding:"6px 12px",border:"none",background:tool==="player"&&playerMode==="def"?"rgba(59,130,246,.2)":th.card2,cursor:"pointer",display:"flex",alignItems:"center",gap:5}}>
              <div style={{width:18,height:18,borderRadius:9,background:"transparent",border:"2px solid #3b82f6",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:9,fontWeight:700,color:"#3b82f6"}}>✕</div>
              <span style={{fontFamily:"Barlow Condensed,sans-serif",fontSize:12,fontWeight:700,color:tool==="player"&&playerMode==="def"?"#3b82f6":th.sub}}>DEF</span>
            </button>
          </div>

          {/* Reset counters */}
          {tool==="player"&&<button onClick={()=>{setAtkNum(1);setDefNum(1);}} style={{padding:"4px 8px",borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:10,color:th.muted,fontFamily:"Barlow Condensed,sans-serif"}}>Reset 1-5</button>}

          <div style={{width:1,height:26,background:th.border2}}/>

          {/* Líneas */}
          {lineTools.map(t=><button key={t.id} onClick={()=>setTool(t.id)} title={t.label} style={{height:32,padding:"0 10px",borderRadius:8,border:`1px solid ${tool===t.id?"#f97316":th.border2}`,background:tool===t.id?"rgba(249,115,22,.15)":th.card2,cursor:"pointer",fontSize:14,color:tool===t.id?"#f97316":th.sub,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>{t.icon}</button>)}

          <div style={{width:1,height:26,background:th.border2}}/>

          {/* Equipamiento */}
          {equipTools.map(t=><button key={t.id} onClick={()=>setTool(t.id)} title={t.label} style={{height:32,padding:"0 10px",borderRadius:8,border:`1px solid ${tool===t.id?"#f59e0b":th.border2}`,background:tool===t.id?"rgba(245,158,11,.15)":th.card2,cursor:"pointer",fontSize:14,color:tool===t.id?"#f59e0b":th.sub,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>{t.icon}</button>)}

          {/* Colores (solo para líneas) */}
          {tool!=="player"&&<>
            <div style={{width:1,height:26,background:th.border2}}/>
            <div style={{display:"flex",gap:4,alignItems:"center"}}>{DC2.map(c=><div key={c} onClick={()=>setColor(c)} style={{width:20,height:20,borderRadius:10,background:c,cursor:"pointer",border:`2px solid ${color===c?"#fff":"transparent"}`,outline:color===c?`2px solid ${c}`:"none",outlineOffset:1}}/>)}</div>
          </>}

          <div style={{marginLeft:"auto",display:"flex",gap:6}}>
            <button onClick={undo} disabled={!(hist[step]||[]).length} style={{width:32,height:32,borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub,opacity:(hist[step]||[]).length?1:.35}}><RotateCcw size={13}/></button>
            <button onClick={clr} style={{width:32,height:32,borderRadius:7,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#ef4444"}}><Trash2 size={13}/></button>
          </div>
        </div>

        {/* Leyenda rápida ATK/DEF */}
        <div style={{display:"flex",gap:16,marginBottom:8}}>
          {[1,2,3,4,5].map(n=><div key={n} style={{display:"flex",alignItems:"center",gap:4}}>
            <div style={{width:18,height:18,borderRadius:9,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:10,fontWeight:700,color:"#fff"}}>{n}</div>
            <div style={{width:18,height:18,borderRadius:9,background:"transparent",border:"2px solid #3b82f6",display:"flex",alignItems:"center",justifyContent:"center",fontSize:8,color:"#3b82f6",fontWeight:700}}>✕</div>
          </div>)}
          <span style={{fontSize:10,color:th.muted,marginLeft:4}}>🟠 Atacantes · 🔵 Defensores</span>
        </div>

        <div style={{borderRadius:8,overflow:"hidden",lineHeight:0,border:`1px solid ${th.border}`}}>
          <canvas ref={cr} width={CW} height={CH} style={{width:"100%",height:"auto",display:"block",cursor:tool==="player"?"crosshair":"crosshair",touchAction:"none"}}
            onMouseDown={oD} onMouseMove={oM} onMouseUp={oU}
            onMouseLeave={()=>{if(dr.current){dr.current=false;or.current=null;rd(els);}}}/>
        </div>
        <p style={{fontSize:11,color:th.muted,marginTop:8}}>Paso {step+1}/4 · {els.length} elementos · Haz clic para colocar jugadores, arrastra para trazar líneas</p>
      </div>

      {/* Sidebar */}
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {/* Info jugadores */}
        <div className="card" style={{padding:14}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>Posiciones</p>
          <div style={{marginBottom:10}}>
            <p style={{fontSize:11,color:"#f97316",fontFamily:"Barlow Condensed",fontWeight:700,textTransform:"uppercase",marginBottom:5}}>Atacantes</p>
            <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
              {[1,2,3,4,5].map(n=><button key={n} onClick={()=>{setTool("player");setPlayerMode("atk");setAtkNum(n);}}
                style={{width:30,height:30,borderRadius:15,background:atkNum===n&&tool==="player"&&playerMode==="atk"?"#f97316":"#f9731630",border:`2px solid ${atkNum===n&&tool==="player"&&playerMode==="atk"?"#f97316":"transparent"}`,cursor:"pointer",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:atkNum===n&&tool==="player"&&playerMode==="atk"?"#fff":"#f97316"}}>
                {n}
              </button>)}
            </div>
          </div>
          <div>
            <p style={{fontSize:11,color:"#3b82f6",fontFamily:"Barlow Condensed",fontWeight:700,textTransform:"uppercase",marginBottom:5}}>Defensores</p>
            <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
              {[1,2,3,4,5].map(n=><button key={n} onClick={()=>{setTool("player");setPlayerMode("def");setDefNum(n);}}
                style={{width:30,height:30,borderRadius:15,background:"transparent",border:`2px solid ${defNum===n&&tool==="player"&&playerMode==="def"?"#3b82f6":th.border2}`,cursor:"pointer",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:defNum===n&&tool==="player"&&playerMode==="def"?"#3b82f6":th.muted}}>
                {n}
              </button>)}
            </div>
          </div>
        </div>

        {/* Equipamiento */}
        <div className="card" style={{padding:14}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>Equipamiento</p>
          {equipTools.map(t=>{
            const ac=tool===t.id;
            return <div key={t.id} onClick={()=>setTool(t.id)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 8px",borderRadius:7,cursor:"pointer",background:ac?"rgba(245,158,11,.12)":th.card2,border:`1px solid ${ac?"#f59e0b":th.border}`,marginBottom:4}}>
              <span style={{fontSize:16,minWidth:22,textAlign:"center",color:ac?"#f59e0b":th.sub}}>{t.icon}</span>
              <div>
                <p style={{fontSize:12,fontFamily:"Barlow Condensed",fontWeight:700,color:ac?"#f59e0b":th.text,lineHeight:1}}>{t.label}</p>
                <p style={{fontSize:9,color:th.muted,lineHeight:1,marginTop:2}}>{t.desc}</p>
              </div>
            </div>;
          })}
        </div>

        {/* Herramientas */}
        <div className="card" style={{padding:14}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>Herramientas</p>
          {lineTools.map(t=>{
            const toolColors={arrow:"#f97316",dash:"#3b82f6",wavy:"#f59e0b",line:"#94a3b8",screen:"#fff",shot:"#10b981"};
            const ac=tool===t.id;const tc=toolColors[t.id]||"#f97316";
            return <div key={t.id} onClick={()=>setTool(t.id)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 8px",borderRadius:7,cursor:"pointer",background:ac?tc+"18":th.card2,border:`1px solid ${ac?tc:th.border}`,marginBottom:4}}>
              <span style={{fontSize:16,minWidth:22,textAlign:"center",color:ac?tc:th.sub}}>{t.icon}</span>
              <div>
                <p style={{fontSize:12,fontFamily:"Barlow Condensed",fontWeight:700,color:ac?tc:th.text,lineHeight:1}}>{t.label}</p>
                <p style={{fontSize:9,color:th.muted,lineHeight:1,marginTop:2}}>{t.desc}</p>
              </div>
            </div>;
          })}
        </div>

        {/* Jugadas guardadas */}
        <div className="card" style={{padding:14,flex:1}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>Guardadas</p>
          {savedDrawings.length===0?<p style={{fontSize:11,color:th.muted}}>Sin jugadas guardadas</p>:
          <div style={{display:"flex",flexDirection:"column",gap:5,maxHeight:200,overflowY:"auto"}}>
            {savedDrawings.map(play=><div key={play.id} style={{display:"flex",alignItems:"center",gap:6,padding:"7px 8px",borderRadius:7,background:th.card2,border:`1px solid ${th.border}`}}>
              <div style={{flex:1}}>
                <p style={{fontSize:11,color:th.text,fontFamily:"Barlow Condensed",fontWeight:700}}>{play.name}</p>
                <p style={{fontSize:9,color:th.muted}}>{play.steps.filter(s=>s.length>0).length} pasos</p>
              </div>
              <button onClick={()=>loadPlay(play)} style={{width:24,height:24,borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><Copy size={10}/></button>
              <button onClick={()=>setSavedDrawings(prev=>prev.filter(p=>p.id!==play.id))} style={{width:24,height:24,borderRadius:6,border:"none",background:"transparent",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#ef4444"}}><Trash2 size={10}/></button>
            </div>)}
          </div>}
        </div>
      </div>
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   12. RECURSOS — búsqueda arreglada + edición
══════════════════════════════════════════════════════════ */
function Recursos(){
  const{th}=useTheme();const{recursos,setRecursos}=useData();
  const[q,setQ]=useState("");const[showAdd,setShowAdd]=useState(false);
  const[editing,setEditing]=useState(null);const[ef,setEf]=useState({});
  const[f,setF]=useState({title:"",url:"",desc:"",tags:""});

  const filtered=recursos.filter(r=>{
    if(!q.trim())return true;
    const s=q.toLowerCase().trim();
    return (
      (r.title||"").toLowerCase().includes(s)||
      (r.desc||"").toLowerCase().includes(s)||
      (r.url||"").toLowerCase().includes(s)||
      (Array.isArray(r.tags)?r.tags:[]).some(t=>(t||"").toLowerCase().includes(s))
    );
  });

  const allTags=[...new Set(recursos.flatMap(r=>Array.isArray(r.tags)?r.tags:[]))].slice(0,14);
  const add=()=>{if(!f.title||!f.url)return;const tags=f.tags.split(",").map(t=>t.trim()).filter(Boolean);setRecursos(prev=>[...prev,{id:Date.now(),...f,tags}]);setF({title:"",url:"",desc:"",tags:""});setShowAdd(false);};
  const del=id=>setRecursos(prev=>prev.filter(r=>r.id!==id));
  const startEdit=r=>{setEditing(r.id);setEf({title:r.title,url:r.url,desc:r.desc,tags:(Array.isArray(r.tags)?r.tags:[]).join(", ")});};
  const saveEdit=()=>{const tags=ef.tags.split(",").map(t=>t.trim()).filter(Boolean);setRecursos(prev=>prev.map(r=>r.id===editing?{...r,...ef,tags}:r));setEditing(null);};
  const openUrl=url=>{const u=url.startsWith("http")?url:"https://"+url;window.open(u,"_blank","noopener");};

  return <div>
    <SH title="Recursos" sub="Repositorio de URLs con buscador y etiquetas" right={<Btn onClick={()=>setShowAdd(!showAdd)} icon={<Plus size={14}/>}>Añadir Recurso</Btn>}/>
    {/* Search */}
    <div style={{position:"relative",marginBottom:12}}>
      <Search size={15} color={th.muted} style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",pointerEvents:"none"}}/>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar por nombre, descripción, URL o etiqueta…" style={{paddingLeft:38}}/>
    </div>
    {/* Tag quick filter */}
    {allTags.length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}>
      <button onClick={()=>setQ("")} style={{padding:"3px 12px",borderRadius:20,border:`1px solid ${!q?"#f97316":th.border2}`,background:!q?"rgba(249,115,22,.1)":"transparent",cursor:"pointer",fontSize:11,color:!q?"#f97316":th.muted,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>Todos</button>
      {allTags.map(t=><button key={t} onClick={()=>setQ(q===t?"":t)} style={{padding:"3px 12px",borderRadius:20,border:`1px solid ${q===t?tagColor(t):th.border2}`,background:q===t?tagColor(t)+"18":"transparent",cursor:"pointer",fontSize:11,color:q===t?tagColor(t):th.muted,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>{t}</button>)}
    </div>}
    {/* Add form */}
    {showAdd&&<div className="card" style={{padding:20,marginBottom:14,borderColor:"#f9731640"}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:"#f97316",marginBottom:14,textTransform:"uppercase"}}>Nuevo Recurso</p>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
        <div><Lbl>Título</Lbl><input value={f.title} onChange={e=>setF(x=>({...x,title:e.target.value}))} placeholder="Nombre del recurso"/></div>
        <div><Lbl>URL</Lbl><input value={f.url} onChange={e=>setF(x=>({...x,url:e.target.value}))} placeholder="https://…"/></div>
      </div>
      <div style={{marginBottom:12}}><Lbl>Descripción</Lbl><input value={f.desc} onChange={e=>setF(x=>({...x,desc:e.target.value}))} placeholder="Para qué sirve…"/></div>
      <div style={{marginBottom:14}}><Lbl>Etiquetas (separadas por comas)</Lbl><input value={f.tags} onChange={e=>setF(x=>({...x,tags:e.target.value}))} placeholder="jugadas, sistemas, vídeo…"/></div>
      <div style={{display:"flex",gap:8}}><Btn onClick={add}>Guardar</Btn><Btn onClick={()=>setShowAdd(false)} variant="ghost">Cancelar</Btn></div>
    </div>}
    {/* Results */}
    {filtered.length===0&&<div className="card" style={{padding:40,textAlign:"center"}}><Globe size={32} color={th.muted} style={{margin:"0 auto 12px",display:"block"}}/><p style={{color:th.muted,fontSize:14}}>{q?"Sin resultados para esa búsqueda":"No hay recursos añadidos"}</p>{q&&<button onClick={()=>setQ("")} style={{marginTop:8,background:"transparent",border:`1px solid ${th.border2}`,color:th.sub,cursor:"pointer",padding:"5px 14px",borderRadius:8,fontSize:12}}>Limpiar búsqueda</button>}</div>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
      {filtered.map(r=><div key={r.id} className="card" style={{padding:18,display:"flex",flexDirection:"column",gap:10}}>
        {editing===r.id?(
          <div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
              <div><Lbl>Título</Lbl><input value={ef.title} onChange={e=>setEf(x=>({...x,title:e.target.value}))}/></div>
              <div><Lbl>URL</Lbl><input value={ef.url} onChange={e=>setEf(x=>({...x,url:e.target.value}))}/></div>
            </div>
            <div style={{marginBottom:8}}><Lbl>Descripción</Lbl><input value={ef.desc} onChange={e=>setEf(x=>({...x,desc:e.target.value}))}/></div>
            <div style={{marginBottom:10}}><Lbl>Etiquetas</Lbl><input value={ef.tags} onChange={e=>setEf(x=>({...x,tags:e.target.value}))}/></div>
            <div style={{display:"flex",gap:6}}><Btn onClick={saveEdit} sm>Guardar</Btn><Btn onClick={()=>setEditing(null)} variant="ghost" sm>Cancelar</Btn></div>
          </div>
        ):(
          <>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
              <div style={{flex:1}}>
                <h3 style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:th.text,marginBottom:4,lineHeight:1.2}}>{r.title}</h3>
                <p style={{fontSize:11,color:"#f97316",fontFamily:"DM Mono",cursor:"pointer",wordBreak:"break-all"}} onClick={()=>openUrl(r.url)}>{(r.url||"").replace(/^https?:\/\//,"").slice(0,40)}{(r.url||"").length>40?"…":""}</p>
              </div>
              <div style={{display:"flex",gap:6,flexShrink:0}}>
                <button onClick={()=>openUrl(r.url)} style={{width:28,height:28,borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><ExternalLink size={12}/></button>
                <button onClick={()=>startEdit(r)} style={{width:28,height:28,borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><Edit2 size={12}/></button>
                <button onClick={()=>del(r.id)} style={{width:28,height:28,borderRadius:6,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#ef4444"}}><Trash2 size={12}/></button>
              </div>
            </div>
            {r.desc&&<p style={{fontSize:12,color:th.sub,lineHeight:1.6}}>{r.desc}</p>}
            {(Array.isArray(r.tags)?r.tags:[]).length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:5}}>
              {(Array.isArray(r.tags)?r.tags:[]).map(t=><span key={t} onClick={()=>setQ(t)} style={{fontSize:10,color:tagColor(t),background:tagColor(t)+"18",padding:"2px 8px",borderRadius:20,border:`1px solid ${tagColor(t)}35`,cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>{t}</span>)}
            </div>}
          </>
        )}
      </div>)}
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   13. CALENDARIO — Vista mensual con entrenos y partidos
══════════════════════════════════════════════════════════ */
function Calendario(){
  const{th}=useTheme();const{sessions,setSessions,matches,setMatches}=useData();
  const today=new Date();
  const[year,setYear]=useState(today.getFullYear());
  const[month,setMonth]=useState(today.getMonth());
  const[showAdd,setShowAdd]=useState(false);
  const[addDate,setAddDate]=useState("");
  const[addType,setAddType]=useState("partido");
  const[pf,setPf]=useState({rival:"",location:"Casa",pts_us:"",pts_them:""});
  const[gcalMsg,setGcalMsg]=useState(null);

  const monthDate=new Date(year,month,1);
  const monthName=monthDate.toLocaleDateString("es",{month:"long",year:"numeric"});
  const firstDay=(monthDate.getDay()+6)%7; // 0=Mon
  const daysInMonth=new Date(year,month+1,0).getDate();

  const prev=()=>{if(month===0){setMonth(11);setYear(y=>y-1);}else setMonth(m=>m-1);};
  const next=()=>{if(month===11){setMonth(0);setYear(y=>y+1);}else setMonth(m=>m+1);};

  // Eventos del mes
  const yymm=`${year}-${String(month+1).padStart(2,"0")}`;
  const monthSessions=sessions.filter(s=>s.date?.startsWith(yymm));
  const monthMatches=matches.filter(m=>m.date?.startsWith(yymm));

  const eventsForDay=day=>{
    const d=`${yymm}-${String(day).padStart(2,"0")}`;
    return{
      sessions:monthSessions.filter(s=>s.date===d),
      matches:monthMatches.filter(m=>m.date===d),
    };
  };

  // Añadir partido sin resultado (planificado)
  const addMatch=()=>{
    if(!pf.rival||!addDate)return;
    const id=matches.length?Math.max(...matches.map(m=>m.id))+1:1;
    const newM={id,date:addDate,rival:pf.rival,location:pf.location,pts_us:pf.pts_us!==""?+pf.pts_us:null,pts_them:pf.pts_them!==""?+pf.pts_them:null};
    setMatches(prev=>[...prev,newM]);
    setPf({rival:"",location:"Casa",pts_us:"",pts_them:""});setShowAdd(false);
  };

  // Google Calendar export
  const gcalUrl=(title,date,desc="")=>{
    const dt=date.replace(/-/g,"");
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${dt}/${dt}&details=${encodeURIComponent(desc)}&sf=true`;
  };
  const exportAll=()=>{
    const events=[
      ...monthSessions.map(s=>({title:`Entreno: ${s.title}`,date:s.date,desc:`${s.type} · ${s.dur}'`})),
      ...monthMatches.map(m=>({title:`${m.rival} (${m.location})`,date:m.date,desc:m.pts_us!=null?`Resultado: ${m.pts_us}-${m.pts_them}`:"Partido planificado"})),
    ];
    if(!events.length){setGcalMsg("No hay eventos en este mes");setTimeout(()=>setGcalMsg(null),3000);return;}
    // Open first event, notify user to repeat for others
    events.forEach((ev,i)=>setTimeout(()=>window.open(gcalUrl(ev.title,ev.date,ev.desc),"_blank"),i*600));
    setGcalMsg(`✅ Abriendo ${events.length} evento${events.length>1?"s":""} en Google Calendar…`);
    setTimeout(()=>setGcalMsg(null),5000);
  };

  const DAYS_HEADER=["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
  const TC_COLOR={"Técnico-Táctico":"#f97316","Físico":"#3b82f6","Técnico":"#f59e0b","Táctico":"#8b5cf6","Recuperación":"#10b981","Partido":"#ef4444","Mental":"#06b6d4","Libre":"#4b5563"};

  return <div>
    <SH title="Calendario" sub="Entrenamientos y partidos · Vista mensual"
      right={<div style={{display:"flex",gap:8}}>
        <Btn onClick={()=>{setShowAdd(true);setAddDate(yymm+"-01");}} icon={<Plus size={14}/>} sm>Añadir Partido</Btn>
        <Btn onClick={exportAll} variant="ghost" icon={<ExternalLink size={14}/>} sm>→ Google Calendar</Btn>
      </div>}/>

    {gcalMsg&&<div style={{background:"rgba(16,185,129,.07)",border:"1px solid rgba(16,185,129,.3)",borderRadius:8,padding:"8px 14px",marginBottom:12,fontSize:13,color:"#10b981"}}>{gcalMsg}</div>}

    {/* Nav mensual */}
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
      <button onClick={prev} style={{width:34,height:34,borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><ChevronLeft size={16}/></button>
      <p style={{fontFamily:"Barlow Condensed",fontSize:22,fontWeight:700,color:th.text,textTransform:"capitalize",flex:1,textAlign:"center"}}>{monthName}</p>
      <button onClick={next} style={{width:34,height:34,borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:th.sub}}><ChevronRight size={16}/></button>
    </div>

    {/* Formulario añadir partido */}
    {showAdd&&<div className="card" style={{padding:18,marginBottom:14,borderColor:"#f9731640"}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:"#f97316",marginBottom:12,textTransform:"uppercase"}}>Añadir Partido al Calendario</p>
      <div style={{display:"grid",gridTemplateColumns:"150px 1fr 130px 80px 80px",gap:10,marginBottom:12}}>
        <div><Lbl>Fecha</Lbl><input type="date" value={addDate} onChange={e=>setAddDate(e.target.value)}/></div>
        <div><Lbl>Rival</Lbl><input value={pf.rival} onChange={e=>setPf(x=>({...x,rival:e.target.value}))} placeholder="Nombre del rival"/></div>
        <div><Lbl>Lugar</Lbl><select value={pf.location} onChange={e=>setPf(x=>({...x,location:e.target.value}))}><option>Casa</option><option>Fuera</option></select></div>
        <div><Lbl>Nos. (opt.)</Lbl><input type="number" value={pf.pts_us} onChange={e=>setPf(x=>({...x,pts_us:e.target.value}))} placeholder="—"/></div>
        <div><Lbl>Riv. (opt.)</Lbl><input type="number" value={pf.pts_them} onChange={e=>setPf(x=>({...x,pts_them:e.target.value}))} placeholder="—"/></div>
      </div>
      <p style={{fontSize:11,color:th.muted,marginBottom:10}}>💡 El resultado es opcional — puedes añadirlo después desde la sección Partidos</p>
      <div style={{display:"flex",gap:8}}><Btn onClick={addMatch}>Guardar</Btn><Btn onClick={()=>setShowAdd(false)} variant="ghost">Cancelar</Btn></div>
    </div>}

    {/* Calendario grid */}
    <div className="card" style={{padding:16,overflow:"hidden"}}>
      {/* Headers días semana */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,marginBottom:4}}>
        {DAYS_HEADER.map(d=><div key={d} style={{textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,padding:"6px 0"}}>{d}</div>)}
      </div>
      {/* Días */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2}}>
        {/* Espacios vacíos al inicio */}
        {Array.from({length:firstDay}).map((_,i)=><div key={`e${i}`} style={{minHeight:70}}/>)}
        {/* Días del mes */}
        {Array.from({length:daysInMonth}).map((_,i)=>{
          const day=i+1;
          const dateStr=`${yymm}-${String(day).padStart(2,"0")}`;
          const isToday=today.getFullYear()===year&&today.getMonth()===month&&today.getDate()===day;
          const evs=eventsForDay(day);
          const hasEvents=evs.sessions.length>0||evs.matches.length>0;
          return <div key={day} style={{minHeight:70,padding:4,borderRadius:8,background:isToday?"rgba(249,115,22,.08)":hasEvents?th.card2+"80":"transparent",border:`1px solid ${isToday?"rgba(249,115,22,.4)":hasEvents?th.border:th.border+"40"}`,position:"relative"}}>
            <p style={{fontFamily:"DM Mono",fontSize:11,fontWeight:isToday?700:400,color:isToday?"#f97316":th.muted,marginBottom:3}}>{day}</p>
            {evs.sessions.map(s=><div key={s.id} style={{fontSize:10,background:(TC_COLOR[s.type]||"#f97316")+"22",color:TC_COLOR[s.type]||"#f97316",borderRadius:4,padding:"2px 5px",marginBottom:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",cursor:"pointer"}} title={s.title}>
              🏀 {s.title.slice(0,16)}{s.title.length>16?"…":""}
            </div>)}
            {evs.matches.map(m=>{const res=m.pts_us!=null;const win=res&&m.pts_us>m.pts_them;return <div key={m.id} style={{fontSize:10,background:res?(win?"rgba(16,185,129,.15)":"rgba(239,68,68,.15)"):"rgba(99,102,241,.15)",color:res?(win?"#10b981":"#ef4444"):"#6366f1",borderRadius:4,padding:"2px 5px",marginBottom:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",cursor:"pointer",display:"flex",alignItems:"center",gap:3}} title={`${m.rival} · ${m.location}`}>
              <Trophy size={8}/> {m.rival.slice(0,12)}{!res&&" (pl.)"}
              {res&&<span style={{marginLeft:"auto",fontFamily:"DM Mono",fontSize:9}}>{m.pts_us}-{m.pts_them}</span>}
            </div>;})}
          </div>;
        })}
      </div>
    </div>

    {/* Leyenda */}
    <div style={{display:"flex",gap:16,marginTop:12,flexWrap:"wrap"}}>
      {[["🏀 Entrenamiento","#f97316"],["🏆 Partido jugado","#10b981"],["📅 Partido planificado","#6366f1"],["⚡ Hoy","#f97316"]].map(([l,c])=><div key={l} style={{display:"flex",alignItems:"center",gap:5}}><div style={{width:10,height:10,borderRadius:2,background:c+"40",border:`1px solid ${c}60`}}/><span style={{fontSize:11,color:th.muted}}>{l}</span></div>)}
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   14. IA ASISTENTE
══════════════════════════════════════════════════════════ */
/* ── PDF export helper ── */
function exportToPDF(title,content,subtitle,playersTable){
  const w=window.open("","_blank");
  const validPlayers=(playersTable||[]).filter(p=>p.name&&(p.pt||p.pj||p.min||p.tl_i||p.t2_i||p.t3_i||p.fc));

  // Score players: pts/pj primary, shooting pct secondary
  const scored=validPlayers.map(p=>{
    const pt=parseInt(p.pt)||0;const pj=Math.max(parseInt(p.pj)||1,1);
    const t2m=parseInt(p.t2_m)||0;const t3m=parseInt(p.t3_m)||0;const tlm=parseInt(p.tl_m)||0;
    const t2i=Math.max(parseInt(p.t2_i)||1,1);const t3i=Math.max(parseInt(p.t3_i)||1,1);
    const tli=Math.max(parseInt(p.tl_i)||1,1);
    const pct=(t2m/t2i+t3m/t3i+tlm/tli)/3;
    return{...p,_ppg:Math.round(pt/pj*10)/10,_score:pt/pj+(pct*8)};
  }).sort((a,b)=>b._score-a._score);
  const top10=scored.slice(0,10);

  const top10Html=top10.length>0?(
    '<div style="margin-bottom:22px">'
    +'<div style="font-family:Barlow Condensed,Arial;font-size:13px;font-weight:700;color:#1e3a5f;text-transform:uppercase;letter-spacing:1px;border-left:4px solid #f97316;padding-left:10px;margin-bottom:12px">Top 10 Jugadores Rivales</div>'
    +'<table style="width:100%;border-collapse:collapse;font-size:12px;font-family:Arial,sans-serif">'
    +'<thead><tr style="background:#1e3a5f;color:#fff">'
    +'<th style="padding:8px 10px;text-align:center;width:34px">Pos</th>'
    +'<th style="padding:8px 8px;text-align:center;width:30px">#</th>'
    +'<th style="padding:8px 12px;text-align:left">Jugador</th>'
    +'<th style="padding:8px 8px;text-align:center">PJ</th>'
    +'<th style="padding:8px 8px;text-align:center">PT</th>'
    +'<th style="padding:8px 8px;text-align:center">Pts/PJ</th>'
    +'<th style="padding:8px 8px;text-align:center">Min</th>'
    +'<th style="padding:8px 8px;text-align:center">%TL</th>'
    +'<th style="padding:8px 8px;text-align:center">%T2</th>'
    +'<th style="padding:8px 8px;text-align:center">%T3</th>'
    +'<th style="padding:8px 8px;text-align:center">FC</th>'
    +'</tr></thead><tbody>'
    +top10.map((p,i)=>{
      const isTop3=i<3;
      const bg=i===0?"#fff3e6":i===1?"#fff7ed":i===2?"#fffbf5":i%2===0?"#f8fafc":"#ffffff";
      const nameColor=isTop3?"#c2410c":"#1e293b";
      const ptColor=isTop3?"#ea580c":"#374151";
      const pctTL=parseInt(p.tl_i)?Math.round(parseInt(p.tl_m)/parseInt(p.tl_i)*100)+"%":"—";
      const pctT2=parseInt(p.t2_i)?Math.round(parseInt(p.t2_m)/parseInt(p.t2_i)*100)+"%":"—";
      const pctT3=parseInt(p.t3_i)?Math.round(parseInt(p.t3_m)/parseInt(p.t3_i)*100)+"%":"—";
      return '<tr style="background:'+bg+';border-left:3px solid '+(isTop3?"#f97316":"transparent")+';border-bottom:1px solid #e2e8f0">'
        +'<td style="padding:9px 10px;text-align:center;font-weight:700;font-size:13px;color:'+(isTop3?"#f97316":"#94a3b8")+'">'+(i+1)+'.</td>'
        +'<td style="padding:9px 8px;text-align:center;font-family:DM Mono,monospace;font-weight:'+(isTop3?700:400)+';color:'+nameColor+'">'+(p.num||"—")+'</td>'
        +'<td style="padding:9px 12px;font-weight:'+(isTop3?700:400)+';color:'+nameColor+'">'+(p.name||"—")+'</td>'
        +'<td style="padding:9px 8px;text-align:center;color:#64748b">'+(p.pj||"—")+'</td>'
        +'<td style="padding:9px 8px;text-align:center;font-weight:700;color:'+ptColor+'">'+(p.pt||"—")+'</td>'
        +'<td style="padding:9px 8px;text-align:center;color:'+ptColor+'">'+(p._ppg||"—")+'</td>'
        +'<td style="padding:9px 8px;text-align:center;color:#64748b">'+(p.min||"—")+'</td>'
        +'<td style="padding:9px 8px;text-align:center">'+pctTL+'</td>'
        +'<td style="padding:9px 8px;text-align:center">'+pctT2+'</td>'
        +'<td style="padding:9px 8px;text-align:center">'+pctT3+'</td>'
        +'<td style="padding:9px 8px;text-align:center;color:#64748b">'+(p.fc||"—")+'</td>'
        +'</tr>';
    }).join("")+'</tbody></table></div>'
  ):"";

  const pTable=validPlayers.length>top10.length?(
    '<div class="section"><div class="section-title">Estadísticas completas del equipo rival</div>'
    +'<table><thead><tr><th>#</th><th style="text-align:left">Jugador</th><th>PJ</th><th>PT</th><th>Min</th><th>%TL</th><th>%T2</th><th>%T3</th><th>FC</th></tr></thead>'
    +'<tbody>'+scored.slice(10).map(p=>{
      const pctTL=parseInt(p.tl_i)?Math.round(parseInt(p.tl_m)/parseInt(p.tl_i)*100)+"%":"—";
      const pctT2=parseInt(p.t2_i)?Math.round(parseInt(p.t2_m)/parseInt(p.t2_i)*100)+"%":"—";
      const pctT3=parseInt(p.t3_i)?Math.round(parseInt(p.t3_m)/parseInt(p.t3_i)*100)+"%":"—";
      return '<tr><td>'+(p.num||"")+'</td><td class="left">'+(p.name||"")+'</td>'
        +'<td>'+(p.pj||"—")+'</td><td>'+(p.pt||"—")+'</td><td>'+(p.min||"—")+'</td>'
        +'<td>'+pctTL+'</td><td>'+pctT2+'</td><td>'+pctT3+'</td><td>'+(p.fc||"—")+'</td></tr>';
    }).join("")+'</tbody></table></div>'
  ):"";

  w.document.write(pdfOpen(title)
    +pdfHeader(title,subtitle||new Date().toLocaleDateString("es"))
    +top10Html
    +pTable
    +'<div class="section">'+mdToHtml(content)+'</div>'
    +pdfClose()
  );
  w.document.close();setTimeout(()=>w.print(),400);
}

/* ── Top 10 ranking component — reutilizable ──────────────── */
function Top10Table({players,th}){
  const cols=[
    {h:"Pos",w:36,align:"center"},
    {h:"#",w:32,align:"center"},
    {h:"Jugador",w:"auto",align:"left"},
    {h:"PJ",w:40,align:"center"},
    {h:"PT",w:44,align:"center"},
    {h:"Pts/PJ",w:52,align:"center"},
    {h:"Min",w:44,align:"center"},
    {h:"%TL",w:44,align:"center"},
    {h:"%T2",w:44,align:"center"},
    {h:"%T3",w:44,align:"center"},
    {h:"FC",w:36,align:"center"},
  ];
  return <div style={{marginBottom:16,overflow:"auto"}}>
    <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:8,borderLeft:"3px solid #f97316",paddingLeft:8}}>
      Top 10 Jugadores Rivales — incluidos en el PDF
    </p>
    <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:580}}>
      <thead>
        <tr style={{background:"#1e3a5f"}}>
          {cols.map(c=><th key={c.h} style={{padding:"8px 8px",textAlign:c.align,fontFamily:"Barlow Condensed",fontSize:10,color:"#fff",fontWeight:700,textTransform:"uppercase",letterSpacing:.5,width:c.w!=="auto"?c.w:undefined}}>{c.h}</th>)}
        </tr>
      </thead>
      <tbody>
        {players.map((p,i)=>{
          const isTop3=i<3;
          const bg=isTop3?`rgba(249,115,22,${0.1-i*0.025})`:i%2===0?th.card:th.card2;
          const nameColor=isTop3?"#f97316":th.text;
          const pctTL=parseInt(p.tl_i)?Math.round(parseInt(p.tl_m)/parseInt(p.tl_i)*100)+"%":"—";
          const pctT2=parseInt(p.t2_i)?Math.round(parseInt(p.t2_m)/parseInt(p.t2_i)*100)+"%":"—";
          const pctT3=parseInt(p.t3_i)?Math.round(parseInt(p.t3_m)/parseInt(p.t3_i)*100)+"%":"—";
          return <tr key={p.id||i} style={{background:bg,borderTop:`1px solid ${th.border}`,borderLeft:`3px solid ${isTop3?"#f97316":"transparent"}`}}>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:isTop3?"#f97316":th.muted}}>{i+1}.</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,fontWeight:isTop3?700:400,color:nameColor}}>{p.num||"—"}</td>
            <td style={{padding:"9px 12px",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:isTop3?700:500,color:nameColor}}>{p.name||"—"}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.muted}}>{p.pj||"—"}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:14,fontWeight:700,color:isTop3?"#f97316":th.text}}>{p.pt||"—"}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:isTop3?"#f97316":th.sub}}>{p._ppg||"—"}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.muted}}>{p.min||"—"}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.text}}>{pctTL}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.text}}>{pctT2}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.text}}>{pctT3}</td>
            <td style={{padding:"9px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.muted}}>{p.fc||"—"}</td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

function IAAsistente(){
  const{th}=useTheme();
  const{players,matches,sessions,sesionTemplates,setSesionTemplates,setSessions,scouting,setScouting,plays,apiKey}=useData();
  const[tab,setTab]=useState("rival");
  const[selScout,setSelScout]=useState(null);

  // Análisis rival
  const[rivalName,setRivalName]=useState("");
  const[rivalJornada,setRivalJornada]=useState("");
  const[rivalFecha,setRivalFecha]=useState("");
  const[rivalLugar,setRivalLugar]=useState("");
  const[rivalFase,setRivalFase]=useState("Liga Regular");
  const[rivalText,setRivalText]=useState("");const[rivalResult,setRivalResult]=useState(null);const[rivalLoading,setRivalLoading]=useState(false);
  const rivalFileRef=useRef();
  // Fichas individuales — "A tener en cuenta" por jugador (keyed by player id)
  const[rivalNotes,setRivalNotes]=useState({});
  const[rivalNotesEditing,setRivalNotesEditing]=useState({});
  const setRivalNote=(id,val)=>setRivalNotes(prev=>({...prev,[id]:val}));
  // Análisis colectivo estructurado
  const[analisisAtaque,setAnalisisAtaque]=useState("");
  const[analisisDefensa,setAnalisisDefensa]=useState("");
  const[clavesAtaque,setClavesAtaque]=useState("");
  const[clavesDefensa,setClavesDefensa]=useState("");
  const[rivalMensaje,setRivalMensaje]=useState("");
  // Stats de jugadores del rival para scouting
  const emptyRP=()=>({pj:"",pt:"",min:"",tl_i:"",tl_m:"",t2_i:"",t2_m:"",t3_i:"",t3_m:"",fc:""});
  const defaultRP=()=>[
    {id:1, num:"4", name:"Jugador 1", ...emptyRP()},
    {id:2, num:"7", name:"Jugador 2", ...emptyRP()},
    {id:3, num:"11",name:"Jugador 3", ...emptyRP()},
    {id:4, num:"14",name:"Jugador 4", ...emptyRP()},
    {id:5, num:"21",name:"Jugador 5", ...emptyRP()},
    {id:6, num:"8", name:"Jugador 6", ...emptyRP()},
    {id:7, num:"15",name:"Jugador 7", ...emptyRP()},
    {id:8, num:"3", name:"Jugador 8", ...emptyRP()},
    {id:9, num:"23",name:"Jugador 9", ...emptyRP()},
    {id:10,num:"33",name:"Jugador 10",...emptyRP()},
    {id:11,num:"9", name:"Jugador 11",...emptyRP()},
    {id:12,num:"17",name:"Jugador 12",...emptyRP()},
  ];
  const[rivalPlayers,setRivalPlayers]=useState(defaultRP());
  const setRP=(id,field,val)=>setRivalPlayers(prev=>prev.map(p=>p.id===id?{...p,[field]:val}:p));
  const addRP=()=>setRivalPlayers(prev=>[...prev,{id:Date.now(),num:"",name:`Jugador ${prev.length+1}`,...emptyRP()}]);
  const delRP=id=>setRivalPlayers(prev=>prev.filter(p=>p.id!==id));
  const resetRival=()=>{
    setRivalName("");setRivalJornada("");setRivalFecha("");setRivalLugar("");setRivalFase("Liga Regular");
    setRivalText("");setRivalResult(null);setRivalPlayers(defaultRP());setRivalNotes({});setRivalNotesEditing({});
    setAnalisisAtaque("");setAnalisisDefensa("");setClavesAtaque("");setClavesDefensa("");setRivalMensaje("");
    setSelScout(null);if(rivalFileRef.current)rivalFileRef.current.value="";
  };

  // Generador sesión
  const[sesObj,setSesObj]=useState("");const[sesDur,setSesDur]=useState("90");const[sesFocus,setSesFocus]=useState("Técnico-Táctico");
  const[sesDate,setSesDate]=useState(()=>new Date().toISOString().split("T")[0]);
  const[sesResult,setSesResult]=useState(null);const[sesLoading,setSesLoading]=useState(false);
  const[sesSaved,setSesSaved]=useState(false);

  // Resumen temporada
  const[resResult,setResResult]=useState(null);const[resLoading,setResLoading]=useState(false);

  const noKey=!apiKey;

  const analyzeRival=async()=>{
    if(noKey){setRivalResult({error:"Configura tu API Key en ⚙️ Ajustes del sidebar."});return;}
    if(!rivalText.trim()&&!rivalFileRef.current?.files?.[0]){setRivalResult({error:"Introduce información del rival o sube un PDF."});return;}
    setRivalLoading(true);setRivalResult(null);setSelScout(null);

    // ¿El usuario ya rellenó jugadores manualmente?
    const hasManualPlayers=rivalPlayers.some(p=>
      (p.name.trim()&&!p.name.match(/^Jugador \d+$/))||p.pt||p.pj||p.tl_i||p.t2_i||p.t3_i
    );

    try{
      const content=[];
      if(rivalFileRef.current?.files?.[0]){
        const f=rivalFileRef.current.files[0];
        const base64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=ev=>res(ev.target.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(f);});
        content.push({type:"document",source:{type:"base64",media_type:"application/pdf",data:base64}});
      }
      // Build rich player context for AI
      const playersForAI=hasManualPlayers
        ?rivalPlayers.filter(p=>p.name.trim()&&(!p.name.match(/^Jugador \d+$/)||p.pt||p.pj))
        :[];
      const rpStr=playersForAI.map(p=>{
        const pj=p.pj?` PJ:${p.pj}`:"";const pt=p.pt?` PT:${p.pt}`:"";const min=p.min?` Min:${p.min}`:"";
        const pctTL=parseInt(p.tl_i)?` %TL:${Math.round(parseInt(p.tl_m)/parseInt(p.tl_i)*100)}%`:(p.tl_i?` TL:${p.tl_m}/${p.tl_i}`:"");
        const pctT2=parseInt(p.t2_i)?` %T2:${Math.round(parseInt(p.t2_m)/parseInt(p.t2_i)*100)}%`:(p.t2_i?` T2:${p.t2_m}/${p.t2_i}`:"");
        const pctT3=parseInt(p.t3_i)?` %T3:${Math.round(parseInt(p.t3_m)/parseInt(p.t3_i)*100)}%`:(p.t3_i?` T3:${p.t3_m}/${p.t3_i}`:"");
        const ppg=parseInt(p.pt)&&parseInt(p.pj)?` Pts/pj:${Math.round(parseInt(p.pt)/parseInt(p.pj)*10)/10}`:"";
        const fc=p.fc?` FC:${p.fc}`:"";
        const pos=p.pos?` [${p.pos}]`:"";
        const existingNote=rivalNotes[p.id]?` NOTA_EXISTENTE:"${rivalNotes[p.id].slice(0,100)}":`:"";
        return `  #${p.num}${pos} ${p.name}${pj}${pt}${ppg}${min}${pctTL}${pctT2}${pctT3}${fc}${existingNote}`;
      }).join("\n");

      const playsCtx=plays&&plays.length>0
        ?"\n\nJugadas disponibles en nuestro Playbook:\n"+plays.map(p=>"- "+p.name+" ("+p.cat+"): "+(p.desc?.slice(0,80)||"")).join("\n")
        :"";

      const rivalIntro=(rivalName?"Rival: "+rivalName+".\n":"")+(rivalJornada?"Jornada: "+rivalJornada+". ":"")+(rivalFecha?"Fecha: "+rivalFecha+". ":"")+(rivalLugar?"Lugar: "+rivalLugar+".\n":"\n")+(rivalFase?"Fase: "+rivalFase+"\n":"")+(rivalText?"Información general:\n"+rivalText+"\n\n":"")+(rpStr?"Estadísticas de jugadores (con porcentajes calculados):\n"+rpStr+"\n\n":"");
      const playsRec=playsCtx?"\n- JUGADAS RECOMENDADAS: elige 2-3 jugadas de nuestro Playbook que encajen contra este rival":"";
      const jsonInstr=!hasManualPlayers?"\n\nAdemás, si encuentras jugadores identificables en el PDF, extráelos al FINAL en este bloque JSON (una sola línea):\nPLAYERS_JSON:[{\"num\":\"4\",\"name\":\"Apellido\",\"pj\":\"15\",\"pt\":\"\",\"min\":\"350\",\"tl_i\":\"30\",\"tl_m\":\"18\",\"t2_i\":\"120\",\"t2_m\":\"70\",\"t3_i\":\"40\",\"t3_m\":\"10\",\"fc\":\"25\"}]\nIMPORTANTE: Excluye entradas anónimas (ej: 'J Jugadors/es inscrits/es a mà', totales de equipo, etc.).\nSi no hay datos suficientes omite PLAYERS_JSON.":"";

      // ── LLAMADA 1: Análisis colectivo + secciones + PLAYERS_JSON ──
      const promptAnalisis=rivalIntro+`Eres el preparador de Tololiver Basketball Coach. Genera un informe de scouting profesional en español.

Genera EXACTAMENTE estas secciones con estos títulos:

ANÁLISIS COLECTIVO:
(2-3 párrafos: balance de temporada, estilo de juego, puntos fuertes y débiles del equipo)

ATAQUE RIVAL:
(8-10 puntos numerados: sistemas ofensivos, bloqueos directos, tiradores, penetradores, tendencias)

DEFENSA RIVAL:
(5-7 puntos numerados: sistema defensivo, vulnerabilidades, zonas débiles, cómo nos pueden presionar)

CLAVES DEL PARTIDO — ATAQUE:
(6-8 puntos numerados: qué debemos hacer nosotros en ataque para ganar este partido específico)

CLAVES DEL PARTIDO — DEFENSA:
(6-8 puntos numerados: qué debemos hacer nosotros en defensa para ganar este partido)
`+(playsRec?playsRec+"\n":"")+`
Sé muy específico, usa los datos de estadísticas y redacta como un scout profesional.`+jsonInstr+playsCtx;

      const contentAnalisis=[...content,{type:"text",text:promptAnalisis}];
      const data1=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:3000,messages:[{role:"user",content:contentAnalisis}]});
      let fullText=data1.content?.find(b=>b.type==="text")?.text||"Sin respuesta.";

      // ── Extraer PLAYERS_JSON primero (necesitamos los IDs nuevos para mapear fichas) ──
      let extractedPlayers=null;
      if(!hasManualPlayers){
        const pjIdx=fullText.indexOf("PLAYERS_JSON:");
        if(pjIdx>=0){
          let raw=fullText.slice(pjIdx+"PLAYERS_JSON:".length).trim();
          const arrStart=raw.indexOf("[");
          if(arrStart>=0){
            raw=raw.slice(arrStart).replace(/\r?\n/g," ").replace(/\s+/g," ");
            let depth=0,end=-1;
            for(let i=0;i<raw.length;i++){if(raw[i]==="[")depth++;else if(raw[i]==="]"){depth--;if(depth===0){end=i;break;}}}
            let jsonStr=end>=0?raw.slice(0,end+1):raw;
            if(end<0){const lastObj=jsonStr.lastIndexOf("}");if(lastObj>=0)jsonStr=jsonStr.slice(0,lastObj+1)+"]";}
            try{
              const parsed=JSON.parse(jsonStr);
              if(Array.isArray(parsed)&&parsed.length>0){
                const ANON=[/jugador[s]?\s*\/?\s*es\s+inscrits/i,/inscrit[s]?\s*\/?\s*es/i,/a\s+m[àa]/i,/^jugador\s+an[oò]nim/i,/^total/i,/^\s*j\s+jugador/i];
                const isAnon=n=>{const t=(n||"").trim();return !t||t.length<3||t.split(/\s+/).filter(Boolean).length<2||ANON.some(r=>r.test(t));};
                const ts=Date.now();
                extractedPlayers=parsed.filter(p=>!isAnon(p.name)).map((p,i)=>({
                  id:ts+i,num:p.num||String(i+1),name:(p.name||`Jugador ${i+1}`).trim(),
                  pj:p.pj||"",pt:p.pt||"",min:p.min||"",tl_i:p.tl_i||"",tl_m:p.tl_m||"",
                  t2_i:p.t2_i||"",t2_m:p.t2_m||"",t3_i:p.t3_i||"",t3_m:p.t3_m||"",fc:p.fc||"",
                }));
                if(extractedPlayers.length===0)extractedPlayers=null;
              }
            }catch(e){console.warn("PLAYERS_JSON parse:",e.message);}
          }
        }
      }
      // La fuente de jugadores activos: los recién extraídos O los que ya hay en rivalPlayers
      const activePlayers=extractedPlayers||rivalPlayers;

      // ── Extraer FICHAS individuales — mapeadas contra activePlayers ──
      const fichasExtracted={};
      const fichaRegex=/FICHA_INICIO\s+([\s\S]*?)FICHA_FIN/g;
      let fichaMatch;
      while((fichaMatch=fichaRegex.exec(fullText))!==null){
        const bloque=fichaMatch[1];
        const numMatch=bloque.match(/NUM:\s*(\S+)/);
        const nomMatch=bloque.match(/NOMBRE:\s*(.+)/);
        const notasMatch=bloque.match(/NOTAS:\s*([\s\S]+)/);
        if(numMatch&&notasMatch){
          const num=(numMatch[1]||"").trim();
          const nombre=(nomMatch?nomMatch[1]:"").trim();
          const notas=notasMatch[1].replace(/FICHA_FIN[\s\S]*/,"").trim();
          // Buscar jugador en activePlayers (nuevos IDs)
          const player=activePlayers.find(p=>
            String(p.num)===String(num)||
            (nombre&&p.name.toLowerCase().includes(nombre.split(" ")[0].toLowerCase()))||
            (nombre&&nombre.toLowerCase().includes(p.name.toLowerCase().split(" ")[0]))
          );
          if(player){
            fichasExtracted[player.id]=notas;
          } else {
            fichasExtracted["_num_"+num]=notas; // fallback por dorsal
          }
        }
      }

      // Remove FICHA_ blocks from visible text
      const textClean=fullText.replace(/FICHA_INICIO[\s\S]*?FICHA_FIN/g,"").replace(/PLAYERS_JSON:[\s\S]*/,"").trim();
      const extractSection=(text,titulo)=>{
        const re=new RegExp(titulo+"[:\\s]*([\\s\\S]*?)(?=ANÁLISIS COLECTIVO:|ATAQUE RIVAL:|DEFENSA RIVAL:|CLAVES DEL PARTIDO — ATAQUE:|CLAVES DEL PARTIDO — DEFENSA:|JUGADAS RECOMENDADAS:|FICHA_INICIO|PLAYERS_JSON:|$)","i");
        const m=text.match(re);
        return m?m[1].trim():"";
      };
      const aiColectivo=extractSection(fullText,"ANÁLISIS COLECTIVO:");
      const aiAtaque=extractSection(fullText,"ATAQUE RIVAL:");
      const aiDefensa=extractSection(fullText,"DEFENSA RIVAL:");
      const aiClavesAtaque=extractSection(fullText,"CLAVES DEL PARTIDO — ATAQUE:");
      const aiClavesDefensa=extractSection(fullText,"CLAVES DEL PARTIDO — DEFENSA:");

      // Auto-fill structured fields only if user hasn't filled them
      if(aiAtaque&&!analisisAtaque.trim())setAnalisisAtaque(aiAtaque);
      if(aiDefensa&&!analisisDefensa.trim())setAnalisisDefensa(aiDefensa);
      if(aiClavesAtaque&&!clavesAtaque.trim())setClavesAtaque(aiClavesAtaque);
      if(aiClavesDefensa&&!clavesDefensa.trim())setClavesDefensa(aiClavesDefensa);

      // Auto-fill rivalNotes with extracted fichas (don't overwrite manually entered notes)
      if(Object.keys(fichasExtracted).length>0){
        setRivalNotes(prev=>{
          const updated={...prev};
          Object.entries(fichasExtracted).forEach(([id,notas])=>{
            if(!updated[id]||updated[id].trim()==="") updated[id]=notas;
          });
          return updated;
        });
      }

      // Update rivalPlayers if we extracted new ones from PDF
      if(extractedPlayers&&extractedPlayers.length>0) setRivalPlayers(extractedPlayers);

      // ── LLAMADA 2: Fichas individuales (llamada separada para no recortar) ──
      const fichasPlayers=extractedPlayers||rivalPlayers.filter(p=>p.name&&!p.name.match(/^Jugador \d+$/)&&(p.pt||p.pj||p.min));
      if(fichasPlayers.length>0){
        // Top 10 por pts/pj para no exceder tokens
        const fichasTop=fichasPlayers.map(p=>({...p,_ppg:parseInt(p.pt)&&parseInt(p.pj)?parseInt(p.pt)/Math.max(parseInt(p.pj),1):0}))
          .sort((a,b)=>b._ppg-a._ppg).slice(0,10);
        const fichasContext=fichasTop.map(p=>{
          const pctTL=parseInt(p.tl_i)?Math.round(parseInt(p.tl_m)/parseInt(p.tl_i)*100)+"%":"—";
          const pctT2=parseInt(p.t2_i)?Math.round(parseInt(p.t2_m)/parseInt(p.t2_i)*100)+"%":"—";
          const pctT3=parseInt(p.t3_i)?Math.round(parseInt(p.t3_m)/parseInt(p.t3_i)*100)+"%":"—";
          const ppg=p._ppg?Math.round(p._ppg*10)/10:"";
          return `#${p.num} ${p.name}${p.pos?" ["+p.pos+"]":""}: PJ:${p.pj||"?"} PT:${p.pt||"?"} Pts/pj:${ppg||"?"} Min:${p.min||"?"} %TL:${pctTL} %T2:${pctT2} %T3:${pctT3} FC:${p.fc||"?"}`;
        }).join("\n");

        const promptFichas=`Eres el preparador de Tololiver Basketball Coach analizando al equipo "${rivalName||"rival"}".

Estadísticas de los jugadores del rival:
${fichasContext}

Información adicional: ${rivalText||"No hay información adicional."}

Para CADA jugador listado arriba genera una ficha táctica usando EXACTAMENTE este formato:

FICHA_INICIO
NUM: [dorsal]
NOMBRE: [nombre exacto del jugador]
NOTAS:
- [Análisis ofensivo: zonas de tiro, movimientos favoritos, porcentajes destacados con números reales]
- [Cómo defenderle: qué hacer para neutralizarle, guardia, ayudas, presión]
- [Sus debilidades: carencias técnicas, mano mala, situaciones donde pierde protagonismo]
- [Situaciones especiales: bloqueos directos, tiros libres, transición, faltas]
- [Dato clave concreto usando sus estadísticas reales: ej "TL 75% — muy seguro en la línea" o "T3 22% — no es tirador"]
FICHA_FIN

Genera UNA ficha por cada jugador. Sé muy específico y usa los datos estadísticos reales.`;

        const contentFichas2=[...content,{type:"text",text:promptFichas}];
        try{
          const data2=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:5000,messages:[{role:"user",content:contentFichas2}]});
          const fichasText=data2.content?.find(b=>b.type==="text")?.text||"";
          const fichaRegex2=/FICHA_INICIO\s+([\s\S]*?)FICHA_FIN/g;
          let fm2;
          while((fm2=fichaRegex2.exec(fichasText))!==null){
            const bloque=fm2[1];
            const numM=bloque.match(/NUM:\s*(\S+)/);
            const nomM=bloque.match(/NOMBRE:\s*(.+)/);
            const notasM=bloque.match(/NOTAS:\s*([\s\S]+)/);
            if(numM&&notasM){
              const num=(numM[1]||"").trim();
              const nombre=(nomM?nomM[1]:"").trim();
              const notas=notasM[1].replace(/FICHA_FIN[\s\S]*/,"").trim();
              const player=fichasTop.find(p=>String(p.num)===String(num)||(nombre&&p.name.toLowerCase().includes(nombre.split(" ")[0].toLowerCase())));
              if(player){
                fichasExtracted[player.id]=notas;
              } else {
                fichasExtracted["_num_"+num]=notas;
              }
            }
          }
        }catch(e2){console.warn("Fichas call error:",e2.message);}
      }

      setRivalResult({text:aiColectivo||textClean,rival:rivalName||"Sin nombre",saved:false,playersExtracted:!!extractedPlayers,players:extractedPlayers||null,fichasCount:Object.keys(fichasExtracted).length});
    }catch(e){setRivalResult({error:e.message});}
    setRivalLoading(false);
    if(rivalFileRef.current)rivalFileRef.current.value="";
  };

  const saveScoutReport=()=>{
    if(!rivalResult||rivalResult.error||rivalResult.saved)return;
    // Siempre guardar rivalPlayers completo (tiene todos los datos actualizados) + notas
    const playersWithNotes=rivalPlayers.map(p=>{const nk=rivalNotes[p.id]!==undefined?p.id:("_num_"+p.num);return{...p,notes:rivalNotes[nk]||""};});
    setScouting(prev=>[{
      id:Date.now(),
      rival:rivalResult.rival||"Sin nombre",
      date:new Date().toISOString().split("T")[0],
      jornada:rivalJornada,fecha:rivalFecha,lugar:rivalLugar,fase:rivalFase,
      text:rivalResult.text,
      players:playersWithNotes,
      analisisAtaque,analisisDefensa,clavesAtaque,clavesDefensa,rivalMensaje,
    },...prev]);
    setRivalResult(r=>({...r,saved:true}));
  };
  const delScout=id=>setScouting(prev=>prev.filter(s=>s.id!==id));

  // PDF profesional — bloques verticales, sin símbolos markdown
  const exportScoutPDF=(sc)=>{
    const players=sc.players||[];
    const validP=players.filter(p=>p.name&&p.name.trim()&&(parseInt(p.pt)||parseInt(p.pj)||parseInt(p.min)||parseInt(p.tl_i)||parseInt(p.t2_i)||parseInt(p.t3_i)||parseInt(p.fc)));
    const scored=validP.map(p=>{
      const pt=parseInt(p.pt)||0;const pj=Math.max(parseInt(p.pj)||1,1);
      const t2m=parseInt(p.t2_m)||0;const t3m=parseInt(p.t3_m)||0;const tlm=parseInt(p.tl_m)||0;
      const t2i=Math.max(parseInt(p.t2_i)||1,1);const t3i=Math.max(parseInt(p.t3_i)||1,1);const tli=Math.max(parseInt(p.tl_i)||1,1);
      return{...p,_ppg:Math.round(pt/pj*10)/10,_score:pt/pj+((t2m/t2i+t3m/t3i+tlm/tli)/3)*8};
    }).sort((a,b)=>b._score-a._score);

    const pct=(n,d)=>parseInt(d)?Math.round(parseInt(n)/parseInt(d)*100)+"%":"—";

    // Strip markdown symbols: **, __, ##, #, leading dashes used as bullets → keep text clean
    const cleanMd=(txt="")=>txt
      .replace(/\*\*(.*?)\*\*/g,"$1")   // **bold** → bold
      .replace(/__(.*?)__/g,"$1")        // __bold__ → bold
      .replace(/^#{1,3}\s*/gm,"")        // ## headings
      .replace(/^[-•]\s/gm,"— ")         // - bullet → — bullet
      .replace(/\n{3,}/g,"\n\n")         // triple+ newlines → double
      .trim();

    // Section block — vertical, full width
    const bloque=(titulo,contenido)=>{
      const txt=cleanMd(contenido||"");
      if(!txt)return "";
      return `<div style="break-inside:avoid;margin-bottom:20px">
        <div style="font-family:'Barlow Condensed',Arial,sans-serif;font-size:14px;font-weight:700;color:#1e3a5f;text-transform:uppercase;letter-spacing:1px;border-left:4px solid #f97316;padding:4px 0 4px 12px;margin-bottom:10px;background:#f8fafc">${titulo}</div>
        <div style="font-size:12px;line-height:1.85;color:#1e293b;white-space:pre-wrap;padding:0 4px">${txt}</div>
      </div>`;
    };

    // ── TOP 10 TABLE ──────────────────────────────────────────────
    const tableHtml=scored.length>0?`
      <div style="margin-bottom:24px">
        <div style="font-family:'Barlow Condensed',Arial,sans-serif;font-size:14px;font-weight:700;color:#1e3a5f;text-transform:uppercase;letter-spacing:1px;border-left:4px solid #f97316;padding:4px 0 4px 12px;margin-bottom:10px;background:#f8fafc">Top 10 Jugadores Rivales</div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;font-family:Arial,sans-serif">
          <thead><tr style="background:#1e3a5f;color:#fff">
            <th style="padding:7px 8px;text-align:center;width:28px">Pos</th>
            <th style="padding:7px 6px;text-align:center;width:26px">#</th>
            <th style="padding:7px 12px;text-align:left">Jugador</th>
            <th style="padding:7px 8px;text-align:center">PJ</th>
            <th style="padding:7px 8px;text-align:center">PT</th>
            <th style="padding:7px 8px;text-align:center">Pts/PJ</th>
            <th style="padding:7px 8px;text-align:center">Min</th>
            <th style="padding:7px 8px;text-align:center">%TL</th>
            <th style="padding:7px 8px;text-align:center">%T2</th>
            <th style="padding:7px 8px;text-align:center">%T3</th>
            <th style="padding:7px 8px;text-align:center">FC</th>
          </tr></thead>
          <tbody>${scored.slice(0,10).map((p,i)=>{
            const isTop3=i<3;
            const bg=i===0?"#fff3e6":i===1?"#fff7ed":i===2?"#fffbf5":i%2===0?"#f8fafc":"#ffffff";
            return `<tr style="background:${bg};border-left:3px solid ${isTop3?"#f97316":"transparent"};border-bottom:1px solid #e2e8f0">
              <td style="padding:8px;text-align:center;font-weight:700;font-size:13px;color:${isTop3?"#f97316":"#94a3b8"}">${i+1}.</td>
              <td style="padding:8px 6px;text-align:center;font-weight:${isTop3?700:400};color:${isTop3?"#c2410c":"#374151"}">${p.num||"—"}</td>
              <td style="padding:8px 12px;font-weight:${isTop3?700:400};color:${isTop3?"#c2410c":"#1e293b"}">${p.name||"—"}</td>
              <td style="padding:8px;text-align:center;color:#64748b">${p.pj||"—"}</td>
              <td style="padding:8px;text-align:center;font-weight:700;color:${isTop3?"#ea580c":"#374151"}">${p.pt||"—"}</td>
              <td style="padding:8px;text-align:center;color:${isTop3?"#ea580c":"#374151"}">${p._ppg||"—"}</td>
              <td style="padding:8px;text-align:center;color:#64748b">${p.min||"—"}</td>
              <td style="padding:8px;text-align:center">${pct(p.tl_m,p.tl_i)}</td>
              <td style="padding:8px;text-align:center">${pct(p.t2_m,p.t2_i)}</td>
              <td style="padding:8px;text-align:center">${pct(p.t3_m,p.t3_i)}</td>
              <td style="padding:8px;text-align:center;color:#64748b">${p.fc||"—"}</td>
            </tr>`;
          }).join("")}</tbody>
        </table>
      </div>`:"";

    // ── FICHAS INDIVIDUALES ───────────────────────────────────────
    const fichasHtml=scored.filter(p=>p.notes&&p.notes.trim()).map(p=>`
      <div style="break-inside:avoid;border:1px solid #e2e8f0;border-radius:6px;overflow:hidden;margin-bottom:14px">
        <div style="background:#1e3a5f;padding:10px 16px">
          <table style="width:100%;border-collapse:collapse">
            <tr>
              <td style="width:44px;vertical-align:middle">
                <div style="width:36px;height:36px;border-radius:18px;background:#f97316;text-align:center;line-height:36px;font-family:Barlow Condensed,Arial;font-size:17px;font-weight:800;color:#fff">${p.num||"?"}</div>
              </td>
              <td style="vertical-align:middle;padding-left:8px">
                <div style="font-family:Barlow Condensed,Arial;font-size:16px;font-weight:700;color:#fff;text-transform:uppercase">${p.name||""}</div>
                <div style="font-size:10px;color:rgba(255,255,255,.7);margin-top:2px">${[p.pos,p.pt?"PT: "+p.pt+(p._ppg?" ("+p._ppg+" pts/pj)":""):""].filter(Boolean).join("  ·  ")}</div>
              </td>
              <td style="text-align:right;vertical-align:middle;color:rgba(255,255,255,.85);font-size:11px;white-space:nowrap">
                ${[p.tl_i?"TL: "+pct(p.tl_m,p.tl_i):"",p.t2_i?"T2: "+pct(p.t2_m,p.t2_i):"",p.t3_i?"T3: "+pct(p.t3_m,p.t3_i):""].filter(Boolean).join("  ")}
              </td>
            </tr>
          </table>
        </div>
        <div style="padding:12px 16px;font-size:12px;line-height:1.85;color:#1e293b;white-space:pre-wrap;background:#fff">${cleanMd(p.notes)}</div>
      </div>`).join("");

    // ── ANÁLISIS COLECTIVO — todos en vertical ────────────────────
    const analisisBlocks=[
      bloque("Análisis colectivo del rival",sc.text),
      bloque("Ataque rival",sc.analisisAtaque),
      bloque("Defensa rival",sc.analisisDefensa),
      bloque("Claves del partido — Ataque",sc.clavesAtaque),
      bloque("Claves del partido — Defensa",sc.clavesDefensa),
      sc.rivalMensaje?`<div style="background:#fff7ed;border-left:4px solid #f97316;border-radius:4px;padding:14px 18px;font-size:12px;font-style:italic;color:#1e293b;margin-top:8px">${cleanMd(sc.rivalMensaje)}</div>`:"",
    ].filter(Boolean).join("");

    const subtitle=[sc.fase,sc.jornada,sc.fecha,sc.lugar].filter(Boolean).join(" · ")||sc.date||"";
    const w=window.open("","_blank");
    w.document.write(pdfOpen(`Scouting — ${sc.rival}`)
      +pdfHeader(`SCOUTING — ${(sc.rival||"").toUpperCase()}`,subtitle)
      +tableHtml
      +(fichasHtml?`<div style="margin-bottom:24px"><div style="font-family:'Barlow Condensed',Arial,sans-serif;font-size:14px;font-weight:700;color:#1e3a5f;text-transform:uppercase;letter-spacing:1px;border-left:4px solid #f97316;padding:4px 0 4px 12px;margin-bottom:14px;background:#f8fafc">Fichas individuales</div>${fichasHtml}</div>`:"")
      +`<div>${analisisBlocks}</div>`
      +pdfClose());
    w.document.close();setTimeout(()=>w.print(),400);
  };

  const generateSession=async()=>{
    if(noKey){setSesResult({error:"Configura tu API Key en ⚙️ Ajustes."});return;}
    if(!sesObj.trim()){setSesResult({error:"Describe el objetivo del entrenamiento."});return;}
    setSesLoading(true);setSesResult(null);setSesSaved(false);
    try{
      const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:1000,messages:[{role:"user",content:`Eres entrenador de baloncesto. Genera sesión completa:\n- Duración: ${sesDur} min\n- Tipo: ${sesFocus}\n- Objetivo: ${sesObj}\n- Nivel: Sénior amateur\n\nIncluye:\n1. TÍTULO (una línea, descriptivo)\n2. CALENTAMIENTO\n3. PARTE PRINCIPAL: 3-4 ejercicios\n4. VUELTA A LA CALMA\n5. PUNTOS CLAVE\n\nFormato práctico.`}]});
      const text=data.content?.find(b=>b.type==="text")?.text||"Sin respuesta.";
      // Extract title from first line
      const lines=text.split("\n").filter(l=>l.trim());
      const titleRaw=lines[0]?.replace(/^#+\s*/,"").replace(/^1\.\s*/,"").replace(/^TÍTULO[:\s]*/i,"").trim()||sesObj;
      setSesResult({text,title:titleRaw,date:sesDate,type:sesFocus,dur:+sesDur,obj:sesObj});
    }catch(e){setSesResult({error:e.message});}
    setSesLoading(false);
  };

  const saveSessionToCalendar=()=>{
    if(!sesResult||sesResult.error)return;
    const id=sessions.length?Math.max(...sessions.map(s=>s.id))+1:1;
    const exsList=sesResult.text.split("\n").filter(l=>l.trim()&&l.length>10&&!l.startsWith("#")).slice(0,12);
    setSessions(prev=>[...prev,{id,date:sesResult.date,time:"",type:sesResult.type,dur:sesResult.dur,title:sesResult.title,exs:exsList,exObjs:[],notes:sesResult.text,images:[]}]);
    setSesSaved(true);
  };
  const saveSessionAsTemplate=()=>{
    if(!sesResult||sesResult.error)return;
    const id=Date.now();
    const exs=sesResult.text.split("\n").filter(l=>l.trim()&&l.length>10).slice(0,12).join("\n");
    setSesionTemplates(prev=>[...prev,{id,name:sesResult.title,type:sesResult.type,dur:sesResult.dur,title:sesResult.title,exs,notes:sesResult.text}]);
  };

  const generateResumen=async()=>{
    if(noKey){setResResult({error:"Configura tu API Key en ⚙️ Ajustes."});return;}
    setResLoading(true);setResResult(null);
    try{
      const played=matches.filter(m=>m.pts_us!=null);
      const wins=played.filter(m=>m.pts_us>m.pts_them).length;
      const active=players.filter(p=>p.active);
      const statsStr=active.map(p=>{const c=calcStats(p);return `${p.name}: PJ ${p.pj}, PTS/P ${c.pts_p}, T2% ${c.t2_pct}%, T3% ${c.t3_pct}%, TL% ${c.tl_pct}%`;}).join("\n");
      const matchStr=played.slice(-10).map(m=>`${m.date} vs ${m.rival}: ${m.pts_us}-${m.pts_them} (${m.pts_us>m.pts_them?"V":"D"})`).join("\n");
      const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:1400,messages:[{role:"user",content:`Eres analista de Tololiver Basketball Coach. Informe narrativo:\n\nRESULTADOS (${wins}V-${played.length-wins}D):\n${matchStr||"Sin partidos registrados"}\n\nESTADÍSTICAS:\n${statsStr||"Sin datos"}\n\nSESIONES: ${sessions.length}\n\nIncluye:\n1. RESUMEN EJECUTIVO\n2. ANÁLISIS OFENSIVO\n3. ANÁLISIS DEFENSIVO\n4. JUGADORES DESTACADOS\n5. ÁREAS DE MEJORA\n6. CONCLUSIÓN\n\nTono profesional, datos reales.`}]});
      setResResult({text:data.content?.find(b=>b.type==="text")?.text||"Sin respuesta."});
    }catch(e){setResResult({error:e.message});}
    setResLoading(false);
  };

  const ResultBox=({result,loading,onPDF,pdfTitle})=>{
    if(loading)return <div style={{textAlign:"center",padding:"40px 0"}}><Loader size={28} color="#f97316" style={{animation:"spin 1s linear infinite",margin:"0 auto 14px",display:"block"}}/><p style={{color:th.muted,fontSize:13}}>La IA está analizando…</p></div>;
    if(!result)return null;
    if(result.error)return <div style={{background:"rgba(239,68,68,.07)",border:"1px solid rgba(239,68,68,.25)",borderRadius:8,padding:"12px 16px",fontSize:13,color:"#ef4444"}}>{result.error}</div>;
    return <div>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:8}}>
        <button onClick={()=>exportToPDF(pdfTitle,result.text,pdfTitle)} style={{display:"flex",alignItems:"center",gap:6,padding:"6px 14px",borderRadius:8,border:"1px solid rgba(249,115,22,.4)",background:"rgba(249,115,22,.07)",cursor:"pointer",color:"#f97316",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
          <Printer size={13}/>Descargar PDF
        </button>
      </div>
      <div style={{background:th.card2,borderRadius:10,padding:20,border:`1px solid ${th.border}`,fontSize:13,color:th.text,lineHeight:1.8,whiteSpace:"pre-wrap",maxHeight:520,overflowY:"auto"}}>{result.text}</div>
    </div>;
  };

  return <div>
    <SH title="IA Asistente" sub="Análisis táctico · Sesiones · Resumen de temporada"/>
    {noKey&&<div style={{background:"rgba(245,158,11,.07)",border:"1px solid rgba(245,158,11,.3)",borderRadius:10,padding:"12px 16px",marginBottom:16,fontSize:13,color:"#f59e0b"}}>
      ⚙️ Configura tu API Key de Anthropic en el botón <strong>⚙️ API Key</strong> del sidebar.
    </div>}
    <TB tabs={[["rival","🏀 Análisis Rival"],["sesion","📋 Generador de Sesión"],["resumen","📊 Resumen Temporada"]]} active={tab} onChange={setTab}/>

    {tab==="rival"&&<div>
      {/* Historial de informes — cabecera horizontal */}
      {scouting.length>0&&<div style={{marginBottom:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>
          Historial de informes <span style={{color:"#f97316"}}>({scouting.length})</span>
        </p>
        <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:4}}>
          {scouting.map(s=>(
            <div key={s.id}
              onClick={()=>{setSelScout(selScout?.id===s.id?null:s);setRivalResult(null);}}
              style={{flexShrink:0,padding:"8px 14px",borderRadius:8,background:selScout?.id===s.id?"rgba(249,115,22,.1)":th.card2,
                border:`1px solid ${selScout?.id===s.id?"#f97316":th.border}`,cursor:"pointer",minWidth:140,maxWidth:180,position:"relative"}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:selScout?.id===s.id?"#f97316":th.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.rival}</p>
              <p style={{fontFamily:"DM Mono",fontSize:9,color:th.muted,marginTop:2}}>{s.date}</p>
              <button onClick={e=>{e.stopPropagation();delScout(s.id);if(selScout?.id===s.id)setSelScout(null);}}
                style={{position:"absolute",top:4,right:4,width:18,height:18,borderRadius:4,border:"none",background:"transparent",cursor:"pointer",color:"#ef4444",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10}}>✕</button>
            </div>
          ))}
        </div>
      </div>}

      {/* Contenido principal — ancho completo */}
      <div>
        {/* ── CABECERA DEL PARTIDO ─────────────────────────────── */}
        <div className="card" style={{padding:20,marginBottom:14}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5}}>Datos del partido</p>
            <button onClick={resetRival} style={{display:"flex",alignItems:"center",gap:6,padding:"5px 14px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:12,color:th.sub,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
              <RotateCcw size={12}/>Nuevo informe
            </button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr",gap:10,marginBottom:12}}>
            <div><Lbl>Rival</Lbl><input value={rivalName} onChange={e=>setRivalName(e.target.value)} placeholder="Ej: CB Inca A"/></div>
            <div><Lbl>Jornada</Lbl><input value={rivalJornada} onChange={e=>setRivalJornada(e.target.value)} placeholder="J-12"/></div>
            <div><Lbl>Fecha</Lbl><input type="date" value={rivalFecha} onChange={e=>setRivalFecha(e.target.value)}/></div>
            <div><Lbl>Lugar</Lbl><input value={rivalLugar} onChange={e=>setRivalLugar(e.target.value)} placeholder="Pabellón…"/></div>
            <div><Lbl>Fase</Lbl>
              <select value={rivalFase} onChange={e=>setRivalFase(e.target.value)}>
                {["Liga Regular","Play-off","Copa","Amistoso","Otro"].map(f=><option key={f}>{f}</option>)}
              </select>
            </div>
          </div>
          <div><Lbl>Información general — contexto, estilo de juego, resultados recientes</Lbl>
            <textarea rows={3} value={rivalText} onChange={e=>setRivalText(e.target.value)}
              placeholder="Ej: Equipo rápido en transición, base muy peligroso #9 (20pts/pj), defienden en zona 2-3 cuando pierden…"/>
          </div>
        </div>

        {/* ── ESTADÍSTICAS DE JUGADORES ────────────────────────── */}
        <div className="card" style={{padding:20,marginBottom:14}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5}}>
              Estadísticas de jugadores
            </p>
            <div style={{display:"flex",gap:8}}>
              <input ref={rivalFileRef} type="file" accept=".pdf" style={{display:"none"}}/>
              <button onClick={()=>rivalFileRef.current?.click()} style={{display:"flex",alignItems:"center",gap:6,padding:"5px 12px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:11,color:th.sub,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
                <FileText size={11}/>PDF federación
              </button>
              <button onClick={addRP} style={{display:"flex",alignItems:"center",gap:4,padding:"5px 12px",borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:11,color:th.sub,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
                <Plus size={11}/>Añadir fila
              </button>
            </div>
          </div>
          <p style={{fontSize:10,color:th.muted,marginBottom:10}}>Sube el PDF de la federación para autocompletar · O rellena manualmente · Los datos enriquecen el informe IA y el PDF</p>
          <div style={{overflow:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",minWidth:820}}>
              <thead>
                <tr style={{background:th.tableHead}}>
                  {["#","Nombre","Pos","PJ","PT","Min","TL-I","TL-M","T2-I","T2-M","T3-I","T3-M","FC",""].map((h,i)=>(
                    <th key={i} style={{padding:"6px 4px",fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,textTransform:"uppercase",textAlign:i<=2||i===13?"left":"center",whiteSpace:"nowrap"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{rivalPlayers.map(p=>{
                const ni={type:"text",inputMode:"numeric",pattern:"[0-9]*",maxLength:3,style:{width:44,textAlign:"center",fontSize:11,padding:"3px 2px",borderRadius:4,border:`1px solid ${th.border2}`,background:th.inputBg,color:th.text}};
                return <tr key={p.id} style={{borderTop:`1px solid ${th.border}`}}>
                  <td style={{padding:"3px 4px"}}><input value={p.num} onChange={e=>setRP(p.id,"num",e.target.value)} maxLength={3} style={{width:44,textAlign:"center",fontSize:11,padding:"3px 2px",borderRadius:4,border:`1px solid ${th.border2}`,background:th.inputBg,color:th.text}}/></td>
                  <td style={{padding:"3px 6px"}}><input value={p.name} onChange={e=>setRP(p.id,"name",e.target.value)} style={{width:130,fontSize:11}}/></td>
                  <td style={{padding:"3px 4px"}}>
                    <select value={p.pos||""} onChange={e=>setRP(p.id,"pos",e.target.value)} style={{fontSize:10,padding:"2px 3px",width:70}}>
                      <option value="">—</option>
                      {["Base","Escolta","Alero","Ala-Pívot","Pívot"].map(pos=><option key={pos}>{pos}</option>)}
                    </select>
                  </td>
                  {["pj","pt","min","tl_i","tl_m","t2_i","t2_m","t3_i","t3_m","fc"].map(f=>(
                    <td key={f} style={{padding:"3px 2px",textAlign:"center"}}>
                      <input {...ni} value={p[f]} onChange={e=>setRP(p.id,f,e.target.value)}/>
                    </td>
                  ))}
                  <td style={{padding:"3px 4px"}}><button onClick={()=>delRP(p.id)} style={{background:"transparent",border:"none",cursor:"pointer",color:"#ef4444",padding:2}}><Trash2 size={11}/></button></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        </div>

        {/* ── FICHAS INDIVIDUALES — A TENER EN CUENTA ─────────── */}
        {rivalPlayers.filter(p=>p.name&&!p.name.match(/^Jugador \d+$/)).length>0&&(
          <div className="card" style={{padding:20,marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5}}>
                Fichas individuales — A tener en cuenta
              </p>
              <span style={{fontSize:10,color:th.muted}}>Clic en ✏️ para editar cada ficha</span>
            </div>
            <p style={{fontSize:10,color:th.muted,marginBottom:14}}>Para cada jugador anota sus tendencias, puntos fuertes/débiles, cómo atacarle y defenderle</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(340px,1fr))",gap:12}}>
              {rivalPlayers.filter(p=>p.name&&!p.name.match(/^Jugador \d+$/)).map(p=>{
                const pct2=parseInt(p.t2_i)?Math.round(parseInt(p.t2_m)/parseInt(p.t2_i)*100)+"%":"—";
                const pct3=parseInt(p.t3_i)?Math.round(parseInt(p.t3_m)/parseInt(p.t3_i)*100)+"%":"—";
                const pctTL=parseInt(p.tl_i)?Math.round(parseInt(p.tl_m)/parseInt(p.tl_i)*100)+"%":"—";
                const ppg=parseInt(p.pt)&&parseInt(p.pj)?Math.round(parseInt(p.pt)/parseInt(p.pj)*10)/10:null;
                const _nk=rivalNotes[p.id]!==undefined?p.id:("_num_"+p.num); // fallback por dorsal
                const hasNote=!!(rivalNotes[_nk]||"").trim();
                const isEditing=rivalNotesEditing&&rivalNotesEditing[p.id];
                return <div key={p.id} style={{border:`1px solid ${th.border}`,borderRadius:10,overflow:"hidden",display:"flex",flexDirection:"column"}}>
                  {/* Header ficha */}
                  <div style={{background:th.tableHead,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
                    <div style={{width:36,height:36,borderRadius:18,background:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:16,fontWeight:800,color:"#fff",flexShrink:0}}>
                      {p.num||"?"}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.name}</p>
                      <p style={{fontSize:10,color:th.muted}}>{p.pos||"Posición no indicada"}</p>
                    </div>
                    {ppg&&<div style={{textAlign:"right",marginRight:6}}>
                      <p style={{fontFamily:"DM Mono",fontSize:18,fontWeight:700,color:"#f97316",lineHeight:1}}>{ppg}</p>
                      <p style={{fontSize:9,color:th.muted}}>pts/pj</p>
                    </div>}
                    <button
                      onClick={()=>setRivalNotesEditing(prev=>({...prev,[p.id]:!prev?.[p.id]}))}
                      title={isEditing?"Guardar y ver":"Editar ficha"}
                      style={{width:28,height:28,borderRadius:7,border:`1px solid ${th.border2}`,background:isEditing?"rgba(249,115,22,.12)":th.card2,cursor:"pointer",color:isEditing?"#f97316":th.muted,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,flexShrink:0}}>
                      {isEditing?"✓":"✏️"}
                    </button>
                  </div>
                  {/* Mini stats */}
                  {(p.pt||p.min||p.tl_i||p.t2_i||p.t3_i)&&(
                    <div style={{display:"flex",gap:0,borderBottom:`1px solid ${th.border}`,background:th.card2}}>
                      {[["PJ",p.pj],["PT",p.pt],["Min",p.min],["TL",pctTL],["T2",pct2],["T3",pct3]].map(([l,v])=>v&&v!=="—"?(
                        <div key={l} style={{flex:1,textAlign:"center",padding:"6px 4px",borderRight:`1px solid ${th.border}`}}>
                          <p style={{fontFamily:"DM Mono",fontSize:11,fontWeight:600,color:th.text}}>{v}</p>
                          <p style={{fontSize:9,color:th.muted}}>{l}</p>
                        </div>
                      ):null)}
                    </div>
                  )}
                  {/* Contenido — modo lectura o edición */}
                  <div style={{padding:10,flex:1}}>
                    {isEditing
                      ?<textarea
                          autoFocus
                          value={rivalNotes[_nk]||""}
                          onChange={e=>setRivalNote(_nk,e.target.value)}
                          placeholder={"A tener en cuenta:\n- Tendencias de tiro (mano, zona, tipo)\n- Cómo atacarle en defensa\n- Cómo defenderle en ataque\n- Situaciones especiales (BD, faltas…)"}
                          style={{fontSize:11,lineHeight:1.6,resize:"vertical",width:"100%",fontFamily:"inherit",minHeight:140}}/>
                      :<div style={{fontSize:11,color:hasNote?th.text:th.muted,lineHeight:1.7,whiteSpace:"pre-wrap",cursor:"pointer",minHeight:80}}
                          onClick={()=>setRivalNotesEditing(prev=>({...prev,[p.id]:true}))}>
                          {hasNote
                            ?rivalNotes[_nk]
                            :<span style={{fontStyle:"italic",opacity:.7}}>Sin notas — clic aquí o en ✏️ para añadir el análisis táctico de este jugador</span>}
                        </div>
                    }
                  </div>
                </div>;
              })}
            </div>
          </div>
        )}

        {/* ── ANÁLISIS COLECTIVO ESTRUCTURADO ─────────────────── */}
        <div className="card" style={{padding:20,marginBottom:14}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5,marginBottom:14}}>
            Análisis colectivo
          </p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
            <div>
              <Lbl>⚔️ Ataque rival — puntos fuertes y sistemas</Lbl>
              <textarea rows={6} value={analisisAtaque} onChange={e=>setAnalisisAtaque(e.target.value)}
                placeholder={"1. Sistema principal: bloqueo directo base-pívot\n2. Tiradores: #4 (T3 45%), #21 pop en BD\n3. Penetradores: #9 muy rápido a campo abierto\n4. Rebote ofensivo peligroso con #1 (2.6pp)"}/>
            </div>
            <div>
              <Lbl>🛡 Defensa rival — sistema y vulnerabilidades</Lbl>
              <textarea rows={6} value={analisisDefensa} onChange={e=>setAnalisisDefensa(e.target.value)}
                placeholder={"1. Defienden en M-M individual todo el partido\n2. Vulnerables en el roll profundo del pívot\n3. Interiores lentos en el balance defensivo\n4. Pueden poner zona 2-3 si van perdiendo"}/>
            </div>
            <div>
              <Lbl>🏀 Claves del partido — qué hacemos en ATAQUE</Lbl>
              <textarea rows={6} value={clavesAtaque} onChange={e=>setClavesAtaque(e.target.value)}
                placeholder={"1. Explotar ventaja interior, meter el balón al poste\n2. Correr en transición antes de que organicen defensa\n3. Atacar el rebote ofensivo con exteriores\n4. Tiro liberado en esquinas tras penetración"}/>
            </div>
            <div>
              <Lbl>💪 Claves del partido — qué hacemos en DEFENSA</Lbl>
              <textarea rows={6} value={clavesDefensa} onChange={e=>setClavesDefensa(e.target.value)}
                placeholder={"1. No dejar correr a #9 — balance defensivo siempre\n2. BD de #4 y #21: pasar por delante, no por detrás\n3. Cerrar la derecha de #24 en el poste bajo\n4. Rebote defensivo obligatorio en cada posesión"}/>
            </div>
          </div>
          <div>
            <Lbl>💬 Mensaje motivacional (opcional)</Lbl>
            <textarea rows={2} value={rivalMensaje} onChange={e=>setRivalMensaje(e.target.value)}
              placeholder="Ej: Es el partido más importante de la temporada. Tenemos ventaja en el interior y si jugamos nuestro juego los podemos ganar."/>
          </div>
        </div>

        {/* ── GENERAR INFORME IA ───────────────────────────────── */}
        <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:14}}>
          <Btn onClick={analyzeRival} disabled={rivalLoading} icon={rivalLoading?<Loader size={13} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={13}/>}>
            {rivalLoading?"Analizando…":"Generar análisis IA completo"}
          </Btn>
          <p style={{fontSize:11,color:th.muted}}>La IA leerá todos los datos y generará el análisis táctico · Requiere API Key configurada</p>
        </div>

        {/* Resultado generado */}
        {rivalLoading&&<div style={{textAlign:"center",padding:"40px 0"}}><Loader size={28} color="#f97316" style={{animation:"spin 1s linear infinite",margin:"0 auto 14px",display:"block"}}/><p style={{color:th.muted,fontSize:13}}>La IA está analizando…</p></div>}

        {/* Top 10 y resultado IA — solo cuando NO hay informe guardado seleccionado */}
        {!selScout&&!rivalLoading&&(()=>{
          // Siempre usar rivalPlayers — se actualiza con setRivalPlayers() tras extracción PDF
          const allP=rivalPlayers
            .filter(p=>p.name&&(parseInt(p.pt)||parseInt(p.pj)||parseInt(p.min)||parseInt(p.tl_i)||parseInt(p.t2_i)||parseInt(p.t3_i)||parseInt(p.fc)));
          if(!allP.length)return null;
          const ranked=[...allP].map(p=>{
            const pt=parseInt(p.pt)||0;const pj=Math.max(parseInt(p.pj)||1,1);
            const t2m=parseInt(p.t2_m)||0;const t3m=parseInt(p.t3_m)||0;const tlm=parseInt(p.tl_m)||0;
            const t2i=Math.max(parseInt(p.t2_i)||1,1);const t3i=Math.max(parseInt(p.t3_i)||1,1);const tli=Math.max(parseInt(p.tl_i)||1,1);
            return{...p,_ppg:Math.round(pt/pj*10)/10,_score:pt/pj+((t2m/t2i+t3m/t3i+tlm/tli)/3)*8};
          }).sort((a,b)=>b._score-a._score).slice(0,10);
          return <Top10Table players={ranked} th={th}/>;
        })()}

        {!selScout&&rivalResult&&!rivalLoading&&(
          rivalResult.error
          ?<div style={{background:"rgba(239,68,68,.07)",border:"1px solid rgba(239,68,68,.25)",borderRadius:8,padding:"12px 16px",fontSize:13,color:"#ef4444"}}>{rivalResult.error}</div>
          :<div>
            <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
              <button onClick={saveScoutReport} disabled={rivalResult.saved}
                style={{display:"flex",alignItems:"center",gap:6,padding:"6px 14px",borderRadius:8,border:"1px solid rgba(16,185,129,.4)",background:rivalResult.saved?"rgba(16,185,129,.15)":"rgba(16,185,129,.07)",cursor:rivalResult.saved?"default":"pointer",color:"#10b981",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
                <Save size={12}/>{rivalResult.saved?"✓ Guardado en historial":"Guardar informe"}
              </button>
              <button onClick={()=>exportScoutPDF({rival:rivalResult.rival,date:new Date().toISOString().split("T")[0],jornada:rivalJornada,fecha:rivalFecha,lugar:rivalLugar,fase:rivalFase,text:rivalResult.text,players:rivalPlayers.map(p=>({...p,notes:rivalNotes[p.id]||rivalNotes["_num_"+p.num]||""})),analisisAtaque,analisisDefensa,clavesAtaque,clavesDefensa,rivalMensaje})}
                style={{display:"flex",alignItems:"center",gap:6,padding:"6px 14px",borderRadius:8,border:"1px solid rgba(249,115,22,.4)",background:"rgba(249,115,22,.07)",cursor:"pointer",color:"#f97316",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
                <Printer size={12}/>Descargar PDF
              </button>
            </div>
            {rivalResult.saved&&<div style={{background:"rgba(16,185,129,.07)",border:"1px solid rgba(16,185,129,.3)",borderRadius:8,padding:"8px 14px",marginBottom:10,fontSize:12,color:"#10b981"}}>
              ✅ Informe guardado — visible en el historial de informes
            </div>}
            {rivalResult.playersExtracted&&<div style={{background:"rgba(139,92,246,.07)",border:"1px solid rgba(139,92,246,.3)",borderRadius:8,padding:"8px 14px",marginBottom:10,fontSize:12,color:"#8b5cf6",display:"flex",alignItems:"center",gap:6}}>
              <Users size={13}/>Jugadores detectados automáticamente del PDF — revisa la tabla y edita si es necesario
            </div>}
            {rivalResult.fichasCount>0&&<div style={{background:"rgba(16,185,129,.07)",border:"1px solid rgba(16,185,129,.3)",borderRadius:8,padding:"8px 14px",marginBottom:10,fontSize:12,color:"#10b981",display:"flex",alignItems:"center",gap:6}}>
              ✓ {rivalResult.fichasCount} fichas individuales generadas y auto-rellenadas — revisa y edita en la sección "A tener en cuenta"
            </div>}
            <div style={{background:th.card2,borderRadius:10,padding:20,border:`1px solid ${th.border}`,fontSize:13,color:th.text,lineHeight:1.8,whiteSpace:"pre-wrap",maxHeight:480,overflowY:"auto"}}>{rivalResult.text}</div>
          </div>
        )}

        {/* Informe guardado seleccionado */}
        {selScout&&!rivalResult&&<div>
          {/* Cabecera */}
          <div className="card" style={{padding:"16px 20px",marginBottom:12,borderTop:"4px solid #1e3a5f"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:10}}>
              <div>
                <p style={{fontFamily:"Barlow Condensed",fontSize:24,fontWeight:800,color:th.text,lineHeight:1}}>{selScout.rival}</p>
                <p style={{fontSize:11,color:th.muted,marginTop:4}}>
                  {[selScout.fase,selScout.jornada,selScout.fecha,selScout.lugar].filter(Boolean).join(" · ")||selScout.date}
                </p>
              </div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>exportScoutPDF(selScout)}
                  style={{display:"flex",alignItems:"center",gap:5,padding:"7px 14px",borderRadius:8,border:"1px solid rgba(249,115,22,.4)",background:"rgba(249,115,22,.07)",cursor:"pointer",color:"#f97316",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
                  <Printer size={12}/>Descargar PDF
                </button>
                <button onClick={()=>setSelScout(null)}
                  style={{padding:"7px 12px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.sub,fontSize:12,fontFamily:"Barlow Condensed,sans-serif"}}>
                  ✕ Cerrar
                </button>
              </div>
            </div>
          </div>

          {/* Top 10 ranking */}
          {(()=>{
            const allP=(selScout.players||[]).filter(p=>p.name&&(p.pt||p.pj||p.min||p.tl_i||p.t2_i||p.t3_i||p.fc));
            if(!allP.length)return null;
            const ranked=[...allP].map(p=>{
              const pt=parseInt(p.pt)||0;const pj=Math.max(parseInt(p.pj)||1,1);
              const t2m=parseInt(p.t2_m)||0;const t3m=parseInt(p.t3_m)||0;const tlm=parseInt(p.tl_m)||0;
              const t2i=Math.max(parseInt(p.t2_i)||1,1);const t3i=Math.max(parseInt(p.t3_i)||1,1);const tli=Math.max(parseInt(p.tl_i)||1,1);
              return{...p,_ppg:Math.round(pt/pj*10)/10,_score:pt/pj+((t2m/t2i+t3m/t3i+tlm/tli)/3)*8};
            }).sort((a,b)=>b._score-a._score).slice(0,10);
            return <Top10Table players={ranked} th={th}/>;
          })()}

          {/* Fichas individuales con notas */}
          {(selScout.players||[]).filter(p=>p.name&&!p.name.match(/^Jugador \d+$/)&&p.notes).length>0&&(
            <div className="card" style={{padding:16,marginBottom:12}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Fichas individuales</p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:10}}>
                {(selScout.players||[]).filter(p=>p.name&&!p.name.match(/^Jugador \d+$/)&&p.notes).map((p,i)=>(
                  <div key={i} style={{border:`1px solid ${th.border}`,borderRadius:8,overflow:"hidden"}}>
                    <div style={{background:th.tableHead,padding:"8px 12px",display:"flex",alignItems:"center",gap:8}}>
                      <div style={{width:30,height:30,borderRadius:15,background:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:800,color:"#fff",flexShrink:0}}>{p.num||"?"}</div>
                      <div>
                        <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:th.text}}>{p.name}</p>
                        <p style={{fontSize:9,color:th.muted}}>{p.pos||""}</p>
                      </div>
                    </div>
                    <div style={{padding:"10px 12px",fontSize:12,color:th.text,lineHeight:1.7,whiteSpace:"pre-wrap"}}>{p.notes}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Análisis colectivo estructurado */}
          {(selScout.analisisAtaque||selScout.analisisDefensa||selScout.clavesAtaque||selScout.clavesDefensa)&&(
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
              {[
                ["⚔️ Ataque rival",selScout.analisisAtaque],
                ["🛡 Defensa rival",selScout.analisisDefensa],
                ["🏀 Claves — Ataque",selScout.clavesAtaque],
                ["💪 Claves — Defensa",selScout.clavesDefensa],
              ].filter(([,v])=>v).map(([titulo,contenido])=>(
                <div key={titulo} className="card" style={{padding:14}}>
                  <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:1,marginBottom:8,borderLeft:"3px solid #f97316",paddingLeft:8}}>{titulo}</p>
                  <div style={{fontSize:12,color:th.text,lineHeight:1.8,whiteSpace:"pre-wrap"}}>{contenido}</div>
                </div>
              ))}
            </div>
          )}

          {/* Análisis IA */}
          {selScout.text&&<div className="card" style={{padding:16,marginBottom:12}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>Análisis generado por IA</p>
            <div style={{fontSize:13,color:th.text,lineHeight:1.8,whiteSpace:"pre-wrap",maxHeight:400,overflowY:"auto"}}>{selScout.text}</div>
          </div>}

          {/* Mensaje motivacional */}
          {selScout.rivalMensaje&&<div style={{background:"rgba(249,115,22,.06)",border:"1px solid rgba(249,115,22,.25)",borderRadius:8,padding:"14px 18px",fontSize:13,color:th.text,lineHeight:1.7,fontStyle:"italic"}}>
            {selScout.rivalMensaje}
          </div>}
        </div>}
      </div>
    </div>}

    {tab==="sesion"&&<div>
      <div className="card" style={{padding:20,marginBottom:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text,marginBottom:14}}>Describe el entrenamiento que necesitas</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 120px 180px 140px",gap:12,marginBottom:14}}>
          <div><Lbl>Objetivo principal</Lbl><input value={sesObj} onChange={e=>setSesObj(e.target.value)} placeholder="Ej: defensa press y contraataque…"/></div>
          <div><Lbl>Duración (min)</Lbl><input type="number" value={sesDur} onChange={e=>setSesDur(e.target.value)}/></div>
          <div><Lbl>Tipo de sesión</Lbl><select value={sesFocus} onChange={e=>setSesFocus(e.target.value)}>{["Técnico-Táctico","Físico","Técnico","Táctico","Recuperación","Pre-partido"].map(t=><option key={t}>{t}</option>)}</select></div>
          <div><Lbl>Fecha del entreno</Lbl><input type="date" value={sesDate} onChange={e=>setSesDate(e.target.value)}/></div>
        </div>
        <Btn onClick={generateSession} disabled={sesLoading} icon={sesLoading?<Loader size={13} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={13}/>}>
          {sesLoading?"Generando…":"Generar sesión completa"}
        </Btn>
      </div>

      {sesLoading&&<div style={{textAlign:"center",padding:"40px 0"}}><Loader size={28} color="#f97316" style={{animation:"spin 1s linear infinite",margin:"0 auto 14px",display:"block"}}/><p style={{color:th.muted,fontSize:13}}>Generando sesión…</p></div>}

      {sesResult&&!sesResult.error&&!sesLoading&&<div>
        {/* Acciones sobre la sesión generada */}
        <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
          <button onClick={saveSessionToCalendar} disabled={sesSaved}
            style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:8,border:"1px solid rgba(16,185,129,.4)",background:sesSaved?"rgba(16,185,129,.15)":"rgba(16,185,129,.07)",cursor:sesSaved?"default":"pointer",color:"#10b981",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            <Calendar size={13}/>{sesSaved?"✓ Añadido al calendario":"Añadir al calendario de entrenamientos"}
          </button>
          <button onClick={saveSessionAsTemplate}
            style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:8,border:"1px solid rgba(139,92,246,.4)",background:"rgba(139,92,246,.07)",cursor:"pointer",color:"#8b5cf6",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            <Copy size={13}/>Guardar como plantilla
          </button>
          <button onClick={()=>exportToPDF(`Sesión: ${sesResult.title}`,sesResult.text,`${sesResult.date} · ${sesResult.dur} min · ${sesResult.type}`)}
            style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:8,border:"1px solid rgba(249,115,22,.4)",background:"rgba(249,115,22,.07)",cursor:"pointer",color:"#f97316",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
            <Printer size={13}/>Descargar PDF
          </button>
        </div>
        {sesSaved&&<div style={{background:"rgba(16,185,129,.07)",border:"1px solid rgba(16,185,129,.3)",borderRadius:8,padding:"8px 14px",marginBottom:10,fontSize:12,color:"#10b981"}}>
          ✅ Sesión añadida para el {sesDate} — visible en Entrenamientos y Calendario
        </div>}
        <div style={{background:th.card2,borderRadius:10,padding:20,border:`1px solid ${th.border}`,fontSize:13,color:th.text,lineHeight:1.8,whiteSpace:"pre-wrap",maxHeight:520,overflowY:"auto"}}>{sesResult.text}</div>
      </div>}
      {sesResult?.error&&<div style={{background:"rgba(239,68,68,.07)",border:"1px solid rgba(239,68,68,.25)",borderRadius:8,padding:"12px 16px",fontSize:13,color:"#ef4444"}}>{sesResult.error}</div>}
    </div>}

    {tab==="resumen"&&<div>
      <div className="card" style={{padding:20,marginBottom:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text,marginBottom:4}}>Informe narrativo de temporada</p>
        <p style={{fontSize:12,color:th.muted,marginBottom:14}}>La IA analiza todos tus datos actuales y genera un informe completo.</p>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:14}}>
          {[["Partidos jugados",matches.filter(m=>m.pts_us!=null).length],["Victorias",matches.filter(m=>m.pts_us!=null&&m.pts_us>m.pts_them).length],["Jugadores activos",players.filter(p=>p.active).length],["Sesiones",sessions.length]].map(([l,v])=>(
            <div key={l} style={{textAlign:"center",padding:"12px 8px",background:th.card2,borderRadius:8,border:`1px solid ${th.border}`}}>
              <p style={{fontFamily:"DM Mono",fontSize:24,fontWeight:700,color:"#f97316",marginBottom:4}}>{v}</p>
              <p style={{fontSize:10,color:th.muted,fontFamily:"Barlow Condensed",textTransform:"uppercase"}}>{l}</p>
            </div>
          ))}
        </div>
        <Btn onClick={generateResumen} disabled={resLoading} icon={resLoading?<Loader size={13} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={13}/>}>
          {resLoading?"Analizando…":"Generar resumen de temporada"}
        </Btn>
      </div>
      <ResultBox result={resResult} loading={resLoading} pdfTitle="Resumen de Temporada"/>
    </div>}
  </div>;
}

/* ══════════════════════════════════════════════════════════
   BLOQUE 3 — Modo Partido · Carga Trabajo · Evolución Stats · Informe PDF
══════════════════════════════════════════════════════════ */

/* ── QInput / SF — top-level para evitar pérdida de foco en ModoPartido ── */
function QInput({val,onChange,color="#f97316"}){
  const{th}=useTheme();
  return <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3}
    value={val} onChange={e=>{if(/^\d*$/.test(e.target.value))onChange(e.target.value);}}
    style={{width:64,height:44,textAlign:"center",fontFamily:"DM Mono",fontSize:18,fontWeight:700,
      color,padding:"4px",borderRadius:8,border:`2px solid ${val?color:th.border2}`,
      background:val?color+"0d":th.inputBg}}/>;
}
function SF({label,pid,field,small,getStat,setStat,statsCommitted}){
  const{th}=useTheme();
  return <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
    <span style={{fontFamily:"Barlow Condensed",fontSize:9,color:th.muted,textTransform:"uppercase",letterSpacing:.3}}>{label}</span>
    <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3}
      value={getStat(pid,field)} onChange={e=>{if(/^\d*$/.test(e.target.value))setStat(pid,field,e.target.value);}}
      disabled={statsCommitted}
      style={{width:small?44:50,height:34,textAlign:"center",fontFamily:"DM Mono",fontSize:13,
        fontWeight:600,padding:"2px",borderRadius:6,border:`1px solid ${th.border2}`,
        background:statsCommitted?th.card2:th.inputBg,color:th.text,opacity:statsCommitted?.6:1}}/>
  </div>;
}

function ModoPartido(){
  const{th}=useTheme();const{matches,setMatches,players,setPlayers,apiKey}=useData();
  const{teamId,teamsConfig}=useAppContext();
  const teamCfg=teamsConfig[teamId]||{reglamento:"FBB",nombre:"Equipo"};
  const isMini=teamCfg.reglamento==="FBIB_MINI";
  const NUM_PERIODOS=isMini?6:4;
  const PER_LABEL=isMini?"Período":"Cuarto";
  const PER_MIN=isMini?8:10;
  const emptyPeriodos=()=>Array(NUM_PERIODOS).fill("");

  const today=new Date().toISOString().split("T")[0];
  const allSorted=[...matches].sort((a,b)=>b.date.localeCompare(a.date));
  const[sel,setSel]=useState(null);
  const m=matches.find(x=>x.id===sel)||allSorted[0];
  const[tab,setTab]=useState("marcador");
  const[pdfLoading,setPdfLoading]=useState(false);
  const[pdfMsg,setPdfMsg]=useState(null);
  const pdfRef=useRef();

  const importStatsPDF=async e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!apiKey){setPdfMsg("❌ Configura tu API Key en Ajustes.");return;}
    setPdfLoading(true);setPdfMsg(null);
    try{
      const isPDF=file.type==="application/pdf"||file.name?.toLowerCase().endsWith(".pdf");
      const mt=isPDF?"application/pdf":(file.type||"image/jpeg");
      const base64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=e2=>res(e2.target.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(file);});
      const contentBlock=isPDF?{type:"document",source:{type:"base64",media_type:"application/pdf",data:base64}}:{type:"image",source:{type:"base64",media_type:mt,data:base64}};
      const playerNames=convPlayers.map(p=>`#${p.num} ${p.name}`).join(", ");
      const resp=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:2000,messages:[{role:"user",content:[contentBlock,{type:"text",text:`Eres un analista de baloncesto. Extrae las estadísticas individuales del acta/documento. Los jugadores de C.B. Muro son: ${playerNames}.

Devuelve SOLO un JSON con este formato exacto:
{"jugadores":[{"num":"4","min":20,"pt":8,"tl_i":2,"tl_m":1,"t2_i":4,"t2_m":3,"t3_i":1,"t3_m":0,"fc":2}]}

Si no encuentras un dato, pon 0.`}]}]});
      const text=resp.content?.find(b=>b.type==="text")?.text||"";
      const jsonMatch=text.match(/\{[\s\S]*\}/);
      if(!jsonMatch)throw new Error("No se encontró JSON en la respuesta");
      const parsed=JSON.parse(jsonMatch[0]);
      if(parsed.jugadores){
        const newStats={};
        parsed.jugadores.forEach(js=>{
          const player=convPlayers.find(p=>String(p.num)===String(js.num));
          if(player)newStats[player.id]={min:String(js.min||0),pt:String(js.pt||0),tl_i:String(js.tl_i||0),tl_m:String(js.tl_m||0),t2_i:String(js.t2_i||0),t2_m:String(js.t2_m||0),t3_i:String(js.t3_i||0),t3_m:String(js.t3_m||0),fc:String(js.fc||0)};
        });
        setPStats(prev=>({...prev,...newStats}));
        setPdfMsg(`✅ Stats importadas para ${Object.keys(newStats).length} jugadores`);
      }
    }catch(err){setPdfMsg("❌ "+err.message?.slice(0,60));}
    setPdfLoading(false);
    if(pdfRef.current)pdfRef.current.value="";
  };

  // Períodos — tamaño dinámico según tipo de equipo
  const[qUs,setQUs]=useState(emptyPeriodos());
  const[qTh,setQTh]=useState(emptyPeriodos());

  // Stats por jugador
  const[pStats,setPStats]=useState({});
  const[statsCommitted,setStatsCommitted]=useState(false);

  // Mini: timeouts por parte (2 timeouts x 2 partes)
  const[timeouts,setTimeouts]=useState({us:[0,0],them:[0,0]});
  // Mini: faltas de equipo por período (resetean cada período)
  const[teamFouls,setTeamFouls]=useState(Array(NUM_PERIODOS).fill(0));
  const[activePeriod,setActivePeriod]=useState(1);

  const convPlayers=(m?.convocados||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean);

  useEffect(()=>{
    if(!m)return;
    const np=isMini?6:4;
    const savedUs=m.quarters?.us||[];
    const savedTh=m.quarters?.them||[];
    setQUs(Array(np).fill("").map((_,i)=>savedUs[i]!=null?String(savedUs[i]):""));
    setQTh(Array(np).fill("").map((_,i)=>savedTh[i]!=null?String(savedTh[i]):""));
    setPStats(m.playerStats||{});
    setStatsCommitted(!!m.statsCommitted);
    setTimeouts(m.timeouts||{us:[0,0],them:[0,0]});
    setTeamFouls(m.teamFouls||Array(np).fill(0));
    setTab("marcador");
  },[m?.id,isMini]);

  const totUs=qUs.reduce((a,v)=>a+(+v||0),0);
  const totTh=qTh.reduce((a,v)=>a+(+v||0),0);
  const hasQ=qUs.some(v=>v!=="");
  const finalUs=hasQ?totUs:(m?.pts_us??null);
  const finalTh=hasQ?totTh:(m?.pts_them??null);
  const hasResult=finalUs!=null;
  const win=hasResult&&finalUs>finalTh;
  const resultColor=hasResult?(win?"#10b981":"#ef4444"):"#6366f1";

  const setQVal=(arr,setArr,i,v)=>{const n=[...arr];n[i]=v;setArr(n);};
  const setStat=(pid,field,val)=>setPStats(prev=>({...prev,[pid]:{...(prev[pid]||{}),[field]:val}}));
  const getStat=(pid,field)=>pStats[pid]?.[field]??"";

  const saveQuarters=()=>{
    if(!m)return;
    setMatches(prev=>prev.map(x=>x.id===m.id?{
      ...x,
      quarters:{us:qUs.map(v=>+v||0),them:qTh.map(v=>+v||0)},
      pts_us:hasQ?totUs:x.pts_us,
      pts_them:hasQ?totTh:x.pts_them,
      timeouts,teamFouls,
    }:x));
  };

  const commitStats=()=>{
    if(!m||statsCommitted)return;
    if(!Object.keys(pStats).length){alert("Introduce al menos las estadísticas de un jugador.");return;}
    setPlayers(prev=>prev.map(p=>{
      const ms=pStats[p.id];if(!ms)return p;
      return{...p,pj:(p.pj||0)+1,pt:(p.pt||0)+(+ms.pt||0),min:(p.min||0)+(+ms.min||0),
        tl_i:(p.tl_i||0)+(+ms.tl_i||0),tl_m:(p.tl_m||0)+(+ms.tl_m||0),
        t2_i:(p.t2_i||0)+(+ms.t2_i||0),t2_m:(p.t2_m||0)+(+ms.t2_m||0),
        t3_i:(p.t3_i||0)+(+ms.t3_i||0),t3_m:(p.t3_m||0)+(+ms.t3_m||0),
        fc:(p.fc||0)+(+ms.fc||0)};
    }));
    setMatches(prev=>prev.map(x=>x.id===m.id?{...x,playerStats:pStats,statsCommitted:true}:x));
    setStatsCommitted(true);
  };

  // Mini: helper para saber si estamos en parte 1 (P1-P3) o parte 2 (P4-P6)
  const getParte=(periodo)=>periodo<=3?0:1;
  const timeoutsLeft=(side)=>isMini?2-(timeouts[side]?.[getParte(activePeriod)]||0):null;

  // Mini: alerta faltas equipo en período activo
  const foulsPeriodo=teamFouls[activePeriod-1]||0;
  const foulBonus=foulsPeriodo>=4;

  // QInput and SF are top-level components (see before ModoPartido)

  if(!m)return <div className="card" style={{padding:40,textAlign:"center"}}><p style={{color:th.muted}}>Crea un partido en la sección Partidos primero.</p></div>;

  return <div>
    <SH title="Modo Partido" sub={isMini?`Mini FBIB · ${NUM_PERIODOS} períodos x ${PER_MIN}min · Control de faltas y timeouts`:`${NUM_PERIODOS} cuartos · Estadísticas · Acumulación automática`}/>

    {/* Selector partido */}
    <div style={{marginBottom:14}}><Lbl>Partido</Lbl>
      <select value={sel||m?.id||""} onChange={e=>setSel(+e.target.value)} style={{maxWidth:380}}>
        {allSorted.map(x=>{const hr=x.pts_us!=null;return <option key={x.id} value={x.id}>{x.date} · {x.rival}{hr?` (${x.pts_us}-${x.pts_them})`:""}{x.statsCommitted?" ✓":""}</option>;})}
      </select>
    </div>

    {/* Header partido */}
    <div className="card" style={{padding:"20px 24px",marginBottom:14,borderTop:`4px solid ${resultColor}`}}>
      <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16,flexWrap:"wrap"}}>
        <div style={{flex:1}}>
          <p style={{fontFamily:"DM Mono",fontSize:11,color:th.muted,marginBottom:4}}>{m.date} · {m.location}</p>
          <p style={{fontFamily:"Barlow Condensed",fontSize:28,fontWeight:900,color:th.text,lineHeight:1}}>C.B. Muro <span style={{color:th.muted}}>vs</span> {m.rival}</p>
          {isMini&&<p style={{fontSize:11,color:"#f97316",marginTop:4,fontFamily:"Barlow Condensed"}}>Mini FBIB · 6P x 8min · 2 tiempos muertos/parte</p>}
        </div>
        {hasResult&&<div style={{textAlign:"center"}}>
          <p style={{fontFamily:"DM Mono",fontSize:42,fontWeight:900,color:resultColor,lineHeight:1}}>{finalUs}<span style={{color:th.muted,fontSize:28}}>–</span>{finalTh}</p>
          <Badge color={resultColor} sm>{win?"VICTORIA":"DERROTA"}</Badge>
          {isMini&&Math.abs(finalUs-finalTh)>=50&&<p style={{fontSize:10,color:"#ef4444",marginTop:4}}>⛔ Acta cerrada (≥50 pts diferencia)</p>}
        </div>}
      </div>

      {/* Tabs */}
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {[["marcador",`🏀 ${isMini?"Períodos":"Cuartos"}`],["stats","📊 Stats"],["analisis","🧠 Análisis IA"],["notas","📝 Notas"]].map(([k,lbl])=>(
          <button key={k} onClick={()=>setTab(k)}
            style={{padding:"6px 16px",borderRadius:8,border:`1px solid ${tab===k?"#f97316":th.border2}`,background:tab===k?"rgba(249,115,22,.1)":"transparent",cursor:"pointer",fontFamily:"Barlow Condensed,sans-serif",fontSize:13,fontWeight:700,color:tab===k?"#f97316":th.sub}}>
            {lbl}
          </button>
        ))}
      </div>
    </div>

    {/* ── TAB: MARCADOR ── */}
    {tab==="marcador"&&<div>
      {/* Mini: selector período activo + info */}
      {isMini&&<div className="card" style={{padding:"12px 16px",marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <div>
            <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:.5,marginBottom:4}}>Período activo</p>
            <div style={{display:"flex",gap:4}}>
              {Array.from({length:6},(_,i)=>i+1).map(p=>{
                const parte=p<=3?"1a Parte":"2a Parte";
                const isHalf=p===4;
                return <Fragment key={p}>
                  {isHalf&&<div style={{width:1,background:th.border,margin:"0 4px"}}/>}
                  <button onClick={()=>setActivePeriod(p)} style={{
                    width:36,height:36,borderRadius:8,border:"none",cursor:"pointer",
                    fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,
                    background:activePeriod===p?"#f97316":p===6?"rgba(16,185,129,.15)":th.card2,
                    color:activePeriod===p?"#fff":p===6?"#10b981":th.muted}}>
                    P{p}
                  </button>
                </Fragment>;
              })}
            </div>
          </div>
          {/* Faltas de equipo período activo */}
          <div style={{borderLeft:`1px solid ${th.border}`,paddingLeft:12}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:.5,marginBottom:4}}>Faltas equipo P{activePeriod}</p>
            <div style={{display:"flex",gap:6,alignItems:"center"}}>
              <button onClick={()=>setTeamFouls(prev=>{const n=[...prev];n[activePeriod-1]=Math.max(0,(n[activePeriod-1]||0)-1);return n;})} style={{width:28,height:28,borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.text,fontWeight:700}}>−</button>
              <span style={{fontFamily:"DM Mono",fontSize:20,fontWeight:700,color:foulBonus?"#ef4444":th.text,minWidth:28,textAlign:"center"}}>{foulsPeriodo}</span>
              <button onClick={()=>setTeamFouls(prev=>{const n=[...prev];n[activePeriod-1]=(n[activePeriod-1]||0)+1;return n;})} style={{width:28,height:28,borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.text,fontWeight:700}}>+</button>
              {foulBonus&&<span style={{fontSize:11,color:"#ef4444",fontFamily:"Barlow Condensed",fontWeight:700}}>🚨 BONUS</span>}
            </div>
          </div>
          {/* Timeouts */}
          <div style={{borderLeft:`1px solid ${th.border}`,paddingLeft:12}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:.5,marginBottom:4}}>TM {activePeriod<=3?"1a":"2a"} Parte</p>
            <div style={{display:"flex",gap:12}}>
              {["us","them"].map(side=>{
                const parte=activePeriod<=3?0:1;
                const used=timeouts[side]?.[parte]||0;
                return <div key={side}>
                  <p style={{fontSize:9,color:th.muted,marginBottom:3}}>{side==="us"?"Tololiver":m.rival}</p>
                  <div style={{display:"flex",gap:3}}>
                    {[0,1].map(i=>(
                      <button key={i} onClick={()=>setTimeouts(prev=>({...prev,[side]:prev[side].map((v,pi)=>pi===parte?(i<used?i:Math.min(2,v+1)):v)}))}
                        style={{width:22,height:22,borderRadius:4,border:"none",cursor:"pointer",
                          background:i<used?"#f97316":th.card2,
                          opacity:i<used?1:.4}}>
                        <span style={{fontSize:8,color:i<used?"#fff":th.muted}}>TM</span>
                      </button>
                    ))}
                  </div>
                </div>;
              })}
            </div>
          </div>
        </div>
      </div>}

      <div className="card" style={{padding:24}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:18}}>
          Puntos por {isMini?"período":"cuarto"} · {isMini?"6P x 8min":"4Q x 10min"}
        </p>

        {/* Mini: mostrar separación entre partes */}
        <div style={{overflowX:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse",minWidth:isMini?600:400}}>
            <thead>
              <tr>
                <th style={{padding:"8px 12px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,width:160}}>Equipo</th>
                {isMini
                  ?<>
                    <th colSpan={3} style={{padding:"4px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(249,115,22,.7)",textTransform:"uppercase",borderBottom:`2px solid rgba(249,115,22,.3)`}}>1a Parte</th>
                    <th style={{width:1,padding:0}}/>
                    <th colSpan={3} style={{padding:"4px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(59,130,246,.7)",textTransform:"uppercase",borderBottom:`2px solid rgba(59,130,246,.3)`}}>2a Parte</th>
                  </>
                  :["Q1","Q2","Q3","Q4"].map(q=><th key={q} style={{padding:"8px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,width:70}}>{q}</th>)}
                <th style={{padding:"8px 12px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1}}>Total</th>
              </tr>
              {isMini&&<tr>
                <th/>
                {[1,2,3].map(p=><th key={p} style={{padding:"6px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:activePeriod===p?"#f97316":th.muted,width:70}}>P{p}</th>)}
                <th style={{width:8}}/>
                {[4,5,6].map(p=><th key={p} style={{padding:"6px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:activePeriod===p?"#f97316":p===6?"#10b981":th.muted,width:70}}>P{p}{p===6?" ★":""}</th>)}
                <th/>
              </tr>}
            </thead>
            <tbody>
              {[{label:"C.B. Muro",arr:qUs,setArr:setQUs,color:"#f97316",isUs:true},{label:m.rival,arr:qTh,setArr:setQTh,color:"#3b82f6",isUs:false}].map(row=>(
                <tr key={row.label} style={{borderTop:`1px solid ${th.border}`}}>
                  <td style={{padding:"12px 12px"}}>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <div style={{width:8,height:8,borderRadius:4,background:row.color}}/>
                      <span style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:700,color:th.text}}>{row.label}</span>
                    </div>
                  </td>
                  {isMini?<>
                    {[0,1,2].map(i=><td key={i} style={{padding:"12px 8px",textAlign:"center",background:activePeriod===i+1?"rgba(249,115,22,.04)":"transparent"}}>
                      <QInput val={row.arr[i]} onChange={v=>setQVal(row.arr,row.setArr,i,v)} color={row.color}/>
                    </td>)}
                    <td style={{width:8,padding:0,background:th.border}}/>
                    {[3,4,5].map(i=><td key={i} style={{padding:"12px 8px",textAlign:"center",background:activePeriod===i+1?"rgba(59,130,246,.04)":i===5?"rgba(16,185,129,.03)":"transparent"}}>
                      <QInput val={row.arr[i]} onChange={v=>setQVal(row.arr,row.setArr,i,v)} color={i===5?"#10b981":row.color}/>
                    </td>)}
                  </>
                  :row.arr.map((v,i)=><td key={i} style={{padding:"12px 8px",textAlign:"center"}}>
                    <QInput val={v} onChange={val=>setQVal(row.arr,row.setArr,i,val)} color={row.color}/>
                  </td>)}
                  <td style={{padding:"12px 12px",textAlign:"center"}}>
                    <span style={{fontFamily:"DM Mono",fontSize:24,fontWeight:900,color:hasQ?(row.isUs?win:!win)?"#10b981":"#ef4444":th.muted}}>
                      {hasQ?row.arr.reduce((a,v)=>a+(+v||0),0):"—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Diferencias parciales */}
        {hasQ&&<div style={{display:"flex",gap:6,marginTop:14,justifyContent:"center",flexWrap:"wrap"}}>
          {qUs.map((v,i)=>{
            const d=(+v||0)-(+qTh[i]||0);
            const label=isMini?`P${i+1}`:`Q${i+1}`;
            return <div key={i} style={{textAlign:"center",padding:"6px 10px",borderRadius:8,background:d>0?"rgba(16,185,129,.1)":d<0?"rgba(239,68,68,.1)":th.card2,border:`1px solid ${d>0?"rgba(16,185,129,.3)":d<0?"rgba(239,68,68,.3)":th.border}`}}>
              <p style={{fontFamily:"DM Mono",fontSize:10,color:th.muted,marginBottom:2}}>{label}</p>
              <p style={{fontFamily:"DM Mono",fontSize:14,fontWeight:700,color:d>0?"#10b981":d<0?"#ef4444":th.muted}}>{d>0?"+":""}{d||"—"}</p>
            </div>;
          })}
        </div>}

        {/* Botón guardar */}
        <div style={{marginTop:20,display:"flex",gap:10}}>
          <Btn onClick={saveQuarters} icon={<Check size={13}/>}>Guardar {isMini?"períodos":"cuartos"}</Btn>
        </div>
      </div>
    </div>}

    {/* ── TAB: ESTADÍSTICAS INDIVIDUALES ── */}
    {tab==="stats"&&<div>
      {/* PDF import — siempre visible, con o sin convocatoria */}
      <input ref={pdfRef} type="file" accept=".pdf" style={{display:"none"}} onChange={importStatsPDF}/>
      <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:14,flexWrap:"wrap"}}>
        <Btn onClick={()=>pdfRef.current?.click()} disabled={pdfLoading}
          icon={pdfLoading?<Loader size={14} style={{animation:"spin 1s linear infinite"}}/>:<FileText size={14}/>}>
          {pdfLoading?"Leyendo PDF…":"Importar stats desde PDF"}
        </Btn>
        <p style={{fontSize:12,color:th.muted}}>Sube el acta del partido — la IA extrae automáticamente las estadísticas de ambos equipos</p>
      </div>
      {pdfMsg&&<div style={{background:pdfMsg.startsWith("✅")?"rgba(16,185,129,.07)":"rgba(239,68,68,.07)",border:`1px solid ${pdfMsg.startsWith("✅")?"rgba(16,185,129,.3)":"rgba(239,68,68,.3)"}`,borderRadius:8,padding:"10px 14px",marginBottom:12,fontSize:13,color:pdfMsg.startsWith("✅")?"#10b981":"#ef4444"}}>{pdfMsg}</div>}

      {statsCommitted&&<div style={{background:"rgba(16,185,129,.07)",border:"1px solid rgba(16,185,129,.3)",borderRadius:10,padding:"10px 16px",marginBottom:14,fontSize:13,color:"#10b981"}}>
        ✅ Estadísticas ya confirmadas y sumadas a los totales de temporada.
      </div>}
      {convPlayers.length===0
        ?<div className="card" style={{padding:32,textAlign:"center"}}>
          <p style={{color:th.muted,fontSize:13}}>No hay convocatoria definida para este partido.<br/>Ve a la sección Partidos para añadir la convocatoria, o importa el acta PDF arriba.</p>
        </div>
        :<div className="card" style={{overflow:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse",minWidth:680}}>
            <thead>
              <tr style={{background:th.tableHead}}>
                <th style={{padding:"10px 12px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,fontWeight:700,textTransform:"uppercase",letterSpacing:1}}>Jugador</th>
                <th style={{padding:"10px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,textTransform:"uppercase"}}>Min</th>
                <th style={{padding:"10px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,textTransform:"uppercase"}}>PT</th>
                <th colSpan={2} style={{padding:"6px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#f59e0b",textTransform:"uppercase",borderBottom:`2px solid rgba(245,158,11,.3)`}}>TL (int/met)</th>
                <th colSpan={2} style={{padding:"6px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#3b82f6",textTransform:"uppercase",borderBottom:`2px solid rgba(59,130,246,.3)`}}>T2 (int/met)</th>
                <th colSpan={2} style={{padding:"6px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#8b5cf6",textTransform:"uppercase",borderBottom:`2px solid rgba(139,92,246,.3)`}}>T3 (int/met)</th>
                <th style={{padding:"10px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"#ef4444",textTransform:"uppercase"}}>FC</th>
              </tr>
              <tr style={{background:th.tableHead}}>
                <th/><th/><th/>
                {["I","M","I","M","I","M"].map((h,i)=><th key={i} style={{padding:"3px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:9,color:[0,1].includes(i)?"#f59e0b":[2,3].includes(i)?"#3b82f6":"#8b5cf6",textTransform:"uppercase",opacity:.7}}>{h}</th>)}
                <th/>
              </tr>
            </thead>
            <tbody>
              {convPlayers.map(p=><tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`}}>
                <td style={{padding:"10px 12px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <div style={{width:28,height:28,borderRadius:14,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:"#fff"}}>{p.num||"?"}</div>
                    <div><p style={{fontSize:12,color:th.text,fontWeight:600}}>{(p.name||"Jugador").split(" ")[0]}</p><p style={{fontSize:10,color:th.muted}}>{p.pos||""}</p></div>
                  </div>
                </td>
                <td style={{padding:"8px 6px",textAlign:"center"}}><SF pid={p.id} field="min" label="" getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 6px",textAlign:"center"}}><SF pid={p.id} field="pt" label="" getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 4px",textAlign:"center"}}><SF pid={p.id} field="tl_i" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 4px",textAlign:"center"}}><SF pid={p.id} field="tl_m" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 4px",textAlign:"center"}}><SF pid={p.id} field="t2_i" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 4px",textAlign:"center"}}><SF pid={p.id} field="t2_m" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 4px",textAlign:"center"}}><SF pid={p.id} field="t3_i" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 4px",textAlign:"center"}}><SF pid={p.id} field="t3_m" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
                <td style={{padding:"8px 6px",textAlign:"center"}}><SF pid={p.id} field="fc" label="" small getStat={getStat} setStat={setStat} statsCommitted={statsCommitted}/></td>
              </tr>)}
            </tbody>
          </table>
          {!statsCommitted&&<div style={{padding:"16px 20px",borderTop:`1px solid ${th.border}`,display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <Btn onClick={commitStats} icon={<Check size={14}/>}>Confirmar y acumular en temporada</Btn>
            <p style={{fontSize:11,color:th.muted}}>⚠️ Acumular a temporada es irreversible por partido.</p>
          </div>}
        </div>
      }
    </div>}

    {/* ── TAB: ANÁLISIS IA ── */}
    {tab==="analisis"&&<MatchAnalysisBlock m={m} players={players}/>}

    {/* ── TAB: NOTAS ── */}
    {tab==="notas"&&<div className="card" style={{padding:20}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Notas del partido</p>
      {m.notes&&<div style={{background:th.card2,borderRadius:8,padding:"10px 12px",marginBottom:12,fontSize:12,color:th.sub,lineHeight:1.7}}>{m.notes}</div>}
      <textarea rows={6} placeholder="Análisis táctico, ajustes realizados, rendimiento del equipo…"
        onBlur={e=>{if(e.target.value.trim())setMatches(prev=>prev.map(x=>x.id===m.id?{...x,notes:(x.notes||"")+(x.notes?"\n":"")+e.target.value.trim()}:x));e.target.value="";}}/>
      <p style={{fontSize:11,color:th.muted,marginTop:8}}>Las notas se guardan al salir del campo de texto</p>
    </div>}
  </div>;
}

function CargaTrabajo(){
  const{th}=useTheme();const{sessions}=useData();
  const[view,setView]=useState("semanal");
  const TC_LOAD={"Técnico-Táctico":75,"Físico":90,"Técnico":55,"Táctico":65,"Recuperación":30,"Partido":100,"Libre":10,"Otro":50};
  const tt={background:th.card,border:`1px solid ${th.border}`,borderRadius:8,color:th.text,fontSize:12};
  const getWeek=d=>{const dt=new Date(d+"T12:00:00");const jan1=new Date(dt.getFullYear(),0,1);return Math.ceil(((dt-jan1)/86400000+jan1.getDay()+1)/7);};
  const weekMap={};sessions.forEach(s=>{const w=`${new Date(s.date+"T12:00:00").getFullYear()}-W${String(getWeek(s.date)).padStart(2,"0")}`;if(!weekMap[w])weekMap[w]=[];weekMap[w].push(s);});
  const weekData=Object.entries(weekMap).sort(([a],[b])=>a.localeCompare(b)).slice(-12).map(([w,ss])=>({week:`Sem ${+w.split("-W")[1]}`,load:Math.round(ss.reduce((a,s)=>a+(TC_LOAD[s.type]||50),0)/ss.length),sessions:ss.length}));
  const monthMap={};sessions.forEach(s=>{const dt=new Date(s.date+"T12:00:00");const k=dt.toLocaleDateString("es",{month:"short",year:"2-digit"});if(!monthMap[k])monthMap[k]=[];monthMap[k].push(s);});
  const monthData=Object.entries(monthMap).slice(-8).map(([month,ss])=>({month,load:Math.round(ss.reduce((a,s)=>a+(TC_LOAD[s.type]||50),0)/ss.length),sessions:ss.length}));
  const data=view==="semanal"?weekData:monthData;const key=view==="semanal"?"week":"month";
  const dist={};sessions.forEach(s=>{dist[s.type]=(dist[s.type]||0)+1;});const total=sessions.length||1;
  return <div>
    <SH title="Carga de Trabajo" sub="Análisis de la distribución e intensidad del entrenamiento"/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:18}}>
      {[["Sesiones totales",sessions.length,"#f97316"],["Carga media",sessions.length?Math.round(sessions.reduce((a,s)=>a+(TC_LOAD[s.type]||50),0)/sessions.length):0+"%","#3b82f6"],["Alta intensidad",sessions.filter(s=>(TC_LOAD[s.type]||50)>=80).length,"#ef4444"],["Recuperación",sessions.filter(s=>s.type==="Recuperación").length,"#10b981"]].map(([l,v,c])=>(
        <div key={l} className="card" style={{padding:"18px 20px"}}><p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>{l}</p><p style={{fontFamily:"DM Mono",fontSize:32,color:c,fontWeight:700,lineHeight:1}}>{v}</p></div>
      ))}
    </div>
    {sessions.length===0?<div className="card" style={{padding:48,textAlign:"center"}}><p style={{color:th.muted}}>Sin sesiones registradas aún.</p></div>:<>
      <div className="card" style={{padding:22,marginBottom:14}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1}}>Carga media por {view==="semanal"?"semana":"mes"} (%)</p>
          <div style={{display:"flex",gap:6}}>
            {["semanal","mensual"].map(v=><button key={v} onClick={()=>setView(v)} style={{padding:"4px 12px",borderRadius:6,border:"none",background:view===v?"#f97316":th.card2,color:view===v?"#fff":th.sub,cursor:"pointer",fontSize:12,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700,textTransform:"capitalize"}}>{v}</button>)}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data} barCategoryGap="30%"><CartesianGrid strokeDasharray="3 3" stroke={th.border} vertical={false}/><XAxis dataKey={key} tick={{fill:th.muted,fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={[0,100]} tick={{fill:th.muted,fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={tt} formatter={v=>[`${v}%`,"Carga"]}/><Bar dataKey="load" fill="#f97316" radius={[4,4,0,0]}/></BarChart>
        </ResponsiveContainer>
      </div>
      <div className="card" style={{padding:22}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:14}}>Distribución por tipo</p>
        <div style={{display:"flex",flexDirection:"column",gap:8}}>{Object.entries(dist).sort(([,a],[,b])=>b-a).map(([type,count])=>{const c=TC[type]||"#f97316";const pct=Math.round(count/total*100);return <div key={type} style={{display:"flex",alignItems:"center",gap:10}}><span style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.text,minWidth:140}}>{type}</span><div style={{flex:1,height:6,background:th.border2,borderRadius:3,overflow:"hidden"}}><div style={{width:`${pct}%`,height:"100%",background:c,borderRadius:3}}/></div><span style={{fontFamily:"DM Mono",fontSize:11,color:th.muted,minWidth:50,textAlign:"right"}}>{count} ({pct}%)</span></div>;})}
        </div>
      </div>
    </>}
  </div>;
}

function EvolucionStats(){
  const{th}=useTheme();const{players}=useData();
  const[sel,setSel]=useState(null);
  const active=players.filter(p=>p.active&&(p.pj||0)>0);
  const p=active.find(x=>x.id===sel)||active[0];
  const tt={background:th.card,border:`1px solid ${th.border}`,borderRadius:8,color:th.text,fontSize:12};
  if(active.length===0)return <div style={{textAlign:"center",padding:"60px 20px"}}><p style={{color:th.muted}}>Sin jugadores con estadísticas.</p></div>;
  const c=p?calcStats(p):null;
  return <div>
    <SH title="Rendimiento Individual" sub="Perfil estadístico y comparativa de jugadores"/>
    <div style={{marginBottom:16}}><Lbl>Seleccionar jugador</Lbl><select value={sel||p?.id||""} onChange={e=>setSel(+e.target.value)} style={{maxWidth:320}}>{active.map(pl=><option key={pl.id} value={pl.id}>#{pl.num} {pl.name} ({pl.pos})</option>)}</select></div>
    {p&&c&&<div>
      <div className="card" style={{padding:22,marginBottom:14}}>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:20}}>
          <div style={{width:56,height:56,borderRadius:28,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:26,fontWeight:900,color:"#fff"}}>{p.num}</div>
          <div><p style={{fontFamily:"Barlow Condensed",fontSize:26,fontWeight:800,color:th.text,lineHeight:1}}>{p.name}</p><p style={{fontSize:13,color:th.muted}}>{p.pos} · {p.pj} partidos · Equipo {p.equipo||"A"}</p></div>
          <div style={{marginLeft:"auto"}}>{p.lesionado&&<Badge color="#f59e0b">Lesión</Badge>}</div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:10}}>
          {[["PTS/P",c.pts_p,"#f97316"],["Min/P",c.min_p+"'","#3b82f6"],["TL%",c.tl_pct+"%","#f59e0b"],["T2%",c.t2_pct+"%","#10b981"],["T3%",c.t3_pct+"%","#8b5cf6"],["FC/P",c.fc_p,"#ef4444"]].map(([lbl,val,col])=>(
            <div key={lbl} style={{textAlign:"center",padding:"14px 8px",background:th.card2,borderRadius:10,border:`1px solid ${th.border}`}}>
              <p style={{fontFamily:"DM Mono",fontSize:22,fontWeight:700,color:col,lineHeight:1,marginBottom:5}}>{val}</p>
              <p style={{fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,textTransform:"uppercase"}}>{lbl}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="card" style={{padding:22,marginBottom:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:16}}>Eficiencia de tiro</p>
        {[["Tiros Libres (TL)","#f59e0b",p.tl_m,p.tl_i,c.tl_pct],["Tiros de 2 (T2)","#3b82f6",p.t2_m,p.t2_i,c.t2_pct],["Tiros de 3 (T3)","#8b5cf6",p.t3_m,p.t3_i,c.t3_pct]].map(([lbl,col,met,int,pct])=>(
          <div key={lbl} style={{marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:col}}>{lbl}</span><span style={{fontFamily:"DM Mono",fontSize:12,color:th.muted}}>{met||0}/{int||0} → <strong style={{color:col}}>{pct}%</strong></span></div>
            <div style={{height:10,background:th.border2,borderRadius:5,overflow:"hidden"}}><div style={{width:`${pct}%`,height:"100%",background:col,borderRadius:5}}/></div>
          </div>
        ))}
      </div>
      <div className="card" style={{padding:22}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:14}}>Comparativa con la media del equipo</p>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={[{stat:"PTS/P",jugador:c.pts_p,equipo:+(active.reduce((a,x)=>a+calcStats(x).pts_p,0)/active.length).toFixed(1)},{stat:"TL%",jugador:c.tl_pct,equipo:+(active.reduce((a,x)=>a+calcStats(x).tl_pct,0)/active.length).toFixed(1)},{stat:"T2%",jugador:c.t2_pct,equipo:+(active.reduce((a,x)=>a+calcStats(x).t2_pct,0)/active.length).toFixed(1)},{stat:"T3%",jugador:c.t3_pct,equipo:+(active.reduce((a,x)=>a+calcStats(x).t3_pct,0)/active.length).toFixed(1)}]} barCategoryGap="25%">
            <CartesianGrid strokeDasharray="3 3" stroke={th.border} vertical={false}/><XAxis dataKey="stat" tick={{fill:th.muted,fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:th.muted,fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={tt}/>
            <Bar dataKey="jugador" name={p.name.split(" ")[0]} fill="#f97316" radius={[4,4,0,0]}/><Bar dataKey="equipo" name="Media equipo" fill={th.border2} radius={[4,4,0,0]}/>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>}
  </div>;
}

function InformeSemanal(){
  const{th}=useTheme();const{players,matches,sessions}=useData();
  const today=new Date();
  const monday=new Date(today);monday.setDate(today.getDate()-((today.getDay()+6)%7));
  const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);
  const fmt=d=>d.toLocaleDateString("es",{day:"2-digit",month:"short"});
  const iso=d=>d.toISOString().split("T")[0];
  const weekSessions=sessions.filter(s=>s.date>=iso(monday)&&s.date<=iso(sunday));
  const weekMatches=matches.filter(m=>m.date>=iso(monday)&&m.date<=iso(sunday));
  const nextMatches=matches.filter(m=>m.date>iso(today)&&m.pts_us==null).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
  const active=players.filter(p=>p.active);
  const played=matches.filter(m=>m.pts_us!=null);
  const wins=played.filter(m=>m.pts_us>m.pts_them).length;

  const generatePDF=()=>{
    const top5=[...active].map(p=>({...p,...calcStats(p)})).sort((a,b)=>b.pts_p-a.pts_p).slice(0,5);
    const avgPts=played.length?(played.reduce((a,m)=>a+m.pts_us,0)/played.length).toFixed(1):"—";
    const w=window.open("","_blank");
    w.document.write(pdfOpen("Informe Semanal")
      +pdfHeader("Informe Semanal",`Semana ${fmt(monday)} – ${fmt(sunday)}`)
      +`<div class="kpi-grid">
          <div class="kpi"><div class="kpi-val">${wins}–${played.length-wins}</div><div class="kpi-lbl">Record</div></div>
          <div class="kpi"><div class="kpi-val">${played.length}</div><div class="kpi-lbl">Partidos</div></div>
          <div class="kpi"><div class="kpi-val">${avgPts}</div><div class="kpi-lbl">PTS/P</div></div>
          <div class="kpi"><div class="kpi-val">${sessions.length}</div><div class="kpi-lbl">Sesiones</div></div>
        </div>`
      +("<div class='section'><div class='section-title'>Entrenamientos esta semana</div>"
        +(weekSessions.length
          ?"<table><thead><tr><th style='text-align:left'>Fecha</th><th style='text-align:left'>Sesión</th><th>Tipo</th><th>Min</th></tr></thead><tbody>"
            +weekSessions.map(s=>"<tr><td class='left'>"+s.date+"</td><td class='left'>"+s.title+"</td><td>"+s.type+"</td><td>"+s.dur+"</td></tr>").join("")
            +"</tbody></table>"
          :"<p style='color:#94a3b8'>Sin sesiones esta semana</p>")
        +"</div>")
      +(weekMatches.length?("<div class='section'><div class='section-title'>Partidos esta semana</div>"
        +"<table><thead><tr><th style='text-align:left'>Rival</th><th>Lugar</th><th>Resultado</th></tr></thead><tbody>"
        +weekMatches.map(m=>{
          const rc=m.pts_us!=null?(m.pts_us>m.pts_them?"#10b981":"#ef4444"):"#64748b";
          const res=m.pts_us!=null?m.pts_us+"–"+m.pts_them:"—";
          return "<tr><td class='left'>"+m.rival+"</td><td>"+m.location+"</td><td style='color:"+rc+";font-weight:700'>"+res+"</td></tr>";
        }).join("")
        +"</tbody></table></div>"):"")
      +("<div class='section'><div class='section-title'>Próximos partidos</div>"
        +(nextMatches.length
          ?"<table><thead><tr><th style='text-align:left'>Fecha</th><th style='text-align:left'>Rival</th><th>Lugar</th></tr></thead><tbody>"
            +nextMatches.map(m=>"<tr><td class='left'>"+m.date+"</td><td class='left'>"+m.rival+"</td><td>"+m.location+"</td></tr>").join("")
            +"</tbody></table>"
          :"<p style='color:#94a3b8'>Sin partidos próximos</p>")
        +"</div>")
      +("<div class='section'><div class='section-title'>Top anotadores</div>"
        +"<table><thead><tr><th>#</th><th style='text-align:left'>Jugador</th><th>Pos.</th><th>PJ</th><th>PTS/P</th><th>T2%</th><th>T3%</th><th>TL%</th></tr></thead><tbody>"
        +top5.map((pl,i)=>"<tr><td>"+(i+1)+"</td><td class='left'>"+pl.name+"</td><td>"+pl.pos+"</td><td>"+pl.pj+"</td><td><strong>"+pl.pts_p+"</strong></td><td>"+pl.t2_pct+"%</td><td>"+pl.t3_pct+"%</td><td>"+pl.tl_pct+"%</td></tr>").join("")
        +"</tbody></table></div>")
      +pdfClose()
    );
    w.document.close();setTimeout(()=>w.print(),400);
  };

  return <div>
    <SH title="Informe Semanal" sub={`${fmt(monday)} – ${fmt(sunday)}`} right={<Btn onClick={generatePDF} icon={<Printer size={14}/>}>Descargar PDF</Btn>}/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:18}}>
      {[["Sesiones semana",weekSessions.length,"#f97316"],["Partidos semana",weekMatches.length,"#3b82f6"],["Próximos partidos",nextMatches.length,"#8b5cf6"],["Jugadores activos",active.length,"#10b981"]].map(([l,v,c])=>(
        <div key={l} className="card" style={{padding:"18px 20px"}}><p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>{l}</p><p style={{fontFamily:"DM Mono",fontSize:32,color:c,fontWeight:700,lineHeight:1}}>{v}</p></div>
      ))}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
      <div className="card" style={{padding:20}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Entrenamientos esta semana</p>
        {weekSessions.length===0?<p style={{fontSize:12,color:th.muted}}>Sin sesiones</p>:weekSessions.map(s=>{const c=TC[s.type]||"#f97316";return <div key={s.id} style={{display:"flex",gap:10,padding:"8px 0",borderBottom:`1px solid ${th.border}`}}><div style={{width:4,background:c,borderRadius:2,flexShrink:0}}/><div><p style={{fontSize:13,color:th.text,fontWeight:600}}>{s.title}</p><p style={{fontSize:11,color:th.muted}}>{s.date} · {s.type} · {s.dur}'</p></div></div>;})}
      </div>
      <div className="card" style={{padding:20}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Próximos partidos</p>
        {nextMatches.length===0?<p style={{fontSize:12,color:th.muted}}>Sin partidos planificados</p>:nextMatches.map(m=><div key={m.id} style={{padding:"8px 0",borderBottom:`1px solid ${th.border}`}}><p style={{fontSize:13,color:th.text,fontWeight:600}}>{m.rival}</p><p style={{fontSize:11,color:th.muted}}>{m.date} · {m.location}</p></div>)}
      </div>
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   BLOQUE D — Análisis IA post-partido
══════════════════════════════════════════════════════════ */
function MatchAnalysisBlock({m,players}){
  const{th}=useTheme();
  const{matchAnalyses,setMatchAnalyses,apiKey}=useData();
  const existing=matchAnalyses.find(a=>a.matchId===m.id);
  const[loading,setLoading]=useState(false);
  const[editing,setEditing]=useState(false);
  const[editText,setEditText]=useState("");
  // Rival player stats state
  const emptyRP=()=>({pj:"",pt:"",min:"",tl_i:"",tl_m:"",t2_i:"",t2_m:"",t3_i:"",t3_m:"",fc:""});
  const[rivalPS,setRivalPS]=useState(m.rivalStats||[
    {id:1,num:"",name:"Jugador 1",...emptyRP()},
    {id:2,num:"",name:"Jugador 2",...emptyRP()},
    {id:3,num:"",name:"Jugador 3",...emptyRP()},
  ]);
  const[showRival,setShowRival]=useState(false);
  const setRP=(id,f,v)=>setRivalPS(prev=>prev.map(p=>p.id===id?{...p,[f]:v}:p));
  const addRP=()=>setRivalPS(prev=>[...prev,{id:Date.now(),num:"",name:`Jugador ${prev.length+1}`,...emptyRP()}]);
  const delRP=id=>setRivalPS(prev=>prev.filter(p=>p.id!==id));

  const convPlayers=(m.convocados||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean);
  const pStats=m.playerStats||{};

  const analyze=async()=>{
    if(!apiKey){alert("Configura tu API Key en ⚙️ Ajustes.");return;}
    setLoading(true);

    // ── Pre-calculate ALL numbers in JS — never let the AI do maths ──
    const qu=m.quarters?.us||[];const qt=m.quarters?.them||[];
    const hasQ=qu.length===4&&qu.some(v=>v>0);

    // Quarter-by-quarter with cumulative (first half, etc.)
    let qLines="";
    if(hasQ){
      const q1u=+qu[0]||0,q1t=+qt[0]||0;
      const q2u=+qu[1]||0,q2t=+qt[1]||0;
      const q3u=+qu[2]||0,q3t=+qt[2]||0;
      const q4u=+qu[3]||0,q4t=+qt[3]||0;
      const h1u=q1u+q2u,h1t=q1t+q2t;
      const h2u=q3u+q4u,h2t=q3t+q4t;
      const totU=h1u+h2u,totT=h1t+h2t;
      const diff=q=>{const d=q[0]-q[1];return d>0?"+"+d+" CB":d<0?d+" (rival +"+Math.abs(d)+")":"empate";};
      qLines=
        "PARCIALES POR CUARTO (calculados):\n"
        +"  Q1: CB "+q1u+" - "+m.rival+" "+q1t+" → diferencia: "+diff([q1u,q1t])+"\n"
        +"  Q2: CB "+q2u+" - "+m.rival+" "+q2t+" → diferencia: "+diff([q2u,q2t])+"\n"
        +"  1a PARTE: CB "+h1u+" - "+m.rival+" "+h1t+" → diferencia: "+diff([h1u,h1t])+"\n"
        +"  Q3: CB "+q3u+" - "+m.rival+" "+q3t+" → diferencia: "+diff([q3u,q3t])+"\n"
        +"  Q4: CB "+q4u+" - "+m.rival+" "+q4t+" → diferencia: "+diff([q4u,q4t])+"\n"
        +"  2a PARTE: CB "+h2u+" - "+m.rival+" "+h2t+" → diferencia: "+diff([h2u,h2t])+"\n"
        +"  TOTAL FINAL: CB "+totU+" - "+m.rival+" "+totT+" → diferencia: "+diff([totU,totT])+"\n"
        +"IMPORTANTE: usa EXACTAMENTE estos números calculados. NO recalcules nada.\n";
    }

    const finalUs=m.pts_us??null;
    const finalTh=m.pts_them??null;
    const resultLine=finalUs!=null
      ?"C.B. Muro "+finalUs+" - "+m.rival+" "+finalTh
        +(finalUs>finalTh?" (VICTORIA por "+(finalUs-finalTh)+" puntos)":" (DERROTA por "+(finalTh-finalUs)+" puntos)")
      :"Sin resultado registrado";

    const ourStats=convPlayers.map(p=>{
      const s=pStats[p.id]||{};
      return "#"+p.num+" "+p.name+" ("+p.pos+"): "+[s.pt&&"PT:"+s.pt,s.min&&"Min:"+s.min,s.t2_m!=null&&s.t2_i!=null&&"T2:"+s.t2_m+"/"+s.t2_i,s.t3_m!=null&&s.t3_i!=null&&"T3:"+s.t3_m+"/"+s.t3_i,s.tl_m!=null&&s.tl_i!=null&&"TL:"+s.tl_m+"/"+s.tl_i,s.fc&&"FC:"+s.fc].filter(Boolean).join(" ");
    }).filter(l=>l.includes(":")).join("\n");

    const rivStr=rivalPS.filter(p=>p.pt||p.min).map(p=>"#"+p.num+" "+p.name+": "+[p.pt&&"PT:"+p.pt,p.min&&"Min:"+p.min,p.t2_m&&"T2:"+p.t2_m+"/"+p.t2_i,p.t3_m&&"T3:"+p.t3_m+"/"+p.t3_i,p.tl_m&&"TL:"+p.tl_m+"/"+p.tl_i,p.fc&&"FC:"+p.fc].filter(Boolean).join(" ")).join("\n");

    try{
      const data=await callClaude(apiKey,{
        model:"claude-sonnet-4-6",max_tokens:1600,
        messages:[{role:"user",content:
          "Eres analista de baloncesto. Analiza este partido de Tololiver Basketball Coach.\n\n"
          +"PARTIDO: C.B. Muro vs "+m.rival+" ("+m.location+") "+m.date+"\n"
          +"RESULTADO FINAL: "+resultLine+"\n\n"
          +qLines
          +(ourStats?"NUESTRAS ESTADÍSTICAS:\n"+ourStats+"\n\n":"")
          +(rivStr?"ESTADÍSTICAS RIVAL:\n"+rivStr+"\n\n":"")
          +(m.notes?"NOTAS DEL ENTRENADOR:\n"+m.notes+"\n\n":"")
          +"Genera un análisis post-partido completo en español con:\n"
          +"1. RESUMEN DEL PARTIDO (usa los resultados exactos proporcionados)\n"
          +"2. PUNTOS POSITIVOS (qué funcionó bien)\n"
          +"3. PUNTOS A MEJORAR (errores y aspectos a trabajar)\n"
          +"4. RENDIMIENTO INDIVIDUAL (destacados positivos y negativos)\n"
          +"5. CONCLUSIONES Y PRÓXIMOS PASOS (qué entrenar esta semana)\n\n"
          +"CRÍTICO: Copia los marcadores EXACTAMENTE como se te proporcionan. No hagas ningún cálculo propio."
        }]
      });
      const text=data.content?.find(b=>b.type==="text")?.text||"Sin respuesta.";
      const result=finalUs!=null?finalUs+"-"+finalTh:"Sin resultado";
      const analysis={id:Date.now(),matchId:m.id,rival:m.rival,date:m.date,result,text,rivalStats:rivalPS,created:new Date().toISOString()};
      setMatchAnalyses(prev=>[analysis,...prev.filter(a=>a.matchId!==m.id)]);
    }catch(e){alert("Error: "+e.message);}
    setLoading(false);
  };

  const exportPDF=a=>{
    const w=window.open("","_blank");
    w.document.write(
      pdfOpen("Análisis Post-Partido")
      +pdfHeader("Análisis Post-Partido","C.B. Muro vs "+a.rival+" · "+a.date+" · "+a.result)
      +mdToHtml(a.text)
      +pdfClose()
    );
    w.document.close();setTimeout(()=>w.print(),400);
  };

  const saveEdit=()=>{
    setMatchAnalyses(prev=>prev.map(a=>a.id===existing.id?{...a,text:editText}:a));
    setEditing(false);
  };

  const ni={type:"text",inputMode:"numeric",pattern:"[0-9]*",maxLength:3,style:{width:46,height:28,textAlign:"center",fontFamily:"DM Mono",fontSize:11,borderRadius:5,border:"1px solid",borderColor:th.border2,background:th.inputBg,color:th.text,padding:"0 2px"}};

  return <div>
    {/* Rival stats accordion */}
    <div className="card" style={{padding:16,marginBottom:12}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer"}} onClick={()=>setShowRival(!showRival)}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5}}>Estadísticas del equipo rival (opcional)</p>
        <ChevronRight size={14} color={th.muted} style={{transform:showRival?"rotate(90deg)":"none",transition:"transform .2s"}}/>
      </div>
      {showRival&&<div style={{marginTop:12}}>
        <div style={{overflowX:"auto"}}>
          <table style={{borderCollapse:"collapse",fontSize:11,width:"100%",minWidth:580}}>
            <thead><tr style={{background:th.tableHead}}>
              {["#","Nombre","PT","Min","TL-I","TL-M","T2-I","T2-M","T3-I","T3-M","FC",""].map((h,i)=>(
                <th key={i} style={{padding:"5px 4px",fontFamily:"Barlow Condensed",fontSize:9,color:th.muted,textTransform:"uppercase",textAlign:i<2?"left":"center"}}>{h}</th>
              ))}
            </tr></thead>
            <tbody>{rivalPS.map(p=><tr key={p.id} style={{borderTop:"1px solid "+th.border}}>
              <td style={{padding:"3px 4px"}}><input value={p.num} onChange={e=>setRP(p.id,"num",e.target.value)} maxLength={3} style={{width:52,height:28,textAlign:"center",fontFamily:"DM Mono",fontSize:11,borderRadius:5,border:"1px solid "+th.border2,background:th.inputBg,color:th.text}}/></td>
              <td style={{padding:"3px 4px"}}><input value={p.name} onChange={e=>setRP(p.id,"name",e.target.value)} style={{width:130,height:28,fontSize:11,borderRadius:5,border:"1px solid "+th.border2,background:th.inputBg,color:th.text,padding:"0 4px"}}/></td>
              {["pt","min","tl_i","tl_m","t2_i","t2_m","t3_i","t3_m","fc"].map(f=>(
                <td key={f} style={{padding:"3px 3px",textAlign:"center"}}><input {...ni} value={p[f]} onChange={e=>setRP(p.id,f,e.target.value)}/></td>
              ))}
              <td style={{padding:"3px 4px"}}><button onClick={()=>delRP(p.id)} style={{background:"transparent",border:"none",cursor:"pointer",color:"#ef4444"}}><Trash2 size={11}/></button></td>
            </tr>)}</tbody>
          </table>
        </div>
        <button onClick={addRP} style={{marginTop:8,display:"flex",alignItems:"center",gap:4,padding:"4px 12px",borderRadius:6,border:"1px solid "+th.border2,background:th.card2,cursor:"pointer",fontSize:11,color:th.sub,fontFamily:"Barlow Condensed,sans-serif",fontWeight:700}}>
          <Plus size={11}/>Añadir jugador
        </button>
      </div>}
    </div>

    {/* Generate button */}
    {!existing&&<Btn onClick={analyze} disabled={loading} icon={loading?<Loader size={14} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={14}/>}>
      {loading?"Analizando partido…":"Generar análisis IA"}
    </Btn>}

    {/* Analysis result */}
    {existing&&<div className="card" style={{padding:20,marginTop:12}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text}}>Análisis · {existing.date}</p>
        <div style={{display:"flex",gap:6}}>
          <Btn onClick={()=>exportPDF(existing)} variant="ghost" icon={<Printer size={13}/>} sm>PDF</Btn>
          <Btn onClick={()=>{setEditText(existing.text);setEditing(true);}} variant="ghost" icon={<Edit2 size={13}/>} sm>Editar</Btn>
          <Btn onClick={analyze} disabled={loading} variant="ghost" icon={<RotateCcw size={13}/>} sm>Regenerar</Btn>
        </div>
      </div>
      {editing?(
        <div>
          <textarea rows={18} value={editText} onChange={e=>setEditText(e.target.value)} style={{marginBottom:8,fontFamily:"DM Mono",fontSize:11,lineHeight:1.7}}/>
          <div style={{display:"flex",gap:8}}><Btn onClick={saveEdit} sm>Guardar</Btn><Btn onClick={()=>setEditing(false)} variant="ghost" sm>Cancelar</Btn></div>
        </div>
      ):(
        <div style={{fontSize:13,color:th.sub,lineHeight:1.8}} dangerouslySetInnerHTML={{__html:mdToHtml(existing.text)}}/>
      )}
    </div>}
  </div>;
}

/* ══════════════════════════════════════════════════════════
   BLOQUE G — Basketball IQ
══════════════════════════════════════════════════════════ */
const IQ_DIMENSIONS=[
  {id:"lectura",    label:"Lectura de juego",    desc:"Anticipación, toma de decisiones, visión",    color:"#f97316",icon:"🧠"},
  {id:"defensa",    label:"Comprensión defensiva",desc:"Posición, ayudas, rotaciones, comunicación",  color:"#3b82f6",icon:"🛡️"},
  {id:"ataque",     label:"Juego sin balón",      desc:"Cortes, bloqueos, espaciado, timing",         color:"#10b981",icon:"⚡"},
  {id:"situacional",label:"Situaciones especiales",desc:"Últimos segundos, bonus, presión",           color:"#8b5cf6",icon:"⏱️"},
  {id:"comunicacion",label:"Comunicación",        desc:"Liderazgo, llamadas, cohesión de equipo",     color:"#f59e0b",icon:"📣"},
  {id:"adaptacion", label:"Adaptabilidad",        desc:"Cambios tácticos, resiliencia, versatilidad", color:"#ef4444",icon:"🔄"},
];
const IQ_LEVELS=["—","1 Básico","2 En desarrollo","3 Competente","4 Avanzado","5 Elite"];

function BasketballIQ(){
  const{th}=useTheme();
  const{players,basketballIQ,setBasketballIQ,apiKey}=useData();
  const active=players.filter(p=>p.active);
  const[selPlayer,setSelPlayer]=useState(null);
  const[tab,setTab]=useState("evaluacion"); // evaluacion | historial | equipo
  const[genLoading,setGenLoading]=useState(false);
  const[aiReport,setAiReport]=useState(null);

  // Get scores for a player
  const getScores=pid=>(basketballIQ.find(r=>r.playerId===pid)?.scores)||{};
  const setScore=(pid,dim,val)=>{
    setBasketballIQ(prev=>{
      const existing=prev.find(r=>r.playerId===pid);
      if(existing){
        return prev.map(r=>r.playerId===pid?{...r,scores:{...r.scores,[dim]:val},updated:new Date().toISOString()}:r);
      }
      return [...prev,{playerId:pid,scores:{[dim]:val},notes:"",updated:new Date().toISOString()}];
    });
  };
  const getNote=pid=>(basketballIQ.find(r=>r.playerId===pid)?.notes)||"";
  const setNote=(pid,note)=>{
    setBasketballIQ(prev=>{
      const existing=prev.find(r=>r.playerId===pid);
      if(existing)return prev.map(r=>r.playerId===pid?{...r,notes:note}:r);
      return [...prev,{playerId:pid,scores:{},notes:note,updated:new Date().toISOString()}];
    });
  };

  const calcIQ=scores=>{
    const vals=IQ_DIMENSIONS.map(d=>+(scores[d.id]||0));
    const filled=vals.filter(v=>v>0);
    if(!filled.length)return null;
    return Math.round(filled.reduce((a,v)=>a+v,0)/filled.length*20);
  };

  const generateReport=async pid=>{
    if(!apiKey){alert("Configura tu API Key en ⚙️ Ajustes.");return;}
    const p=players.find(x=>x.id===pid);if(!p)return;
    const scores=getScores(pid);
    const note=getNote(pid);
    const iqVal=calcIQ(scores);
    setGenLoading(true);setAiReport(null);
    const dimStr=IQ_DIMENSIONS.map(d=>{
      const v=+(scores[d.id]||0);
      return d.label+": "+(v?IQ_LEVELS[v]+" ("+v+"/5)":"Sin evaluar");
    }).join("\n");
    try{
      const data=await callClaude(apiKey,{
        model:"claude-sonnet-4-6",max_tokens:1200,
        messages:[{role:"user",content:
          "Eres analista de baloncesto especializado en desarrollo de jugadores.\n\n"
          +"JUGADOR: #"+p.num+" "+p.name+" ("+p.pos+")\n"
          +"IQ BALONCESTO GLOBAL: "+(iqVal!=null?iqVal+"/100":"No calculado")+"\n\n"
          +"EVALUACIÓN POR DIMENSIÓN:\n"+dimStr+"\n\n"
          +(note?"NOTAS DEL ENTRENADOR:\n"+note+"\n\n":"")
          +"Genera un informe de desarrollo del Basketball IQ en español con:\n"
          +"1. PERFIL COGNITIVO (análisis de sus puntos fuertes y débiles)\n"
          +"2. ÁREAS PRIORITARIAS DE MEJORA (máximo 3, con ejercicios concretos)\n"
          +"3. PLAN DE TRABAJO (sesiones específicas para mejorar el IQ)\n"
          +"4. PROYECCIÓN (potencial de mejora y timeline realista)\n\n"
          +"Sé específico, práctico y orientado al jugador amateur/semiprofesional."
        }]
      });
      const text=data.content?.find(b=>b.type==="text")?.text||"Sin respuesta.";
      setAiReport({pid,text,player:p.name});
    }catch(e){alert("Error: "+e.message);}
    setGenLoading(false);
  };

  const exportPlayerPDF=(pid)=>{
    const p=players.find(x=>x.id===pid);if(!p)return;
    const scores=getScores(pid);const note=getNote(pid);const iqVal=calcIQ(scores);
    const dimRows=IQ_DIMENSIONS.map(d=>{
      const v=+(scores[d.id]||0);
      const pct=v*20;
      return "<tr><td style='padding:8px 12px;font-weight:600'>"+d.icon+" "+d.label+"</td>"
        +"<td style='padding:8px 12px;color:#64748b;font-size:12px'>"+d.desc+"</td>"
        +"<td style='padding:8px 12px;text-align:center'>"+(v?IQ_LEVELS[v]:"—")+"</td>"
        +"<td style='padding:8px 12px;min-width:120px'>"
        +"<div style='background:#e2e8f0;border-radius:4px;height:8px'>"
        +"<div style='background:"+d.color+";width:"+pct+"%;height:8px;border-radius:4px'></div></div></td>"
        +"</tr>";
    }).join("");
    const w=window.open("","_blank");
    w.document.write(
      pdfOpen("Basketball IQ — "+p.name)
      +pdfHeader("Basketball IQ","#"+p.num+" "+p.name+" · "+p.pos+(iqVal!=null?" · IQ: "+iqVal+"/100":""))
      +"<div class='section'><div class='section-title'>Evaluación por dimensiones</div>"
      +"<table style='width:100%;border-collapse:collapse'>"
      +"<thead><tr style='background:#f8fafc'><th style='padding:8px 12px;text-align:left'>Dimensión</th><th style='padding:8px 12px;text-align:left'>Descripción</th><th style='padding:8px 12px'>Nivel</th><th style='padding:8px 12px'>Progreso</th></tr></thead>"
      +"<tbody>"+dimRows+"</tbody></table></div>"
      +(note?"<div class='section'><div class='section-title'>Notas del entrenador</div><div class='section-body'><p>"+note+"</p></div></div>":"")
      +(aiReport&&aiReport.pid===pid?"<div class='section'>"+mdToHtml(aiReport.text)+"</div>":"")
      +pdfClose()
    );
    w.document.close();setTimeout(()=>w.print(),400);
  };

  const p=active.find(x=>x.id===selPlayer)||active[0];

  return <div>
    <SH title="Basketball IQ" sub="Coeficiente Intelectual de Baloncesto · Evaluación y desarrollo"/>
    <TB tabs={[["evaluacion","📋 Evaluación individual"],["equipo","📊 Vista equipo"]]} active={tab} onChange={setTab}/>

    {tab==="evaluacion"&&<div>
      {/* Selector jugador */}
      <div style={{marginBottom:16}}>
        <Lbl>Jugador</Lbl>
        <select value={selPlayer||p?.id||""} onChange={e=>setSelPlayer(+e.target.value)} style={{maxWidth:320}}>
          {active.map(x=>{
            const iq=calcIQ(getScores(x.id));
            return <option key={x.id} value={x.id}>#{x.num} {x.name} {iq!=null?"· IQ "+iq:""}</option>;
          })}
        </select>
      </div>

      {p&&<div style={{display:"grid",gridTemplateColumns:"1fr 300px",gap:16}}>
        {/* Dimensiones */}
        <div className="card" style={{padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text,textTransform:"uppercase"}}>#{p.num} {p.name}</p>
            {calcIQ(getScores(p.id))!=null&&<div style={{textAlign:"center"}}>
              <p style={{fontFamily:"DM Mono",fontSize:32,fontWeight:900,color:"#f97316",lineHeight:1}}>{calcIQ(getScores(p.id))}</p>
              <p style={{fontSize:10,color:th.muted}}>IQ / 100</p>
            </div>}
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            {IQ_DIMENSIONS.map(d=>{
              const val=+(getScores(p.id)[d.id]||0);
              return <div key={d.id}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:5}}>
                  <div>
                    <span style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text}}>{d.icon} {d.label}</span>
                    <span style={{fontSize:10,color:th.muted,marginLeft:8}}>{d.desc}</span>
                  </div>
                  <span style={{fontFamily:"DM Mono",fontSize:11,color:val?d.color:th.muted,fontWeight:700}}>{val?IQ_LEVELS[val]:"Sin evaluar"}</span>
                </div>
                {/* Rating bar — click to set */}
                <div style={{display:"flex",gap:4}}>
                  {[1,2,3,4,5].map(n=>(
                    <button key={n} onClick={()=>setScore(p.id,d.id,n===val?0:n)}
                      style={{flex:1,height:28,borderRadius:6,border:"none",cursor:"pointer",
                        background:val>=n?d.color:th.card2,
                        opacity:val>=n?1:.35,transition:"all .15s",
                        fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,
                        color:val>=n?"#fff":th.muted}}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>;
            })}
          </div>
          <div style={{marginTop:16}}>
            <Lbl>Notas del entrenador</Lbl>
            <textarea rows={3} value={getNote(p.id)} onChange={e=>setNote(p.id,e.target.value)} placeholder="Observaciones, contexto, evolución del jugador…"/>
          </div>
        </div>

        {/* Panel derecho */}
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {/* IQ Visual radar simulado con barras */}
          <div className="card" style={{padding:18}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Perfil visual</p>
            {IQ_DIMENSIONS.map(d=>{
              const val=+(getScores(p.id)[d.id]||0);const pct=val*20;
              return <div key={d.id} style={{marginBottom:8}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:10,color:th.sub,fontFamily:"Barlow Condensed",fontWeight:600}}>{d.icon} {d.label.split(" ")[0]}</span>
                  <span style={{fontFamily:"DM Mono",fontSize:10,color:d.color,fontWeight:700}}>{val}/5</span>
                </div>
                <div style={{background:th.card2,borderRadius:4,height:6}}>
                  <div style={{background:d.color,width:pct+"%",height:6,borderRadius:4,transition:"width .3s"}}/>
                </div>
              </div>;
            })}
          </div>
          {/* Acciones */}
          <div className="card" style={{padding:16,display:"flex",flexDirection:"column",gap:8}}>
            <Btn onClick={()=>generateReport(p.id)} disabled={genLoading} icon={genLoading?<Loader size={13} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={13}/>}>
              {genLoading?"Generando…":"Informe IA de desarrollo"}
            </Btn>
            <Btn onClick={()=>exportPlayerPDF(p.id)} variant="ghost" icon={<Printer size={13}/>}>Exportar PDF</Btn>
          </div>
          {aiReport&&aiReport.pid===p.id&&<div className="card" style={{padding:16}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:"#f97316",textTransform:"uppercase",marginBottom:10}}>Informe IA — {aiReport.player}</p>
            <div style={{fontSize:12,color:th.sub,lineHeight:1.7,maxHeight:400,overflowY:"auto"}} dangerouslySetInnerHTML={{__html:mdToHtml(aiReport.text)}}/>
          </div>}
        </div>
      </div>}
    </div>}

    {tab==="equipo"&&<div>
      <div className="card" style={{overflowX:"auto",padding:0}}>
        <table style={{width:"100%",borderCollapse:"collapse",minWidth:700}}>
          <thead>
            <tr style={{background:th.tableHead}}>
              <th style={{padding:"12px 16px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:.5}}>Jugador</th>
              {IQ_DIMENSIONS.map(d=><th key={d.id} style={{padding:"10px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:d.color,textTransform:"uppercase",letterSpacing:.5,minWidth:80}}>{d.icon}<br/>{d.label.split(" ")[0]}</th>)}
              <th style={{padding:"10px 12px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:"#f97316",textTransform:"uppercase",letterSpacing:.5}}>IQ Global</th>
            </tr>
          </thead>
          <tbody>
            {active.map(p=>{
              const scores=getScores(p.id);
              const iq=calcIQ(scores);
              return <tr key={p.id} style={{borderTop:"1px solid "+th.border}}>
                <td style={{padding:"12px 16px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <div style={{width:28,height:28,borderRadius:14,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:"#fff"}}>{p.num}</div>
                    <div><p style={{fontSize:13,fontWeight:600,color:th.text}}>{p.name}</p><p style={{fontSize:10,color:th.muted}}>{p.pos}</p></div>
                  </div>
                </td>
                {IQ_DIMENSIONS.map(d=>{
                  const v=+(scores[d.id]||0);
                  return <td key={d.id} style={{padding:"10px 8px",textAlign:"center"}}>
                    {v?<span style={{display:"inline-block",width:28,height:28,borderRadius:14,background:d.color+"20",border:"1px solid "+d.color+"50",fontFamily:"DM Mono",fontSize:12,fontWeight:700,color:d.color,lineHeight:"28px",textAlign:"center"}}>{v}</span>
                    :<span style={{color:th.border2,fontSize:16}}>—</span>}
                  </td>;
                })}
                <td style={{padding:"10px 12px",textAlign:"center"}}>
                  {iq!=null?<span style={{fontFamily:"DM Mono",fontSize:16,fontWeight:900,color:iq>=80?"#10b981":iq>=60?"#f97316":"#ef4444"}}>{iq}</span>:<span style={{color:th.border2}}>—</span>}
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </div>}
  </div>;
}

/* ══════════════════════════════════════════════════════════
   BLOQUE E — Informes personalizados
══════════════════════════════════════════════════════════ */
/* ── Formulario de informe — componente de nivel superior para evitar pérdida de foco ── */
function InformesEditForm({form,setForm,onSave,onCancel,aiLoading,aiMsg,correctWithAI,cats,th}){
  const taRef=useRef(null);

  // Insert formatting at cursor
  const insertFormat=(prefix,suffix="")=>{
    const ta=taRef.current;if(!ta)return;
    const start=ta.selectionStart,end=ta.selectionEnd;
    const sel=form.content.slice(start,end);
    const before=form.content.slice(0,start);
    const after=form.content.slice(end);
    const newText=before+prefix+sel+suffix+after;
    setForm(f=>({...f,content:newText}));
    // Restore cursor after state update
    requestAnimationFrame(()=>{
      ta.focus();
      const cur=start+prefix.length+(sel?sel.length:0)+(suffix&&!sel?0:suffix.length);
      ta.setSelectionRange(
        start+prefix.length,
        start+prefix.length+(sel?sel.length:0)
      );
    });
  };

  const FmtBtn=({label,title,onClick})=>(
    <button type="button" onClick={onClick} title={title}
      style={{padding:"3px 10px",borderRadius:5,border:`1px solid`,borderColor:"rgba(255,255,255,.12)",
        background:"rgba(255,255,255,.06)",cursor:"pointer",fontSize:12,fontFamily:"inherit",
        color:"#94a3b8",lineHeight:1.4}}>
      {label}
    </button>
  );

  return (
    <div className="card" style={{padding:22,marginBottom:14,borderColor:"#f9731640"}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 160px",gap:12,marginBottom:12}}>
        <div><Lbl>Título</Lbl>
          <input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Título del informe"/>
        </div>
        <div><Lbl>Categoría</Lbl>
          <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>
            {cats.map(c=><option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div style={{marginBottom:10}}>
        {/* Header de contenido */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
          <Lbl>Contenido</Lbl>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            {aiMsg&&<span style={{fontSize:11,color:aiMsg.startsWith("✅")?"#10b981":"#ef4444"}}>{aiMsg}</span>}
            <Btn onClick={correctWithAI} disabled={aiLoading} variant="ghost" sm
              icon={aiLoading?<Loader size={12} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={12}/>}>
              {aiLoading?"Revisando…":"IA: Corregir"}
            </Btn>
          </div>
        </div>

        {/* Barra de formato */}
        <div style={{display:"flex",gap:5,marginBottom:6,padding:"6px 8px",background:"rgba(0,0,0,.15)",borderRadius:"8px 8px 0 0",border:`1px solid ${th.border2}`,borderBottom:"none",flexWrap:"wrap"}}>
          <FmtBtn label="B" title="Negrita (**texto**)" onClick={()=>insertFormat("**","**")}/>
          <FmtBtn label="I" title="Cursiva (_texto_)" onClick={()=>insertFormat("_","_")}/>
          <FmtBtn label="H1" title="Título grande (# Título)" onClick={()=>insertFormat("# ")}/>
          <FmtBtn label="H2" title="Subtítulo (## Sección)" onClick={()=>insertFormat("## ")}/>
          <div style={{width:1,background:"rgba(255,255,255,.1)",margin:"0 2px"}}/>
          <FmtBtn label="— lista" title="Elemento de lista" onClick={()=>insertFormat("- ")}/>
          <FmtBtn label="↵ línea" title="Salto de párrafo" onClick={()=>{
            const ta=taRef.current;if(!ta)return;
            const start=ta.selectionStart;
            const before=form.content.slice(0,start);
            const after=form.content.slice(start);
            setForm(f=>({...f,content:before+"\n\n"+after}));
            requestAnimationFrame(()=>{ta.focus();ta.setSelectionRange(start+2,start+2);});
          }}/>
          <div style={{width:1,background:"rgba(255,255,255,.1)",margin:"0 2px"}}/>
          <span style={{fontSize:10,color:"#64748b",alignSelf:"center",marginLeft:2}}>
            Markdown: **negrita** _cursiva_ # título
          </span>
        </div>

        {/* Textarea principal */}
        <textarea
          ref={taRef}
          rows={16}
          value={form.content}
          onChange={e=>setForm(f=>({...f,content:e.target.value}))}
          onKeyDown={e=>{
            // Tab → inserta espacios sin perder foco
            if(e.key==="Tab"){e.preventDefault();insertFormat("  ");}
          }}
          placeholder={"Escribe tu informe aquí…\n\nUsa la barra de formato o escribe markdown directamente:\n**negrita**  _cursiva_  # Título  ## Sección\n- elemento de lista"}
          style={{fontFamily:"DM Mono",fontSize:12,lineHeight:1.8,borderRadius:"0 0 8px 8px",resize:"vertical",width:"100%"}}/>
      </div>

      <div style={{display:"flex",gap:8}}>
        <Btn onClick={onSave}>Guardar</Btn>
        <Btn onClick={onCancel} variant="ghost">Cancelar</Btn>
      </div>
    </div>
  );
}

function Informes(){
  const{th}=useTheme();const{apiKey}=useData();
  const[informes,setInformes]=useState([]);
  const[editId,setEditId]=useState(null);
  const[showNew,setShowNew]=useState(false);
  const[form,setForm]=useState({title:"",category:"Táctico",content:""});
  const[aiLoading,setAiLoading]=useState(false);
  const[aiMsg,setAiMsg]=useState(null);
  const cats=["Táctico","Partido","Jugador","Temporada","Otro"];

  const saveNew=()=>{
    if(!form.title||!form.content)return;
    setInformes(prev=>[{id:Date.now(),date:new Date().toISOString().split("T")[0],...form},...prev]);
    setForm({title:"",category:"Táctico",content:""});setShowNew(false);
  };
  const saveEdit=()=>{
    setInformes(prev=>prev.map(r=>r.id===editId?{...r,...form}:r));
    setEditId(null);
  };
  const del=id=>setInformes(prev=>prev.filter(r=>r.id!==id));
  const startEdit=r=>{setForm({title:r.title,category:r.category,content:r.content});setEditId(r.id);};

  const correctWithAI=async()=>{
    if(!apiKey){setAiMsg("❌ Configura tu API Key.");return;}
    if(!form.content.trim()){setAiMsg("❌ Escribe contenido primero.");return;}
    setAiLoading(true);setAiMsg(null);
    try{
      const data=await callClaude(apiKey,{
        model:"claude-sonnet-4-6",max_tokens:2000,
        messages:[{role:"user",content:
          "Eres un asistente de redacción especializado en baloncesto y comunicación deportiva.\n\n"
          +"Corrige y mejora el siguiente texto de un informe de baloncesto. Mantén el significado y los datos exactos. Mejora:\n"
          +"- Gramática y ortografía\n- Tono profesional y deportivo\n- Claridad y estructura\n- Coherencia del discurso\n\n"
          +"TEXTO ORIGINAL:\n"+form.content+"\n\n"
          +"Devuelve ÚNICAMENTE el texto corregido, sin explicaciones ni comentarios."
        }]
      });
      const corrected=data.content?.find(b=>b.type==="text")?.text||form.content;
      setForm(f=>({...f,content:corrected}));
      setAiMsg("✅ Texto revisado y mejorado por IA");
    }catch(e){setAiMsg("❌ Error: "+e.message?.slice(0,50));}
    setAiLoading(false);setTimeout(()=>setAiMsg(null),4000);
  };

  const exportPDF=r=>{
    const w=window.open("","_blank");
    w.document.write(pdfOpen(r.title)+pdfHeader(r.title,r.date+" · "+r.category)+mdToHtml(r.content)+pdfClose());
    w.document.close();setTimeout(()=>w.print(),400);
  };

  const formProps={form,setForm,onCancel:()=>{setShowNew(false);setEditId(null);},aiLoading,aiMsg,correctWithAI,cats,th};
  const catColors={Táctico:"#3b82f6",Partido:"#f97316",Jugador:"#10b981",Temporada:"#8b5cf6",Otro:"#64748b"};

  return <div>
    <SH title="Informes" sub="Crear · Editar · Exportar PDF · Corrección IA"
      right={<Btn onClick={()=>{setShowNew(true);setEditId(null);setForm({title:"",category:"Táctico",content:"",date:new Date().toISOString().split("T")[0]});}} icon={<Plus size={14}/>}>Nuevo informe</Btn>}/>

    {showNew&&!editId&&<InformesEditForm {...formProps} onSave={saveNew}/>}

    {informes.length===0&&!showNew&&<div className="card" style={{padding:48,textAlign:"center"}}>
      <FileText size={36} color={th.muted} style={{margin:"0 auto 14px",display:"block"}}/>
      <p style={{color:th.muted,fontSize:14}}>Sin informes. Crea el primero con el botón superior.</p>
    </div>}

    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      {informes.map(r=>{
        const c=catColors[r.category]||"#64748b";
        if(editId===r.id)return <InformesEditForm key={r.id} {...formProps} onSave={saveEdit}/>;
        return <div key={r.id} className="card" style={{padding:0,overflow:"hidden",borderLeft:`4px solid ${c}`}}>
          <div style={{padding:"14px 18px",display:"flex",alignItems:"center",gap:12}}>
            <div style={{flex:1}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                <h4 style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:th.text}}>{r.title}</h4>
                <Badge color={c} sm>{r.category}</Badge>
              </div>
              <p style={{fontSize:11,color:th.muted}}>{r.date} · {r.content.length} caracteres</p>
            </div>
            <div style={{display:"flex",gap:6,flexShrink:0}}>
              <Btn onClick={()=>startEdit(r)} variant="ghost" sm icon={<Edit2 size={12}/>}>Editar</Btn>
              <Btn onClick={()=>exportPDF(r)} variant="ghost" sm icon={<Printer size={12}/>}>PDF</Btn>
              <button onClick={()=>del(r.id)} style={{background:"transparent",border:"none",cursor:"pointer",color:"#ef4444",padding:4}}><Trash2 size={14}/></button>
            </div>
          </div>
          <div style={{padding:"0 18px 14px",borderTop:`1px solid ${th.border}`}}>
            <div style={{fontSize:12,color:th.sub,lineHeight:1.7,maxHeight:120,overflow:"hidden",maskImage:"linear-gradient(to bottom,black 60%,transparent)"}}
              dangerouslySetInnerHTML={{__html:mdToHtml(r.content.slice(0,300))}}/>
          </div>
        </div>;
      })}
    </div>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   BLOQUE F — Buscador semántico con IA
══════════════════════════════════════════════════════════ */
function BuscadorIA(){
  const{th}=useTheme();const{recursos,ejercicios,plays,apiKey}=useData();
  const[query,setQuery]=useState("");
  const[loading,setLoading]=useState(false);
  const[results,setResults]=useState(null);
  const[filter,setFilter]=useState("Todo");

  const search=async()=>{
    if(!query.trim())return;
    if(!apiKey){setResults({error:"Configura tu API Key en ⚙️ Ajustes."});return;}
    setLoading(true);setResults(null);

    // Build index
    const index=[
      ...recursos.map(r=>({tipo:"Recurso",id:r.id,titulo:r.title,desc:(r.tags||[]).join(", ")+" "+r.url,extra:r.url})),
      ...ejercicios.map(e=>({tipo:"Ejercicio",id:e.id,titulo:e.name,desc:e.cat+" "+e.diff+" "+(e.desc||""),extra:e.cat+" · "+e.diff+(e.dur?" · "+e.dur:"")})),
      ...plays.map(p=>({tipo:"Jugada",id:p.id,titulo:p.name,desc:p.cat+" "+(p.desc||"")+" "+(p.tags||[]).join(" "),extra:p.cat})),
    ].filter(x=>x.titulo);

    if(index.length===0){setResults({items:[],note:"No hay contenido indexado todavía. Añade recursos, ejercicios y jugadas."});setLoading(false);return;}

    const indexStr=index.map((x,i)=>`[${i}] ${x.tipo}: "${x.titulo}" — ${x.desc.slice(0,100)}`).join("\n");
    try{
      const data=await callClaude(apiKey,{
        model:"claude-sonnet-4-6",max_tokens:600,
        messages:[{role:"user",content:
          "Eres un buscador semántico de una app de gestión de baloncesto.\n\n"
          +"BÚSQUEDA DEL ENTRENADOR: \""+query+"\"\n\n"
          +"ÍNDICE DE CONTENIDO:\n"+indexStr+"\n\n"
          +"Devuelve ÚNICAMENTE JSON válido en una sola línea con los índices más relevantes (máximo 8):\n"
          +'{"resultados":[{"idx":0,"relevancia":"alta","razon":"Ejercicio de bloqueo directo, muy relevante para la consulta"}]}'
        }]
      });
      const txt=data.content?.find(b=>b.type==="text")?.text||"{}";
      const jStart=txt.indexOf("{");const jEnd=txt.lastIndexOf("}");
      const parsed=JSON.parse(txt.slice(jStart,jEnd+1).replace(/\n/g," "));
      const items=(parsed.resultados||[]).map(r=>({...index[r.idx],...r})).filter(Boolean);
      setResults({items,query});
    }catch(e){setResults({error:"Error: "+e.message?.slice(0,60)});}
    setLoading(false);
  };

  const typeColors={Recurso:"#f97316",Ejercicio:"#3b82f6",Jugada:"#10b981"};
  const relColors={alta:"#10b981",media:"#f97316",baja:"#94a3b8"};
  const stats={total:(recursos.length+ejercicios.length+plays.length),recursos:recursos.length,ejercicios:ejercicios.length,jugadas:plays.length};

  return <div>
    <SH title="Buscador IA" sub="Busca entre recursos, ejercicios y jugadas en lenguaje natural"/>

    {/* Stats del índice */}
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:18}}>
      {[["Total indexado",stats.total,"#f97316"],["Recursos",stats.recursos,"#f97316"],["Ejercicios",stats.ejercicios,"#3b82f6"],["Jugadas",stats.jugadas,"#10b981"]].map(([l,v,c])=>(
        <div key={l} className="card" style={{padding:"14px 16px"}}>
          <p style={{fontFamily:"DM Mono",fontSize:24,fontWeight:700,color:c,lineHeight:1}}>{v}</p>
          <p style={{fontSize:11,color:th.muted,marginTop:4}}>{l}</p>
        </div>
      ))}
    </div>

    {/* Buscador */}
    <div className="card" style={{padding:20,marginBottom:16}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>¿Qué buscas?</p>
      <div style={{display:"flex",gap:10}}>
        <input value={query} onChange={e=>setQuery(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&search()}
          placeholder="ej: ejercicios de bloqueo directo, jugadas para atacar zona, recursos de defensa presión…"
          style={{flex:1,fontSize:14}}/>
        <Btn onClick={search} disabled={loading||!query.trim()} icon={loading?<Loader size={14} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={14}/>}>
          {loading?"Buscando…":"Buscar"}
        </Btn>
      </div>
      <p style={{fontSize:11,color:th.muted,marginTop:8}}>La IA entiende lenguaje natural y encuentra el contenido más relevante de tu biblioteca.</p>
    </div>

    {/* Resultados */}
    {results?.error&&<div style={{background:"rgba(239,68,68,.07)",border:"1px solid rgba(239,68,68,.3)",borderRadius:10,padding:"12px 16px",color:"#ef4444",fontSize:13}}>{results.error}</div>}
    {results?.note&&<div style={{background:"rgba(245,158,11,.07)",border:"1px solid rgba(245,158,11,.3)",borderRadius:10,padding:"12px 16px",color:"#f59e0b",fontSize:13}}>{results.note}</div>}
    {results?.items&&<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:.5}}>
          {results.items.length} resultado{results.items.length!==1?"s":""} para «{results.query}»
        </p>
        <div style={{display:"flex",gap:6}}>
          {["Todo","Recurso","Ejercicio","Jugada"].map(f=>(
            <button key={f} onClick={()=>setFilter(f)}
              style={{padding:"3px 12px",borderRadius:6,border:"none",cursor:"pointer",fontSize:12,fontFamily:"Barlow Condensed",fontWeight:700,
                background:filter===f?(typeColors[f]||"#f97316"):th.card2,color:filter===f?"#fff":th.sub}}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {results.items.length===0?<div className="card" style={{padding:32,textAlign:"center"}}>
        <p style={{color:th.muted}}>Sin resultados relevantes. Prueba con otra búsqueda.</p>
      </div>:
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {results.items.filter(x=>filter==="Todo"||x.tipo===filter).map((item,i)=>{
          const c=typeColors[item.tipo]||"#f97316";
          return <div key={i} className="card" style={{padding:"14px 18px",borderLeft:`4px solid ${c}`}}>
            <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                  <Badge color={c} sm>{item.tipo}</Badge>
                  <span style={{background:relColors[item.relevancia]+"20",color:relColors[item.relevancia],border:"1px solid "+relColors[item.relevancia]+"40",borderRadius:4,padding:"1px 7px",fontSize:9,fontFamily:"Barlow Condensed",fontWeight:700,textTransform:"uppercase"}}>{item.relevancia}</span>
                </div>
                <h4 style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,color:th.text,marginBottom:3}}>{item.titulo}</h4>
                <p style={{fontSize:11,color:th.muted,marginBottom:item.razon?4:0}}>{item.extra}</p>
                {item.razon&&<p style={{fontSize:12,color:th.sub,fontStyle:"italic"}}>💡 {item.razon}</p>}
              </div>
              {item.tipo==="Recurso"&&item.extra?.startsWith("http")&&
                <a href={item.extra} target="_blank" rel="noopener noreferrer"
                  style={{display:"flex",alignItems:"center",gap:4,padding:"5px 12px",borderRadius:7,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,fontSize:12,textDecoration:"none",flexShrink:0,fontFamily:"Barlow Condensed",fontWeight:700}}>
                  <Link size={11}/>Abrir
                </a>}
            </div>
          </div>;
        })}
      </div>}
    </div>}
  </div>;
}

/* ══════════════════════════════════════════════════════════
   SHOT CHART — Mapa de tiros interactivo
══════════════════════════════════════════════════════════ */
function ShotChart(){
  const{th}=useTheme();const{players,matches}=useData();
  const cr=useRef(null);
  const[shots,setShots]=useState([]);
  const[filterPid,setFilterPid]=useState("all");
  const[filterMatch,setFilterMatch]=useState("all");
  const[showHeat,setShowHeat]=useState(false);
  const[showNums,setShowNums]=useState(true);
  const[view,setView]=useState("court");
  const lastTap=useRef(0);

  // ── Shot Chart court — exact same logic as Pizarra dCourt ──
  // Pizarra: CW=820,CH=500, basket at RY=BL-42, key KW=190,KH=235
  // Shot chart scaled down: CW=560,CH=380
  const SCW=560,SCH=380;
  const SC_m=10;                      // margin
  const SC_CX=SCW/2;                  // 280  horizontal centre
  const SC_BL=SCH-SC_m;              // 370  baseline y
  const SC_KW=160,SC_KH=200;         // key dimensions
  const SC_KX=SC_CX-SC_KW/2;        // 200  key left x
  const SC_KY=SC_BL-SC_KH;          // 170  key top y  (= FT line)
  const SC_FTR=SC_KW/2;             // 80   FT circle radius
  const SC_RY=SC_BL-32;             // 338  rim y
  const SC_C3=70;                   // corner 3 line x (11% of width)
  // 3pt radius: set directly so arc clears FT circle by ~30px
  const SC_R3=278;
  // Corner line top y: where arc meets the corner line x
  const SC_corner_dy=Math.sqrt(SC_R3*SC_R3-(SC_CX-SC_C3)*(SC_CX-SC_C3)); // ≈182
  const SC_corner_y=SC_RY-SC_corner_dy;   // ≈156
  const SC_C3h=SC_BL-SC_corner_y;         // ≈214 corner line height

  const zoneName=({x,y})=>{
    const d=Math.sqrt((x-SC_CX)**2+(y-SC_RY)**2);
    const inP=x>=SC_KX&&x<=SC_KX+SC_KW&&y>=SC_KY&&y<=SC_BL;
    if(inP&&d<55)return"TL";
    if(inP)return"T2_PAINT";
    const isCorner=y>SC_BL-SC_C3h&&(x<SC_C3||x>SCW-SC_C3);
    if(isCorner)return"T3";
    if(d>SC_R3)return"T3";
    if(x<SC_CX-65)return"T2_LEFT";
    if(x>SC_CX+65)return"T2_RIGHT";
    return"T2_MID";
  };

  const CW=SCW,CH=SCH; // aliases for canvas attrs

  const drawCourt=ctx=>{
    ctx.clearRect(0,0,SCW,SCH);
    // Floor
    ctx.fillStyle=th.mode==="dark"?"#1e293b":"#ecfdf5";
    ctx.fillRect(0,0,SCW,SCH);
    const LINE=th.mode==="dark"?"rgba(255,255,255,.55)":"rgba(30,58,95,.55)";
    ctx.strokeStyle=LINE;ctx.lineWidth=2;

    // Boundary
    ctx.strokeRect(SC_m,SC_m,SCW-SC_m*2,SCH-SC_m*2);

    // Key / paint
    ctx.strokeRect(SC_KX,SC_KY,SC_KW,SC_KH);

    // Key blocks (3 marks on each side, like Pizarra)
    [.28,.54,.78].forEach(r=>{
      const hy=SC_KY+SC_KH*r;
      ctx.beginPath();ctx.moveTo(SC_KX,hy);ctx.lineTo(SC_KX-10,hy);ctx.stroke();
      ctx.beginPath();ctx.moveTo(SC_KX+SC_KW,hy);ctx.lineTo(SC_KX+SC_KW+10,hy);ctx.stroke();
    });

    // FT circle — solid half (above FT line, anticlockwise=true like Pizarra)
    ctx.beginPath();ctx.arc(SC_CX,SC_KY,SC_FTR,Math.PI,0,true);ctx.stroke();
    // Dashed half inside key (anticlockwise=false like Pizarra)
    ctx.setLineDash([7,5]);
    ctx.beginPath();ctx.arc(SC_CX,SC_KY,SC_FTR,Math.PI,0,false);ctx.stroke();
    ctx.setLineDash([]);

    // Rim circle
    ctx.beginPath();ctx.arc(SC_CX,SC_RY,12,0,Math.PI*2);
    ctx.strokeStyle="#f97316";ctx.lineWidth=2.5;ctx.stroke();
    ctx.strokeStyle=LINE;ctx.lineWidth=2;

    // Backboard (horizontal bar below basket toward baseline)
    ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(SC_CX-30,SC_BL-18);ctx.lineTo(SC_CX+30,SC_BL-18);ctx.stroke();
    ctx.lineWidth=2;

    // Rim catch arc (small arc under rim, like Pizarra)
    ctx.beginPath();ctx.arc(SC_CX,SC_RY,30,Math.PI,0,false);ctx.stroke();

    // ── 3-POINT LINE ──────────────────────────────────────────
    ctx.strokeStyle="#3b82f6";ctx.lineWidth=2.5;
    // Corner straight lines (from baseline up to where arc starts)
    ctx.beginPath();
    ctx.moveTo(SC_C3,SC_BL);ctx.lineTo(SC_C3,SC_corner_y);
    ctx.moveTo(SCW-SC_C3,SC_BL);ctx.lineTo(SCW-SC_C3,SC_corner_y);
    ctx.stroke();
    // Arc centered on rim, sweeping UP from left corner through backcourt to right
    const a1=Math.atan2(SC_corner_y-SC_RY,SC_C3-SC_CX);
    const a2=Math.atan2(SC_corner_y-SC_RY,(SCW-SC_C3)-SC_CX);
    ctx.beginPath();ctx.arc(SC_CX,SC_RY,SC_R3,a1,a2,false);ctx.stroke();

    // Zone text labels
    ctx.fillStyle=th.mode==="dark"?"#475569":"#94a3b8";
    ctx.font="bold 10px 'Barlow Condensed',sans-serif";
    ctx.textAlign="center";
    ctx.fillText("ZONA 2",SC_CX,SC_KY+70);
    ctx.fillStyle="#3b82f6";
    ctx.fillText("T3",SC_CX,SC_RY-SC_R3+18);
    ctx.fillText("T3",38,240);
    ctx.fillText("T3",522,240);
  };


  const drawShots=ctx=>{
    const fil=shots.filter(s=>{
      if(filterPid!=="all"&&String(s.pid)!==String(filterPid))return false;
      if(filterMatch!=="all"&&String(s.matchId)!==filterMatch)return false;
      return true;
    });
    if(showHeat){
      const hc=document.createElement("canvas");hc.width=CW;hc.height=CH;
      const hx=hc.getContext("2d");
      fil.forEach(s=>{
        const g=hx.createRadialGradient(s.x,s.y,0,s.x,s.y,40);
        g.addColorStop(0,(s.made?"rgba(16,185,129,":"rgba(239,68,68,")+"0.45)");
        g.addColorStop(1,(s.made?"rgba(16,185,129,":"rgba(239,68,68,")+"0)");
        hx.fillStyle=g;hx.fillRect(s.x-40,s.y-40,80,80);
      });
      ctx.globalAlpha=0.7;ctx.drawImage(hc,0,0);ctx.globalAlpha=1;
    }
    fil.forEach(s=>{
      const r=showNums&&s.pid?9:7;
      ctx.beginPath();ctx.arc(s.x,s.y,r,0,Math.PI*2);
      ctx.fillStyle=s.made?"#10b981":"#ef4444";
      ctx.globalAlpha=0.92;ctx.fill();ctx.globalAlpha=1;
      ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.stroke();
      if(showNums&&s.pid){
        const pl=players.find(p=>String(p.id)===String(s.pid));
        if(pl){
          ctx.font="bold 8px 'DM Mono',monospace";
          ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
          ctx.fillText(pl.num,s.x,s.y);ctx.textBaseline="alphabetic";
        }
      } else if(!s.made){
        ctx.strokeStyle="#fff";ctx.lineWidth=1.5;
        ctx.beginPath();ctx.moveTo(s.x-4,s.y-4);ctx.lineTo(s.x+4,s.y+4);ctx.stroke();
        ctx.beginPath();ctx.moveTo(s.x+4,s.y-4);ctx.lineTo(s.x-4,s.y+4);ctx.stroke();
      }
    });
  };

  const redraw=useCallback(()=>{
    const canvas=cr.current;if(!canvas)return;
    const ctx=canvas.getContext("2d");
    drawCourt(ctx);drawShots(ctx);
  },[shots,filterPid,filterMatch,showHeat,showNums,th]);

  useEffect(()=>{redraw();},[redraw]);

  const getPos=e=>{
    const rect=cr.current.getBoundingClientRect();
    // touchend: touches[] is empty, use changedTouches instead
    const touch=e.changedTouches?e.changedTouches[0]:e.touches?e.touches[0]:e;
    return{x:(touch.clientX-rect.left)*CW/rect.width,y:(touch.clientY-rect.top)*CH/rect.height};
  };

  const handleTap=e=>{
    e.preventDefault();
    const now=Date.now();const dbl=now-lastTap.current<350;lastTap.current=now;
    const{x,y}=getPos(e);
    setShots(prev=>[...prev,{id:Date.now(),x,y,made:dbl,zone:zoneName({x,y}),
      pid:filterPid==="all"?null:filterPid,matchId:filterMatch==="all"?null:filterMatch}]);
  };

  const filtered=shots.filter(s=>{
    if(filterPid!=="all"&&String(s.pid)!==String(filterPid))return false;
    if(filterMatch!=="all"&&String(s.matchId)!==filterMatch)return false;
    return true;
  });
  const made=filtered.filter(s=>s.made).length;
  const total=filtered.length;
  const pct=total?Math.round(made/total*100):0;
  const zones=["T2_PAINT","T2_LEFT","T2_MID","T2_RIGHT","T3","TL"];
  const zoneLabel={"T2_PAINT":"Pintura","T2_LEFT":"T2 Izq","T2_MID":"T2 Centro","T2_RIGHT":"T2 Der","T3":"Triples","TL":"TL"};

  const playerStats=players.filter(p=>p.active).map(p=>{
    const ps=shots.filter(s=>String(s.pid)===String(p.id));
    const pm=ps.filter(s=>s.made).length;
    const t2=ps.filter(s=>s.zone!=="T3"&&s.zone!=="TL");
    const t3=ps.filter(s=>s.zone==="T3");
    return{p,total:ps.length,made:pm,pct:ps.length?Math.round(pm/ps.length*100):null,
      t2m:t2.filter(s=>s.made).length,t2i:t2.length,t3m:t3.filter(s=>s.made).length,t3i:t3.length};
  }).filter(s=>s.total>0).sort((a,b)=>b.total-a.total);

  return <div>
    <SH title="Shot Chart" sub="1 clic = fallo · 2 clics rápidos = acierto"/>
    <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
      <select value={filterPid} onChange={e=>setFilterPid(e.target.value)} style={{fontSize:11}}>
        <option value="all">Todos los jugadores</option>
        {players.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>#{p.num} {p.name.split(" ")[0]}</option>)}
      </select>
      <select value={filterMatch} onChange={e=>setFilterMatch(e.target.value)} style={{fontSize:11}}>
        <option value="all">Todos los partidos</option>
        {matches.map(m=><option key={m.id} value={m.id}>{m.date} vs {m.rival}</option>)}
      </select>
      <div style={{display:"flex",gap:4}}>
        {[["court","🏀 Pista"],["stats","📊 Stats"]].map(([v,l])=>(
          <button key={v} onClick={()=>setView(v)} style={{padding:"4px 12px",borderRadius:6,border:"none",cursor:"pointer",fontSize:11,fontFamily:"Barlow Condensed",fontWeight:700,background:view===v?"#f97316":th.card2,color:view===v?"#fff":th.sub}}>{l}</button>
        ))}
      </div>
      <button onClick={()=>setShowHeat(h=>!h)} style={{padding:"4px 10px",borderRadius:6,border:`1px solid ${th.border2}`,background:showHeat?"rgba(249,115,22,.12)":th.card2,color:showHeat?"#f97316":th.sub,fontSize:11,cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:700}}>🌡 Calor</button>
      <button onClick={()=>setShowNums(n=>!n)} style={{padding:"4px 10px",borderRadius:6,border:`1px solid ${th.border2}`,background:showNums?"rgba(59,130,246,.12)":th.card2,color:showNums?"#3b82f6":th.sub,fontSize:11,cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:700}}># Dorsales</button>
      <div style={{marginLeft:"auto",display:"flex",gap:6}}>
        <button onClick={()=>setShots(p=>p.slice(0,-1))} disabled={!shots.length} style={{padding:"4px 10px",borderRadius:6,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,fontSize:11,cursor:"pointer",opacity:shots.length?1:.4}}>↩</button>
        <button onClick={()=>setShots([])} disabled={!shots.length} style={{padding:"4px 10px",borderRadius:6,border:"1px solid rgba(239,68,68,.3)",background:"rgba(239,68,68,.07)",color:"#ef4444",fontSize:11,cursor:"pointer",opacity:shots.length?1:.4}}>Limpiar</button>
      </div>
    </div>

    {view==="court"&&<div style={{display:"grid",gridTemplateColumns:"1fr 190px",gap:14}}>
      <div className="card" style={{padding:12}}>
        <div style={{borderRadius:8,overflow:"hidden",lineHeight:0,border:`1px solid ${th.border}`}}>
          <canvas ref={cr} width={CW} height={CH} style={{width:"100%",height:"auto",display:"block",cursor:"crosshair",touchAction:"none"}}
            onClick={handleTap} onTouchEnd={handleTap}/>
        </div>
        <p style={{fontSize:10,color:th.muted,marginTop:6,textAlign:"center"}}>
          🟢 Acierto (2 clics) &nbsp;🔴 Fallo (1 clic) &nbsp;·&nbsp; # = dorsal
        </p>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        <div className="card" style={{padding:14,textAlign:"center"}}>
          <p style={{fontFamily:"DM Mono",fontSize:34,fontWeight:700,color:pct>=50?"#10b981":"#ef4444",lineHeight:1}}>{total?pct+"%":"—"}</p>
          <p style={{fontSize:10,color:th.muted,marginTop:3}}>Efectividad</p>
          <p style={{fontFamily:"DM Mono",fontSize:12,color:th.sub,marginTop:4}}>{made}/{total} tiros</p>
        </div>
        <div className="card" style={{padding:14}}>
          <p style={{fontFamily:"Barlow Condensed",fontSize:10,fontWeight:700,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>Por zona</p>
          {zones.map(z=>{
            const zS=filtered.filter(s=>s.zone===z);
            const zM=zS.filter(s=>s.made).length;
            const zP=zS.length?Math.round(zM/zS.length*100):null;
            if(!zS.length)return null;
            return <div key={z} style={{marginBottom:7}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:2}}>
                <span style={{fontSize:9,color:th.sub,fontFamily:"Barlow Condensed"}}>{zoneLabel[z]}</span>
                <span style={{fontSize:9,fontFamily:"DM Mono",color:zP>=50?"#10b981":"#ef4444",fontWeight:700}}>{zP}%</span>
              </div>
              <div style={{height:4,borderRadius:2,background:th.border2}}>
                <div style={{height:4,borderRadius:2,background:zP>=50?"#10b981":"#ef4444",width:zP+"%"}}/>
              </div>
              <p style={{fontSize:8,color:th.muted,marginTop:1}}>{zM}/{zS.length}</p>
            </div>;
          })}
          {!filtered.length&&<p style={{fontSize:10,color:th.muted}}>Haz clic en la pista para añadir tiros</p>}
        </div>
      </div>
    </div>}

    {view==="stats"&&<div className="card" style={{overflow:"auto"}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:540}}>
        <thead>
          <tr style={{background:th.tableHead}}>
            {["Jugador","Tiros","Aciert.","% Tot","T2 int","T2 met","% T2","T3 int","T3 met","% T3"].map(h=>(
              <th key={h} style={{padding:"8px 8px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:th.muted,textTransform:"uppercase",fontWeight:700}}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {playerStats.length===0&&<tr><td colSpan={10} style={{padding:24,textAlign:"center",color:th.muted,fontSize:12}}>Sin tiros registrados. Ve a Pista, selecciona un jugador y añade sus tiros.</td></tr>}
          {playerStats.map(({p,total,made,pct,t2m,t2i,t3m,t3i})=>(
            <tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`}}>
              <td style={{padding:"8px 10px"}}>
                <div style={{display:"flex",alignItems:"center",gap:6}}>
                  <div style={{width:22,height:22,borderRadius:11,background:"#f97316",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:10,fontWeight:700,color:"#fff",flexShrink:0}}>{p.num}</div>
                  <span style={{fontSize:12,color:th.text,fontFamily:"Barlow Condensed",fontWeight:700}}>{p.name.split(" ")[0]}</span>
                </div>
              </td>
              {[total,made,pct!=null?pct+"%":"—",t2i,t2m,t2i?Math.round(t2m/t2i*100)+"%":"—",t3i,t3m,t3i?Math.round(t3m/t3i*100)+"%":"—"].map((v,i)=>(
                <td key={i} style={{padding:"8px 8px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,
                  color:String(v).includes("%")?(parseInt(v)>=50?"#10b981":"#ef4444"):th.text,fontWeight:String(v).includes("%")?700:400}}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>}
  </div>;
}


/* ══════════════════════════════════════════════════════════
   CLASIFICACIÓN — tabla editable + actualización por imagen IA
══════════════════════════════════════════════════════════ */
const INIT_CLASIFICACION=[
  {pos:1,equip:"CB CONSELL SFE19",         j:8,g:5,p:3,np:0,pe:0,pf:502,pc:485,pts:13},
  {pos:2,equip:"ESPORLES BC",              j:7,g:5,p:2,np:0,pe:0,pf:460,pc:405,pts:12},
  {pos:3,equip:"SA POBLA BC A MIQUEL SAMPOL TREBALLS D'OBRA",j:8,g:4,p:4,np:0,pe:0,pf:523,pc:552,pts:12},
  {pos:4,equip:"CB SON COTONER",           j:7,g:5,p:2,np:0,pe:0,pf:497,pc:418,pts:12},
  {pos:5,equip:"CB MURO (EJEMPLO)",j:7,g:3,p:4,np:0,pe:0,pf:452,pc:474,pts:10},
  {pos:6,equip:"GUIDO SITGER BASQUET SON SERVERA",j:8,g:2,p:6,np:0,pe:0,pf:476,pc:521,pts:10},
  {pos:7,equip:"BC SANTANYÍ - CONSTRUCCIONES HLG MALLORCA",j:7,g:2,p:5,np:0,pe:0,pf:411,pc:466,pts:9},
];
// Detecta tu equipo en la clasificación aunque la federación añada patrocinador o letra (ej. "CB MURO A")
const MY_TEAM="MURO";

/* ── ClasifNI — input numérico para edición de clasificación, top-level para evitar pérdida de foco ── */
function ClasifNI({field,wide,editRow,setEditRow,th}){
  return <input type="text" inputMode="numeric" maxLength={4}
    value={editRow[field]||""}
    onChange={e=>{if(/^\d*$/.test(e.target.value))setEditRow(r=>({...r,[field]:e.target.value}));}}
    style={{width:wide?52:44,textAlign:"center",fontFamily:"DM Mono",fontSize:12,padding:"3px 2px",
      borderRadius:5,border:"1px solid #f97316",background:"rgba(249,115,22,.08)",color:th.text}}/>;
}

function Clasificacion(){
  const{th}=useTheme();const{apiKey}=useData();
  const{teamId}=useAppContext();
  const LEAGUE_CFG={
    mini_masc:  {liga:"Mini Masculí - Promoció G.1.",      temporada:"2026/27"},
    cadete_masc:{liga:"Cadet Masculí - Preferent - G.2.3", temporada:"2026/27"},
  };
  const[tabla,setTabla]=useState(INIT_CLASIFICACION);
  const[editIdx,setEditIdx]=useState(null);
  const[editRow,setEditRow]=useState(null);
  const[addRow,setAddRow]=useState(false);
  const[newRow,setNewRow]=useState({equip:"",j:0,g:0,p:0,np:0,pe:0,pf:0,pc:0,pts:0});
  const[aiLoading,setAiLoading]=useState(false);
  const[aiMsg,setAiMsg]=useState(null);
  const cfg=LEAGUE_CFG[teamId]||{liga:"Competición",temporada:"2026/27"};
  const[liga,setLiga]=useState(cfg.liga);
  const[temporada,setTemporada]=useState(cfg.temporada);
  // Reset liga/temporada when team switches
  const prevTeamRef=useRef(teamId);
  if(prevTeamRef.current!==teamId){prevTeamRef.current=teamId;const c=LEAGUE_CFG[teamId];if(c){setLiga(c.liga);setTemporada(c.temporada);setTabla(INIT_CLASIFICACION);}}
  const imgRef=useRef();

  const sorted=[...tabla].sort((a,b)=>b.pts-a.pts||b.g-a.g||(a.pc-a.pf)-(b.pc-b.pf));

  const startEdit=(row,i)=>{setEditIdx(i);setEditRow({...row});};
  const saveEdit=()=>{
    setTabla(prev=>prev.map((r,i)=>i===editIdx?{...editRow}:r));
    setEditIdx(null);setEditRow(null);
  };
  const delRow=i=>setTabla(prev=>prev.filter((_,j)=>j!==i));
  const addNewRow=()=>{
    const pos=tabla.length+1;
    setTabla(prev=>[...prev,{...newRow,pos,pts:newRow.pts||newRow.g*2+newRow.p}]);
    setNewRow({equip:"",j:0,g:0,p:0,np:0,pe:0,pf:0,pc:0,pts:0});setAddRow(false);
  };

  // Update from image via AI
  const importFromImage=async e=>{
    const file=e.target.files[0];if(!file)return;
    if(!apiKey){setAiMsg("❌ Configura tu API Key en ⚙️ Ajustes.");e.target.value="";return;}
    setAiLoading(true);setAiMsg("Leyendo clasificación de la imagen…");
    try{
      const base64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=ev=>res(ev.target.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(file);});
      // Detect media type robustly (file.type can be empty on some browsers)
      const isPDF=file.type==="application/pdf"||file.name?.toLowerCase().endsWith(".pdf");
      const ext=file.name?.split(".").pop()?.toLowerCase();
      const mt=isPDF?"application/pdf":file.type||(ext==="png"?"image/png":"image/jpeg");
      const contentBlock=isPDF
        ?{type:"document",source:{type:"base64",media_type:"application/pdf",data:base64}}
        :{type:"image",source:{type:"base64",media_type:mt.startsWith("image/")?mt:"image/jpeg",data:base64}};
      const data=await callClaude(apiKey,{
        model:"claude-sonnet-4-6",max_tokens:2000,
        messages:[{role:"user",content:[
          contentBlock,
          {type:"text",text:"Extrae la clasificación de baloncesto de esta imagen/tabla. Para cada equipo extrae: posición, nombre, J (jugados), G (ganados), P (perdidos), NP (no presentados o similar), PE (puntos en contra extra o protestados), PF (puntos a favor), PC (puntos en contra), PTS (puntos clasificación).\n\nDevuelve ÚNICAMENTE JSON válido en una sola línea sin markdown:\n{\"equipos\":[{\"pos\":1,\"equip\":\"NOMBRE\",\"j\":8,\"g\":5,\"p\":3,\"np\":0,\"pe\":0,\"pf\":502,\"pc\":485,\"pts\":13}]}\n\nSi algún campo no existe usa 0."}
        ]}]
      });
      const txt=data.content?.find(b=>b.type==="text")?.text||"{}";
      const js=txt.slice(txt.indexOf("{"),txt.lastIndexOf("}")+1);
      const parsed=JSON.parse(js.replace(/[\r\n]+/g," "));
      if(parsed.equipos?.length){
        setTabla(parsed.equipos);
        setAiMsg("✅ "+parsed.equipos.length+" equipos importados");
      } else setAiMsg("⚠️ No se encontraron equipos");
    }catch(err){setAiMsg("❌ Error: "+err.message?.slice(0,50));}
    setAiLoading(false);e.target.value="";
    setTimeout(()=>setAiMsg(null),5000);
  };

  const COLS=["J","G","P","NP","PE","PF","PC","PTS"];
  const FIELDS=["j","g","p","np","pe","pf","pc","pts"];

  return <div>
    <SH title="Clasificación" sub={liga+" · "+temporada}
      right={<div style={{display:"flex",gap:8,alignItems:"center"}}>
        <input ref={imgRef} type="file" accept="image/*,.pdf" style={{display:"none"}} onChange={importFromImage}/>
        <Btn onClick={()=>{if(imgRef.current){imgRef.current.value="";imgRef.current.click();}}} variant="ghost" disabled={aiLoading}
          icon={aiLoading?<Loader size={13} style={{animation:"spin 1s linear infinite"}}/>:<Camera size={13}/>}>
          {aiLoading?"Leyendo…":"Actualizar con foto"}
        </Btn>
        <Btn onClick={()=>setAddRow(true)} icon={<Plus size={13}/>} sm>Añadir equipo</Btn>
      </div>}/>

    {/* Liga / temporada */}
    <div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:12,marginBottom:14}}>
      <div style={{display:"flex",gap:8,alignItems:"center"}}>
        <input value={liga} onChange={e=>setLiga(e.target.value)} style={{flex:1,fontSize:12}} placeholder="Nombre de la liga"/>
        <input value={temporada} onChange={e=>setTemporada(e.target.value)} style={{width:90,fontSize:12}} placeholder="Temporada"/>
      </div>
      {aiMsg&&<span style={{fontSize:11,color:aiMsg.startsWith("✅")?"#10b981":aiMsg.startsWith("⚠️")?"#f59e0b":"#ef4444",alignSelf:"center"}}>{aiMsg}</span>}
    </div>

    {/* Añadir equipo */}
    {addRow&&<div className="card" style={{padding:14,marginBottom:12,borderColor:"#f9731640"}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <input value={newRow.equip} onChange={e=>setNewRow(r=>({...r,equip:e.target.value}))}
          placeholder="Nombre del equipo" style={{flex:1,minWidth:200,fontSize:12}}/>
        {FIELDS.map((f,i)=>(
          <div key={f} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
            <span style={{fontSize:9,color:th.muted,fontFamily:"Barlow Condensed",textTransform:"uppercase"}}>{COLS[i]}</span>
            <input type="text" inputMode="numeric" maxLength={4} value={newRow[f]||""}
              onChange={e=>{if(/^\d*$/.test(e.target.value))setNewRow(r=>({...r,[f]:e.target.value}));}}
              style={{width:44,textAlign:"center",fontFamily:"DM Mono",fontSize:12,padding:"3px 2px",borderRadius:5,border:`1px solid ${th.border2}`,background:th.inputBg,color:th.text}}/>
          </div>
        ))}
        <Btn onClick={addNewRow} sm>Añadir</Btn>
        <Btn onClick={()=>setAddRow(false)} variant="ghost" sm>✗</Btn>
      </div>
    </div>}

    {/* Tabla */}
    <div className="card" style={{overflow:"auto",padding:0}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:680}}>
        <thead>
          <tr style={{background:"linear-gradient(135deg,#0891b2,#06b6d4)"}}>
            <th style={{padding:"12px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:12,color:"#fff",fontWeight:700,width:40}}>#</th>
            <th style={{padding:"12px 16px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:12,color:"#fff",fontWeight:700}}>Equip</th>
            {COLS.map(c=><th key={c} style={{padding:"12px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:12,color:"#fff",fontWeight:700,minWidth:38}}>{c}</th>)}
            <th style={{width:60}}/>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row,i)=>{
            const isUs=row.equip.toUpperCase().includes(MY_TEAM);
            const isEdit=editIdx!==null&&tabla.indexOf(row)===editIdx;
            const bg=isUs?"rgba(249,115,22,.08)":i%2===0?th.card:th.card2;
            if(isEdit)return(
              <tr key={i} style={{background:"rgba(249,115,22,.12)",borderTop:`1px solid ${th.border}`}}>
                <td style={{padding:"6px 10px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,color:th.muted}}>{i+1}</td>
                <td style={{padding:"6px 10px"}}>
                  <input value={editRow.equip} onChange={e=>setEditRow(r=>({...r,equip:e.target.value}))}
                    style={{width:"100%",fontSize:12,fontFamily:"Barlow Condensed",fontWeight:700}}/>
                </td>
                {FIELDS.map(f=><td key={f} style={{padding:"4px 4px",textAlign:"center"}}><ClasifNI field={f} editRow={editRow} setEditRow={setEditRow} th={th}/></td>)}
                <td style={{padding:"4px 8px"}}>
                  <div style={{display:"flex",gap:4}}>
                    <button onClick={saveEdit} style={{padding:"3px 8px",borderRadius:5,border:"1px solid #10b981",background:"rgba(16,185,129,.1)",color:"#10b981",cursor:"pointer",fontSize:11,fontFamily:"Barlow Condensed",fontWeight:700}}>✓</button>
                    <button onClick={()=>setEditIdx(null)} style={{padding:"3px 6px",borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,color:th.muted,cursor:"pointer",fontSize:11}}>✗</button>
                  </div>
                </td>
              </tr>
            );
            return(
              <tr key={i} style={{background:bg,borderTop:`1px solid ${th.border}`,transition:"background .1s"}} className="hrow">
                <td style={{padding:"12px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:i<3?"#f97316":th.muted}}>{i+1}</td>
                <td style={{padding:"12px 16px"}}>
                  <span style={{fontFamily:"Barlow Condensed",fontSize:15,fontWeight:isUs?700:500,color:isUs?"#f97316":th.text}}>
                    {isUs&&<span style={{marginRight:6}}>🏀</span>}{row.equip}
                  </span>
                </td>
                {FIELDS.map(f=><td key={f} style={{padding:"12px 10px",textAlign:"center",fontFamily:"DM Mono",fontSize:13,
                  color:f==="pts"?(isUs?"#f97316":"#0891b2"):th.text,
                  fontWeight:f==="pts"?700:400}}>{row[f]??0}</td>)}
                <td style={{padding:"8px 8px"}}>
                  <div style={{display:"flex",gap:4,justifyContent:"center"}}>
                    <button onClick={()=>startEdit(row,tabla.indexOf(row))} style={{width:22,height:22,borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.muted,display:"flex",alignItems:"center",justifyContent:"center"}}><Edit2 size={10}/></button>
                    <button onClick={()=>delRow(tabla.indexOf(row))} style={{width:22,height:22,borderRadius:5,border:"none",background:"transparent",cursor:"pointer",color:"#ef4444",display:"flex",alignItems:"center",justifyContent:"center"}}><Trash2 size={10}/></button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    {/* Leyenda */}
    <div style={{display:"flex",gap:16,marginTop:10,flexWrap:"wrap"}}>
      <span style={{fontSize:10,color:th.muted,fontFamily:"Barlow Condensed"}}>J=Jugados · G=Ganados · P=Perdidos · NP=No Presentados · PE=Puntos extra · PF=Puntos a favor · PC=Puntos en contra · PTS=Puntos clasificación</span>
      <span style={{fontSize:10,color:"#f97316",fontFamily:"Barlow Condensed",fontWeight:700}}>🏀 = Tu equipo</span>
    </div>
    <p style={{fontSize:11,color:th.muted,marginTop:6}}>Actualiza la clasificación subiendo una foto o captura de pantalla de la web de tu federación con el botón "Actualizar con foto".</p>
  </div>;
}

/* ══════════════════════════════════════════════════════════
   EVALUACIÓN DE JUGADORES — Plantilla defensiva + ofensiva
══════════════════════════════════════════════════════════ */

const EVAL_SCORES=["Debe mejorar","Necesita mejorar","Puede mejorar","Excelente"];
const EVAL_SCORE_VAL={"Debe mejorar":1,"Necesita mejorar":2,"Puede mejorar":3,"Excelente":4};
const EVAL_SCORE_COLOR={"Debe mejorar":"#ef4444","Necesita mejorar":"#f59e0b","Puede mejorar":"#3b82f6","Excelente":"#10b981"};

const EVAL_DEFENSIVA=[
  {cat:'Habilidades Físicas y Mentales',items:['Entrenabilidad, deseo de aprender y mejorar','Esfuerzo y ética de trabajo','Vida sana','Resistencia y condición física','Liderazgo a través del ejemplo','Habilidad para superar situaciones adversas','Habilidad para pensar bajo presión','Juego en equipo','Auto mejora y entrenamiento por cuenta propia']},
  {cat:'Habilidades Defensivas sobre Balón',items:['Presión sobre el jugador con balón','Iniciar la acción de atacar al jugador con balón','Manos activas para dificultar tiro y pase','Contención del driblador (Push)','Permanecer flexionado (Nariz en el pecho)','Mantener al rival lejos de la zona de peligro (Sideline)','Superar/Evitar los bloqueos directos','Desplazamiento sobre bote de velocidad','Asfixiar al rival cuando ha cogido el balón','Provocar faltas de ataque','Absorber los contactos','Establecer una buena posición defensiva']},
  {cat:'Defensa sin Balón — Lado Fuerte',items:['Atacar las líneas de pase (Pass Denial)','Jugar en la zona manteniendo triángulo defensivo','Jugar flexionado con mano extendida negando LDP','Habilidad para negar el balón al rival (Dancing)','Permanecer con el tirador en las penetraciones LF']},
  {cat:'Defensa sin Balón — Lado de Ayuda',items:['Bascular y establecer posición de primera ayuda','Proporcionar ayudas fuertes desde el lado débil','Anticipar e iniciar rotaciones en situaciones de Trap','Negar y bloquear cortes hacia canasta o balón','Recuperar rápido y equilibrado con manos arriba','Moverse cuando la bola sale de las manos del pasador','Lanzarse al suelo en busca de balones perdidos']},
  {cat:'Defensa del Poste',items:['Habilidad para negar los pases al poste','Jugar con agilidad y rapidez','Luchar por la posición y sacar al atacante','Defender al poste bajo con balón','Defender en el poste alto','Defender al poste alto con balón']},
  {cat:'Rebote Defensivo',items:['Anticipar tiro fallado y ganar posición dentro','Determinación y competitividad','Localizar y cerrar al atacante del lado débil','Ganar la posición en los tiros libres','Cerrar el rebote en los últimos tiros y Tiros Libres']},
];

const EVAL_OFENSIVA=[
  {cat:"Habilidades Físicas y Mentales",items:["Confianza y mentalidad ganadora","Lectura del juego y toma de decisiones","Explosividad y velocidad de arranque","Cambios de ritmo y dirección","Coordinación y control corporal","Competitividad bajo presión","Capacidad de aprendizaje táctico","Trabajo en equipo en ataque"]},
  {cat:"Manejo de Balón",items:["Bote con mano dominante a velocidad","Bote con mano débil","Cambios de mano (entre las piernas, espalda)","Control del bote bajo presión defensiva","Avance con bote en contraataque","Protección del balón en penetración","Uso del bote en situaciones 1x1"]},
  {cat:"Tiro",items:["Mecánica de tiro (forma y repetición)","Tiro en estático con mano dominante","Tiro en movimiento (recepción y tiro)","Tiro en suspensión (pull-up jumper)","Tiro de 3 puntos","Tiro libre","Tiro en fadeaway","Tiro con contacto y falta"]},
  {cat:"Juego sin Balón",items:["Lectura de la defensa para recibir","Cortes al aro (backdoor, V-cut, L-cut)","Uso de bloqueos directos e indirectos","Posicionamiento en el lado débil","Movimiento continuo para crear ventaja","Sellar al defensor para recibir en el poste"]},
  {cat:"Juego en el Poste",items:["Posicionamiento y sellado para recibir","Movimientos de poste bajo (gancho, drop step)","Juego de espaldas con contacto","Ataque al aro desde el poste alto","Pase desde el poste a compañeros desmarcados"]},
  {cat:"Rebote Ofensivo",items:["Anticipación al tiro fallado","Lucha por posición interior","Seguimiento al tiro propio","Tip-in y putback","Segunda oportunidad desde el perímetro"]},
  {cat:"Pase y Visión de Juego",items:["Pase de pecho y por encima","Pase picado en penetración","Visión periférica y pase sin mirar","Pase en movimiento","Selección correcta de pase en función del tiempo"]},
];

const emptyEvalScores=(template)=>{
  const out={};
  template.forEach(cat=>{cat.items.forEach(item=>{out[cat.cat+"::"+item]="";});});
  return out;
};

const calcEvalScore=(scores)=>{
  const vals=Object.values(scores).filter(v=>v&&EVAL_SCORE_VAL[v]);
  if(!vals.length)return null;
  return (vals.reduce((a,v)=>a+EVAL_SCORE_VAL[v],0)/vals.length).toFixed(1);
};

function EvalScoreSelect({value,onChange,disabled}){
  const{th}=useTheme();
  return <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
    {EVAL_SCORES.map(s=>(
      <button key={s} disabled={disabled} onClick={()=>onChange(value===s?"":s)}
        style={{padding:"3px 8px",borderRadius:5,border:`1px solid ${value===s?EVAL_SCORE_COLOR[s]:th.border2}`,
          background:value===s?EVAL_SCORE_COLOR[s]+"22":"transparent",
          color:value===s?EVAL_SCORE_COLOR[s]:th.muted,
          cursor:disabled?"default":"pointer",fontSize:10,fontFamily:"Barlow Condensed",fontWeight:700,
          whiteSpace:"nowrap",opacity:disabled?.6:1}}>
        {s}
      </button>
    ))}
  </div>;
}

function EvalCategory({cat,items,scores,onChange,readOnly}){
  const{th}=useTheme();
  const catScores=items.map(i=>scores[cat+"::"+i]).filter(v=>v&&EVAL_SCORE_VAL[v]);
  const avg=catScores.length?(catScores.reduce((a,v)=>a+EVAL_SCORE_VAL[v],0)/catScores.length).toFixed(1):null;
  const avgColor=avg?avg>=3.5?"#10b981":avg>=2.5?"#3b82f6":avg>=1.5?"#f59e0b":"#ef4444":th.muted;
  return <div style={{marginBottom:14}}>
    <div style={{display:"flex",alignItems:"center",gap:10,background:"#1e3a5f",padding:"8px 12px",borderRadius:"8px 8px 0 0"}}>
      <p style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:700,color:"#fff",textTransform:"uppercase",letterSpacing:.5,flex:1}}>{cat}</p>
      {avg&&<span style={{fontFamily:"DM Mono",fontSize:13,fontWeight:700,color:avgColor,background:avgColor+"22",padding:"2px 8px",borderRadius:5}}>{avg}</span>}
    </div>
    <div style={{border:`1px solid ${th.border}`,borderTop:"none",borderRadius:"0 0 8px 8px",overflow:"hidden"}}>
      {items.map((item,i)=>{
        const key=cat+"::"+item;
        const val=scores[key]||"";
        return <div key={item} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 12px",
          background:i%2===0?th.card:th.card2,borderTop:i>0?`1px solid ${th.border}`:"none"}}>
          <p style={{fontSize:12,color:th.text,flex:1,lineHeight:1.4}}>{item}</p>
          {readOnly
            ?<span style={{fontSize:11,fontFamily:"Barlow Condensed",fontWeight:700,
                color:val?EVAL_SCORE_COLOR[val]:th.muted,minWidth:100,textAlign:"right"}}>
                {val||"—"}
              </span>
            :<EvalScoreSelect value={val} onChange={v=>onChange(key,v)}/>
          }
        </div>;
      })}
    </div>
  </div>;
}

function exportEvalPDF(player,evalType,template,scores,notes,aiReport){
  const scoreVals=Object.values(scores).filter(v=>v&&EVAL_SCORE_VAL[v]);
  const overall=scoreVals.length?(scoreVals.reduce((a,v)=>a+EVAL_SCORE_VAL[v],0)/scoreVals.length).toFixed(1):0;
  const overallColor=overall>=3.5?"#10b981":overall>=2.5?"#3b82f6":overall>=1.5?"#f59e0b":"#ef4444";
  const overallLabel=overall>=3.5?"Excelente":overall>=2.5?"Puede mejorar":overall>=1.5?"Necesita mejorar":"Debe mejorar";
  const LOGO_B64=window._LOGO_B64||"";

  const catHtml=template.map(({cat,items})=>{
    const catScores=items.map(i=>scores[cat+"::"+i]).filter(v=>v&&EVAL_SCORE_VAL[v]);
    const avg=catScores.length?(catScores.reduce((a,v)=>a+EVAL_SCORE_VAL[v],0)/catScores.length).toFixed(1):"—";
    const avgC=avg!=="—"?(avg>=3.5?"#10b981":avg>=2.5?"#3b82f6":avg>=1.5?"#f59e0b":"#ef4444"):"#94a3b8";
    return `<div style="break-inside:avoid;margin-bottom:14px">
      <div style="display:flex;align-items:center;background:#1e3a5f;padding:8px 12px;border-radius:6px 6px 0 0">
        <span style="font-family:Barlow Condensed,Arial;font-size:13px;font-weight:700;color:#fff;text-transform:uppercase;letter-spacing:.5px;flex:1">${cat}</span>
        <span style="font-family:DM Mono,monospace;font-size:12px;font-weight:700;color:${avgC};background:${avgC}22;padding:2px 8px;border-radius:4px">${avg}</span>
      </div>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 6px 6px;overflow:hidden">
        ${items.map((item,i)=>{
          const v=scores[cat+"::"+item]||"";
          const vc=v?EVAL_SCORE_COLOR[v]:"#94a3b8";
          return `<tr style="background:${i%2===0?"#f8fafc":"#fff"}">
            <td style="padding:6px 10px;font-size:11px;color:#1e293b;border-top:1px solid #e2e8f0">${item}</td>
            <td style="padding:6px 10px;text-align:right;font-weight:700;font-size:11px;color:${vc};white-space:nowrap;border-top:1px solid #e2e8f0">${v||"—"}</td>
          </tr>`;
        }).join("")}
      </table>
    </div>`;
  }).join("");

  const w=window.open("","_blank");
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>
    <title>Evaluación ${evalType} — ${player.name}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:Arial,sans-serif;background:#fff;color:#1e293b;padding:24px;max-width:800px;margin:0 auto}
      @media print{body{padding:12px}@page{margin:12mm}}
    </style></head><body>
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #f97316;padding-bottom:14px;margin-bottom:20px">
      <div>
        <p style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:1px;font-family:Barlow Condensed,Arial">Evaluación Individual · ${evalType}</p>
        <h1 style="font-family:Barlow Condensed,Arial;font-size:28px;font-weight:800;color:#1e3a5f">${player.name}</h1>
        <p style="font-size:12px;color:#64748b">#${player.num||"—"} · ${player.pos||"—"} · ${new Date().toLocaleDateString("es")}</p>
      </div>
      <div style="text-align:center">
        <div style="font-family:DM Mono,monospace;font-size:40px;font-weight:800;color:${overallColor};line-height:1">${overall}</div>
        <div style="font-size:11px;font-weight:700;color:${overallColor};text-transform:uppercase">${overallLabel}</div>
        <div style="font-size:10px;color:#94a3b8;margin-top:2px">Valoración global</div>
      </div>
    </div>
    ${catHtml}
    ${notes?`<div style="margin-top:16px;padding:14px;background:#f8fafc;border-left:4px solid #f97316;border-radius:4px"><p style="font-size:11px;font-weight:700;color:#1e3a5f;margin-bottom:6px;text-transform:uppercase;letter-spacing:.5px">Observaciones</p><p style="font-size:12px;color:#374151;line-height:1.7;white-space:pre-wrap">${notes}</p></div>`:""}
    ${aiReport?`<div style="margin-top:16px;padding:14px;background:#f0fdf4;border-left:4px solid #10b981;border-radius:4px"><p style="font-size:11px;font-weight:700;color:#065f46;margin-bottom:6px;text-transform:uppercase;letter-spacing:.5px">Informe IA</p><p style="font-size:12px;color:#374151;line-height:1.7;white-space:pre-wrap">${aiReport}</p></div>`:""}
    <div style="margin-top:20px;padding-top:10px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8">
      <span>Tololiver Basketball Coach</span><span>${new Date().toLocaleDateString("es")}</span>
    </div>
    <script>setTimeout(()=>window.print(),400)</script>
  </body></html>`);
  w.document.close();
}

function Evaluacion(){
  const{th}=useTheme();const{players,apiKey}=useData();
  const[evalType,setEvalType]=useState("Defensiva");
  const[selPid,setSelPid]=useState(null);
  const[evals,setEvals]=useState({});// {pid: {defensiva:{scores,notes,ai,date}, ofensiva:{...}}}
  const[aiLoading,setAiLoading]=useState(false);
  const[aiMsg,setAiMsg]=useState(null);
  const[tab,setTab]=useState("eval");// eval | history
  const[exportAll,setExportAll]=useState(false);

  const template=evalType==="Defensiva"?EVAL_DEFENSIVA:EVAL_OFENSIVA;
  const typeKey=evalType==="Defensiva"?"defensiva":"ofensiva";

  const active=players.filter(p=>p.active);
  const selPlayer=active.find(p=>p.id===selPid)||active[0]||null;
  const pid=selPlayer?.id;

  const getEval=()=>evals[pid]?.[typeKey]||{scores:emptyEvalScores(template),notes:"",ai:"",date:""};
  const setScore=(key,val)=>{
    setEvals(prev=>({...prev,[pid]:{...prev[pid],[typeKey]:{...getEval(),scores:{...getEval().scores,[key]:val},date:new Date().toISOString().split("T")[0]}}}));
  };
  const setNotes=(v)=>{
    setEvals(prev=>({...prev,[pid]:{...prev[pid],[typeKey]:{...getEval(),notes:v}}}));
  };
  const setAI=(v)=>{
    setEvals(prev=>({...prev,[pid]:{...prev[pid],[typeKey]:{...getEval(),ai:v}}}));
  };

  const overall=selPlayer?calcEvalScore(getEval().scores):null;
  const overallColor=overall?(+overall>=3.5?"#10b981":+overall>=2.5?"#3b82f6":+overall>=1.5?"#f59e0b":"#ef4444"):th.muted;

  const generateAI=async()=>{
    if(!apiKey){setAiMsg("❌ Configura tu API Key.");return;}
    if(!selPlayer)return;
    setAiLoading(true);setAiMsg(null);
    const ev=getEval();
    const detalles=template.map(({cat,items})=>{
      const catRows=items.map(i=>`    - ${i}: ${ev.scores[cat+"::"+i]||"Sin valorar"}`).join("\n");
      return `  ${cat}:\n${catRows}`;
    }).join("\n");
    try{
      const data=await callClaude(apiKey,{model:"claude-sonnet-4-6",max_tokens:1500,messages:[{role:"user",content:
        `Eres un entrenador de baloncesto profesional. Analiza la siguiente evaluación ${evalType.toLowerCase()} del jugador ${selPlayer.name} (#${selPlayer.num||"—"}, ${selPlayer.pos||"sin posición"}) y genera un informe detallado en español con:\n\n1. RESUMEN EJECUTIVO (3-4 líneas)\n2. PUNTOS FUERTES (3-4 puntos)\n3. ÁREAS DE MEJORA PRIORITARIAS (3-4 puntos con recomendaciones concretas)\n4. PLAN DE TRABAJO (ejercicios y trabajo específico recomendado)\n5. VALORACIÓN GLOBAL (con nota numérica 1-4 y conclusión)\n\nValoraciones del jugador:\n${detalles}\n\nObservaciones del entrenador: ${ev.notes||"Ninguna"}\n\nSé específico, práctico y directo.`
      }]});
      const text=data.content?.find(b=>b.type==="text")?.text||"";
      setAI(text);setAiMsg("✅ Informe generado");
    }catch(e){setAiMsg("❌ "+e.message?.slice(0,50));}
    setAiLoading(false);setTimeout(()=>setAiMsg(null),4000);
  };

  if(!active.length)return <div><SH title="Evaluación" sub="Evaluación defensiva y ofensiva de jugadores"/>
    <div className="card" style={{padding:48,textAlign:"center"}}><p style={{color:th.muted}}>Añade jugadores en la sección Plantilla para evaluar.</p></div>
  </div>;

  const ev=getEval();

  return <div>
    <SH title="Evaluación de Jugadores" sub="Plantilla defensiva · Plantilla ofensiva · Seguimiento · Informe IA"
      right={<div style={{display:"flex",gap:8}}>
        <Btn onClick={()=>{if(selPlayer)exportEvalPDF(selPlayer,evalType,template,ev.scores,ev.notes,ev.ai);}} variant="ghost" icon={<Printer size={13}/>} sm>PDF jugador</Btn>
        <Btn onClick={generateAI} disabled={aiLoading||!overall} icon={aiLoading?<Loader size={13} style={{animation:"spin 1s linear infinite"}}/>:<Brain size={13}/>} sm>
          {aiLoading?"Analizando…":"Informe IA"}
        </Btn>
      </div>}/>

    {aiMsg&&<div style={{background:aiMsg.startsWith("✅")?"rgba(16,185,129,.08)":"rgba(239,68,68,.08)",border:`1px solid ${aiMsg.startsWith("✅")?"#10b981":"#ef4444"}`,borderRadius:8,padding:"8px 14px",marginBottom:10,fontSize:12,color:aiMsg.startsWith("✅")?"#10b981":"#ef4444"}}>{aiMsg}</div>}

    {/* Controles */}
    <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
      {/* Selector jugador */}
      <select value={selPid||""} onChange={e=>setSelPid(+e.target.value||e.target.value)} style={{fontSize:12,minWidth:160}}>
        {active.map(p=><option key={p.id} value={p.id}>#{p.num} {p.name.split(" ")[0]} {p.name.split(" ")[1]||""}</option>)}
      </select>
      {/* Tipo evaluación */}
      <div style={{display:"flex",gap:4}}>
        {["Defensiva","Ofensiva"].map(t=>(
          <button key={t} onClick={()=>setEvalType(t)} style={{padding:"5px 16px",borderRadius:7,border:"none",cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:700,fontSize:13,background:evalType===t?"#1e3a5f":th.card2,color:evalType===t?"#fff":th.sub}}>{t}</button>
        ))}
      </div>
      {/* Vista */}
      <div style={{display:"flex",gap:4,marginLeft:"auto"}}>
        {[["eval","📋 Evaluación"],["ai","🤖 Informe IA"],["history","📊 Resumen"]].map(([v,l])=>(
          <button key={v} onClick={()=>setTab(v)} style={{padding:"5px 14px",borderRadius:7,border:"none",cursor:"pointer",fontFamily:"Barlow Condensed",fontWeight:700,fontSize:12,background:tab===v?"#f97316":th.card2,color:tab===v?"#fff":th.sub}}>{l}</button>
        ))}
      </div>
    </div>

    {/* Cabecera jugador */}
    {selPlayer&&<div className="card" style={{padding:"14px 18px",marginBottom:14,display:"flex",alignItems:"center",gap:14,borderLeft:"4px solid #1e3a5f"}}>
      <div style={{width:44,height:44,borderRadius:22,background:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:20,fontWeight:800,color:"#fff",flexShrink:0}}>{selPlayer.num||"?"}</div>
      <div style={{flex:1}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:800,color:th.text,lineHeight:1.1}}>{selPlayer.name}</p>
        <p style={{fontSize:11,color:th.muted}}>{selPlayer.pos||"Sin posición"} · Eval. {evalType} {ev.date?`· ${ev.date}`:""}</p>
      </div>
      {overall&&<div style={{textAlign:"center"}}>
        <p style={{fontFamily:"DM Mono",fontSize:32,fontWeight:800,color:overallColor,lineHeight:1}}>{overall}</p>
        <p style={{fontSize:9,color:overallColor,fontWeight:700,textTransform:"uppercase"}}>{+overall>=3.5?"Excelente":+overall>=2.5?"Puede mejorar":+overall>=1.5?"Necesita mejorar":"Debe mejorar"}</p>
      </div>}
    </div>}

    {/* Vista evaluación */}
    {tab==="eval"&&<div>
      {template.map(({cat,items})=>(
        <EvalCategory key={cat} cat={cat} items={items} scores={ev.scores}
          onChange={setScore} readOnly={false}/>
      ))}
      <div className="card" style={{padding:16,marginTop:10}}>
        <Lbl>Observaciones del entrenador</Lbl>
        <textarea rows={4} value={ev.notes} onChange={e=>setNotes(e.target.value)}
          placeholder="Notas específicas sobre el jugador, contexto de la evaluación, situaciones observadas..."/>
      </div>
    </div>}

    {/* Vista informe IA */}
    {tab==="ai"&&<div>
      {ev.ai
        ?<div className="card" style={{padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,color:th.text,textTransform:"uppercase",letterSpacing:.5}}>Informe IA — {evalType} · {selPlayer?.name}</p>
            <Btn onClick={()=>{if(selPlayer)exportEvalPDF(selPlayer,evalType,template,ev.scores,ev.notes,ev.ai);}} variant="ghost" sm icon={<Printer size={12}/>}>PDF</Btn>
          </div>
          <div style={{fontSize:13,color:th.text,lineHeight:1.8,whiteSpace:"pre-wrap"}}>{ev.ai}</div>
        </div>
        :<div className="card" style={{padding:48,textAlign:"center"}}>
          <Brain size={36} color={th.muted} style={{margin:"0 auto 14px",display:"block"}}/>
          <p style={{color:th.muted,fontSize:14,marginBottom:14}}>Completa la evaluación y pulsa "Informe IA" para generar el análisis.</p>
          <Btn onClick={generateAI} disabled={aiLoading||!overall} icon={<Brain size={13}/>}>Generar informe IA</Btn>
        </div>}
    </div>}

    {/* Vista resumen de todos los jugadores */}
    {tab==="history"&&<div>
      <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:th.muted,textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Resumen · {evalType} · Todos los jugadores</p>
      <div className="card" style={{overflow:"auto",padding:0}}>
        <table style={{width:"100%",borderCollapse:"collapse",minWidth:500}}>
          <thead>
            <tr style={{background:"#1e3a5f"}}>
              <th style={{padding:"9px 12px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:11,color:"rgba(255,255,255,.7)",fontWeight:700,textTransform:"uppercase"}}>Jugador</th>
              <th style={{padding:"9px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:"rgba(255,255,255,.7)",fontWeight:700,textTransform:"uppercase"}}>Valoración</th>
              <th style={{padding:"9px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:"rgba(255,255,255,.7)",fontWeight:700,textTransform:"uppercase"}}>Nivel</th>
              <th style={{padding:"9px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:11,color:"rgba(255,255,255,.7)",fontWeight:700,textTransform:"uppercase"}}>Fecha</th>
              <th style={{width:80}}/>
            </tr>
          </thead>
          <tbody>
            {active.map((p,i)=>{
              const pev=evals[p.id]?.[typeKey]||null;
              const sc=pev?calcEvalScore(pev.scores):null;
              const sc_color=sc?(+sc>=3.5?"#10b981":+sc>=2.5?"#3b82f6":+sc>=1.5?"#f59e0b":"#ef4444"):th.muted;
              return <tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`,background:i%2===0?th.card:th.card2}}>
                <td style={{padding:"10px 12px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <div style={{width:28,height:28,borderRadius:14,background:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:"#fff"}}>{p.num}</div>
                    <span style={{fontFamily:"Barlow Condensed",fontSize:13,fontWeight:600,color:th.text}}>{p.name}</span>
                  </div>
                </td>
                <td style={{padding:"10px",textAlign:"center"}}>
                  {sc?<span style={{fontFamily:"DM Mono",fontSize:18,fontWeight:800,color:sc_color}}>{sc}</span>:<span style={{color:th.muted,fontSize:12}}>Sin evaluar</span>}
                </td>
                <td style={{padding:"10px",textAlign:"center"}}>
                  {sc?<span style={{fontSize:11,fontFamily:"Barlow Condensed",fontWeight:700,color:sc_color}}>{+sc>=3.5?"Excelente":+sc>=2.5?"Puede mejorar":+sc>=1.5?"Necesita mejorar":"Debe mejorar"}</span>:<span style={{color:th.muted,fontSize:11}}>—</span>}
                </td>
                <td style={{padding:"10px",textAlign:"center",fontSize:11,color:th.muted,fontFamily:"DM Mono"}}>{pev?.date||"—"}</td>
                <td style={{padding:"8px 10px",textAlign:"center"}}>
                  <div style={{display:"flex",gap:4,justifyContent:"center"}}>
                    <button onClick={()=>{setSelPid(p.id);setTab("eval");}} style={{padding:"3px 8px",borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:10,color:th.sub,fontFamily:"Barlow Condensed",fontWeight:700}}>Evaluar</button>
                    {sc&&<button onClick={()=>exportEvalPDF(p,evalType,template,pev.scores,pev.notes,pev.ai)} style={{padding:"3px 8px",borderRadius:5,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",fontSize:10,color:th.sub}}><Printer size={10}/></button>}
                  </div>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <div style={{marginTop:12,display:"flex",justifyContent:"flex-end"}}>
        <Btn onClick={()=>{active.forEach(p=>{const pev=evals[p.id]?.[typeKey];if(pev){const sc=calcEvalScore(pev.scores);if(sc)exportEvalPDF(p,evalType,template,pev.scores,pev.notes,pev.ai);}});}} variant="ghost" icon={<Printer size={12}/>} sm>PDF todos los evaluados</Btn>
      </div>
    </div>}
  </div>;
}


/* ══════════════════════════════════════════════════════════
   CONTROL DE TIROS — formato grilla mensual como Asistencia
══════════════════════════════════════════════════════════ */
function ControlTiros(){
  const{th}=useTheme();
  const{players,sessions,setSessions}=useData();

  // Month navigation — same as Asistencia
  const today=new Date();
  const startMonth=new Date(SEASON_START.getFullYear(),SEASON_START.getMonth(),1);
  const totalMonths=Math.floor((new Date(SEASON_END.getFullYear(),SEASON_END.getMonth(),1)-startMonth)/(30.44*24*3600*1000))+1;
  const[monthIdx,setMonthIdx]=useState(()=>{
    return Math.max(0,(today.getFullYear()-startMonth.getFullYear())*12+(today.getMonth()-startMonth.getMonth()));
  });
  const curMonthDate=new Date(startMonth.getFullYear(),startMonth.getMonth()+monthIdx,1);
  const curMonthDates=ALL_TRAINING_DATES.filter(d=>{const[y,m]=d.split("-").map(Number);return y===curMonthDate.getFullYear()&&(m-1)===curMonthDate.getMonth();});
  const monthName=curMonthDate.toLocaleDateString("es",{month:"long",year:"numeric"});
  const DAYS={1:"Lun",2:"Mar",4:"Jue"};

  const activePlayers=[...players].filter(p=>p.active).sort((a,b)=>(+a.num||0)-(+b.num||0));

  // Get tiros data for a specific date and player
  const getTiro=(date,pid,field)=>{
    const s=sessions.find(x=>x._tiros&&x.date===date);
    if(s&&s._tirosData&&s._tirosData[pid])return s._tirosData[pid][field]||"";return "";
  };

  const setTiro=(date,pid,field,val)=>{
    if(!/^[0-9]*$/.test(val))return;
    setSessions(prev=>{
      const idx=prev.findIndex(x=>x._tiros&&x.date===date);
      if(idx>=0){
        const updated=[...prev];
        const td={...(updated[idx]._tirosData||{})};
        td[pid]={...(td[pid]||{}),[field]:val===""?undefined:+val};
        updated[idx]={...updated[idx],_tirosData:td};
        return updated;
      }
      const td={[pid]:{[field]:val===""?undefined:+val}};
      return[...prev,{id:Date.now(),date,title:"Tiros "+date,type:"Técnico",dur:0,_tiros:true,_tirosData:td,exObjs:[],notes:""}];
    });
  };

  // Totals per player for current month
  const playerTotals=(pid)=>{
    let tl_i=0,tl_m=0,t3_i=0,t3_m=0;
    curMonthDates.forEach(d=>{
      const s=sessions.find(x=>x._tiros&&x.date===d);
      if(s&&s._tirosData&&s._tirosData[pid]){
        const v=s._tirosData[pid]||{};
        tl_i+=(v.tl_i||0);tl_m+=(v.tl_m||0);t3_i+=(v.t3_i||0);t3_m+=(v.t3_m||0);
      }
    });
    return{tl_i,tl_m,t3_i,t3_m};
  };

  // Season totals per player
  const seasonTotals=(pid)=>{
    let tl_i=0,tl_m=0,t3_i=0,t3_m=0;
    sessions.filter(s=>s._tiros&&s._tirosData?.[pid]).forEach(s=>{
      const v=s._tirosData[pid]||{};
      tl_i+=(v.tl_i||0);tl_m+=(v.tl_m||0);t3_i+=(v.t3_i||0);t3_m+=(v.t3_m||0);
    });
    return{tl_i,tl_m,t3_i,t3_m};
  };

  const pct=(m,i)=>i>0?Math.round(m/i*100)+"%":"—";

  const TInput=({date,pid,field,color})=>{
    const[local,setLocal]=useState(()=>String(getTiro(date,pid,field)||""));
    return <input type="text" inputMode="numeric" maxLength={3} value={local}
      onChange={e=>{if(/^[0-9]*$/.test(e.target.value))setLocal(e.target.value);}}
      onBlur={e=>setTiro(date,pid,field,e.target.value)}
      style={{width:28,textAlign:"center",fontFamily:"DM Mono",fontSize:11,
        border:`1px solid ${color}44`,borderRadius:4,
        background:local?color+"15":th.card2,color:local?color:th.muted,
        padding:"2px 0",outline:"none"}}/>;
  };

  // Team totals for month
  const teamMonth=activePlayers.reduce((acc,p)=>{const t=playerTotals(p.id);acc.tl_i+=t.tl_i;acc.tl_m+=t.tl_m;acc.t3_i+=t.t3_i;acc.t3_m+=t.t3_m;return acc;},{tl_i:0,tl_m:0,t3_i:0,t3_m:0});
  const teamSeason=activePlayers.reduce((acc,p)=>{const t=seasonTotals(p.id);acc.tl_i+=t.tl_i;acc.tl_m+=t.tl_m;acc.t3_i+=t.t3_i;acc.t3_m+=t.t3_m;return acc;},{tl_i:0,tl_m:0,t3_i:0,t3_m:0});

  return <div>
    <SH title="Control de Tiros" sub="TL y Triples en entrenos — por dia, mes y temporada"/>

    {/* KPIs temporada */}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginBottom:14}}>
      {[
        {l:"TL% Mes",v:pct(teamMonth.tl_m,teamMonth.tl_i),sub:`${teamMonth.tl_m}/${teamMonth.tl_i}`,c:"#f59e0b"},
        {l:"T3% Mes",v:pct(teamMonth.t3_m,teamMonth.t3_i),sub:`${teamMonth.t3_m}/${teamMonth.t3_i}`,c:"#8b5cf6"},
        {l:"TL% Temporada",v:pct(teamSeason.tl_m,teamSeason.tl_i),sub:`${teamSeason.tl_m}/${teamSeason.tl_i}`,c:"#f59e0b"},
        {l:"T3% Temporada",v:pct(teamSeason.t3_m,teamSeason.t3_i),sub:`${teamSeason.t3_m}/${teamSeason.t3_i}`,c:"#8b5cf6"},
      ].map(k=><div key={k.l} className="card" style={{padding:"12px 14px",borderTop:`3px solid ${k.c}`}}>
        <p style={{fontFamily:"DM Mono",fontSize:26,fontWeight:800,color:k.c,lineHeight:1,marginBottom:3}}>{k.v}</p>
        <p style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.text}}>{k.l}</p>
        <p style={{fontSize:10,color:th.muted}}>{k.sub}</p>
      </div>)}
    </div>

    {/* Month navigation */}
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
      <button onClick={()=>setMonthIdx(i=>Math.max(0,i-1))} disabled={monthIdx===0} style={{width:30,height:30,borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.sub,fontSize:16}}>‹</button>
      <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text,textTransform:"capitalize",flex:1,textAlign:"center"}}>{monthName}</p>
      <button onClick={()=>setMonthIdx(i=>Math.min(totalMonths-1,i+1))} disabled={monthIdx>=totalMonths-1} style={{width:30,height:30,borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,cursor:"pointer",color:th.sub,fontSize:16}}>›</button>
    </div>

    {curMonthDates.length===0
      ?<div className="card" style={{padding:32,textAlign:"center"}}><p style={{color:th.muted}}>No hay días de entrenamiento en este mes</p></div>
      :<div className="card" style={{overflow:"auto",padding:0}}>
        <table style={{width:"100%",borderCollapse:"collapse",minWidth:Math.max(500,200+curMonthDates.length*90)}}>
          <thead>
            <tr style={{background:"#1e3a5f"}}>
              <th style={{padding:"10px 14px",textAlign:"left",fontFamily:"Barlow Condensed",fontSize:11,color:"rgba(255,255,255,.6)",fontWeight:700,textTransform:"uppercase",minWidth:140,position:"sticky",left:0,background:"#1e3a5f",zIndex:2}}>Jugador</th>
              {curMonthDates.map(d=>{
                const dt=new Date(d+"T12:00:00");
                const day=dt.getDate();
                const dow=DAYS[dt.getDay()]||"?";
                return <th key={d} style={{padding:"8px 4px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(255,255,255,.6)",fontWeight:700,minWidth:86}}>
                  <div>{dow}</div><div style={{fontSize:13,color:"#fff"}}>{day}</div>
                </th>;
              })}
              <th colSpan={2} style={{padding:"8px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(255,255,255,.6)",fontWeight:700,borderLeft:`1px solid rgba(255,255,255,.1)`,minWidth:100}}>MES %</th>
              <th colSpan={2} style={{padding:"8px 10px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:10,color:"rgba(255,255,255,.6)",fontWeight:700,borderLeft:`1px solid rgba(255,255,255,.1)`,minWidth:100}}>TEMP %</th>
            </tr>
            <tr style={{background:"#1e293b"}}>
              <th style={{padding:"4px 14px",position:"sticky",left:0,background:"#1e293b",zIndex:2}}/>
              {curMonthDates.map(d=><th key={d} style={{padding:"4px 4px",textAlign:"center"}}>
                <div style={{display:"flex",gap:2,justifyContent:"center"}}>
                  <span style={{fontFamily:"Barlow Condensed",fontSize:9,color:"#f59e0b",fontWeight:700}}>TL</span>
                  <span style={{fontFamily:"Barlow Condensed",fontSize:9,color:"#8b5cf6",fontWeight:700}}>T3</span>
                </div>
              </th>)}
              <th style={{padding:"4px 4px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:9,color:"#f59e0b",fontWeight:700,borderLeft:`1px solid ${th.border}`}}>TL%</th>
              <th style={{padding:"4px 4px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:9,color:"#8b5cf6",fontWeight:700}}>T3%</th>
              <th style={{padding:"4px 4px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:9,color:"#f59e0b",fontWeight:700,borderLeft:`1px solid ${th.border}`}}>TL%</th>
              <th style={{padding:"4px 4px",textAlign:"center",fontFamily:"Barlow Condensed",fontSize:9,color:"#8b5cf6",fontWeight:700}}>T3%</th>
            </tr>
          </thead>
          <tbody>
            {activePlayers.map((p,pi)=>{
              const mt=playerTotals(p.id);
              const st=seasonTotals(p.id);
              return <tr key={p.id} className="hrow" style={{borderTop:`1px solid ${th.border}`,background:pi%2===0?th.card:th.card2}}>
                <td style={{padding:"8px 14px",position:"sticky",left:0,background:pi%2===0?th.card:th.card2,zIndex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <div style={{width:22,height:22,borderRadius:11,background:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Barlow Condensed",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>{p.num}</div>
                    <span style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:600,color:th.text,whiteSpace:"nowrap"}}>{(p.name||"").split(" ").slice(0,2).join(" ")}</span>
                  </div>
                </td>
                {curMonthDates.map(d=>{
                  return <td key={d} style={{padding:"6px 4px",textAlign:"center"}}>
                    <div style={{display:"flex",flexDirection:"column",gap:2,alignItems:"center"}}>
                      {/* TL row */}
                      <div style={{display:"flex",gap:1,alignItems:"center"}}>
                        <TInput date={d} pid={p.id} field="tl_i" color="#f59e0b"/>
                        <span style={{fontSize:9,color:th.muted}}>/</span>
                        <TInput date={d} pid={p.id} field="tl_m" color="#f59e0b"/>
                      </div>
                      {/* T3 row */}
                      <div style={{display:"flex",gap:1,alignItems:"center"}}>
                        <TInput date={d} pid={p.id} field="t3_i" color="#8b5cf6"/>
                        <span style={{fontSize:9,color:th.muted}}>/</span>
                        <TInput date={d} pid={p.id} field="t3_m" color="#8b5cf6"/>
                      </div>
                    </div>
                  </td>;
                })}
                <td style={{padding:"8px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,fontWeight:700,color:"#f59e0b",borderLeft:`1px solid ${th.border}`}}>{pct(mt.tl_m,mt.tl_i)}</td>
                <td style={{padding:"8px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,fontWeight:700,color:"#8b5cf6"}}>{pct(mt.t3_m,mt.t3_i)}</td>
                <td style={{padding:"8px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,fontWeight:700,color:"#f59e0b",borderLeft:`1px solid ${th.border}`}}>{pct(st.tl_m,st.tl_i)}</td>
                <td style={{padding:"8px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:12,fontWeight:700,color:"#8b5cf6"}}>{pct(st.t3_m,st.t3_i)}</td>
              </tr>;
            })}
            {/* Team totals */}
            <tr style={{borderTop:`2px solid ${th.border}`,background:th.card2,fontWeight:700}}>
              <td style={{padding:"10px 14px",fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,color:th.text,position:"sticky",left:0,background:th.card2}}>EQUIPO</td>
              {curMonthDates.map(d=>{
                const dayTlI=activePlayers.reduce((a,p)=>{const s=sessions.find(x=>x._tiros&&x.date===d);return a+(s&&s._tirosData&&s._tirosData[p.id]?s._tirosData[p.id].tl_i||0:0);},0);
                const dayTlM=activePlayers.reduce((a,p)=>{const s=sessions.find(x=>x._tiros&&x.date===d);return a+(s&&s._tirosData&&s._tirosData[p.id]?s._tirosData[p.id].tl_m||0:0);},0);
                return <td key={d} style={{padding:"8px 4px",textAlign:"center"}}>
                  <div style={{fontSize:10,fontFamily:"DM Mono",color:"#f59e0b"}}>{pct(dayTlM,dayTlI)}</div>
                </td>;
              })}
              <td style={{padding:"10px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:13,fontWeight:800,color:"#f59e0b",borderLeft:`1px solid ${th.border}`}}>{pct(teamMonth.tl_m,teamMonth.tl_i)}</td>
              <td style={{padding:"10px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:13,fontWeight:800,color:"#8b5cf6"}}>{pct(teamMonth.t3_m,teamMonth.t3_i)}</td>
              <td style={{padding:"10px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:13,fontWeight:800,color:"#f59e0b",borderLeft:`1px solid ${th.border}`}}>{pct(teamSeason.tl_m,teamSeason.tl_i)}</td>
              <td style={{padding:"10px 4px",textAlign:"center",fontFamily:"DM Mono",fontSize:13,fontWeight:800,color:"#8b5cf6"}}>{pct(teamSeason.t3_m,teamSeason.t3_i)}</td>
            </tr>
          </tbody>
        </table>
        <div style={{padding:"8px 14px",borderTop:`1px solid ${th.border}`,display:"flex",gap:16,flexWrap:"wrap"}}>
          <span style={{fontSize:9,color:"#f59e0b"}}>🟡 TL: intentados / metidos</span>
          <span style={{fontSize:9,color:"#8b5cf6"}}>🟣 T3: intentados / metidos</span>
          <span style={{fontSize:9,color:th.muted}}>Columnas MES y TEMP muestran % acumulado</span>
        </div>
      </div>}
  </div>;
}


const NAV=[
  // ── EQUIPO ──────────────────────────────────────────
  {id:"dashboard",  label:"Panel",          icon:LayoutDashboard},
  {id:"plantilla",  label:"Plantilla",      icon:Users},
  {id:"partidos",   label:"Partidos",       icon:Trophy},
  {id:"calendario", label:"Calendario",     icon:Calendar},
  {id:"attend",     label:"Asistencia",     icon:Check},
  {id:"lineup",     label:"Quinteto",       icon:Shield},
  {id:"clasificacion",label:"Clasificación",icon:Trophy},
  {sep:true,label:"ANÁLISIS"},
  // ── ANÁLISIS ─────────────────────────────────────────
  {id:"stats",      label:"Estadísticas",   icon:BarChart2},
  {id:"evolucion",  label:"Rendimiento",    icon:Activity},
  {id:"tiros",      label:"Control Tiros",  icon:Target},
  {id:"iq",         label:"Basketball IQ",  icon:Target},
  {sep:true,label:"ENTRENAMIENTOS"},
  // ── ENTRENAMIENTOS ───────────────────────────────────
  {id:"train",      label:"Entrenamientos", icon:Dumbbell},
  {id:"carga",      label:"Carga trabajo",  icon:Zap},
  {id:"plan",       label:"Planificación",  icon:Target},
  {sep:true,label:"TÁCTICA"},
  // ── TÁCTICA ──────────────────────────────────────────
  {id:"playbook",   label:"Playbook",       icon:BookOpen},
  {id:"exercises",  label:"Ejercicios",     icon:Target},
  {id:"partido",    label:"Modo Partido",   icon:Trophy},
  {sep:true,label:"IA & INFORMES"},
  // ── IA & INFORMES ─────────────────────────────────────
  {id:"ia",         label:"IA Asistente",   icon:Brain},
  {id:"informes",   label:"Informes",       icon:FileText},
  {id:"informe",    label:"Informe PDF",    icon:Printer},
  {id:"buscador",   label:"Buscador IA",    icon:Search},
  {id:"recursos",   label:"Recursos",       icon:Link},
];
const VIEWS={dashboard:Dashboard,plantilla:Plantilla,partidos:Partidos,calendario:Calendario,plan:Planificacion,stats:Estadisticas,evolucion:EvolucionStats,train:Entrenamientos,carga:CargaTrabajo,informe:InformeSemanal,attend:Asistencia,lineup:Quinteto,partido:ModoPartido,playbook:Playbook,exercises:Ejercicios,shotchart:ShotChart,pizarra:Pizarra,ia:IAAsistente,iq:BasketballIQ,informes:Informes,buscador:BuscadorIA,clasificacion:Clasificacion,evaluacion:Evaluacion,tiros:ControlTiros,recursos:Recursos};

/* ── Team Modal ───────────────────────────────────────────────── */
const REGLAMENTOS={
  "FBB":         {label:"FBB — Sénior",       periodos:4, minPeriodo:10, participacion:false},
  "FBIB_MINI":   {label:"FBIB — Mini",         periodos:6, minPeriodo:8,  participacion:true,
                   regla:"P1-P5: mín 2 períodos jugados, mín 2 descansados. P6 libre."},
  "FIBA":        {label:"FIBA — Cadete/Junior", periodos:4, minPeriodo:10, participacion:false},
};
const CAT_COLORS={"Senior":"#1e3a5f","Mini":"#f97316","Cadete":"#8b5cf6","Junior":"#10b981"};

function TeamModal({teamsConfig,currentTeam,onSwitch,onCreate,onClose,th}){
  const[creating,setCreating]=useState(false);
  const[form,setForm]=useState({id:"",nombre:"",categoria:"Mini",reglamento:"FBIB_MINI",color:"#f97316"});
  const isLegacy=false; // No legacy season anymore
  const teams=Object.entries(teamsConfig);

  return <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div className="card" style={{width:"100%",maxWidth:420,padding:24,maxHeight:"85vh",overflowY:"auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <h3 style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,color:th.text}}>Equipos</h3>
        <button onClick={onClose} style={{background:"transparent",border:"none",color:th.muted,cursor:"pointer",fontSize:18}}>✕</button>
      </div>

      {isLegacy&&<div style={{background:"rgba(249,115,22,.08)",border:"1px solid rgba(249,115,22,.3)",borderRadius:8,padding:"10px 14px",marginBottom:16,fontSize:12,color:"#f97316"}}>
        La temporada 25/26 solo tiene un equipo (Sénior A). Los equipos múltiples están disponibles en las temporadas nuevas.
      </div>}

      <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:20}}>
        {teams.map(([tid,cfg])=>{
          const reg=REGLAMENTOS[cfg.reglamento]||REGLAMENTOS["FBB"];
          const ac=currentTeam===tid;
          return <div key={tid} onClick={()=>{if(!ac&&!isLegacy){onSwitch(tid);onClose();}}}
            style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",borderRadius:10,
              border:`1px solid ${ac?cfg.color:th.border}`,
              background:ac?cfg.color+"12":th.card2,
              cursor:ac||isLegacy?"default":"pointer"}}>
            <div style={{width:10,height:10,borderRadius:5,background:cfg.color,flexShrink:0}}/>
            <div style={{flex:1}}>
              <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:ac?cfg.color:th.text}}>{cfg.nombre}</p>
              <p style={{fontSize:10,color:th.muted}}>{reg.label} · {reg.periodos}x{reg.minPeriodo}min
                {reg.participacion&&<span style={{color:"#f59e0b",marginLeft:4}}>· Participación mínima</span>}
              </p>
            </div>
            {ac&&<span style={{fontSize:10,color:cfg.color,fontFamily:"Barlow Condensed",fontWeight:700}}>ACTIVO</span>}
          </div>;
        })}
      </div>

      {!isLegacy&&(creating
        ?<div>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,textTransform:"uppercase",letterSpacing:.5,marginBottom:10}}>Nuevo equipo</p>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <div><Lbl>Nombre</Lbl><input value={form.nombre} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))} placeholder="Ej: Mini Femenino"/></div>
            <div><Lbl>Categoría</Lbl>
              <select value={form.categoria} onChange={e=>setForm(f=>({...f,categoria:e.target.value,color:CAT_COLORS[e.target.value]||"#1e3a5f"}))}>
                {Object.keys(CAT_COLORS).map(c=><option key={c}>{c}</option>)}
              </select>
            </div>
            <div><Lbl>Reglamento</Lbl>
              <select value={form.reglamento} onChange={e=>setForm(f=>({...f,reglamento:e.target.value}))}>
                {Object.entries(REGLAMENTOS).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div style={{display:"flex",gap:8,marginTop:4}}>
              <button onClick={()=>{
                if(!form.nombre.trim())return;
                const id=form.nombre.toLowerCase().replace(/\s+/g,"_").replace(/[^a-z0-9_]/g,"");
                onCreate({...form,id});
                setCreating(false);
              }} disabled={!form.nombre.trim()}
                style={{flex:1,padding:"10px 0",borderRadius:8,border:"none",background:"#f97316",color:"#fff",cursor:form.nombre.trim()?"pointer":"default",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,opacity:form.nombre.trim()?1:.5}}>
                Crear equipo
              </button>
              <button onClick={()=>setCreating(false)} style={{padding:"10px 14px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,cursor:"pointer",fontSize:13}}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
        :<button onClick={()=>setCreating(true)}
          style={{width:"100%",padding:"11px 0",borderRadius:8,border:`2px dashed ${th.border2}`,background:"transparent",color:th.muted,cursor:isLegacy?"not-allowed":"pointer",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,opacity:isLegacy?.4:1}}>
          + Nuevo equipo
        </button>
      )}
    </div>
  </div>;
}

/* ── Season Modal ─────────────────────────────────────────────── */
function SeasonModal({seasons,currentSeason,onSwitch,onCreate,onClose,th}){
  const[newLabel,setNewLabel]=useState("");
  const[creating,setCreating]=useState(false);
  return <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div className="card" style={{width:"100%",maxWidth:400,padding:24}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <h3 style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:700,color:th.text}}>Temporadas</h3>
        <button onClick={onClose} style={{background:"transparent",border:"none",color:th.muted,cursor:"pointer",fontSize:18}}>✕</button>
      </div>
      {/* Season list */}
      <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:20}}>
        {seasons.map(s=>(
          <div key={s.id} onClick={()=>{if(s.id!==currentSeason){onSwitch(s.id);onClose();}}}
            style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px",borderRadius:10,
              border:`1px solid ${s.id===currentSeason?"#f97316":th.border}`,
              background:s.id===currentSeason?"rgba(249,115,22,.08)":th.card2,
              cursor:s.id===currentSeason?"default":"pointer"}}>
            <span style={{fontFamily:"Barlow Condensed",fontSize:18,fontWeight:700,
              color:s.id===currentSeason?"#f97316":th.text}}>Temporada {s.label}</span>
            {s.id===currentSeason&&<span style={{marginLeft:"auto",fontSize:10,color:"#f97316",fontFamily:"Barlow Condensed",fontWeight:700}}>ACTIVA</span>}
          </div>
        ))}
      </div>
      {/* Create new */}
      {creating
        ?<div>
          <p style={{fontFamily:"Barlow Condensed",fontSize:12,color:th.muted,marginBottom:8,textTransform:"uppercase",letterSpacing:.5}}>
            Nueva temporada · Playbook y ejercicios se copian automáticamente
          </p>
          <input value={newLabel} onChange={e=>setNewLabel(e.target.value)} placeholder="Ej: 26/27"
            style={{marginBottom:10,fontSize:14,fontFamily:"Barlow Condensed",fontWeight:700}}
            onKeyDown={e=>e.key==="Enter"&&newLabel.trim()&&onCreate(newLabel.trim())}/>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>newLabel.trim()&&onCreate(newLabel.trim())}
              disabled={!newLabel.trim()}
              style={{flex:1,padding:"10px 0",borderRadius:8,border:"none",background:"#f97316",color:"#fff",cursor:"pointer",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700,opacity:newLabel.trim()?1:.5}}>
              Crear temporada {newLabel}
            </button>
            <button onClick={()=>setCreating(false)}
              style={{padding:"10px 14px",borderRadius:8,border:`1px solid ${th.border2}`,background:th.card2,color:th.sub,cursor:"pointer",fontSize:13}}>
              Cancelar
            </button>
          </div>
        </div>
        :<button onClick={()=>setCreating(true)}
          style={{width:"100%",padding:"11px 0",borderRadius:8,border:`2px dashed ${th.border2}`,background:"transparent",color:th.muted,cursor:"pointer",fontFamily:"Barlow Condensed",fontSize:14,fontWeight:700}}>
          + Nueva temporada
        </button>}
    </div>
  </div>;
}

// Equipos fijos — module level, no stale closure possible
const TEAM_ROWS = {
  "mini_masc":   "state_26_27_mini_masc",
  "cadete_masc": "state_26_27_cadete_masc",
};

function AppMain(){
  const[dark,setDarkRaw]=useState(true);const[view,setView]=useState("dashboard");
  // TEAM_ROWS is now defined at module level
  const[teamId,setTeamId]=useState(()=>localStorage.getItem("cb_team")||"mini_masc");
  // teamIdRef: updated INLINE during render — always current, no stale closures
  const teamIdRef=useRef(teamId);
  teamIdRef.current=teamId; // sync update every render
  const[teamsConfig,setTeamsConfig]=useState(()=>{
    try{return JSON.parse(localStorage.getItem("cb_teams_config")||"null")||{"mini_masc":{nombre:"Mini Masculino",categoria:"Mini",reglamento:"FBIB_MINI",color:"#f97316"},"cadete_masc":{nombre:"Cadete Masculino",categoria:"Cadete",reglamento:"FIBA",color:"#8b5cf6"}};}
    catch{return {"mini_masc":{nombre:"Mini Masculino",categoria:"Mini",reglamento:"FBIB_MINI",color:"#f97316"},"cadete_masc":{nombre:"Cadete Masculino",categoria:"Cadete",reglamento:"FIBA",color:"#8b5cf6"}};}
  });
  const[showTeamModal,setShowTeamModal]=useState(false);
  // Map season+team → Supabase row ID
  // 25/26 + senior_a → legacy "state" (preserve existing data)
  // other combinations → season_team
  const dbId=(s,t)=>{
    if(s==="state_25_26")return "state"; // legacy: always use flat "state" row
    if(!t||t==="senior_a")return s;
    return s+"_"+t;
  };

  const[loading,setLoading]=useState(true);const[sync,setSync]=useState("loading");



  // Teams are now hardcoded — no config load needed

  const[players,   setPlayersRaw]  = useState(DP);
  const[matches,   setMatchesRaw]  = useState(DM);
  const[sessions,  setSessionsRaw] = useState(DS);
  const[attDates,  setAttDatesRaw] = useState(DA);
  const[attInjured,setAttInjuredRaw]=useState({});
  const[attNoShow, setAttNoShowRaw] =useState({});
  const[quintets,  setQuintetsRaw] = useState(DEFAULT_QUINTETS);
  const[recursos,  setRecursosRaw] = useState(DEFAULT_RECURSOS);
  const[plays,     setPlaysRaw]    = useState(DEFAULT_PLAYS);
  const[ejercicios,setEjerciciosRaw]=useState(DEFAULT_EJS);
  const[customEx,  setCustomExRaw] = useState([]);
  const[savedDrawings,setSavedDrawingsRaw]=useState([]);
  const[planMesos, setPlanMesosRaw]=useState(null);
  const[planMicro, setPlanMicroRaw]=useState(null);
  const[sesionTemplates,setSesionTemplatesRaw]=useState([]);
  const[scouting,     setScoutingRaw]     = useState([]);
  const[matchAnalyses,setMatchAnalysesRaw]= useState([]);
  const[basketballIQ, setBasketballIQRaw] = useState([]);
  const[apiKey,    setApiKeyRaw]   = useState(()=>localStorage.getItem("cb_apikey")||"");
  const[biblio,setBiblio]=useState({list:[],tipologias:[],error:null,loaded:false});
  const reloadBiblio=useCallback(async()=>{
    try{const r=await bibLoad();setBiblio({...r,error:null,loaded:true});}
    catch(e){console.error("Biblioteca:",e);setBiblio(b=>({...b,error:e,loaded:true}));}
  },[]);
  useEffect(()=>{reloadBiblio();},[reloadBiblio]);
  const[calendario,setCalendario]=useState(CAL_DEFAULT);
  useEffect(()=>{(async()=>{
    try{const{data}=await sb.from("dashboard").select("data").eq("id","_config").maybeSingle();
      if(data?.data?.calendario)setCalendario({...CAL_DEFAULT,...data.data.calendario});}
    catch(e){console.error("Calendario:",e);}
  })();},[]);
  const saveCalendario=useCallback(async cal=>{
    const{data,error:e1}=await sb.from("dashboard").select("data").eq("id","_config").maybeSingle();
    if(e1)throw e1;
    const{error}=await sb.from("dashboard").upsert({id:"_config",data:{...(data?.data||{}),calendario:cal},updated_at:new Date().toISOString()});
    if(error)throw error;
    setCalendario(cal);
  },[]);

  const stRef=useRef({players:DP,matches:DM,sessions:DS,attDates:DA,attInjured:{},attNoShow:{},quintets:DEFAULT_QUINTETS,recursos:DEFAULT_RECURSOS,plays:DEFAULT_PLAYS,ejercicios:DEFAULT_EJS,customEx:[],savedDrawings:[],planMesos:null,planMicro:null,sesionTemplates:[],scouting:[],matchAnalyses:[],basketballIQ:[],dark:true});
  const tmr=useRef(null);

  const persist=useCallback((patch)=>{
    stRef.current={...stRef.current,...patch};
    setSync("saving");
    const rowId=TEAM_ROWS[teamIdRef.current]; // always current — no stale closure

    // attDates: save immediately, no debounce
    if(patch.attDates!==undefined){
      (async()=>{
        try{
          const{error}=await sb.from("dashboard").upsert({id:rowId,data:stRef.current,updated_at:new Date().toISOString()});
          if(error)throw error;
          setSync("saved");
        }catch(e){console.error("Save error:",e);setSync("offline");}
      })();
      return;
    }

    if(tmr.current)clearTimeout(tmr.current);
    tmr.current=setTimeout(async()=>{
      try{
        const stripImages=obj=>{
          if(!obj||typeof obj!=="object")return obj;
          if(Array.isArray(obj))return obj.map(stripImages);
          const out={};
          for(const[k,v]of Object.entries(obj)){
            if(k==="images"&&Array.isArray(v))out[k]=[];
            else out[k]=stripImages(v);
          }
          return out;
        };
        const safeData=stripImages(stRef.current);
        const{error}=await sb.from("dashboard").upsert({id:TEAM_ROWS[teamIdRef.current],data:safeData,updated_at:new Date().toISOString()});
        if(error)throw error;
        setSync("saved");
      }
      catch(e){console.error("Save error:",e);setSync("offline");}
    },900);
  },[]);

  const mk=(raw,set,key)=>useCallback(fn=>{set(prev=>{const next=typeof fn==="function"?fn(prev):fn;persist({[key]:next});return next;});},[persist]);

  const setDark=useCallback(fn=>{const n=typeof fn==="function"?fn(stRef.current.dark):fn;setDarkRaw(n);persist({dark:n});},[persist]);
  const setPlayers  =useCallback(fn=>setPlayersRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({players:n});return n;}),[persist]);
  const setMatches  =useCallback(fn=>setMatchesRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({matches:n});return n;}),[persist]);
  const setSessions =useCallback(fn=>setSessionsRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({sessions:n});return n;}),[persist]);
  const setAttDates =useCallback(fn=>{
    setAttDatesRaw(prev=>{
      const n=typeof fn==="function"?fn(prev):fn;
      // Update stRef synchronously before persist so it has the latest data
      stRef.current={...stRef.current,attDates:n};
      // Save immediately — no debounce for attendance
      setSync("saving");
      (async()=>{
        try{
          const{error}=await sb.from("dashboard").upsert({id:TEAM_ROWS[teamIdRef.current]||TEAM_ROWS[teamId],data:stRef.current,updated_at:new Date().toISOString()});
          if(error)throw error;
          setSync("saved");
        }catch(e){console.error("AttDates save:",e);setSync("offline");}
      })();
      return n;
    });
  },[]);
  const setAttInjured=useCallback(fn=>{
    setAttInjuredRaw(prev=>{
      const n=typeof fn==="function"?fn(prev):fn;
      stRef.current={...stRef.current,attInjured:n};
      setSync("saving");
      (async()=>{
        try{
          const{error}=await sb.from("dashboard").upsert({id:TEAM_ROWS[teamIdRef.current]||TEAM_ROWS[teamId],data:stRef.current,updated_at:new Date().toISOString()});
          if(error)throw error;
          setSync("saved");
        }catch(e){console.error("AttInjured save:",e);setSync("offline");}
      })();
      return n;
    });
  },[]);
  const setAttNoShow=useCallback(fn=>{
    setAttNoShowRaw(prev=>{
      const n=typeof fn==="function"?fn(prev):fn;
      stRef.current={...stRef.current,attNoShow:n};
      setSync("saving");
      (async()=>{
        try{
          const{error}=await sb.from("dashboard").upsert({id:TEAM_ROWS[teamIdRef.current]||TEAM_ROWS[teamId],data:stRef.current,updated_at:new Date().toISOString()});
          if(error)throw error;
          setSync("saved");
        }catch(e){console.error("AttNoShow save:",e);setSync("offline");}
      })();
      return n;
    });
  },[]);
  const setQuintets =useCallback(fn=>setQuintetsRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({quintets:n});return n;}),[persist]);
  const setRecursos =useCallback(fn=>setRecursosRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({recursos:n});return n;}),[persist]);
  const setCustomEx =useCallback(fn=>setCustomExRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({customEx:n});return n;}),[persist]);
  const setPlays    =useCallback(fn=>setPlaysRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({plays:n});return n;}),[persist]);
  const setEjercicios=useCallback(fn=>setEjerciciosRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({ejercicios:n});return n;}),[persist]);
  const setSavedDrawings=useCallback(fn=>setSavedDrawingsRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({savedDrawings:n});return n;}),[persist]);
  const setSesionTemplates=useCallback(fn=>setSesionTemplatesRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({sesionTemplates:n});return n;}),[persist]);
  const setScouting      =useCallback(fn=>setScoutingRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({scouting:n});return n;}),[persist]);
  const setMatchAnalyses =useCallback(fn=>setMatchAnalysesRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({matchAnalyses:n});return n;}),[persist]);
  const setBasketballIQ  =useCallback(fn=>setBasketballIQRaw(prev=>{const n=typeof fn==="function"?fn(prev):fn;persist({basketballIQ:n});return n;}),[persist]);
  const setPlanMesos=useCallback(fn=>setPlanMesosRaw(prev=>{const cur=prev||DEFAULT_MESOS_EDIT;const n=typeof fn==="function"?fn(cur):fn;persist({planMesos:n});return n;}),[persist]);
  const setPlanMicro=useCallback(fn=>setPlanMicroRaw(prev=>{const cur=prev||DEFAULT_MICRO_EDIT;const n=typeof fn==="function"?fn(cur):fn;persist({planMicro:n});return n;}),[persist]);
  const setApiKey   =useCallback(v=>{setApiKeyRaw(v);try{localStorage.setItem("cb_apikey",v);}catch{};},[]);

  // Reset all state to defaults (called when switching seasons)
  const resetToDefaults=()=>{
    setPlayersRaw(DP);setMatchesRaw(DM);setSessionsRaw([]);setAttDatesRaw(DA);
    setQuintetsRaw(DEFAULT_QUINTETS);setScoutingRaw([]);setMatchAnalysesRaw([]);
    setBasketballIQRaw([]);setSesionTemplatesRaw([]);setPlanMesosRaw(null);setPlanMicroRaw(null);
    // Keep plays and ejercicios — carried over from previous season
  };

  const switchSeason=async(newSeasonId, newTeamId)=>{
    setLoading(true);setSync("loading");
    setSeason(newSeasonId);
    localStorage.setItem("cb_season",newSeasonId);
    if(newTeamId){
      setTeamId(newTeamId);
      localStorage.setItem("cb_team",newTeamId);
    }
  };

  const switchTeam=(newTeamId)=>{
    setView("dashboard"); // reset to safe view before switching
    setTeamId(newTeamId);
    localStorage.setItem("cb_team",newTeamId);
    setShowTeamModal(false);
  };



  useEffect(()=>{
    // Cancel any pending debounced save from previous team/season
    if(tmr.current){clearTimeout(tmr.current);tmr.current=null;}
    const applyData=(d)=>{
      if(!d)return false;
      let loaded=false;
      if(d.players&&d.players.length>0)   {setPlayersRaw(d.players);    stRef.current.players=d.players;    loaded=true;}
      if(d.matches&&d.matches.length>0)   {setMatchesRaw(d.matches);    stRef.current.matches=d.matches;    loaded=true;}
      // sessions, planMesos, planMicro always loaded (even if empty) so new data isn't lost
      if(Array.isArray(d.sessions))       {setSessionsRaw(d.sessions);  stRef.current.sessions=d.sessions;}
      if(d.attDates&&Object.keys(d.attDates).length>0){setAttDatesRaw(d.attDates);stRef.current.attDates=d.attDates;loaded=true;}
      if(d.attInjured){setAttInjuredRaw(d.attInjured);stRef.current.attInjured=d.attInjured;}
      if(d.attNoShow) {setAttNoShowRaw(d.attNoShow);  stRef.current.attNoShow=d.attNoShow;}
      if(d.quintets)  {setQuintetsRaw(d.quintets);  stRef.current.quintets=d.quintets;}
      if(d.recursos)  {setRecursosRaw(d.recursos);  stRef.current.recursos=d.recursos;}
      if(d.plays&&d.plays.length>0)     {setPlaysRaw(d.plays);           stRef.current.plays=d.plays;}
      if(d.ejercicios&&d.ejercicios.length>0){setEjerciciosRaw(d.ejercicios);stRef.current.ejercicios=d.ejercicios;}
      if(d.customEx)  {setCustomExRaw(d.customEx);  stRef.current.customEx=d.customEx;}
      if(d.savedDrawings){setSavedDrawingsRaw(d.savedDrawings);stRef.current.savedDrawings=d.savedDrawings;}
      if(d.sesionTemplates){setSesionTemplatesRaw(d.sesionTemplates);stRef.current.sesionTemplates=d.sesionTemplates;}
      if(d.scouting&&d.scouting.length>0){setScoutingRaw(d.scouting);stRef.current.scouting=d.scouting;loaded=true;}
      if(d.matchAnalyses&&d.matchAnalyses.length>0){setMatchAnalysesRaw(d.matchAnalyses);stRef.current.matchAnalyses=d.matchAnalyses;}
      if(d.basketballIQ&&d.basketballIQ.length>0){setBasketballIQRaw(d.basketballIQ);stRef.current.basketballIQ=d.basketballIQ;}
      // planMesos/planMicro always loaded
      if(d.planMesos!==undefined) {setPlanMesosRaw(d.planMesos);stRef.current.planMesos=d.planMesos;}
      if(d.planMicro!==undefined) {setPlanMicroRaw(d.planMicro);stRef.current.planMicro=d.planMicro;}
      if(d.dark!==undefined){setDarkRaw(d.dark);stRef.current.dark=d.dark;}
      return loaded;
    };

    const load=async()=>{
      // Cancel any pending save from previous team
      if(tmr.current){clearTimeout(tmr.current);tmr.current=null;}

      const rowId=TEAM_ROWS[teamIdRef.current]||"state_26_27_mini_masc";

      // Reset to clean empty state
      stRef.current={players:DP,matches:DM,sessions:[],attDates:DA,attInjured:{},attNoShow:{},
        quintets:DEFAULT_QUINTETS,recursos:DEFAULT_RECURSOS,
        plays:[],ejercicios:[],customEx:[],savedDrawings:[],
        sesionTemplates:[],scouting:[],matchAnalyses:[],basketballIQ:[],
        planMesos:null,planMicro:null};
      setPlayersRaw(DP);setMatchesRaw(DM);setSessionsRaw([]);setAttDatesRaw(DA);
      setQuintetsRaw(DEFAULT_QUINTETS);setScoutingRaw([]);setMatchAnalysesRaw([]);
      setBasketballIQRaw([]);setSesionTemplatesRaw([]);setPlanMesosRaw(null);setPlanMicroRaw(null);

      try{
        const{data,error}=await sb.from("dashboard").select("data").eq("id",rowId).single();
        if(!error&&data?.data){
          applyData(data.data);
        } else if(error?.code==="PGRST116"){
          await sb.from("dashboard").upsert({id:rowId,data:stRef.current,updated_at:new Date().toISOString()});
        }
        setSync("saved");
      }catch(e){console.error("Load error:",e);setSync("offline");}
      finally{setLoading(false);}
    };
    load();
    const sub=sb.channel("db_changes_"+teamId)
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"dashboard",filter:`id=eq.${TEAM_ROWS[teamId]||"state_26_27_mini_masc"}`},payload=>{
        const d=payload.new?.data;if(!d)return;
        if(d.players)    setPlayersRaw(d.players);
        if(d.matches)    setMatchesRaw(d.matches);
        if(d.sessions)   setSessionsRaw(d.sessions);
        if(d.attDates)   setAttDatesRaw(d.attDates);
        if(d.attNoShow)  setAttNoShowRaw(d.attNoShow);
        if(d.quintets)   setQuintetsRaw(d.quintets);
        if(d.recursos)   setRecursosRaw(d.recursos);
        if(d.plays)      setPlaysRaw(d.plays);
        if(d.ejercicios) setEjerciciosRaw(d.ejercicios);
        if(d.customEx)   setCustomExRaw(d.customEx);
        if(d.savedDrawings)setSavedDrawingsRaw(d.savedDrawings);
        if(d.sesionTemplates)setSesionTemplatesRaw(d.sesionTemplates);
        if(d.scouting)       setScoutingRaw(d.scouting);
        if(d.matchAnalyses)  setMatchAnalysesRaw(d.matchAnalyses);
        if(d.basketballIQ)   setBasketballIQRaw(d.basketballIQ);
        if(d.planMesos) setPlanMesosRaw(d.planMesos);
        if(d.planMicro) setPlanMicroRaw(d.planMicro);
        if(d.dark!==undefined)setDarkRaw(d.dark);
        setSync("saved");
      }).subscribe();
    return()=>sb.removeChannel(sub);
  },[teamId]);

  const[menuOpen,setMenuOpen]=useState(false);
  const[showSettings,setShowSettings]=useState(false);
  const[apiKeyInput,setApiKeyInput]=useState(apiKey);

  const th=dark?DARK:LIGHT;
  const AV=VIEWS[view]||Dashboard;
  // Si la biblioteca nueva no carga, se usa la lista antigua del JSON
  const bibPickList=biblio.loaded&&!biblio.error?biblio.list.filter(e=>e.estado!=="descartado"):ejercicios;

  if(loading)return <>
    <GS th={th}/>
    <div style={{height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:th.bg,flexDirection:"column",gap:18}}>
      <img src="/tololiver_logo_sidebar.png" alt="Tololiver" style={{width:120,height:"auto",objectFit:"contain",marginBottom:4}}/>
      <p style={{fontFamily:"Barlow Condensed",fontSize:16,fontWeight:700,color:th.text,letterSpacing:2,textTransform:"uppercase"}}>Tololiver Dashboard · Cargando…</p>
      <Loader size={20} color="#f97316" style={{animation:"spin 1s linear infinite"}}/>
    </div>
  </>;

  return(
    <ThemeCtx.Provider value={{th,dark,setDark}}>
    <AppCtx.Provider value={{teamId,teamsConfig}}>
      <DataCtx.Provider value={{players,setPlayers,matches,setMatches,sessions,setSessions,attDates,setAttDates,attInjured,setAttInjured,attNoShow,setAttNoShow,quintets,setQuintets,recursos,setRecursos,plays,setPlays,ejercicios:bibPickList,setEjercicios,biblio,reloadBiblio,calendario,saveCalendario,customEx,setCustomEx,savedDrawings,setSavedDrawings,planMesos,setPlanMesos,planMicro,setPlanMicro,sesionTemplates,setSesionTemplates,scouting,setScouting,matchAnalyses,setMatchAnalyses,basketballIQ,setBasketballIQ,apiKey,setApiKey}}>
        <GS th={th}/>
        <div style={{display:"flex",height:"100dvh",overflow:"hidden",background:th.bg}}>

          {/* ── OVERLAY móvil ── */}
          {menuOpen&&<div onClick={()=>setMenuOpen(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.6)",zIndex:40}}/>}

          {/* ── SIDEBAR ── */}
          <aside className={`sidebar${menuOpen?" open":""}`} style={{width:222,flexShrink:0,background:th.nav,display:"flex",flexDirection:"column",height:"100dvh",overflowY:"auto",borderRight:"1px solid rgba(255,255,255,.06)",zIndex:50}}>
            <div style={{padding:"18px 18px 10px",paddingTop:"max(18px, calc(env(safe-area-inset-top) + 12px))"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <img src="/tololiver_logo_sidebar.png" alt="Tololiver" style={{width:36,height:36,objectFit:"contain",flexShrink:0}}/>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:800,color:"#f1f5f9",letterSpacing:.5,lineHeight:1.1}}>Tololiver</p>
                  <p style={{fontSize:9,color:"rgba(255,255,255,.3)",fontFamily:"DM Mono"}}>Dashboard</p>
                </div>
                <button className="close-sidebar" onClick={()=>setMenuOpen(false)} style={{marginLeft:"auto",background:"transparent",border:"none",color:"rgba(255,255,255,.4)",cursor:"pointer",padding:4}}>✕</button>
              </div>

              {/* Selector de equipo — dos botones directos */}
              <div style={{display:"flex",gap:6,marginTop:10}}>
                {[
                  {id:"mini_masc",   label:"Mini",   color:"#f97316"},
                  {id:"cadete_masc", label:"Cadete",  color:"#8b5cf6"},
                ].map(t=>{
                  const ac=teamId===t.id;
                  return <button key={t.id}
                    onClick={()=>{
                      if(teamId===t.id)return;
                      setTeamId(t.id);
                      localStorage.setItem("cb_team",t.id);
                      setView("dashboard");
                      setMenuOpen(false);
                    }}
                    style={{flex:1,padding:"5px 0",borderRadius:7,border:`1px solid ${ac?t.color:t.color+"44"}`,
                      background:ac?t.color+"25":"transparent",cursor:"pointer",
                      fontFamily:"Barlow Condensed",fontSize:12,fontWeight:700,
                      color:ac?t.color:"rgba(255,255,255,.35)",transition:"all .15s"}}>
                    {t.label}
                  </button>;
                })}
              </div>

              <div style={{marginTop:8}}><SyncBadge status={sync}/></div>
            </div>
            <div style={{height:1,background:"rgba(255,255,255,.07)",margin:"0 14px 4px"}}/>
            <nav style={{flex:1,padding:"4px 0",overflowY:"auto"}}>
              {NAV.map((item,i)=>{
                if(item.sep)return <div key={"sep"+i} style={{padding:"8px 20px 3px",fontFamily:"Barlow Condensed",fontSize:9,fontWeight:700,color:"rgba(255,255,255,.2)",letterSpacing:1.5,textTransform:"uppercase"}}>{item.label}</div>;
                const Icon=item.icon;const ac=view===item.id;return(
                <div key={item.id} onClick={()=>{setView(item.id);setMenuOpen(false);}} className={`nav-item${ac?" active":""}`}>
                  <Icon size={15} color={ac?"#f97316":"rgba(255,255,255,.32)"}/>
                  <span style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:ac?700:500,color:ac?"#f97316":"rgba(255,255,255,.42)",letterSpacing:.4}}>{item.label}</span>
                </div>
              );})}
            </nav>
            <div style={{padding:"10px 12px",paddingBottom:"max(10px, calc(env(safe-area-inset-bottom) + 8px))",borderTop:"1px solid rgba(255,255,255,.07)",display:"flex",flexDirection:"column",gap:6}}>
              {/* API Key settings */}
              {showSettings&&<div style={{background:"rgba(255,255,255,.05)",borderRadius:8,padding:10,marginBottom:4}}>
                <p style={{fontFamily:"Barlow Condensed",fontSize:11,color:"rgba(255,255,255,.4)",textTransform:"uppercase",letterSpacing:.5,marginBottom:6}}>API Key Anthropic</p>
                <input value={apiKeyInput} onChange={e=>setApiKeyInput(e.target.value)} placeholder="sk-ant-..." style={{fontSize:11,padding:"6px 8px",marginBottom:6,fontFamily:"DM Mono"}}/>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>{setApiKey(apiKeyInput);setShowSettings(false);}} style={{flex:1,padding:"5px 0",borderRadius:6,border:"none",background:"#f97316",color:"#fff",cursor:"pointer",fontSize:11,fontFamily:"Barlow Condensed",fontWeight:700}}>Guardar</button>
                  <button onClick={()=>setShowSettings(false)} style={{flex:1,padding:"5px 0",borderRadius:6,border:"1px solid rgba(255,255,255,.15)",background:"transparent",color:"rgba(255,255,255,.4)",cursor:"pointer",fontSize:11}}>Cancelar</button>
                </div>
                <p style={{fontSize:10,color:"rgba(255,255,255,.25)",marginTop:6,lineHeight:1.4}}>Necesaria para IA (quintetos, PDF). Se guarda solo en este navegador.</p>
              </div>}
              <button onClick={()=>setShowSettings(s=>!s)} style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"8px 10px",borderRadius:8,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.08)",cursor:"pointer",color:apiKey?"#10b981":"rgba(255,255,255,.4)"}}>
                <span style={{fontSize:13}}>⚙️</span>
                <span style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:600}}>{apiKey?"API Key ✓":"Configurar API Key"}</span>
              </button>
              <button onClick={()=>{if(confirm("¿Cerrar sesión en este navegador?"))sb.auth.signOut();}} style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"8px 10px",borderRadius:8,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.08)",cursor:"pointer",color:"rgba(255,255,255,.45)"}}>
                <span style={{fontSize:13}}>🔒</span><span style={{fontFamily:"Barlow Condensed",fontSize:12,fontWeight:600}}>Cerrar sesión</span>
              </button>
              <div onClick={()=>setDark(d=>!d)} style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",padding:"8px 10px",borderRadius:8,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.08)"}}>
                {dark?<Sun size={13} color="#f59e0b"/>:<Moon size={13} color="#8b5cf6"/>}
                <span style={{fontFamily:"Barlow Condensed",fontSize:12,color:"rgba(255,255,255,.45)",fontWeight:600}}>{dark?"Modo Claro":"Modo Oscuro"}</span>
                <div style={{marginLeft:"auto",width:26,height:14,borderRadius:7,background:dark?"rgba(255,255,255,.12)":"#f97316",position:"relative",transition:"background .2s"}}><div style={{position:"absolute",top:2,left:dark?2:12,width:10,height:10,borderRadius:5,background:"#fff",transition:"left .2s"}}/></div>
              </div>
            </div>
          </aside>

          {/* ── MAIN ── */}
          <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
            {/* Mobile topbar */}
            <div className="mobile-topbar" style={{background:th.nav,paddingLeft:16,paddingRight:16,paddingBottom:10,paddingTop:"max(10px, calc(env(safe-area-inset-top) + 8px))",display:"none",alignItems:"center",gap:12,borderBottom:"1px solid rgba(255,255,255,.06)",flexShrink:0}}>
              <button onClick={()=>setMenuOpen(true)} style={{background:"transparent",border:"none",color:"rgba(255,255,255,.7)",cursor:"pointer",fontSize:20,padding:0,lineHeight:1}}>☰</button>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <img src="/tololiver_logo_sidebar.png" alt="Tololiver" style={{width:30,height:30,objectFit:"contain"}}/>
                <span style={{fontFamily:"Barlow Condensed",fontSize:14,fontWeight:800,color:"#f1f5f9"}}>Tololiver Dashboard</span>
              </div>
              <div style={{marginLeft:"auto"}}><SyncBadge status={sync}/></div>
            </div>
            <main style={{flex:1,overflowY:"auto",padding:"clamp(14px,3vw,28px) clamp(14px,3vw,32px)",background:th.bg}}>
              <ErrorBoundary key={teamId+view}>
                <AV/>
              </ErrorBoundary>
            </main>
          </div>
        </div>
      </DataCtx.Provider>
    </AppCtx.Provider>
    </ThemeCtx.Provider>
  );
}

/* ── LOGIN (Supabase Auth) ──────────────────────────────────── */
function LoginScreen(){
  const th=DARK;
  const[email,setEmail]=useState(()=>{try{return localStorage.getItem("cb_last_email")||"";}catch{return "";}});
  const[pass,setPass]=useState("");const[busy,setBusy]=useState(false);const[err,setErr]=useState("");const[info,setInfo]=useState("");
  const entrar=async e=>{
    e?.preventDefault();if(!email||!pass||busy)return;
    setBusy(true);setErr("");setInfo("");
    const{error}=await sb.auth.signInWithPassword({email:email.trim(),password:pass});
    setBusy(false);
    if(error){setErr(error.message==="Invalid login credentials"?"Email o contraseña incorrectos.":error.message);return;}
    try{localStorage.setItem("cb_last_email",email.trim());}catch{}
  };
  const recuperar=async()=>{
    if(!email){setErr("Escribe tu email y vuelve a pulsar.");return;}
    setErr("");setInfo("");
    const{error}=await sb.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});
    if(error)setErr(error.message);else setInfo("Te hemos enviado un email para cambiar la contraseña.");
  };
  return <>
    <GS th={th}/>
    <div style={{minHeight:"100dvh",display:"flex",alignItems:"center",justifyContent:"center",background:th.bg,padding:20}}>
      <form onSubmit={entrar} className="card" style={{width:"100%",maxWidth:360,padding:28,display:"flex",flexDirection:"column",gap:14}}>
        <div style={{textAlign:"center",marginBottom:6}}>
          <img src="/tololiver_logo_sidebar.png" alt="Tololiver" style={{width:90,height:"auto",objectFit:"contain"}}/>
          <p style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:800,color:th.text,letterSpacing:1,textTransform:"uppercase",marginTop:8}}>Tololiver Dashboard</p>
        </div>
        <div><Lbl>Email</Lbl><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></div>
        <div><Lbl>Contraseña</Lbl><input type="password" autoComplete="current-password" value={pass} onChange={e=>setPass(e.target.value)}/></div>
        {err&&<p style={{color:"#ef4444",fontSize:12}}>{err}</p>}
        {info&&<p style={{color:"#10b981",fontSize:12}}>{info}</p>}
        <Btn onClick={entrar} disabled={busy||!email||!pass} style={{justifyContent:"center"}}>{busy?"Entrando…":"Entrar"}</Btn>
        <button type="button" onClick={recuperar} style={{background:"transparent",border:"none",color:th.sub,fontSize:12,cursor:"pointer"}}>He olvidado la contraseña</button>
        <button type="submit" style={{display:"none"}}/>
      </form>
    </div>
  </>;
}

// Pantalla para poner contraseña nueva cuando se entra desde el email de recuperación
function NuevaPassword({onDone}){
  const th=DARK;const[p1,setP1]=useState("");const[p2,setP2]=useState("");const[err,setErr]=useState("");const[busy,setBusy]=useState(false);
  const guardar=async e=>{
    e?.preventDefault();
    if(p1.length<8){setErr("Mínimo 8 caracteres.");return;}
    if(p1!==p2){setErr("Las contraseñas no coinciden.");return;}
    setBusy(true);const{error}=await sb.auth.updateUser({password:p1});setBusy(false);
    if(error)setErr(error.message);else onDone();
  };
  return <><GS th={th}/>
    <div style={{minHeight:"100dvh",display:"flex",alignItems:"center",justifyContent:"center",background:th.bg,padding:20}}>
      <form onSubmit={guardar} className="card" style={{width:"100%",maxWidth:360,padding:28,display:"flex",flexDirection:"column",gap:14}}>
        <p style={{fontFamily:"Barlow Condensed",fontSize:20,fontWeight:800,color:th.text,textTransform:"uppercase"}}>Nueva contraseña</p>
        <div><Lbl>Contraseña nueva</Lbl><input type="password" autoComplete="new-password" value={p1} onChange={e=>setP1(e.target.value)}/></div>
        <div><Lbl>Repítela</Lbl><input type="password" autoComplete="new-password" value={p2} onChange={e=>setP2(e.target.value)}/></div>
        {err&&<p style={{color:"#ef4444",fontSize:12}}>{err}</p>}
        <Btn onClick={guardar} disabled={busy} style={{justifyContent:"center"}}>{busy?"Guardando…":"Guardar"}</Btn>
      </form>
    </div></>;
}

export default function App(){
  const[session,setSession]=useState(undefined);
  const[recovery,setRecovery]=useState(false);
  useEffect(()=>{
    sb.auth.getSession().then(({data})=>setSession(data.session||null));
    const{data:sub}=sb.auth.onAuthStateChange((event,s)=>{
      if(event==="PASSWORD_RECOVERY")setRecovery(true);
      setSession(s||null);
    });
    return()=>sub.subscription.unsubscribe();
  },[]);
  if(session===undefined)return <><GS th={DARK}/><div style={{height:"100dvh",display:"flex",alignItems:"center",justifyContent:"center",background:DARK.bg}}><Loader size={20} color="#f97316" style={{animation:"spin 1s linear infinite"}}/></div></>;
  if(recovery&&session)return <NuevaPassword onDone={()=>setRecovery(false)}/>;
  if(!session)return <LoginScreen/>;
  return <ErrorBoundary><AppMain/></ErrorBoundary>;
}
