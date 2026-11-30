"use client";

import { useState } from "react";
import { SiteShell } from "@/components/SiteShell";
import { useSurvival } from "@/components/SurvivalProvider";

const styles = ["PROFESSIONAL", "PASSIVE AGGRESSIVE", "SAVAGE", "UNHINGED"] as const;
const stylePoints = [10, 20, 30, 40];

const bosses = [
  {
    name: "THE VISIONARY",
    title: "VP OF VAGUE PRIORITIES",
    emoji: "👔",
    messages: [
      { question: "Can you quickly jump on a call?", replies: ["Certainly. Please send an agenda and the expected outcome.", "Sure. Is there an agenda, or are we freestyle wasting time?", "My calendar says no, and for once we agree.", "I can, but only if we replace the call with a tasteful silence."] },
      { question: "Let's circle back on this.", replies: ["Of course. I will add a follow-up with a clear decision owner.", "We have circled this enough to qualify as a screensaver.", "Could we try moving forward instead of orbiting?", "I have become one with the circle. Send snacks."] },
      { question: "We need to think outside the box.", replies: ["Happy to. What constraints should I keep in view?", "Great. Is the box billable by the hour?", "The box has an agenda and a calendar invite.", "I have left the box. It was a meeting room."] }
    ]
  },
  {
    name: "THE CALENDAR TYRANT",
    title: "DIRECTOR OF QUICK SYNCS",
    emoji: "📅",
    messages: [
      { question: "I booked over your lunch. It's only 30 minutes.", replies: ["I am unavailable then. Please send another time.", "No worries, I was just planning to eat food like a mammal.", "Declining. My lunch has seniority over this meeting.", "I will attend as a sandwich. Do not expect answers."] },
      { question: "Can you finish this before EOD?", replies: ["I can confirm a timeline once we agree on the priority.", "Which EOD? Earth's or the next planet's?", "I can do it today or do it well. Choose your adventure.", "Adding it to the list of miracles requested this week."] },
      { question: "Let's make this a recurring weekly sync.", replies: ["Could you share the ongoing decision this meeting needs to support?", "A recurring meeting: because once was not enough.", "I would rather receive a concise written update.", "I am free every week at never o'clock."] }
    ]
  },
  {
    name: "THE CULTURE ENTHUSIAST",
    title: "CHIEF FAMILY OFFICER",
    emoji: "🧑‍💼",
    messages: [
      { question: "We are like one big family here.", replies: ["I value the team. I also value clearly defined working hours.", "Lovely. Do I get paid family leave and a family-sized paycheck?", "That explains the generational trauma.", "I was hoping for colleagues, but okay."] },
      { question: "Could you show more ownership?", replies: ["Sure. Which outcome and decision rights do you mean?", "Happy to own it. Can I also own the budget and the timeline?", "I can own my part. The laws of physics remain independent.", "I have adopted the spreadsheet. It is now my dependent."] },
      { question: "We need everyone to be a team player.", replies: ["I am glad to collaborate. What specific support is needed?", "Absolutely. Is the team player position salaried?", "Team player, yes. Mind reader, no.", "I am passing the ball back with an agenda attached."] }
    ]
  }
];

const reactions = [
  "Your professionalism has been noted. Your soul has left the building.",
  "HR has entered the chat. Your dignity has exited.",
  "Somewhere, a manager just felt a disturbance in the spreadsheet.",
  "The typing bubble appeared. Then vanished. Nature is healing."
];

export default function BossBattlePage() {
  const { recordAction, playSound } = useSurvival();
  const [bossIndex, setBossIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [battlePoints, setBattlePoints] = useState(0);
  const boss = bosses[bossIndex];
  const scenario = boss.messages[round % boss.messages.length];

  function chooseReply(index: number) {
    if (chosen !== null) return;
    setChosen(index);
    setBattlePoints((score) => score + stylePoints[index]);
    recordAction(stylePoints[index]);
    playSound("success");
  }

  function changeBoss(value: string) {
    setBossIndex(Number(value));
    setRound(0);
    setChosen(null);
  }

  function randomMessage() {
    const randomBoss = Math.floor(Math.random() * bosses.length);
    setBossIndex(randomBoss);
    setRound(Math.floor(Math.random() * bosses[randomBoss].messages.length));
    setChosen(null);
  }

  function nextRound() {
    setRound((current) => current + 1);
    setChosen(null);
  }

  return (
    <SiteShell active="BOSS BATTLE">
      <div className="content">
        <section className="section-heading">
          <div><h2>Boss Battle.</h2><p>Three managers. Twelve replies. One very patient HR department.</p></div>
          <span className="status-stamp">ROUND {round + 1} · {boss.name}</span>
        </section>
        <div className="game-panel">
          <div className="boss-toolbar">
            <label htmlFor="boss-select">YOUR OPPONENT
              <select id="boss-select" className="boss-select" value={bossIndex} onChange={(event) => changeBoss(event.target.value)}>
                {bosses.map((item, index) => <option value={index} key={item.name}>{item.name} · {item.title}</option>)}
              </select>
            </label>
            <button type="button" className="pixel-button dark" onClick={randomMessage}>🎲 SURPRISE ME</button>
          </div>
          <div className="boss-bubble">
            <small>{boss.emoji} {boss.title} · ACTIVE NOW</small>
            <p>“{scenario.question}”</p>
          </div>
          <h3 style={{fontFamily:"Courier New",fontSize:12,marginTop:22}}>CHOOSE YOUR RESPONSE STYLE:</h3>
          <div className="choice-list">
            {scenario.replies.map((reply, index) => (
              <button
                className={`choice-button ${chosen === index ? "selected" : ""}`}
                key={`${scenario.question}-${index}`}
                onClick={() => chooseReply(index)}
                disabled={chosen !== null}
                aria-pressed={chosen === index}
              >
                <b className="choice-tag">{styles[index]}</b> {reply}
              </button>
            ))}
          </div>
          {chosen !== null && (
            <div className="result-box" role="status" aria-live="polite">
              <b>SIMULATION SENT · +{stylePoints[chosen]} RAGE POINTS</b><br/>
              <span>“{scenario.replies[chosen]}”</span><br/><br/>
              {reactions[(round + chosen + bossIndex) % reactions.length]}
            </div>
          )}
          <div className="game-toolbar" style={{marginTop:20}}>
            <b>BATTLE SCORE: {battlePoints} RP</b>
            {chosen !== null && <button className="pixel-button" onClick={nextRound}>NEXT CORPORATE NONSENSE →</button>}
          </div>
        </div>
      </div>
    </SiteShell>
  );
}