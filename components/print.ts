/**
 * Dispara a impressão escolhendo QUAL folha sai: o quadro mapa/checklist
 * ("board"), o planejamento mensal ("plan"), o planejamento anual ("annual"), o relatório técnico
 * ("report") ou o guia de proposta corretiva ("proposal"). O modo vai para
 * body[data-print] e o CSS @media print só mostra a folha correspondente,
 * para os dois prints coexistirem sem vazar um no outro.
 */
export function triggerPrint(mode: "board" | "plan" | "annual" | "report" | "proposal") {
  document.body.dataset.print = mode;
  const cleanup = () => {
    delete document.body.dataset.print;
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  // Rede de segurança: alguns navegadores não disparam afterprint.
  window.setTimeout(cleanup, 1000);
}
