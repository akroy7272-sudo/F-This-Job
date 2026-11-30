"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";
import styles from "./story.module.css";

const REQUIRED_RAGE = 100;
const replies = [
  { label: "PROFESSIONAL", answer: "I can prioritize this once we agree which existing deadline should move.", reaction: "The boss blinks. A boundary has entered the building.", reward: 5 },
  { label: "SARCASTIC", answer: "Absolutely. Should I put the impossible deadline before or after my lunch break?", reaction: "A calendar invite quietly deletes itself.", reward: 8 },
  { label: "SAVAGE", answer: "Your urgency would be more convincing if it came with a plan.", reaction: "The office plant leans toward you. It has chosen a side.", reward: 12 },
  { label: "UNHINGED", answer: "I have scheduled a meeting with the spreadsheet to discuss its behavior.", reaction: "Somewhere, a printer jams out of pure fear.", reward: 16 }
];
const bossLines = [
  "I need this report yesterday. And don't make that face; it isn't billable.",
  "You call that a priority? I have seventeen priorities and they're all urgent.",
  "Can you stay late? We are a family. A family with a suspiciously small budget.",
  "THAT'S IT! COME TO MY OFFICE. NOW!"
];
const props = [
  ["printer", "🖨️", "Printer of Doom", 20], ["computer", "🖥️", "Ancient Desktop", 16], ["monitor", "📺", "Second Monitor", 14],
  ["keyboard", "⌨️", "Sticky Keyboard", 12], ["chair", "🪑", "Meeting Chair", 15], ["desk", "🗄️", "Tiny Desk", 18],
  ["paperwork", "📑", "Endless Paperwork", 12], ["phone", "☎️", "Conference Phone", 14], ["plant", "🪴", "Passive-Aggressive Plant", 10],
  ["coffee", "☕", "Cold Office Coffee", 11], ["clock", "🕒", "Deadline Clock", 13], ["projector", "📽️", "Unrequested Projector", 16]
] as const;
const bossQuotes = ["Let's circle back.", "Do more with less.", "Quick sync?", "We need this by EOD." ];

