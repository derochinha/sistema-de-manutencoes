/**
 * Modos de tema do módulo Manutenções, nos mesmos três modos do
 * sistema principal (JP Gestão de Negócios): claro, escuro e
 * sistema (segue o prefers-color-scheme do aparelho) — pedido de
 * Misael em 2026-12-30.
 *
 * Como funciona: `data-theme-mode` no <html> guarda a escolha
 * (claro|escuro|sistema) e `data-theme` o tema resolvido
 * (light|dark), que é o que os tokens de app/globals.css leem.
 * A preferência fica salva em localStorage ("jp-theme"). O host
 * pode definir o modo ao embutir com `?theme=claro|escuro|sistema`
 * na URL ou enviando postMessage { type: "jp-theme", mode } —
 * ver docs/INTEGRACAO-JP.md. O script inline em app/layout.tsx
 * aplica o tema antes da primeira pintura (sem flash); a lógica
 * dele espelha este arquivo.
 */
export type ThemeMode = "claro" | "escuro" | "sistema";

export const THEME_STORAGE_KEY = "jp-theme";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "claro" || value === "escuro" || value === "sistema";
}

export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "escuro") return "dark";
  if (mode === "claro") return "light";
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function currentThemeMode(): ThemeMode {
  if (typeof document !== "undefined") {
    const mode = document.documentElement.dataset.themeMode;
    if (isThemeMode(mode)) return mode;
  }
  return "sistema";
}

/** Aplica o modo no <html> e, salvo pedido contrário, salva a preferência. */
export function applyThemeMode(mode: ThemeMode, persist = true): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.themeMode = mode;
  root.dataset.theme = resolveTheme(mode);
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      /* armazenamento indisponível: tema vale só nesta visita */
    }
  }
}
