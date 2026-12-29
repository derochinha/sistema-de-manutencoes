# NORMAS — catálogo de referência (CBMMG/MG)

Base enviada pelo Misael em **2026-12-29** (ITs do CBMMG/MG + Lei
Estadual 14.130/2001), integrada à base interna do sistema (sem tela própria, por decisão do Misael em 2026-12-29)
(`lib/normas.ts` + `components/Normas.tsx`) e às sugestões do campo
"normas" das NCs e do relatório (`components/NormasField.tsx`).

**Fonte oficial:** https://www.bombeiros.mg.gov.br/normastecnicas

Este documento e o sistema guardam **só metadados** (número, assunto,
edição, portaria, situação). Nenhum texto ou valor normativo: as ITs
são públicas na fonte oficial; NBR/NFPA são pagas (licença individual)
e entram só como referência bibliográfica.

## Regras (valem para sistema, laudo, POP e proposta)

1. **Atuação em MG**: valem as Instruções Técnicas do CBMMG. ITs de
   outros estados têm a mesma numeração para assuntos diferentes —
   não misturar.
2. **ITs 19, 20, 22 e 36 estão revogadas** — nunca usar como regra
   vigente. Para 19, 20 e 22, a página do CBMMG manda adotar a
   **NBR 17505**.
3. Toda regra normativa guarda **IT, item, edição e portaria** — as
   ITs mudam.
4. **Nunca preencher valores de NBR/NFPA de memória** nem de fonte
   não oficial; textos pagos só como referência.
5. O **responsável técnico (RT) confirma a aplicabilidade** antes de
   uma regra ir para laudo, POP ou proposta.

## ITs relevantes no dia a dia

| IT | Assunto | Edição | Portaria | Situação |
|---|---|---|---|---|
| 01 | Procedimentos administrativos | 10ª ed. | Portaria 84/2026, Emenda 04 | vigente |
| 03 | Composição do PSCIP | 2ª ed. | Portarias 83 e 84/2026, Emendas 03 e 05 | vigente |
| 08 | Saídas de emergência | 2ª ed. | Portaria 70 | vigente |
| 13 | Iluminação de emergência | 1ª ed. | Portaria 5 (2005) | vigente-com-ressalva |
| 14 | Detecção e alarme | 2ª ed. | Portaria 61, Errata 22 | vigente |
| 15 | Sinalização de emergência | 1ª ed. | Portaria 61, Errata 33 | vigente |
| 16 | Extintores | 3ª ed. | Portaria 69, Emenda 11 | vigente |
| 17 | Hidrantes e mangotinhos | 1ª ed. | Portaria 70, Emenda 21 | vigente |
| 18 | Chuveiros automáticos | 1ª ed. | Portaria 61, Errata 24 | vigente |
| 21 | Sistema fixo de gases | 1ª ed. | Portaria 61, Errata 35 | vigente |
| 30 | Instalações e equipamentos elétricos | 3ª ed. | Portaria 84/2026 | vigente |
| 34 | Cadastramento de empresas | 3ª ed. | Portaria 69, Emenda 15 | vigente |
| 40 | Adequação de edificações | 2ª ed. | Portaria 69, Emenda 17 | vigente |
| 45 | Fiscalização | 1ª ed. | Portaria 78/2025 | vigente |

O catálogo interno completo (ITs 01–45) vive em `lib/normas.ts` e alimenta as sugestões de NC/relatório; não há tela de normas na interface.
com busca e filtros relevantes/todas/revogadas.

## Revogadas — nunca como regra vigente

| IT | Assunto | Edição | Portaria | Situação |
|---|---|---|---|---|
| 19 | — | — | — | revogada |
| 20 | — | — | — | revogada |
| 22 | — | — | — | revogada |
| 36 | — | — | — | revogada |

19, 20 e 22: adotar a NBR 17505 (orientação da página do CBMMG).
36: revogada, sem substituta indicada nesta base.

## Lei e decreto

- **Lei Estadual 14.130/2001** — arquivo local com atualizações até
  29/07/2016; baixar o texto atualizado é pendência (ver verificação
  abaixo).
