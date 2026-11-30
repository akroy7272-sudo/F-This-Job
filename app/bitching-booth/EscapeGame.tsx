"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSurvival } from "@/components/SurvivalProvider";
import { EscapeOffice, type EscapeResult, type EscapeState } from "./EscapeOffice";
import styles from "./escape.module.css";

const initial: EscapeState = { remaining:180,stamina:100,detection:0,distance:0,card:false,tokens:0,message:"Loading office…",clock:"6:00 PM",hidden:false };
export default function EscapeGame(){
 const canvas=useRef<HTMLCanvasElement>(null);const engine=useRef<EscapeOffice|null>(null);const[game,setGame]=useState(initial);const[status,setStatus]=useState<"ready"|"playing"|"paused"|"won"|"lost">("ready");const[error,setError]=useState("");const[best,setBest]=useState(0);const rewarded=useRef(false);const{recordAction,playSound,updateCampaign}=useSurvival();
 const onEnd=useCallback((result:EscapeResult)=>{setStatus(result.status);if(result.status==="won"&&!rewarded.current){rewarded.current=true;const bonus=100+result.tokens*25+Math.max(0,100-Math.round(result.seconds/2));recordAction(bonus);setBest((old)=>Math.max(old,result.score));playSound("success");updateCampaign({currentStage:"ending"});}else playSound("hit");},[recordAction,playSound,updateCampaign]);
 useEffect(()=>{let canceled=false;let created:EscapeOffice|null=null;async function setup(){if(status!=="playing"||engine.current)return;try{created=await EscapeOffice.create(canvas.current!,{onUpdate:setGame,onEnd});if(canceled){created.dispose();return;}engine.current=created;}catch(e){setError(e instanceof Error?e.message:"The 3D escape level could not start.");}}void setup();return()=>{canceled=true;created?.dispose();if(engine.current===created)engine.current=null;};},[status,onEnd]);
 function begin(){rewarded.current=false;setError("");setGame(initial);setStatus("playing");}
 function restart(){engine.current?.restart();setGame(initial);setStatus("playing");rewarded.current=false;}
 function control(key:"left"|"right"|"forward"|"back"|"sprint",down:boolean){engine.current?.setControl(key,down);}
 function pause(){const next=status!=="paused";engine.current?.setPaused(next);setStatus(next?"paused":"playing");}
 useEffect(()=>{if(status!=="playing")return;const handler=(event:KeyboardEvent)=>{if(event.key.toLowerCase()==="e"&&!event.repeat)engine.current?.interact();};window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);},[status]);
 return <section className={styles.escape}>
  <header className={styles.title}><div><small>BHAG EMPLOYEE BHAG! · THE 6:30 PM ESCAPE</small><h2>ONE LAST TASK?!</h2><p>It’s 6:00 PM. Find the access card, dodge management, and escape before 6:30. Countdown is arcade-fast: three minutes.</p></div><div className={styles.clock}>{game.clock}<small>{Math.floor(game.remaining/60)}:{Math.floor(game.remaining%60).toString().padStart(2,"0")} TO ESCAPE</small></div></header>
  <div className={styles.stats}><div><small>DETECTION</small><meter max="100" value={game.detection}/></div><div><small>SPRINT STAMINA</small><meter max="100" value={game.stamina}/></div><div><small>EXIT DISTANCE</small><b>{Math.round(game.distance)} m</b></div><div><small>ACCESS CARD</small><b>{game.card?"FOUND ✓":"MISSING ✕"}</b></div><div><small>FREEDOM TOKENS</small><b>{game.tokens}</b></div></div>
  <div className={styles.gameStage}><canvas ref={canvas} className={styles.canvas} aria-label="3D office escape level" />
   {status==="ready"&&<div className={styles.overlay}><b>“WAIT! ONE LAST TASK!”</b><p>The boss appears with a 94-slide deck. Employee has other plans.</p><button onClick={begin}>START THE ESCAPE →</button></div>}
   {status==="paused"&&<div className={styles.overlay}><b>PAUSED</b><button onClick={pause}>RESUME ESCAPE</button></div>}
   {(status==="won"||status==="lost")&&<div className={styles.overlay}><b className={status==="won"?styles.win:styles.lose}>{status==="won"?"YOU ESCAPED!":"YOU HAVE BEEN ASSIGNED ANOTHER TASK!"}</b><p>{status==="won"?"NO MORE MEETINGS. NO MORE EMAILS. FREEDOM! The boss is still shouting in the building.":"Weekend overtime, an urgent spreadsheet and a mandatory 8 a.m. sync. The boss celebrates the calendar invite."}</p><p>{status==="won"?`Escape score ${best} · ${game.tokens} freedom tokens · bonus Rage Points saved.`:"The 6:30 deadline arrived. A meeting invite has been sent to your soul."}</p><button onClick={restart}>TRY AGAIN, CORPORATE WARRIOR!</button></div>}
   {error&&<div className={styles.overlay}><b>3D LEVEL UNAVAILABLE</b><p>{error}</p><button onClick={begin}>RETRY</button></div>}
  </div>
  <div className={styles.message} aria-live="polite">✹ OBJECTIVE: {game.message}</div>
  <div className={styles.gameActions}><button onClick={pause} disabled={status!=="playing"}>{status==="paused"?"▶ RESUME":"Ⅱ PAUSE"}</button><button onClick={restart}>↻ RESTART LEVEL</button><button onClick={()=>window.location.assign("/story")}>BACK TO STORY MODE</button></div>
  <div className={styles.controls}><div className={styles.dpad}><button onPointerDown={()=>control("forward",true)} onPointerUp={()=>control("forward",false)} onPointerLeave={()=>control("forward",false)}>▲</button><div><button onPointerDown={()=>control("left",true)} onPointerUp={()=>control("left",false)} onPointerLeave={()=>control("left",false)}>◀</button><button onPointerDown={()=>control("back",true)} onPointerUp={()=>control("back",false)} onPointerLeave={()=>control("back",false)}>▼</button><button onPointerDown={()=>control("right",true)} onPointerUp={()=>control("right",false)} onPointerLeave={()=>control("right",false)}>▶</button></div></div><button className={styles.sprint} onPointerDown={()=>control("sprint",true)} onPointerUp={()=>control("sprint",false)} onPointerLeave={()=>control("sprint",false)}>SPRINT</button><button className={styles.interact} onClick={()=>engine.current?.interact()}>E · INTERACT / HIDE</button></div>
  <p className={styles.help}>DESKTOP: WASD / arrows move · SHIFT sprint · E interact / hide. Mobile: hold the direction and sprint controls. Find the lime access card in the pantry area, collect optional freedom tokens, then reach the green emergency exit. Coworkers call out your position; hide near cubicles to lose detection. Best escape score: {best}</p>
 </section>;
}
