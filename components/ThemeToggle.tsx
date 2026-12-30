"use client";

import { useEffect, useState } from "react";
import {
  applyThemeMode,
  currentThemeMode,
  isThemeMode,
  type ThemeMode,
} from "@/lib/theme";

const OPTIONS: { mode: ThemeMode; label: string; icon: string[] }[] = [
  {
    mode: "claro",
    label: "Claro",
    icon: [
      "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
      "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    ],
  },
  {
    mode: "escuro",
    label: "Escuro",
    icon: ["M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z"],
  },
  {
    mode: "sistema",
    label: "Sistema",
    icon: [
      "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
      "M9 21h6M12 17v4",
    ],
  },
];

/**
 * Seletor de tema claro/escuro/sistema, nos mesmos modos do JP
 * Gestão. A escolha fica salva (lib/theme.ts); no modo sistema, a
 * troca do aparelho é acompanhada ao vivo. O host também pode
 * definir o modo por postMessage { type: "jp-theme", mode }.
 */
export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>("sistema");

  useEffect(() => {
    setMode(currentThemeMode());
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (currentThemeMode() === "sistema") applyThemeMode("sistema", false);
    };
    media.addEventListener("change", onSystemChange);
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; mode?: unknown } | null;
      if (data?.type === "jp-theme" && isThemeMode(data.mode)) {
        applyThemeMode(data.mode);
        setMode(data.mode);
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      media.removeEventListener("change", onSystemChange);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  return (
    <div
      className="segmented flex-none"
      role="group"
      aria-label="Tema: claro, escuro ou sistema"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.mode}
          type="button"
          className={mode === option.mode ? "active" : ""}
          aria-pressed={mode === option.mode}
          aria-label={`Tema ${option.label.toLowerCase()}`}
          title={`Tema ${option.label.toLowerCase()}`}
          onClick={() => {
            applyThemeMode(option.mode);
            setMode(option.mode);
          }}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="flex-none"
          >
            {option.icon.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
          <span className="sr-only">{option.label}</span>
        </button>
      ))}
    </div>
  );
}