- **Decreto 47.998/2020** — regulamenta a Lei 14.130/2001; PDF baixado
  da fonte oficial em 29/12/2026. Alterado também pelo
  **Decreto 49.302/2026** (art. 19, §3º) — conferir se o PDF baixado
  já incorpora a alteração.

## NBR/NFPA por tema — só referência bibliográfica

Edições conforme o levantamento de 17/12/2026, a confirmar pelo RT.

| Tema | Normas (edição) |
|---|---|
| Detecção e alarme | NBR 17240 (2010, em revisão), NBR ISO 7240-2 (2021), 7240-3 (2022), 7240-11 (2012), NFPA 72 |
| Elétrica | NBR 5410 (2004), NFPA 70 |
| Hidrantes, mangueiras e bombas | NBR 13714 (2000 no catálogo; POPs citam 2018 — divergência a confirmar), 12779 (2009), 11861 (1998), 14349; NFPA 14 e 20 |
| Chuveiros automáticos | NBR 10897 (2020), NFPA 13 |
| Supressão por gás | NFPA 2001, NFPA 12, NBR 12232, UL 2166 |
| Portas corta-fogo e barras | NBR 11742 (2026), 11785 (2018), 15281 (2021), 6479 (2024) |
| Extintores | NBR 12693 (2021), 12962 (2016) |
| Iluminação e sinalização | NBR 10898 (2023), NBR 16820 (2022) |
| Escada pressurizada | NBR 14880 (2014) |
| Estruturas | NBR 14432, 14323 (2013), 15200 (2024) |
| Brigada | NBR 14276 (2020) |
| Guarda-corpo e acessibilidade | NBR 14718, NBR 9050 |

NRs citadas nos documentos da empresa: 01, 05, 06, 07, 10, 12, 18, 23,
33 e 35 (públicas, site do Ministério do Trabalho e Emprego; não
incluídas na biblioteca).

## Divergências e atenções a confirmar (RT)

- **IT 13** (iluminação de emergência): o arquivo oficial ainda é o
  de 2005 (1ª ed., Portaria 5); a **Portaria 71/2023** adota a
  **NBR 10898 2ª ed. (2013)** em complemento, enquanto o levantamento
  cita NBR 10898 (2023) — RT confirmar a edição aplicável.
- **NBR 13714**: edição divergente — POPs citam 2018, o catálogo
  consultado mostra 2000; a verificação online **não resolveu**
  (fontes secundárias indicam 2000 confirmada em 2024 e em vigor,
  outras citam 2021 ou cancelamento; não confirmado em catálogo
  oficial ABNT). Não citar edição em laudo/proposta sem o RT
  confirmar. Por isso as sugestões do sistema e o texto padrão do
  relatório de bombas citam a NBR 13714 sem edição, com ressalva.
- **Lei 14.130/2001**: arquivo local até 2016 — baixar texto
  atualizado da ALMG (pendente).
- **Decreto 47.998/2020 × Decreto 49.302/2026**: conferir se o PDF
  da biblioteca incorpora a alteração de 2026.
- **NBR 16820 e NBR 13434**: edição vigente não confirmada na
  verificação de 29/12/2026.

## Verificação online de atualidade (29/12/2026)

Fontes consultadas: página oficial do CBMMG
(bombeiros.mg.gov.br/normastecnicas, conteúdo de 28/12/2026), ALMG
(Decreto 47.998/2020) e metadados públicos de catálogo ABNT via
fontes secundárias recentes — sem texto nem valores normativos.

- ITs relevantes sem edição/portaria mais nova que a do pacote; página confirma Portarias 83/2026, 84/2026, 80/2026, 78/2025 e 79/2025.
- ITs 19/20/22/36 não constam como vigentes; manter revogadas (19/20/22: NBR 17505).
- IT 13: Portaria 71/2023 adota NBR 10898 2ª ed. (2013) em complemento; levantamento cita 10898 (2023) — RT confirmar edição aplicável.
- Decreto 47.998/2020 alterado também pelo Decreto 49.302/2026 (art. 19 §3º); conferir se o PDF do CBMMG incorpora.
- Lei 14.130/2001: sem alteração recente confirmada; PL 1.052/2023 em tramitação (notícia ALMG 2025); arquivo local até 2016, baixar texto atualizado pendente.
- NBR 17240:2010 vigente, em revisão, sem edição nova.
- NBR 13714: divergência não resolvida (2000 confirmada 2024 × citações 2018/2021/cancelamento) — não confirmado em catálogo oficial; RT confirmar.
- NBR 5410:2004 corrigida 2008 vigente, em revisão.
- NBR 10897:2020 e 12693:2021 sem edição mais nova localizada; NBR 16820 e 13434 não confirmadas.

