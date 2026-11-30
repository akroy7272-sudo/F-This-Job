"use client";

import Link from "next/link";
import { useState } from "react";
import { useSurvival } from "@/components/SurvivalProvider";

const nav = [
  ["HOME", "/"],
  ["BOSS BATTLE", "/boss-battle"],
  ["RAGE ROOM", "/rage-room"],
  ["BITCHING BOOTH", "/bitching-booth"],
  ["RESIGN SIM", "/resign-simulator"]
];

export function SiteShell({
  children,
  active = "HOME"
}: {
  children: React.ReactNode;
  active?: string;
}) {
  const { points, sound, toggleSound } = useSurvival();
  const [sealClicks, setSealClicks] = useState(0);
  const [secret, setSecret] = useState(false);

  function tapSeal() {
    const nextClick = sealClicks + 1;
    setSealClicks(nextClick);
    if (nextClick >= 5) setSecret(true);
  }

  return (
    <main className="site-shell">
      <div className="top-strip">
        <span><i className="status-light" /> EMPLOYEE SURVIVAL DIVISION / EST. MONDAY</span>
        <span>★ NOT APPROVED BY HR ★</span>
      </div>
      <header className="masthead">
        <Link className="brand-lockup" href="/" aria-label="FUCK THIS JOB home">
          <span className="brand-kicker">THE UNOFFICIAL CORPORATE BREAK ROOM</span>
          <span className="brand-title">FUCK THIS <b>JOB.</b></span>
        </Link>
        <div className="masthead-side">
          <p className="brand-subtitle">Your boss is annoying. Your inbox is on fire. Your sanity is buffering.</p>
          <span className="boot-status"><i className="status-light" /> ALL SYSTEMS UNPRODUCTIVE</span>
        </div>
      </header>
      <nav className="nav-bar" aria-label="Main navigation">
        <div className="nav-links">
          {nav.map(([label, href]) => (
            <Link className={`nav-link ${active === label ? "active" : ""}`} href={href} key={href} aria-current={active === label ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </div>
        <div className="nav-tools">
          <span className="points-counter" aria-label={`${points} rage points`}>✳ {points.toLocaleString()} RP</span>
          <button className="sound-toggle" type="button" onClick={toggleSound} aria-pressed={sound} title="Toggle retro sound effects">
            <span aria-hidden="true">{sound ? "♫" : "♪"}</span> SOUND {sound ? "ON" : "OFF"}
          </button>
        </div>
      </nav>
      <div className="ticker">
        <div className="ticker-track" aria-label="Breaking: employee has opened 47 tabs and completed zero tasks">
          <span>BREAKING: EMPLOYEE HAS OPENED 47 TABS AND COMPLETED ZERO TASKS</span><b>✳</b>
          <span>THIS COULD HAVE BEEN AN EMAIL</span><b>✳</b>
          <span>YOUR BREAK IS NOW A MEETING</span><b>✳</b>
          <span aria-hidden="true">BREAKING: EMPLOYEE HAS OPENED 47 TABS AND COMPLETED ZERO TASKS</span><b aria-hidden="true">✳</b>
        </div>
      </div>
      {children}
      <footer className="site-footer">
        <span>© 2026 FUCK THIS JOB™ · Built out of spite &amp; pixels</span>
        <span>All destruction is virtual. <Link href="/about">Read the tiny print</Link></span>
        <button className="seal-button" type="button" onClick={tapSeal} aria-label="Company seal">☠</button>
        {secret && <span className="easter-egg" role="status">CONGRATULATIONS. YOU FOUND THE HR SERVER PASSWORD: ALSO NO.</span>}
      </footer>
    </main>
  );
}
