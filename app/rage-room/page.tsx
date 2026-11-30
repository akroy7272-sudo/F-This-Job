"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";
import styles from "./page.module.css";
import { OfficeScene, type SceneHit } from "./OfficeScene";

const SESSION_SECONDS = 90;
const weapons = [
  { id: "bat", name: "BASEBALL BAT", icon: "🏏", power: 1.15, cooldown: 330 },
  { id: "hammer", name: "SLEDGEHAMMER", icon: "🔨", power: 1.8, cooldown: 600 },
  { id: "crowbar", name: "CROWBAR", icon: "🪝", power: 1.35, cooldown: 420 },
  { id: "extinguisher", name: "FIRE EXTINGUISHER", icon: "🧯", power: 1.55, cooldown: 500 },
  { id: "chair", name: "OFFICE CHAIR", icon: "🪑", power: 2.1, cooldown: 720 },
  { id: "hands", name: "BARE HANDS", icon: "👊", power: .7, cooldown: 250 }
] as const;

type Weapon = typeof weapons[number]["id"];
type Notice = { id: number; text: string; critical: boolean };

export default function RageRoomPage() {
  const sceneRef = useRef<OfficeScene | null>(null);
  const [seconds, setSeconds] = useState(SESSION_SECONDS);
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [weapon, setWeapon] = useState<Weapon>("bat");
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [destroyed, setDestroyed] = useState(0);
  const [objects, setObjects] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [webglError, setWebglError] = useState("");
  const [cameraMessage, setCameraMessage] = useState("DRAG TO ORBIT · WHEEL TO ZOOM · CLICK OBJECTS TO SMASH");
  const { points, recordAction, playSound, campaign, updateCampaign } = useSurvival();
  const weaponRef = useRef(weapon);
  const cooldownRef = useRef(0);
  const comboRef = useRef(0);
  const comboTimeRef = useRef(0);
  const sessionAwarded = useRef(false);
  const noticeId = useRef(0);

  useEffect(() => { weaponRef.current = weapon; }, [weapon]);

  const onHit = useCallback((hit: SceneHit) => {
    if (!active || paused || seconds <= 0 || Date.now() < cooldownRef.current) return;
    const selected = weapons.find((item) => item.id === weaponRef.current) || weapons[0];
    cooldownRef.current = Date.now() + selected.cooldown;
    const now = Date.now();
    const nextCombo = now - comboTimeRef.current < 1800 ? comboRef.current + 1 : 1;
    comboRef.current = nextCombo; comboTimeRef.current = now;
    const critical = Math.random() < .15 || hit.critical;
    const reward = Math.round(hit.value * selected.power * (1 + Math.min(nextCombo - 1, 8) * .14) * (critical ? 1.8 : 1));
    setCombo(nextCombo); setScore((value) => value + reward); setDestroyed((value) => value + (hit.destroyed ? 1 : 0));
    recordAction(reward);
    updateCampaign({ totalDestructionScore: campaign.totalDestructionScore + reward, combos: Math.max(campaign.combos, nextCombo) });
    setNotice({ id: ++noticeId.current, text: `${critical ? "CRITICAL SMASH · " : ""}${hit.label.toUpperCase()} +${reward} RP${nextCombo > 2 ? ` · MELTDOWN ×${nextCombo}` : ""}`, critical });
    playSound("hit");
  }, [active, paused, seconds, recordAction, updateCampaign, campaign.totalDestructionScore, campaign.combos, playSound]);

  useEffect(() => {
    if (!active || paused || seconds <= 0) return;
    const timer = window.setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) { window.clearInterval(timer); return 0; }
        return value - 1;
      });
      if (Date.now() - comboTimeRef.current > 1800 && comboRef.current) { comboRef.current = 0; setCombo(0); }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, paused, seconds]);

  useEffect(() => {
    if (seconds !== 0 || sessionAwarded.current) return;
    sessionAwarded.current = true;
    const completion = 100 + Math.min(destroyed * 8, 240);
    recordAction(completion);
    setScore((value) => value + completion);
    setNotice({ id: ++noticeId.current, text: `SHIFT COMPLETE BONUS +${completion} RP`, critical: true });
    playSound("success");
  }, [seconds, destroyed, recordAction, playSound]);

  useEffect(() => {
    let cancelled = false;
    let scene: OfficeScene | null = null;
    async function init() {
      if (!active || paused || seconds <= 0) return;
      const canvas = document.getElementById("rage-office-canvas") as HTMLCanvasElement | null;
      if (!canvas || sceneRef.current) return;
      try {
        scene = await OfficeScene.create(canvas, onHit, (count) => setObjects(count), (message) => setCameraMessage(message));
        if (cancelled) { scene?.dispose(); return; }
        sceneRef.current = scene;
      } catch (error) {
        setWebglError(error instanceof Error ? error.message : "3D graphics could not start in this browser.");
      }
    }
    void init();
    return () => { cancelled = true; scene?.dispose(); if (sceneRef.current === scene) sceneRef.current = null; };
  }, [active, paused, seconds, onHit]);

  function start() { sessionAwarded.current = false; setSeconds(SESSION_SECONDS); setScore(0); setDestroyed(0); setCombo(0); comboRef.current = 0; setPaused(false); setWebglError(""); setActive(true); }
  function resetCamera() { sceneRef.current?.resetCamera(); setCameraMessage("CAMERA RESET · DRAG TO ORBIT · WHEEL TO ZOOM"); }
  const progress = objects ? Math.min(100, Math.round((destroyed / objects) * 100)) : 0;

  return <SiteShell active="RAGE ROOM"><div className={styles.page}>
    <header className={styles.heading}><div><span className={styles.kicker}>EMPLOYEE SURVIVAL DIVISION · 3D SIMULATOR</span><h1>RAGE ROOM</h1><p>Clock in. Pick a tool. Turn this beige nightmare into expensive confetti.</p></div><div className={styles.points}>✳ {points.toLocaleString()} RP<small>SHARED SURVIVAL POINTS</small></div></header>
    <div className={styles.hud}><div><small>SHIFT TIMER</small><b className={seconds <= 10 ? styles.urgent : ""}>{`00:${seconds.toString().padStart(2, "0")}`}</b></div><div><small>COMBO</small><b className={combo > 1 ? styles.combo : ""}>×{combo}</b></div><div><small>DESTRUCTION</small><b>{progress}%</b></div><div><small>SESSION SCORE</small><b>{score.toLocaleString()}</b></div><div><small>OBJECTS SMASHED</small><b>{destroyed}/{objects}</b></div></div>
    <div className={styles.meter}><i style={{ width: `${progress}%` }} /></div>
    <div className={styles.stage}>
      <canvas id="rage-office-canvas" className={styles.canvas} aria-label="Interactive 3D office. Drag to rotate camera, scroll to zoom, click office objects to destroy them." />
      {!active && !webglError && <div className={styles.overlay}><span>THE OFFICE IS ON FIRE.</span><p>Well, metaphorically. Click to start your 90-second destruction shift.</p><button onClick={start}>START THE SHIFT →</button></div>}
      {paused && <div className={styles.pauseOverlay}><b>SHIFT PAUSED</b><button onClick={() => setPaused(false)}>RESUME THE CARNAGE</button></div>}
      {seconds === 0 && active && <div className={styles.results}><span>SHIFT COMPLETE</span><h2>OFFICE MELTDOWN.</h2><p>{destroyed} objects wrecked · {score.toLocaleString()} score · best combo ×{combo}</p><p className={styles.resultRp}>RAGE POINTS ARE SAVED TO YOUR SHARED GAME WALLET.</p><button onClick={start}>PLAY AGAIN →</button></div>}
      {webglError && <div className={styles.error}><b>3D OFFICE UNAVAILABLE</b><p>{webglError}</p><p>Try a WebGL-enabled browser or device. Your Rage Points and other game modes remain safe.</p><button onClick={() => { setWebglError(""); setActive(false); }}>BACK TO RAGE ROOM</button></div>}
      {notice && active && seconds > 0 && <div key={notice.id} className={`${styles.notice} ${notice.critical ? styles.critical : ""}`} role="status">✹ {notice.text}</div>}
    </div>
    <div className={styles.sceneTools}><span>{cameraMessage}</span><button onClick={resetCamera} disabled={!active || seconds === 0}>⌖ RESET CAMERA</button><button onClick={() => { if (!active) start(); else setPaused((value) => !value); }} disabled={seconds === 0}>{paused ? "▶ RESUME" : "Ⅱ PAUSE"}</button><button onClick={start}>↻ RESTART</button></div>
    <section className={styles.weaponPanel}><div className={styles.weaponHeading}><div><h2>SELECT YOUR IMPLEMENT</h2><p>Click a tool, then click (or swing across) an office object.</p></div><span>ACTIVE: {weapons.find((item) => item.id === weapon)?.name}</span></div><div className={styles.weapons}>{weapons.map((item) => <button key={item.id} className={weapon === item.id ? styles.selected : ""} onClick={() => setWeapon(item.id)} disabled={seconds === 0}><span>{item.icon}</span><b>{item.name}</b><small>POWER {Math.round(item.power * 100)}%</small></button>)}</div></section>
    <p className={styles.help}>MOUSE / TOUCH: click objects to swing · drag to orbit · scroll/pinch to zoom. Keyboard: 1–6 select tool, click to smash. Destruction uses prebuilt pieces and virtual physics; your real office remains untouched.</p>
  </div></SiteShell>;
}
