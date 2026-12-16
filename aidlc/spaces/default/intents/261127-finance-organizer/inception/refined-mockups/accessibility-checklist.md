# Checklist de Acessibilidade (WCAG 2.1 AA)

**Entradas:** `inception/requirements-analysis/requirements.md` (NFR8 — WCAG 2.1 AA), `ideation/rough-mockups/rough-mockups-questions.md` Q5, `mockups.md`, `interaction-spec.md` e `design-system-mapping.md` (contrastes do Orçabeto). A conformidade final é verificada na construção (`inception/user-stories/traceability.json`: NFR8 coberto por US3.2, com a verificação completa adiada para NFR Requirements).

Legenda: **Especificado** quer dizer que o desenho já atende; **A verificar** quer dizer que precisa ser testado na construção.

## Perceptível

| Critério | Situação | Como é atendido |
|---|---|---|
| 1.1.1 Conteúdo não textual | Especificado | Ícones de categoria decorativos com `aria-hidden`; o símbolo tem texto alternativo "Orçabeto"; as barras dos gráficos são decorativas e têm texto equivalente |
| 1.3.1 Informação e relações | Especificado | Rótulos ligados aos campos; listas são listas; resumo mensal com tabela equivalente; grupos de rádio com legenda |
| 1.3.2 Sequência com significado | Especificado | Ordem de foco definida por tela (`interaction-spec.md`) |
| 1.4.1 Uso de cor | Especificado | Sinal + ou − nos valores; entradas e saídas com padrões diferentes nos gráficos; erros com ícone e texto |
| 1.4.3 Contraste do texto (4,5:1) | Especificado | Texto 15,7:1; apoio 5,9:1; `primary-foreground` 7,5:1; `gold-ink` 5,1:1, conforme o Orçabeto |
| 1.4.4 Redimensionar texto (200%) | A verificar | Unidades relativas; coluna de 480 px que se ajusta |
| 1.4.10 Refluxo (320 px) | A verificar | Coluna única desde 320 px, sem rolagem horizontal; descrições cortadas com reticências, valores nunca cortados |
| 1.4.11 Contraste de não texto (3:1) | Especificado | Borda de campos `input` 3,5:1; anel de foco `ring` |
| 1.4.12 Espaçamento de texto | A verificar | Nenhum texto em altura fixa |
| 1.4.13 Conteúdo em foco ou hover | Especificado | Sem tooltips obrigatórios; o toast não cobre a ação principal |

## Operável

| Critério | Situação | Como é atendido |
|---|---|---|
| 2.1.1 Teclado | Especificado | Todas as ações por teclado; chips e rádios com setas; Enter e Esc nos diálogos |
| 2.1.2 Sem armadilha de teclado | Especificado | Diálogos prendem o foco e fecham com Esc |
| 2.2.1 Tempo ajustável | Especificado | O "Desfazer" de 5 s não é a única forma de corrigir: a edição (T6) continua disponível depois |
| 2.4.1 Pular blocos | Especificado | Link "Ir para o conteúdo" como primeiro foco |
| 2.4.2 Título da página | Especificado | Título com o organizador e a aba (ex.: "Casa — Resumo") |
| 2.4.3 Ordem do foco | Especificado | Ordem por tela em `interaction-spec.md`; ao fechar um diálogo, o foco volta a quem o abriu |
| 2.4.6 Cabeçalhos e rótulos | Especificado | Um título principal por tela; rótulos descritivos |
| 2.4.7 Foco visível | Especificado | Anel de 2 px em `ring`, nunca removido |
| 2.5.3 Rótulo no nome | Especificado | O nome acessível começa pelo texto visível ("Registrar") |
| 2.5.5 Tamanho do alvo (boa prática) | Especificado | Alvos de pelo menos 44×44 px; botão (+) de 56 px |

## Compreensível

| Critério | Situação | Como é atendido |
|---|---|---|
| 3.1.1 Idioma da página | Especificado | `lang="pt-BR"` |
| 3.2.1 / 3.2.2 Sem mudança inesperada | Especificado | Nada é enviado sem a ação da pessoa; trocar a categoria não registra |
| 3.3.1 Identificação de erro | Especificado | Mensagem em texto abaixo do campo, que diz o que corrigir |
| 3.3.2 Rótulos ou instruções | Especificado | Formatos mostrados antes (ex.: "Dia de fechamento (1 a 31)", "Mínimo de 8 caracteres") |
| 3.3.4 Prevenção de erro (financeiro e dados) | Especificado | Confirmação para excluir; texto digitado "EXCLUIR" para a conta; aviso antes de recalcular cotas passadas |

## Robusto

| Critério | Situação | Como é atendido |
|---|---|---|
| 4.1.2 Nome, função, valor | Especificado | Componentes do shadcn/ui (Radix) com papéis corretos: dialog, alertdialog, listbox, radiogroup, tab |
| 4.1.3 Mensagens de status | Especificado | Toasts e trocas de mês em `aria-live="polite"`; aviso de renda pendente como `status` |

## Testes previstos na construção

- **Varredura automática:** axe ou Lighthouse em todas as telas T1–T13, nos temas claro e escuro.
- **Teclado:** percorrer todos os fluxos sem mouse, em especial registrar, editar recorrente, informar renda e excluir conta.
- **Leitor de tela:** NVDA no Windows e TalkBack no Android nos fluxos F1 a F5.
- **Zoom e cor:** zoom de 200% e 400%; simulação de daltonismo nos gráficos.
- **Movimento:** com `prefers-reduced-motion`, nada se anima.
