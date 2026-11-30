"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  const iosStandalone = "standalone" in navigator && navigator.standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

const subscribeNothing = () => () => {};

export function InstallAppButton({ className = "", label = "Inštalovať aplikáciu" }: { className?: string; label?: string }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const standalone = useSyncExternalStore(subscribeNothing, isStandalone, () => true);
  const ios = useSyncExternalStore(subscribeNothing, isIos, () => false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || standalone) return null;

  const install = async () => {
    if (!promptEvent) {
      setShowHint((value) => !value);
      return;
    }
    setPromptEvent(null);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") setInstalled(true);
    } catch {
      setInstalled(false);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={install}
        className="w-full whitespace-nowrap rounded-lg border border-teal-700 px-2.5 py-2 sm:px-3 text-sm font-medium text-teal-800 hover:bg-teal-50"
      >
        {label}
      </button>
      {showHint && (
        <p className="absolute right-0 top-full z-20 mt-2 w-64 rounded-lg bg-white p-3 text-sm text-slate-600 shadow-lg ring-1 ring-slate-200">
          {ios ? (
            <>
              V Safari ťuknite na ikonu Zdieľať a zvoľte <strong>Pridať na plochu</strong>.
            </>
          ) : (
            <>
              Otvorte menu prehliadača (⋮ alebo ☰) a zvoľte <strong>Pridať na plochu</strong>, prípadne{" "}
              <strong>Pridať stránku do → Domovská obrazovka</strong>.
            </>
          )}
        </p>
      )}
    </div>
  );
}
