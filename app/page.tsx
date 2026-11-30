"use client";

import { useEffect, useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { RoomCard } from "@/components/RoomCard";
import { useSurvival } from "@/components/SurvivalProvider";

export default function HomePage() {
  const { points, totalActions, actionsToday } = useSurvival();
  const [clock, setClock] = useState("--:--");
  const [challengeDate, setChallengeDate] = useState("TODAY");
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    const updateClock = () => setClock(new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date()));
    updateClock();
    setChallengeDate(new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(new Date()));
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function shareSurvival() {
    const text = `I survived ${actionsToday} corporate nonsense encounters today and banked ${points} Rage Points. FUCK THIS JOB.`;
    try {
      if (navigator.share) await navigator.share({ title: "Corporate Survival Report", text, url: window.location.origin });
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.origin}`);
        setShareMessage("SURVIVAL REPORT COPIED. SEND IT TO THE GROUP CHAT.");
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setShareMessage("SHARING IS BLOCKED BY THIS BROWSER.");
    }
  }

  return (
    <SiteShell>
      <div className="content">
        <section className="home-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="hero-label">YOUR UNOFFICIAL CORPORATE SURVIVAL HQ</span>
            <h1 className="hero-title" id="hero-title">FUCK THIS <span>JOB.</span></h1>
            <p>Your boss is typing. The meeting could have been an email. Your soul has left the spreadsheet. Welcome to the five-minute escape hatch.</p>
            <div className="hero-actions">
              <a className="pixel-button" href="/rage-room">ENTER THE RAGE ROOM <span aria-hidden="true">↗</span></a>
              <span className="hero-aside">NO HR. NO REAL-WORLD DAMAGE. JUST PIXELS.</span>
            </div>
            <div className="hero-status" aria-label="Live corporate survival status">
              <strong>SHIFT STATUS</strong><span>BARELY OPERATIONAL</span>
              <strong>LOCAL TIME</strong><span>{clock} · DEFINITELY STILL AT WORK</span>
              <strong>MOTIVATION</strong><span>{Math.max(1, 2 + points % 10)}% AND DROPPING</span>
            </div>
          </div>
          <div className="monitor-stage" aria-label="Illustration of an overworked office computer">
            <div className="system-alert"><b>⚠ SYSTEM ALERT</b>Productivity.exe has stopped responding.<br/><span>[ WAIT ] [ GIVE UP ]</span></div>
            <div className="monitor">
              <div className="monitor-screen">
                <div className="screen-bar"><span>WORKSTATION_404</span><span>● REC</span></div>
                <div className="screen-face" aria-hidden="true">:|</div>
                <p className="screen-message">“quick sync?”<br/>NO. ABSOLUTELY NOT.</p>
              </div>
              <div className="monitor-lip"><span>COMPAQ-ish · 1999</span><i className="monitor-led" /></div>
            </div>
            <div className="monitor-neck" /><div className="monitor-foot" />
            <span className="hero-sticker">YOUR BREAK IS NOW A MEETING</span>
          </div>
        </section>

        <section className="challenge-row" aria-label="Daily corporate survival challenge">
          <div><h3>☀ Today’s survival challenge · {challengeDate}</h3><p>Complete 3 acts of workplace rebellion. Every smash, boss reply, booth vent or exit draft counts.</p></div>
          <div className="challenge-progress" aria-label={`${Math.min(actionsToday, 3)} of 3 actions completed`}>{Math.min(actionsToday, 3)}/3<br/><span style={{fontSize:9}}>REBEL ACTS</span></div>
        </section>

        <section className="section-heading">
          <div>
            <h2 id="experiences">Pick your poison.</h2>
            <p>Four scientifically unproven ways to survive another workday.</p>
          </div>
          <span className="status-stamp">OPEN 24/7-ISH</span>
        </section>

        <section className="desk-grid" aria-label="Choose an experience">
          <RoomCard
            number="01" emoji="👔" title="Boss Battle"
            description="Your manager has entered the chat. Choose your reply: professional, passive-aggressive or career-limiting."
            href="/boss-battle" tone="red" cta="FIGHT THE BOSS →"
          />
          <RoomCard
            number="02" emoji="💥" title="Rage Room"
            description="Smash imaginary printers, spreadsheets and the Monday alarm. No equipment or employment contracts harmed."
            href="/rage-room" tone="green" cta="BREAK SOME PIXELS →"
          />
          <RoomCard
            number="03" emoji="🤬" title="Bitching Booth"
            description="Get it off your chest. Your unofficial work bestie is listening. Please leave confidential company secrets out of it."
            href="/bitching-booth" tone="lilac" cta="LET IT OUT →"
          />
          <RoomCard
            number="04" emoji="📄" title="Resign Simulator"
            description="Draft the resignation letter your intrusive thoughts wrote. Pick a tone. Keep the real one professional."
            href="/resign-simulator" tone="yellow" cta="WRITE YOUR EXIT →"
          />
        </section>

        <section className="score-panel" aria-label="Employee survival score">
          <div>
            <small>YOUR CORPORATE SURVIVAL FUND</small>
            <div className="score-value">{points.toLocaleString()} RP</div>
          </div>
          <div className="score-note">
            <div>Rebel acts today: {actionsToday}</div>
            <div>Lifetime acts: {totalActions}</div>
            <div>Desire to attend this meeting: absolutely not</div>
          </div>
        </section>

        <div className="achievement-row" aria-label="Achievements">
          <span className={`achievement ${points >= 50 ? "unlocked" : ""}`}>{points >= 50 ? "★" : "◇"} FIRST PAYCHECK (50 RP)</span>
          <span className={`achievement ${totalActions >= 10 ? "unlocked" : ""}`}>{totalActions >= 10 ? "★" : "◇"} PRODUCTIVITY? NEVER HEARD OF HER (10 ACTS)</span>
          <span className={`achievement ${actionsToday >= 3 ? "unlocked" : ""}`}>{actionsToday >= 3 ? "★" : "◇"} DAILY SURVIVOR (3 ACTS TODAY)</span>
        </div>
        <div className="button-row">
          <button className="pixel-button dark" type="button" onClick={shareSurvival}>SHARE YOUR SURVIVAL REPORT ↗</button>
          {shareMessage && <span className="microcopy" role="status">{shareMessage}</span>}
        </div>

        <aside className="notice-box">
          <div className="notice-icon" aria-hidden="true">⚠️</div>
          <div>
            <strong>A note from absolutely nobody in HR</strong>
            <p>This is satire and a virtual stress-break, not career or legal advice. Keep real workplace rants anonymous, and don&apos;t paste confidential information, passwords or personal data into the booth.</p>
          </div>
        </aside>
      </div>
    </SiteShell>
  );
}
