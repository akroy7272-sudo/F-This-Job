"use client";

import { createContext, useContext, useEffect, useState } from "react";

type CampaignStage = "office" | "decision" | "rage" | "boss" | "ending";
type EndingStatus = "none" | "won" | "lost";
export type CampaignState = {
  currentStage: CampaignStage;
  officeRound: number;
  totalDestructionScore: number;
  combos: number;
  bossHealth: number;
  playerHealth: number;
  unlockedAbilities: string[];
  endingStatus: EndingStatus;
  endingChoice: "fire" | "resign" | null;
  roomSmashed: string[];
  ragePoints: number;
};

type SurvivalState = {
  points: number;
  totalActions: number;
  today: string;
  actionsToday: number;
  sound: boolean;
};

type SurvivalContextValue = SurvivalState & {
  campaign: CampaignState;
  recordAction: (points?: number) => void;
  spendPoints: (points: number) => boolean;
  updateCampaign: (patch: Partial<CampaignState>) => void;
  resetCampaign: (stage?: CampaignStage) => void;
  toggleSound: () => void;
  playSound: (kind?: "hit" | "success") => void;
};

const STORAGE_KEY = "ftj-survival-v1";
const today = () => new Date().toLocaleDateString("en-CA");
const initialCampaign: CampaignState = {
  currentStage: "office", officeRound: 0, totalDestructionScore: 0, combos: 0,
  bossHealth: 100, playerHealth: 100, unlockedAbilities: ["LIGHT", "HEAVY", "DODGE", "BLOCK"],
  endingStatus: "none", endingChoice: null, roomSmashed: [], ragePoints: 0
};
const initialState: SurvivalState = { points: 0, totalActions: 0, today: today(), actionsToday: 0, sound: false };
const SurvivalContext = createContext<SurvivalContextValue | null>(null);

function safeNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}
function readCampaign(value: unknown, points: number): CampaignState {
  if (!value || typeof value !== "object") return { ...initialCampaign, ragePoints: points };
  const saved = value as Partial<CampaignState>;
  const stages: CampaignStage[] = ["office", "decision", "rage", "boss", "ending"];
  return {
    currentStage: stages.includes(saved.currentStage as CampaignStage) ? saved.currentStage as CampaignStage : "office",
    officeRound: Math.min(4, Math.floor(safeNumber(saved.officeRound))),
    totalDestructionScore: safeNumber(saved.totalDestructionScore),
    combos: safeNumber(saved.combos),
    bossHealth: Math.min(100, safeNumber(saved.bossHealth, 100)),
    playerHealth: Math.min(100, safeNumber(saved.playerHealth, 100)),
    unlockedAbilities: Array.isArray(saved.unlockedAbilities) ? saved.unlockedAbilities.filter((item): item is string => typeof item === "string").slice(0, 20) : [...initialCampaign.unlockedAbilities],
    endingStatus: saved.endingStatus === "won" || saved.endingStatus === "lost" ? saved.endingStatus : "none",
    endingChoice: saved.endingChoice === "fire" || saved.endingChoice === "resign" ? saved.endingChoice : null,
    roomSmashed: Array.isArray(saved.roomSmashed) ? saved.roomSmashed.filter((item): item is string => typeof item === "string").slice(0, 100) : [],
    ragePoints: points
  };
}

export function SurvivalProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(initialState);
  const [campaign, setCampaign] = useState(initialCampaign);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SurvivalState> & { campaign?: unknown };
        const currentDay = today();
        const points = safeNumber(parsed.points);
        setState({
          points,
          totalActions: safeNumber(parsed.totalActions),
          today: currentDay,
          actionsToday: parsed.today === currentDay ? safeNumber(parsed.actionsToday) : 0,
          sound: parsed.sound === true
        });
        setCampaign(readCampaign(parsed.campaign, points));
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, campaign: { ...campaign, ragePoints: state.points } }));
  }, [ready, state, campaign]);

  function recordAction(points = 0) {
    const award = Number.isFinite(points) ? Math.max(0, points) : 0;
    setState((current) => ({
      ...current, today: today(), actionsToday: current.today === today() ? current.actionsToday + 1 : 1,
      totalActions: current.totalActions + 1, points: current.points + award
    }));
    if (award > 0) setCampaign((current) => ({ ...current, ragePoints: current.ragePoints + award }));
  }
  function spendPoints(points: number) {
    if (!Number.isFinite(points) || points <= 0) return false;
    let spent = false;
    setState((current) => {
      if (current.points < points) return current;
      spent = true;
      setCampaign((campaignNow) => ({ ...campaignNow, ragePoints: Math.max(0, campaignNow.ragePoints - points) }));
      return { ...current, points: current.points - points };
    });
    return spent;
  }
  function updateCampaign(patch: Partial<CampaignState>) {
    setCampaign((current) => ({ ...current, ...patch }));
  }
  function resetCampaign(stage: CampaignStage = "office") {
    setCampaign({ ...initialCampaign, ragePoints: state.points, currentStage: stage });
  }
  function toggleSound() { setState((current) => ({ ...current, sound: !current.sound })); }
  function playSound(kind: "hit" | "success" = "hit") {
    if (!state.sound || typeof window === "undefined") return;
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;
    const audio = new AudioContextConstructor();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(kind === "success" ? 660 : 130, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(kind === "success" ? 990 : 48, audio.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.13);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.13);
    oscillator.onended = () => void audio.close();
  }

  return <SurvivalContext.Provider value={{ ...state, campaign, recordAction, spendPoints, updateCampaign, resetCampaign, toggleSound, playSound }}>{children}</SurvivalContext.Provider>;
}

export function useSurvival() {
  const context = useContext(SurvivalContext);
  if (!context) throw new Error("useSurvival must be used within SurvivalProvider");
  return context;
}
