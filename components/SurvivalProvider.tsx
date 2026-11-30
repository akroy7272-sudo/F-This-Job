"use client";

import { createContext, useContext, useEffect, useState } from "react";

type SurvivalState = {
  points: number;
  totalActions: number;
  today: string;
  actionsToday: number;
  sound: boolean;
};

type SurvivalContextValue = SurvivalState & {
  recordAction: (points?: number) => void;
  toggleSound: () => void;
  playSound: (kind?: "hit" | "success") => void;
};

const STORAGE_KEY = "ftj-survival-v1";
const today = () => new Date().toLocaleDateString("en-CA");
const initialState: SurvivalState = {
  points: 0,
  totalActions: 0,
  today: today(),
  actionsToday: 0,
  sound: false
};

const SurvivalContext = createContext<SurvivalContextValue | null>(null);

export function SurvivalProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SurvivalState>;
        const currentDay = today();
        setState({
          points: typeof parsed.points === "number" ? parsed.points : 0,
          totalActions: typeof parsed.totalActions === "number" ? parsed.totalActions : 0,
          today: currentDay,
          actionsToday: parsed.today === currentDay && typeof parsed.actionsToday === "number" ? parsed.actionsToday : 0,
          sound: parsed.sound === true
        });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [ready, state]);

  function recordAction(points = 0) {
    setState((current) => ({
      ...current,
      today: today(),
      actionsToday: current.today === today() ? current.actionsToday + 1 : 1,
      totalActions: current.totalActions + 1,
      points: current.points + points
    }));
  }

  function toggleSound() {
    setState((current) => ({ ...current, sound: !current.sound }));
  }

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
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.13);
    oscillator.onended = () => void audio.close();
  }

  return (
    <SurvivalContext.Provider value={{ ...state, recordAction, toggleSound, playSound }}>
      {children}
    </SurvivalContext.Provider>
  );
}

export function useSurvival() {
  const context = useContext(SurvivalContext);
  if (!context) throw new Error("useSurvival must be used within SurvivalProvider");
  return context;
}