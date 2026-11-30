"use client";

import { useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";

const templates: Record<string, string> = {
  "Corporate Fake-Nice": "Dear Management,\n\nAfter careful consideration, I have decided to pursue new opportunities. My final day will be [DATE]. I am grateful for the lessons learned, especially the importance of setting calendar boundaries.\n\nRegards,\n[NAME]",
  "Passive Aggressive": "Dear Management,\n\nPlease accept this letter as my formal resignation, effective [DATE]. I will always remember the meetings that could have been emails and the deadlines that apparently operate outside the laws of time.\n\nBest,\n[NAME]",
  Nuclear: "Dear Management,\n\nI am resigning from my position, effective [DATE]. I am choosing a workplace where the phrase 'quick call' does not trigger a fight-or-flight response. Please send the offboarding details and final pay information.\n\nRegards,\n[NAME]",
  Shakespearean: "To work, or not to work - that is no longer the question.\n\nI hereby depart this kingdom of calendar invites, where every hour hath been booked and every lunch hath been interrupted. My final day shall be [DATE].\n\nFarewell,\n[NAME]",
  "Zero Fucks Given": "Hi,\n\nI'm resigning. My last day will be [DATE]. Thank you for the opportunity. Please send the offboarding details and final pay information.\n\nRegards,\n[NAME]"
};

export default function ResignSimulatorPage() {
  const { recordAction, playSound } = useSurvival();
  const [tone, setTone] = useState("Passive Aggressive");
  const [name, setName] = useState("A Person Reclaiming Their Lunch Break");
  const [lastDay, setLastDay] = useState("[date]");
  const [letter, setLetter] = useState("");
  const [certificate, setCertificate] = useState(false);
  const [message, setMessage] = useState("");

  function generateLetter() {
    setLetter(templates[tone].replaceAll("[DATE]", lastDay.trim() || "[date]").replaceAll("[NAME]", name.trim() || "A Former Employee"));
    setCertificate(false);
    setMessage("");
    recordAction(20);
    playSound("success");
  }

  async function copyLetter() {
    try {
      await navigator.clipboard.writeText(letter);
      setMessage("LETTER COPIED. YOUR DRAFT IS READY FOR ITS GROUP-CHAT DEBUT.");
    } catch {
      setMessage("Clipboard access was blocked. Select the letter and copy it manually.");
    }
  }

  async function shareCertificate() {
    const text = `${name || "A Former Employee"} has officially survived the ${tone} exit simulator. Last day: ${lastDay}. FUCK THIS JOB.`;
    try {
      if (navigator.share) await navigator.share({ title: "Certificate of Corporate Survival", text, url: window.location.origin });
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.origin}`);
        setMessage("EXIT CERTIFICATE COPIED. DEPLOY TO THE GROUP CHAT.");
      }
      setCertificate(true);
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setMessage("Sharing is unavailable in this browser. Your certificate is still ready below.");
      setCertificate(true);
    }
  }

  return (
    <SiteShell active="RESIGN SIM">
      <div className="content">
        <section className="section-heading">
          <div><h2>Resign Simulator.</h2><p>Write the dramatic version. Send the sensible version.</p></div>
          <span className="status-stamp">EXIT STRATEGY TOOL</span>
        </section>
        <div className="game-panel">
          <label htmlFor="tone" style={{display:"block",font:"900 13px Courier New",marginBottom:10}}>CHOOSE YOUR EXIT PERSONALITY</label>
          <select id="tone" className="pixel-select" value={tone} onChange={(event) => {setTone(event.target.value);setLetter("");setCertificate(false);}}>
            {Object.keys(templates).map((option) => <option key={option}>{option}</option>)}
          </select>
          <div className="desk-grid" style={{gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",marginTop:14}}>
            <label className="microcopy">NAME ON THE LETTER
              <input className="pixel-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={70} />
            </label>
            <label className="microcopy">LAST DAY (OR VIBE)
              <input className="pixel-input" value={lastDay} onChange={(event) => setLastDay(event.target.value)} maxLength={50} />
            </label>
          </div>
          <button className="pixel-button" style={{marginTop:15}} onClick={generateLetter}>GENERATE MY EXIT LETTER ↗</button>
          {letter && <div style={{marginTop:20}}>
            <label htmlFor="generated-letter" className="microcopy">EDIT THIS DRAFT BEFORE IT LEAVES YOUR SCREEN.</label>
            <textarea id="generated-letter" className="pixel-textarea" aria-label="Generated resignation letter" value={letter} onChange={(event) => setLetter(event.target.value)} />
            <div className="button-row">
              <button className="pixel-button dark" type="button" onClick={() => void copyLetter()}>▣ COPY LETTER</button>
              <button className="pixel-button green" type="button" onClick={() => void shareCertificate()}>ISSUE & SHARE EXIT CERTIFICATE ↗</button>
            </div>
            {message && <p className="microcopy" role="status">{message}</p>}
          </div>}
          {certificate && <div className="exit-certificate" role="status">
            <span>OFFICIAL-ISH DOCUMENT · NOT ISSUED BY HR</span>
            <h3>Certificate of Corporate Survival</h3>
            <p>This certifies that <b>{name || "A Former Employee"}</b> completed the <b>{tone}</b> exit simulator and reclaimed at least one imaginary lunch break.</p>
            <strong>LAST DAY: {lastDay || "TBD"}</strong>
          </div>}
          <div className="notice-box">
            <div className="notice-icon" aria-hidden="true">🧠</div>
            <div><strong>One tiny grown-up disclaimer</strong><p>This is a comedy generator. Review and edit any letter carefully before sending a real resignation. The joke version is for the group chat, not necessarily your manager.</p></div>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}