Detalhe completo na seção "Verificação online de atualidade
(29/12/2026)" do `catalogo.md` da biblioteca local e no campo
`verificacao_online` do `catalogo.json`.

## Rito de atualização

Conferir a página do CBMMG **trimestralmente e antes de
laudo/proposta grande**. Ao mudar edição/portaria: baixar o PDF novo
para `vigentes/` da biblioteca, atualizar `catalogo.json`/`catalogo.md`,
`lib/normas.ts`, este `docs/NORMAS.md` e o carimbo de versão
(COMECE-AQUI/HANDOFF/CHANGELOG). NBR/NFPA: conferir só metadados no
catálogo ABNT/NFPA, na mesma cadência, sem copiar texto/valores.

## Citações encontradas nos POPs e no relatório modelo

Varredura de 29/12/2026 nos POPs ENG 01–06 e no relatório modelo de
casa de bombas. **Nenhuma IT revogada (19/20/22/36) é citada** — ok.

| Documento | Normas citadas |
|---|---|
| ENG 01 Alarme genérico | NBR 17240:2010, NBR ISO 7240-2:2012, NFPA 72, ISO 7240 (série), IT 14 CBMMG 2ª ed., NBR 5410, ISO 9001:2015, manual do fabricante |
| ENG 02 Notifier NFS-320/NFS2-640 (REV00/01) | NBR 17240:2010, NFPA 72, ISO 7240, IT 14 2ª ed., NBR 5410, NR 10, ISO 9001:2015, manuais Notifier (instalação 52741PO:P2, programação, fiação SLC, compatibilidade doc. 15378); corpo cita UL 464 e UL 1971 |
| ENG 03 Hidrantes/mangotinhos/SPK | NBR 13714:2018, NFPA 13, NFPA 14, IT 17 CBMMG, NBR 5410, ISO 9001:2015 |
| ENG 04 Intelbras CIE 1125/1250/2500 | NBR 17240:2010, NBR ISO 7240-2:2012, NFPA 72, ISO 7240, IT 14 2ª ed., NBR 5410, ISO 9001:2015, manual Intelbras |
| ENG 05 Hochiki FireNET Plus | NBR 17240:2010, NFPA 72 (cita cap. 7 da edição 1999), NFPA 13, ISO 7240, IT 14 2ª ed., NBR 5410, NR 10, ISO 9001:2015, manual FireNET Plus (PN 1700-09948); corpo cita UL 864 |
| ENG 06 Casa de bombas | NBR 13714:2018, NBR 5410, NBR 10897, NFPA 13, NFPA 14, NFPA 20, IT 17 CBMMG, ISO 9001:2015 |
| Relatório modelo (bombas) | NBR 5410, NBR 13714, IT 17 CBMMG; nas NCs: NBR 13434 (sinalização), NBR 10897 (conclusão) |

### O que faltava na base (adicionado como referência, só metadados)

- **ISO 9001:2015** — citada em todos os POPs (gestão da qualidade);
  não estava na base enviada.
- **NBR ISO 7240-2:2012** citada nos ENG 01/04; o levantamento traz
  7240-2 (2021) — **divergência de edição a confirmar** (POP pode
  estar desatualizado).
- **UL 464 e UL 1971** (ENG 02, sinalização sonora/visual) e
  **UL 864** (ENG 05, unidade de controle) — normas de produto
  citadas no corpo dos POPs; só referência.
- **NBR 13434** (sinalização de emergência) — citada no relatório
  modelo; o levantamento traz NBR 16820 (2022) para sinalização.
  Confirmar relação/edição vigente com o RT.
