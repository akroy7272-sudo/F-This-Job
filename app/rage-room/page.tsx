"use client";

import { useRef, useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";

const objects = [
  ["📊", "Excel spreadsheet"], ["🖨️", "Office printer"], ["💻", "Laptop"],
  ["📽️", "PowerPoint deck"], ["⏰", "Monday alarm"], ["🪑", "Meeting chair"],
  ["📧", "Reply-all email"], ["📅", "Calendar invite"], ["📎", "Urgent attachment"]
];

export default function RageRoomPage() {
  const { recordAction, playSound } = useSurvival();
  const [score, setScore] = useState(0);
  const [smashed, setSmashed] = useState<Set<string>>(new Set());
  const [last, setLast] = useState("");
  const [combo, setCombo] = useState(0);
  const [dragging, setDragging] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const comboRef = useRef(0);
  const lastHitRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const activeDragRef = useRef<{ name: string; x: number; y: number; moved: boolean } | null>(null);
  const skipClickRef = useRef(false);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  function smash(name: string) {
    if (smashed.has(name)) return;
    const now = Date.now();
    const nextCombo = now - lastHitRef.current < 1500 ? comboRef.current + 1 : 1;
    const earned = 15 * Math.min(nextCombo, 5);
    comboRef.current = nextCombo;
    lastHitRef.current = now;
    setCombo(nextCombo);
    setSmashed((current) => new Set(current).add(name));
    setScore((current) => current + earned);
    setLast(name);
    recordAction(earned);
    playSound("hit");
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCombo(0), 1600);
  }

  function resetRoom() {
    setSmashed(new Set());
    setLast("");
    setCombo(0);
    comboRef.current = 0;
  }

  function startPointerDrag(name: string, event: React.PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    activeDragRef.current = { name, x: event.clientX, y: event.clientY, moved: false };
  }

  function movePointerDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const active = activeDragRef.current;
    if (!active) return;
    if (Math.hypot(event.clientX - active.x, event.clientY - active.y) > 10) active.moved = true;
    if (!active.moved) return;
    const bounds = dropZoneRef.current?.getBoundingClientRect();
    setDragOver(Boolean(bounds && event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom));
  }

  function endPointerDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const active = activeDragRef.current;
    activeDragRef.current = null;
    if (!active?.moved) return;
    skipClickRef.current = true;
    window.requestAnimationFrame(() => { skipClickRef.current = false; });
    const bounds = dropZoneRef.current?.getBoundingClientRect();
    const droppedInZone = Boolean(bounds && event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom);
    setDragging("");
    setDragOver(false);
    if (droppedInZone) smash(active.name);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const name = event.dataTransfer.getData("text/plain") || dragging;
    if (name) smash(name);
    setDragging("");
    setDragOver(false);
  }

  return (
    <SiteShell active="RAGE ROOM">
      <div className="content">
        <section className="section-heading">
          <div><h2>Rage Room.</h2><p>All the satisfaction. None of the property damage.</p></div>
          <span className="status-stamp">VIRTUAL DESTRUCTION ONLY</span>
        </section>
        <div className="game-panel">
          <div className="score-panel" style={{marginTop:0,marginBottom:20}}>
            <div><small>DESTRUCTION SCORE</small><div className="score-value">{score}</div></div>
            <div className="score-note">Objects obliterated: {smashed.size}/{objects.length}<br/>Your actual office: untouched.</div>
          </div>
          <div className="game-toolbar">
            <span>CLICK TO SMASH · DRAG INTO THE SHREDDER</span>
            {combo > 1 && <span className="combo-meter" role="status">COMBO ×{Math.min(combo, 5)} · SCORE MULTIPLIED</span>}
          </div>
          <div className="object-grid" aria-label="Virtual office objects">
            {objects.map(([emoji, name]) => (
              <button
                className={`object-button rage-object ${smashed.has(name) ? "smashed" : ""} ${dragging === name ? "dragging" : ""}`}
                key={name}
                draggable={false}
                disabled={smashed.has(name)}
                onClick={() => { if (!skipClickRef.current) smash(name); }}
                onPointerDown={(event) => startPointerDrag(name, event)}
                onPointerMove={movePointerDrag}
                onPointerUp={endPointerDrag}
                onPointerCancel={() => { activeDragRef.current = null; setDragging(""); setDragOver(false); }}
                aria-label={`Smash ${name}`}
              >
                <span aria-hidden="true">{smashed.has(name) ? "💥" : emoji}</span>{name}
                <small style={{display:"block",marginTop:8}}>SMASH +15</small>
              </button>
            ))}
          </div>
          <div
            ref={dropZoneRef}
            className={`smash-zone ${dragOver ? "drag-over" : ""}`}
            onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            aria-label="Drop an office object here to shred it"
          >
            <div><strong>▤ THE VIRTUAL SHREDDER ▤</strong>Drop a draggable object here for the dramatic exit.</div>
          </div>
          {last && <div className="result-box" role="status" aria-live="polite">💥 {last.toUpperCase()} HAS BEEN SENT TO THE PIXEL AFTERLIFE. +{15 * Math.min(combo || 1, 5)} RP.</div>}
          {smashed.size === objects.length && <div className="result-box" role="status"><b>ROOM CLEARED. YOUR PRINTER HAS BEEN REINCARNATED AS A HOUSEPLANT.</b></div>}
          <div className="button-row">
            {smashed.size > 0 && <button className="pixel-button dark" type="button" onClick={resetRoom}>RESET THE ROOM ↻</button>}
            <span className="microcopy">Sound effects are opt-in. Everything destroyed here is fictional and stays on this screen.</span>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}