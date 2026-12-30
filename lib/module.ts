/**
 * Identidade do módulo "Manutenções" dentro do sistema principal da
 * Jumper Elétrica (JP Gestão de Negócios).
 *
 * O Sistema de Manutenções nasceu standalone, mas deve ser agregado
 * ao JP Gestão como subsistema (decisão de Misael em 2026-12-30, a
 * partir do print do Painel AGM). Este arquivo concentra os nomes
 * que o host usa para montar breadcrumb e navegação, para a troca
 * de identidade ser pontual quando a integração acontecer.
 * Ver docs/INTEGRACAO-JP.md.
 */
export const MODULE = {
  /** Sistema principal (host). */
  hostName: "JP Gestão de Negócios",
  companyName: "Jumper Elétrica",
  /** Grupo da sidebar do host onde o módulo entra. */
  hostGroup: "Gestão & Qualidade",
  /** Nome do módulo/subsistema dentro do host. */
  moduleName: "Manutenções",
  /** Rótulo da tela inicial do módulo (padrão "Painel AGM"). */
  homeLabel: "Painel de Manutenções",
} as const;

export type ModuleView =
  | "painel"
  | "agenda"
  | "unidades"
  | "ncs"
  | "pendencias";

/** Telas do módulo, na ordem dos subitens da navegação do host. */
export const MODULE_SCREENS: { view: ModuleView; label: string }[] = [
  { view: "painel", label: MODULE.homeLabel },
  { view: "agenda", label: "Agenda mensal" },
  { view: "unidades", label: "Unidades e rotas" },
  { view: "ncs", label: "Não conformidades" },
  { view: "pendencias", label: "Pendências" },
];

export function isModuleView(value: string | null): value is ModuleView {
  return MODULE_SCREENS.some((screen) => screen.view === value);
}

/**
 * Modo embutido: quando o módulo roda dentro do JP Gestão (iframe ou
 * rota do host), a sidebar/topbar próprias somem e só o conteúdo do
 * módulo aparece, com navegação interna compacta. Ativação:
 *   - `?embed=1` na URL (persistido na sessão; `?embed=0` desliga);
 *   - automaticamente quando a página está dentro de um iframe.
 * Standalone (uso atual) não muda: sem parâmetro e fora de iframe,
 * o chrome completo continua. A autenticação é a mesma nos dois
 * modos — SSO com o host é decisão em aberto (docs/INTEGRACAO-JP.md).
 */
export function detectEmbedded(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get("embed");
    if (embed === "1" || embed === "true") {
      window.sessionStorage.setItem("jp-embed", "1");
      return true;
    }
    if (embed === "0" || embed === "false") {
      window.sessionStorage.removeItem("jp-embed");
      return false;
    }
    if (window.sessionStorage.getItem("jp-embed") === "1") return true;
    return window.self !== window.top;
  } catch {
    return false;
  }
}
