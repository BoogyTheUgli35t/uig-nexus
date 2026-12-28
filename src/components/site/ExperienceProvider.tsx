import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { supabase } from "@/integrations/supabase/client";
import { getExperiencePreferences } from "@/lib/product-access.functions";
import { authHeaders } from "@/lib/auth-headers";

type Preferences = { reduced_motion: boolean; sound_enabled: boolean };
const defaults: Preferences = { reduced_motion: false, sound_enabled: false };
const ExperienceContext = createContext({ ...defaults, setPreferences: (_p: Preferences) => {} });
export const useExperience = () => useContext(ExperienceContext);
export function ExperienceProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaults);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data?.session) {
          if (active) setPreferences(defaults);
          return;
        }
        const result = await getExperiencePreferences({ headers: await authHeaders() });
        if (active) setPreferences(result);
      } catch {
        /* retain device accessibility settings */
      }
    }
    load();
    let unsubscribe: (() => void) | undefined;
    try {
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") { setPreferences(defaults); return; }
        if (event === "SIGNED_IN" || event === "USER_UPDATED") queueMicrotask(() => { load(); });
      });
      unsubscribe = () => data?.subscription?.unsubscribe?.();
    } catch {
      /* ignore when backend auth is unavailable */
    }
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset["reducedMotion"] = String(preferences.reduced_motion);
  }, [preferences.reduced_motion]);
  useEffect(() => {
    if (!preferences.sound_enabled) return;
    let audio: AudioContext | null = null;
    function chime(event: MouseEvent) {
      if (!(event.target instanceof Element) || !event.target.closest("button") || !event.isTrusted)
        return;
      audio ??= new AudioContext();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = 660;
      gain.gain.setValueAtTime(0.018, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.07);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.08);
    }
    document.addEventListener("click", chime);
    return () => {
      document.removeEventListener("click", chime);
      audio?.close();
    };
  }, [preferences.sound_enabled]);
  return (
    <ExperienceContext.Provider value={{ ...preferences, setPreferences }}>
      <MotionConfig reducedMotion={preferences.reduced_motion ? "always" : "user"}>
        {children}
      </MotionConfig>
    </ExperienceContext.Provider>
  );
}
