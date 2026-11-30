"use client";

import { useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";

export default function BitchingBoothPage() {
  const { recordAction, playSound } = useSurvival();
  const [rant, setRant] = useState("");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function vent() {
    setLoading(true); setError(""); setReply("");
    try {
      const response = await fetch("/api/vent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rant })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The booth is having a moment. Try again.");
      setReply(data.reply);
      recordAction(10);
      playSound("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SiteShell active="BITCHING BOOTH">
      <div className="content">
        <section className="section-heading">
          <div><h2>Bitching Booth.</h2><p>Your unofficial work bestie is accepting complaints.</p></div>
          <span className="status-stamp">NO JUDGMENT ZONE</span>
        </section>
        <div className="game-panel">
          <form onSubmit={(event) => { event.preventDefault(); void vent(); }}>
            <label htmlFor="rant" style={{display:"block",font:"900 13px Courier New",marginBottom:10}}>WHAT HAPPENED THIS TIME?</label>
            <textarea id="rant" className="pixel-textarea" aria-describedby="rant-note" maxLength={1800} value={rant} onChange={(event) => setRant(event.target.value)} placeholder="My manager scheduled a meeting to discuss why we have too many meetings..." />
            <p className="microcopy" id="rant-note">{rant.length}/1800 · Don&apos;t include names, confidential company information, passwords or personal data. Your rant is sent for a reply and is not saved by this app.</p>
            <div className="button-row">
              <button className="pixel-button" type="submit" disabled={!rant.trim() || loading}>
                {loading ? "YOUR WORK BESTIE IS TYPING..." : "LET IT THE FUCK OUT →"}
              </button>
              {(rant || reply) && <button className="pixel-button dark" type="button" onClick={() => {setRant("");setReply("");setError("");}}>CLEAR BOOTH</button>}
            </div>
          </form>
          {loading && <p className="result-box" role="status" aria-live="polite">🟡 Work bestie is typing. Corporate jargon is being translated...</p>}
          {error && <p role="alert" className="result-box">{error}</p>}
          {reply && <div className="result-box" role="status" aria-live="polite"><b>YOUR WORK BESTIE SAYS:</b><br/><br/>{reply}<br/><br/><small>+10 RAGE POINTS · YOUR VENT WAS NOT SAVED</small></div>}
        </div>
      </div>
    </SiteShell>
  );
}
