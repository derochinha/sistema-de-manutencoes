/**
 * Identidade do módulo "Manutenções" dentro do sistema principal da
 * Jumper Elétrica (JP Gestão de Negócios).
 *
 * O Sistema de Manutenções nasceu standalone e virou oficialmente
 * o módulo embutido do JP Gestão (decisões de Misael em 2026-12-30,
 * a partir do print do Painel AGM e do teste do modo embed). Este arquivo concentra os nomes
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

/** Telas do módulo, na ordem dos subitens da navegação do host.
 * `label` é o nome completo (sidebar do host, breadcrumb, título);
 * `shortLabel` é o rótulo curto da barra superior do módulo
 * embutido, para as abas caberem inteiras ao lado da busca, do
 * sino e do usuário sem rolagem horizontal nem corte de texto
 * (correção pedida por Misael em 2026-12-30). */
export const MODULE_SCREENS: {
  view: ModuleView;
  label: string;
  shortLabel: string;
}[] = [
  { view: "painel", label: MODULE.homeLabel, shortLabel: "Painel" },
  { view: "agenda", label: "Agenda mensal", shortLabel: "Agenda" },
  { view: "unidades", label: "Unidades e rotas", shortLabel: "Unidades" },
  { view: "ncs", label: "Não conformidades", shortLabel: "NCs" },
  { view: "pendencias", label: "Pendências", shortLabel: "Pendências" },
];

export function isModuleView(value: string | null): value is ModuleView {
  return MODULE_SCREENS.some((screen) => screen.view === value);
}

/**
 * Modo embutido OFICIAL (decisão de Misael em 2026-12-30, depois de
 * testar o `?embed=1`): o sistema funciona por padrão sem sidebar/
 * topbar próprias — só o conteúdo do módulo com navegação interna
 * (abas no desktop, barra inferior no celular), como subsistema do
 * JP Gestão. `?embed=0` volta temporariamente ao standalone com o
 * chrome completo (persistido na sessão; `?embed=1` desfaz). A
 * autenticação é a mesma nos dois modos — SSO com o host é decisão
 * em aberto (docs/INTEGRACAO-JP.md).
 */
export function detectEmbedded(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get("embed");
    if (embed === "1" || embed === "true") {
      window.sessionStorage.removeItem("jp-embed");
      return true;
    }
    if (embed === "0" || embed === "false") {
      window.sessionStorage.setItem("jp-embed", "0");
      return false;
    }
    return window.sessionStorage.getItem("jp-embed") !== "0";
  } catch {
    return true;
  }
}