- **Manuais de fabricante** como referência técnica do serviço:
  Notifier, Intelbras CIE, Hochiki FireNET Plus — registrar modelo,
  documento e versão junto do cadastro da central.
- **NR 10** já constava na lista de NRs do levantamento; confirmada
  nos ENG 02/05.

### Divergências dos POPs (além das já listadas acima)

- **NFPA 72**: ENG 05 cita o cap. 7 da edição **1999** — edição
  antiga; confirmar a referência atual.
- **Normas citadas sem edição nos POPs**: NBR 5410, NFPA 13/14/20/72,
  série ISO 7240 — registrar a edição ao usar em documento.

## Mapa serviço → normas

Base das sugestões do campo "normas" das NCs e do relatório (por
sistema: alarme × bombas; gás marcado como sugerido). Itens marcados
como sugeridos são **inferência de escopo** a partir do catálogo
verificado; a aplicabilidade é confirmação do responsável técnico.

| Serviço | Normas de referência |
|---|---|
| Central de alarme genérica (ENG 01) | IT 14, NBR 17240:2010, NBR ISO 7240-2, NFPA 72, NBR 5410 |
| Notifier (ENG 02) | IT 14, NBR 17240:2010, NFPA 72, NBR 5410, NR 10, UL 464/1971, manuais Notifier |
| Intelbras (ENG 04) | IT 14, NBR 17240:2010, NBR ISO 7240-2, NFPA 72, NBR 5410, manual CIE |
| Hochiki (ENG 05) | IT 14, NBR 17240:2010, NFPA 72, NBR 5410, NR 10, UL 864, manual FireNET Plus |
| Hidrantes/mangotinhos (ENG 03) | IT 17, NBR 13714 (edição a confirmar), NFPA 13/14, NBR 5410 |
| Casa de bombas (ENG 06) | IT 17, NBR 13714 (edição a confirmar), NBR 10897, NBR 5410, NFPA 13/14/20 |
| Supressão por gás (sala de T.I./data center) | IT 21, NFPA 2001, NFPA 12, NBR 12232, UL 2166 — sugerida pelo catálogo, confirmar com RT |
| Sinalização / iluminação / extintores | IT 15 + NBR 13434/16820 (confirmar), IT 13 + NBR 10898 (edição a confirmar), IT 16 + NBR 12693/12962 |
| Saídas / adequação / fiscalização / cadastramento | IT 08, IT 40, IT 45, IT 34, Lei 14.130/2001, Decreto 47.998/2020 |
| Elétrica | IT 30, NBR 5410, NR 10 |

## Biblioteca local e envio para a empresa

A biblioteca de PDFs fica **fora dos repositórios e do zip** (tamanho),
numa pasta local `normas-jumper/` (não versionada):

```text
normas-jumper/
  LEIA-PRIMEIRO.md      regras + inventário da base enviada
  catalogo.json         metadados estruturados (fonte do lib/normas.ts)
  catalogo.md           mesmo catálogo em Markdown + verificação online
  vigentes/             ITs 01/03/06/23/30 novas + Decreto 47.998/2020,
                        baixados da fonte oficial em 29/12/2026
  enviadas/             demais ITs e a Lei 14.130/2001 como enviadas
  substituidas-nao-usar/ versões antigas das ITs 01/03/06/23/30 — não usar
```

**PDFs não vão para os repositórios (privado nem público) nem para o
zip de handoff** — por tamanho; as ITs são públicas e podem ser
baixadas de novo da fonte oficial. Ao enviar o pacote para a empresa,
anexar **junto do zip**: (1) a pasta `normas-jumper/` (ou ao menos
`LEIA-PRIMEIRO.md`, `catalogo.json` e `catalogo.md`, com os PDFs se o
canal aceitar o tamanho) e (2) o **Exportar dados (JSON)** baixado
como administrador no sistema (o zip sozinho não leva o banco). Sem a
pasta, o outro lado baixa as ITs vigentes da fonte oficial acima —
o catálogo do sistema já diz edição e portaria de cada uma.