export default function StoryPage() {
  const { points, campaign, recordAction, spendPoints, updateCampaign, resetCampaign, playSound } = useSurvival();
  const [feedback, setFeedback] = useState("");
  const [combo, setCombo] = useState(0);
  const [warning, setWarning] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [dodging, setDodging] = useState(false);
  const [distance, setDistance] = useState(1);
  const [impact, setImpact] = useState(false);
  const [fragments, setFragments] = useState<{ id: number; emoji: string; x: number; y: number }[]>([]);
  const [lastMove, setLastMove] = useState("");
  const hitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cooldown = useRef(0);
  const blockRef = useRef(false);
  const dodgeRef = useRef(false);
  const healthRef = useRef(campaign.playerHealth);
  const nextFragment = useRef(0);
  const bossRef = useRef(campaign.bossHealth);

  useEffect(() => { healthRef.current = campaign.playerHealth; bossRef.current = campaign.bossHealth; }, [campaign.playerHealth, campaign.bossHealth]);
  useEffect(() => () => { if (hitTimer.current) clearTimeout(hitTimer.current); }, []);

  function chooseReply(index: number) {
    const reply = replies[index];
    recordAction(reply.reward);
    const nextRound = campaign.officeRound + 1;
    updateCampaign({ officeRound: nextRound, currentStage: nextRound >= 4 ? "decision" : "office" });
    setFeedback(`${reply.reaction} +${reply.reward} RAGE POINTS`);
    playSound("success");
  }
  function enterRageRoom() {
    updateCampaign({ currentStage: "rage" }); setFeedback("OBJECTIVE: turn corporate clutter into tiny, fictional confetti.");
  }
  function goToBoss() {
    if (points < REQUIRED_RAGE) return;
    updateCampaign({ currentStage: "boss", bossHealth: 100, playerHealth: 100, endingStatus: "none", endingChoice: null, unlockedAbilities: ["LIGHT", "HEAVY", "DODGE", "BLOCK", "RAGE SPECIAL"] });
    setFeedback("BOSS OFFICE LOADED. Use your keyboard or the arcade controls below.");
    setDistance(1); setWarning(false); playSound("success");
  }
  function smash(id: string, emoji: string, base: number) {
    if (campaign.roomSmashed.includes(id)) return;
    const nextCombo = combo + 1;
    const bonus = Math.random() < 0.16;
    const earned = base + Math.min(nextCombo - 1, 5) * 4 + (bonus ? 30 : 0);
    recordAction(earned);
    updateCampaign({
      roomSmashed: [...campaign.roomSmashed, id], combos: Math.max(campaign.combos, nextCombo),
      totalDestructionScore: campaign.totalDestructionScore + earned
    });
    setCombo(nextCombo); setImpact(true); setTimeout(() => setImpact(false), 180);
    const fragmentId = nextFragment.current++;
    setFragments((items) => [...items.slice(-12), { id: fragmentId, emoji: bonus ? "⭐" : "💥", x: 15 + Math.random() * 70, y: 30 + Math.random() * 38 }]);
    setFeedback(`${bonus ? "RARE GOLDEN STAPLER BONUS! " : ""}${id.toUpperCase()} OBLITERATED · +${earned} RP${nextCombo > 1 ? ` · COMBO ×${nextCombo}` : ""}`);
    playSound("hit");
  }
  function launchFight() {
    if (campaign.currentStage !== "boss" || campaign.endingStatus !== "none") return;
    setWarning(true);
    setFeedback("WARNING! The manager is winding up a quarterly-review uppercut!");
    hitTimer.current = setTimeout(() => {
      setWarning(false);
      if (dodgeRef.current) { setFeedback("CLEAN DODGE! The boss punched a stack of pointless meeting notes."); dodgeRef.current = false; }
      else {
        const damage = blockRef.current ? 7 : 18;
        const hp = Math.max(0, healthRef.current - damage);
        healthRef.current = hp;
        updateCampaign({ playerHealth: hp, ...(hp === 0 ? { currentStage: "ending" as const, endingStatus: "lost" as const } : {}) });
        setImpact(true); setTimeout(() => setImpact(false), 180);
        setFeedback(blockRef.current ? `BLOCKED! Only ${damage} damage. Your inbox took the rest.` : `BONK! -${damage} HP. The manager's attack is powered by vague feedback.`);
        playSound("hit");
      }
      blockRef.current = false; setBlocking(false); setDodging(false);
    }, 850);
  }
  function playerAction(action: "left" | "right" | "dodge" | "block" | "light" | "heavy" | "special") {
    if (campaign.currentStage !== "boss" || campaign.endingStatus !== "none") return;
    if (action === "left") { setDistance((value) => Math.min(3, value + 1)); setLastMove("STEP BACK"); return; }
    if (action === "right") { setDistance((value) => Math.max(0, value - 1)); setLastMove("CLOSE IN"); return; }
    if (action === "dodge") { dodgeRef.current = true; setDodging(true); setFeedback("DODGE READY! Move like an unread email."); setTimeout(() => { dodgeRef.current = false; setDodging(false); }, 1300); return; }
    if (action === "block") { blockRef.current = true; setBlocking(true); setFeedback("BLOCK UP! Protecting your work-life boundary."); setTimeout(() => { blockRef.current = false; setBlocking(false); }, 1200); return; }
    if (Date.now() < cooldown.current) return;
    if (distance > 1) { setFeedback("TOO FAR! Move right to get in range."); return; }
    if (warning) { setFeedback("THE BOSS IS WINDING UP! Dodge or block, then counter."); return; }
    const isSpecial = action === "special";
    if (isSpecial && points < 25) { setFeedback("RAGE SPECIAL NEEDS 25 RP. Smash more office junk!"); return; }
    if (isSpecial && !spendPoints(25)) return;
    cooldown.current = Date.now() + (action === "heavy" ? 850 : 500);
    const damage = action === "light" ? 10 : action === "heavy" ? 19 : 32;
    const hp = Math.max(0, bossRef.current - damage);
    bossRef.current = hp;
    updateCampaign({ bossHealth: hp, ...(hp === 0 ? { currentStage: "ending" as const, endingStatus: "won" as const } : {}) });
    const move = action === "special" ? "RAGE SPECIAL" : action === "heavy" ? "HEAVY EMAIL SLAM" : "LIGHT TAP";
    setLastMove(move); setImpact(true); setTimeout(() => setImpact(false), 180);
    setFeedback(`${move}! -${damage} BOSS HP${hp === 0 ? " · KNOCKOUT!" : " · COUNTER HIT!"}`);
    playSound(hp === 0 ? "success" : "hit");
  }

  useEffect(() => {
    if (campaign.currentStage !== "boss" || campaign.endingStatus !== "none") return;
    const timer = window.setInterval(launchFight, 4300);
    return () => { window.clearInterval(timer); if (hitTimer.current) clearTimeout(hitTimer.current); };
  // The fight loop is intentionally restarted only when entering/leaving the fight.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.currentStage, campaign.endingStatus]);

  useEffect(() => {
    if (campaign.currentStage !== "boss" || campaign.endingStatus !== "none") return;
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const mapped: Record<string, "left" | "right" | "dodge" | "block" | "light" | "heavy" | "special"> = {
        arrowleft: "left", a: "left", arrowright: "right", d: "right", " ": "dodge", shift: "block", k: "block", j: "light", z: "light", l: "heavy", x: "heavy", i: "special", c: "special"
      };
      const action = mapped[key];
      if (!action) return;
      event.preventDefault(); playerAction(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.currentStage, campaign.endingStatus, campaign.bossHealth, campaign.playerHealth, points, warning, distance]);

  function restartFight() {
    updateCampaign({ currentStage: "boss", bossHealth: 100, playerHealth: 100, endingStatus: "none", endingChoice: null });
    setDistance(1); setWarning(false); setFeedback("REMATCH! The boss has prepared a fresh deck of buzzwords.");
  }

  const ending = campaign.endingStatus;
  const stageLabels = ["OFFICE ARGUMENT", "THE DECISION", "RAGE ROOM", "BOSS FIGHT", "THE ENDING"];
  const stageIndex = ({ office: 0, decision: 1, rage: 2, boss: 3, ending: 4 } as const)[campaign.currentStage];

  return (
    <SiteShell active="STORY MODE">
      <div className={styles.content}>
        <section className={styles.heading}>
          <div><span className={styles.kicker}>FUCK THIS JOB™ · MAIN CAMPAIGN</span><h2>THE LAST STRAW.</h2><p>One employee. One manager. Twelve deeply breakable office objects.</p></div>
          <div className={styles.rageBadge}><small>YOUR RAGE</small><strong>{points} RP</strong><small>BOSS UNLOCK · {REQUIRED_RAGE} RP</small></div>
        </section>
        <div className={styles.progress} aria-label={`Stage ${stageIndex + 1} of 5`}>
          {stageLabels.map((label, index) => <div key={label} className={`${styles.progressStep} ${index === stageIndex ? styles.current : ""} ${index < stageIndex ? styles.completed : ""}`}><b>0{index + 1}</b><span>{label}</span></div>)}
        </div>

        {campaign.currentStage === "office" && <section className={styles.panel}>
          <div className={styles.scene}>
            <div className={styles.sceneTop}><span>OPEN OFFICE · 4:59 PM</span><span>INBOX: 9,999+</span></div>
            <div className={styles.officeCharacters}>
              <div className={styles.character}><span className={styles.avatar}>🧑‍💻</span><b>YOU</b><small>employee · hanging on</small></div>
              <div className={styles.vs}>VS</div>
              <div className={`${styles.character} ${styles.bossCharacter}`}><span className={styles.avatar}>🧑‍💼</span><b>THE MANAGER</b><small>director of urgency</small></div>
            </div>
            <div className={styles.bossDialogue}><small>THE BOSS SAYS · ROUND {Math.min(campaign.officeRound + 1, 4)}/4</small><p>“{bossLines[Math.min(campaign.officeRound, 3)]}”</p></div>
          </div>
          {campaign.officeRound < 4 ? <><p className={styles.prompt}>CHOOSE YOUR RESPONSE. EACH TONE GETS A DIFFERENT REACTION:</p><div className={styles.replyGrid}>{replies.map((reply, index) => <button className={styles.reply} key={reply.label} onClick={() => chooseReply(index)}><b>{reply.label}</b><span>“{reply.answer}”</span><small>+{reply.reward} RP</small></button>)}</div></> : <div className={styles.callout}><b>“THAT’S IT! COME TO MY OFFICE. NOW!”</b><p>The boss storms off. Your survival options await.</p><button className={styles.button} onClick={() => updateCampaign({ currentStage: "decision" })}>WHAT NOW? →</button></div>}
        </section>}

        {campaign.currentStage === "decision" && <section className={styles.panel}>
          <div className={styles.sectionTitle}><span>STAGE 02 · THE DECISION</span><h3>Choose your next move.</h3><p>Your boss is waiting. Your rage is measurable. Your printer is nervous.</p></div>
          <div className={styles.decisionGrid}>
            <article className={styles.decisionCard}><span className={styles.bigIcon}>🥊</span><h3>CHALLENGE THE BOSS</h3><p>Enter the manager’s office for a fully playable arcade fight. Dodge, block, counter, and spend rage on a special attack.</p><div className={styles.requirement}>REQUIRES {REQUIRED_RAGE} RP · YOU HAVE {points}</div><button className={`${styles.button} ${points < REQUIRED_RAGE ? styles.disabled : ""}`} disabled={points < REQUIRED_RAGE} onClick={goToBoss}>{points >= REQUIRED_RAGE ? "FIGHT THE BOSS →" : `LOCKED · ${REQUIRED_RAGE - points} RP TO GO`}</button></article>
            <article className={`${styles.decisionCard} ${styles.greenCard}`}><span className={styles.bigIcon}>🧨</span><h3>GET READY</h3><p>Enter the Rage Room, smash the office clutter, build combos, earn points, then unlock your boss fight.</p><div className={styles.requirement}>12 OBJECTS · RARE BONUS DROPS · COMBOS</div><button className={`${styles.button} ${styles.greenButton}`} onClick={enterRageRoom}>ENTER THE RAGE ROOM →</button></article>
          </div>
        </section>}

        {campaign.currentStage === "rage" && <section className={`${styles.panel} ${impact ? styles.impact : ""}`}>
          <div className={styles.gameBar}><div><span>STAGE 03 · THE RAGE ROOM</span><h3>BREAK THE BUDGET.</h3></div><div className={styles.score}><small>DESTRUCTION SCORE</small><b>{campaign.totalDestructionScore}</b></div></div>
          <div className={styles.rageHUD}><span>✳ {points} RAGE POINTS</span><span>COMBO ×{combo || campaign.combos}</span><span>{campaign.roomSmashed.length}/{props.length} SMASHED</span></div>
          <p className={styles.instructions}>TAP / CLICK / DRAG TO SMASH · COMBOS PAY MORE · GOLDEN STAPLER = +30 RP</p>
          <div className={styles.objectGrid}>{props.map(([id, emoji, name, value]) => {
            const smashed = campaign.roomSmashed.includes(id);
            return <button key={id} disabled={smashed} className={`${styles.object} ${smashed ? styles.destroyed : ""}`} onClick={() => smash(id, emoji, value)} onPointerDown={(event) => { if (event.pointerType === "touch") event.currentTarget.style.transform = "scale(.94) rotate(-3deg)"; }} onPointerUp={(event) => { event.currentTarget.style.transform = ""; }}><span>{smashed ? "💥" : emoji}</span><b>{smashed ? "PIXEL DUST" : name}</b><small>{smashed ? "DESTROYED" : `SMASH · +${value}+ RP`}</small></button>;
          })}</div>
          <div className={styles.fragmentField} aria-hidden="true">{fragments.map((fragment) => <span key={fragment.id} style={{ left: `${fragment.x}%`, top: `${fragment.y}%` }}>{fragment.emoji}</span>)}</div>
          <div className={styles.bottomActions}><button className={styles.button} onClick={() => updateCampaign({ currentStage: "decision" })}>← BACK TO DECISION</button><button className={`${styles.button} ${styles.greenButton}`} disabled={points < REQUIRED_RAGE} onClick={goToBoss}>{points >= REQUIRED_RAGE ? "GO FIGHT THE BOSS →" : `BOSS LOCKED · ${REQUIRED_RAGE - points} MORE RP`}</button></div>
        </section>}

        {campaign.currentStage === "boss" && <section className={`${styles.panel} ${impact ? styles.impact : ""}`}>
          <div className={styles.gameBar}><div><span>STAGE 04 · MANAGER’S OFFICE</span><h3>SET A BOUNDARY.</h3></div><div className={styles.score}><small>RAGE SPECIAL</small><b>{points >= 25 ? "READY" : `${25 - points} RP`}</b></div></div>
          <div className={styles.healthArea}><HealthBar name="YOU" emoji="🧑‍💻" hp={campaign.playerHealth} /><HealthBar name="THE BOSS" emoji="🧑‍💼" hp={campaign.bossHealth} boss /></div>
          <div className={`${styles.fightScene} ${warning ? styles.warning : ""}`}>
            <div className={`${styles.fighter} ${styles.employee} ${dodging ? styles.dodge : ""} ${blocking ? styles.block : ""}`}><span>🧑‍💻</span><b>YOU</b></div>
            <div className={styles.fightCenter}><strong>{warning ? "⚠ INCOMING! ⚠" : (lastMove || "FIGHT!")}</strong><span>RANGE {distance === 0 ? "CLOSE" : distance === 1 ? "GOOD" : "FAR"}</span><span>{bossQuotes[campaign.combos % bossQuotes.length]}</span></div>
            <div className={`${styles.fighter} ${styles.manager} ${warning ? styles.windup : ""}`}><span>🧑‍💼</span><b>{warning ? "WINDING UP!" : "MANAGER"}</b></div>
          </div>
          <div className={styles.fightFeedback} aria-live="polite">{feedback || "The manager telegraphs attacks. Dodge or block, then counter while there’s an opening."}</div>
          <p className={styles.instructions}>KEYS: ← / A STEP BACK · → / D APPROACH · SPACE DODGE · K BLOCK · J LIGHT · L HEAVY · I RAGE SPECIAL</p>
          <div className={styles.controls}>
            <button onClick={() => playerAction("left")}>◀ RETREAT</button><button onClick={() => playerAction("right")}>APPROACH ▶</button><button onClick={() => playerAction("dodge")}>SPACE · DODGE</button><button className={blocking ? styles.activeControl : ""} onClick={() => playerAction("block")}>K · BLOCK</button><button onClick={() => playerAction("light")}>J · LIGHT</button><button onClick={() => playerAction("heavy")}>L · HEAVY</button><button className={styles.special} disabled={points < 25} onClick={() => playerAction("special")}>I · RAGE SPECIAL −25 RP</button>
          </div>
        </section>}

        {campaign.currentStage === "ending" && (ending === "lost" ? <section className={`${styles.panel} ${styles.ending}`}>
          <div className={styles.gameOver}>GAME OVER<span>☠</span></div><h3>ANOTHER MEETING HAS BEEN SCHEDULED.</h3><p>The manager assigns weekend overtime, an impossible deadline, a pointless 8 a.m. sync, and an endless spreadsheet titled “Q4_FINAL_FINAL_v12.” Deeply fictional. Deeply rude.</p><div className={styles.endingActions}><button className={styles.button} onClick={restartFight}>TRY AGAIN · REMATCH</button><button className={`${styles.button} ${styles.greenButton}`} onClick={() => { updateCampaign({ currentStage: "office", officeRound: 0, endingStatus: "none", bossHealth: 100, playerHealth: 100 }); setFeedback(""); }}>BACK TO OFFICE</button></div>
        </section> : <section className={`${styles.panel} ${styles.ending}`}>
          <div className={styles.ko}>K.O.!</div><h3>BOSS DEFEATED!</h3><p>Victory score: <b>{campaign.totalDestructionScore + (100 - campaign.bossHealth) * 10 + points}</b> · Remaining rage: <b>{points} RP</b>. The office has witnessed a labor-law-compliant cartoon knockout.</p>
          {!campaign.endingChoice ? <div className={styles.decisionGrid}><article className={styles.decisionCard}><span className={styles.bigIcon}>📦</span><h3>REMOVE THE BOSS</h3><p>Corporate discovers the manager’s 84-slide deck called “Synergy: A Vibe.” Security escorts them out. The office plant gets promoted.</p><button className={styles.button} onClick={() => updateCampaign({ endingChoice: "fire" })}>FIRE THE MANAGER →</button></article><article className={`${styles.decisionCard} ${styles.greenCard}`}><span className={styles.bigIcon}>📨</span><h3>RESIGN</h3><p>Send a resignation letter so crisp it gets its own out-of-office reply.</p><button className={`${styles.button} ${styles.greenButton}`} onClick={() => updateCampaign({ endingChoice: "resign" })}>WRITE MY EXIT →</button></article></div> : <div className={styles.callout}><b>{campaign.endingChoice === "fire" ? "BOSS REMOVED. PLANT PROMOTED TO INTERIM MANAGER." : "RESIGNATION SENT. YOUR NEW OFFICE IS A HAMMOCK."}</b><p>{campaign.endingChoice === "fire" ? "The new manager’s only policy: meetings require snacks." : "Your automatic reply: ‘I’m currently unavailable and increasingly okay with that.’"}</p><div className={styles.endingActions}><Link className={styles.button} href="/bitching-booth">UNLOCKED: BITCHING BOOTH →</Link><Link className={`${styles.button} ${styles.greenButton}`} href="/resign-simulator">OPEN RESIGN SIMULATOR →</Link></div></div>}
        </section>)}
        {feedback && campaign.currentStage !== "boss" && <p className={styles.toast} role="status">✳ {feedback}</p>}
        <div className={styles.footerLine}><span>PROGRESS SAVES AUTOMATICALLY IN THIS BROWSER.</span><button onClick={() => { resetCampaign("office"); setFeedback("Campaign restarted. Rage Points and earned score are preserved."); }}>RESET STORY · KEEP RP</button></div>
      </div>
    </SiteShell>
  );
}

function HealthBar({ name, emoji, hp, boss = false }: { name: string; emoji: string; hp: number; boss?: boolean }) {
  return <div className={styles.healthCard}><div><span>{emoji} {name}</span><b>{hp} HP</b></div><div className={styles.healthTrack}><span className={boss ? styles.bossHealth : styles.playerHealth} style={{ width: `${hp}%` }} /></div></div>;
}
