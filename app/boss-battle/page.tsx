"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";
import { OfficeFightEngine, type FightSnapshot } from "./OfficeFightEngine";
import styles from "./page.module.css";

const initial: FightSnapshot = { playerHp: 100, bossHp: 100, rage: 0, score: 0, combo: 0, phase: 1, warning: "", message: "Loading office arena…", elapsed: 0, paused: false, ended: null, weapon: null };
const specials = [
  ["KEYBOARD FURY", "keyboard", 20], ["LAPTOP LAUNCHER", "laptop", 30], ["COFFEE CATASTROPHE", "coffee", 15],
  ["OFFICE CHAIR TORNADO", "chair", 35], ["TOTAL CORPORATE MELTDOWN", "meltdown", 50]
] as const;

export default function BossBattlePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OfficeFightEngine | null>(null);
  const [snapshot, setSnapshot] = useState(initial);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [timeSurvived, setTimeSurvived] = useState(0);
  const { points, recordAction, spendPoints, updateCampaign, playSound, campaign } = useSurvival();
  const recordHit = useCallback((damage: number) => { recordAction(Math.max(1, Math.floor(damage / 5))); }, [recordAction]);
  const onEnd = useCallback((result: "won" | "lost", score: number, combo: number, elapsed: number) => {
    setTimeSurvived(elapsed);
    updateCampaign({ currentStage: "ending", endingStatus: result, bossHealth: result === "won" ? 0 : campaign.bossHealth, playerHealth: result === "lost" ? 0 : campaign.playerHealth });
  }, [campaign.bossHealth, campaign.playerHealth, updateCampaign]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || engineRef.current) return;
    try {
      const engine = new OfficeFightEngine(canvas, {
        onChange: (state) => {
          setSnapshot(state);
          updateCampaign({ bossHealth: state.bossHp, playerHealth: state.playerHp });
        },
        onBossHit: recordHit,
        onPlayerHit: () => {},
        onEnd,
        sound: (kind) => playSound(kind)
      });
      engineRef.current = engine;
      engine.start(); setStarted(true);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to start the arcade game."); }
    return () => { engineRef.current?.destroy(); engineRef.current = null; };
  // One engine per mounted canvas. Callbacks are stable or read only; cleanup tears down RAF.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const keyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowdown", " "].includes(key)) event.preventDefault();
      engine.setKey(key, true);
      if (event.repeat) return;
      if (key === "z") engine.attack("light");
      if (key === "x") engine.attack("heavy");
      if (key === "w" || key === "arrowup") engine.attack("jump");
      if (key === "e") engine.attack("pickup");
      if (key === "f") engine.attack("throw");
      if (key === "1") engine.attack("special", "keyboard");
      if (key === "2") engine.attack("special", "laptop");
      if (key === "3") engine.attack("special", "coffee");
      if (key === "4") engine.attack("special", "chair");
      if (key === "5") engine.attack("special", "meltdown");
    };
    const keyUp = (event: KeyboardEvent) => engine.setKey(event.key.toLowerCase(), false);
    window.addEventListener("keydown", keyDown); window.addEventListener("keyup", keyUp);
    return () => { window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp); };
  }, [started]);

  function setControl(name: "left" | "right" | "crouch" | "block" | "dodge", down: boolean) { engineRef.current?.setControl(name, down); }
  function togglePause() { const value = !paused; setPaused(value); engineRef.current?.setPaused(value); }
  function restart() { engineRef.current?.restart(); setPaused(false); setSnapshot({ ...initial, message: "ROUND RESET. Get back in there." }); }
  function special(move: string, cost: number) {
    if (points < cost) return;
    if (!spendPoints(cost)) return;
    engineRef.current?.attack("special", move);
  }
  function formatTime(seconds: number) { return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`; }

  return <SiteShell active="BOSS BATTLE"><div className={styles.page}>
    <header className={styles.heading}><div><span className={styles.kicker}>ARCADE MODE · 1 PLAYER VS MANAGEMENT</span><h1>BOSS BATTLE</h1><p>Move, jump, dodge, block and throw office supplies. All combat is fictional and cartoonish.</p></div><div className={styles.rage}>✳ {points} RP</div></header>
    {error ? <div className={styles.error} role="alert">GAME FAILED TO LOAD: {error}<button onClick={() => window.location.reload()}>RELOAD</button></div> : <>
      <div className={styles.toolbar}><div><b>PHASE {snapshot.phase}</b><span> · SURVIVED {formatTime(snapshot.elapsed)}</span></div><div><button onClick={togglePause}>{paused ? "▶ RESUME" : "Ⅱ PAUSE"}</button><button onClick={restart}>↻ RESTART</button></div></div>
      <div className={styles.healthRow}><Health name="YOU" hp={snapshot.playerHp} /><Health name="THE TOXIC BOSS" hp={snapshot.bossHp} boss /></div>
      <div className={`${styles.arena} ${snapshot.warning ? styles.danger : ""} ${snapshot.ended === "won" ? styles.won : ""}`}>
        <canvas ref={canvasRef} className={styles.canvas} aria-label="Playable side-scrolling office fighting game. Use keyboard controls or touch controls below." />
        {!started && <div className={styles.loading}>LOADING PIXEL ARENA…</div>}
      </div>
      <div className={styles.warningLine} aria-live="assertive">{snapshot.warning ? `⚠ ${snapshot.warning.toUpperCase()} ⚠` : snapshot.message}</div>
      <div className={styles.infoRow}><span>PHASE {snapshot.phase}/3 · {snapshot.phase === 1 ? "MANAGER IS WARMING UP" : snapshot.phase === 2 ? "PRIORITIES ARE ESCALATING" : "QUARTERLY MELTDOWN"}</span><span>{snapshot.weapon ? `EQUIPPED: ${snapshot.weapon.toUpperCase()}` : "NO THROWABLE EQUIPPED"}</span><span>SCORE {snapshot.score} · COMBO ×{snapshot.combo}</span></div>
      <section className={styles.controlsWrap}>
        <h2>ARCADE CONTROLS</h2>
        <div className={styles.controls}>
          <div className={styles.movement}>
            <button onPointerDown={() => setControl("left", true)} onPointerUp={() => setControl("left", false)} onPointerLeave={() => setControl("left", false)} onPointerCancel={() => setControl("left", false)}>◀<small>LEFT</small></button>
            <button onPointerDown={() => setControl("right", true)} onPointerUp={() => setControl("right", false)} onPointerLeave={() => setControl("right", false)} onPointerCancel={() => setControl("right", false)}>▶<small>RIGHT</small></button>
            <button onPointerDown={() => setControl("crouch", true)} onPointerUp={() => setControl("crouch", false)} onPointerLeave={() => setControl("crouch", false)}>⌄<small>CROUCH</small></button>
            <button onPointerDown={() => setControl("block", true)} onPointerUp={() => setControl("block", false)} onPointerLeave={() => setControl("block", false)}>▣<small>BLOCK</small></button>
          </div>
          <div className={styles.actions}>
            <button onClick={() => engineRef.current?.attack("jump")}>↑<small>JUMP</small></button><button onClick={() => engineRef.current?.attack("light")}>Z<small>LIGHT</small></button><button onClick={() => engineRef.current?.attack("heavy")}>X<small>HEAVY</small></button>
            <button onPointerDown={() => setControl("dodge", true)} onPointerUp={() => setControl("dodge", false)} onPointerLeave={() => setControl("dodge", false)}>↗<small>DODGE</small></button><button onClick={() => engineRef.current?.attack("pickup")}>E<small>PICKUP</small></button><button onClick={() => engineRef.current?.attack("throw")}>F<small>THROW</small></button>
          </div>
        </div>
        <p className={styles.keyHelp}>KEYBOARD: A/D or ←/→ MOVE · W/↑ JUMP · S/↓ CROUCH · K/SHIFT BLOCK · SPACE DODGE · Z LIGHT · X HEAVY · E PICKUP · F THROW</p>
      </section>
      <section className={styles.specialWrap}><div><h2>RAGE SPECIALS</h2><p>Spend shared Rage Points. Specials hit even at range.</p></div><div className={styles.specials}>{specials.map(([label, key, cost]) => <button key={key} disabled={points < cost || snapshot.ended !== null} onClick={() => special(key, cost)}><b>{label}</b><span>{cost} RP · KEY {specials.indexOf(specials.find((item) => item[1] === key)!) + 1}</span></button>)}</div></section>
      {snapshot.ended && <section className={styles.result} role="status"><span className={styles.resultStamp}>{snapshot.ended === "won" ? "K.O.!" : "GAME OVER"}</span><h2>{snapshot.ended === "won" ? "BOSS DEFEATED!" : "THE MANAGER WINS THIS ROUND."}</h2><p>Score <b>{snapshot.score.toLocaleString()}</b> · Best combo <b>×{snapshot.combo}</b> · Time survived <b>{formatTime(timeSurvived || snapshot.elapsed)}</b></p><button onClick={restart}>REMATCH →</button></section>}
      <p className={styles.finePrint}>OBJECTS: E TO PICK UP · F TO THROW. Boss telegraphs every attack. Block, crouch, or jump based on the warning. No realistic violence, only cartoon office chaos.</p>
    </>}
  </div></SiteShell>;
}

function Health({ name, hp, boss = false }: { name: string; hp: number; boss?: boolean }) { return <div className={styles.health}><div><b>{name}</b><span>{hp} HP</span></div><div className={styles.track}><i className={boss ? styles.bossFill : styles.playerFill} style={{ width: `${hp}%` }} /></div></div>; }
