# Conferência de Fronteira — Concepção → Construção

**Resultado: PASS.** Não há `GAP`, `ORPHAN`, alvo inválido nem ID de origem faltando nos arquivos de rastreabilidade da Concepção.

**Arquivos lidos:**
- `inception/user-stories/traceability.json`
- `inception/domain-design/traceability.json`
- `inception/units-generation/traceability.json`

O Contract Design não produz arquivo de rastreabilidade.

## Cobertura por etapa

| Etapa | IDs de origem | OK | Deferred | N/A | GAP | ORPHAN | Linhas sem origem (reverse) |
|---|---|---|---|---|---|---|---|
| User Stories (requisitos → histórias) | 73 (FR e NFR) | 70 | 3 | 0 | 0 | 0 | 0 |
| Domain Design (histórias → componentes) | 40 (US1.1–US6.3) | 40 | 0 | 0 | 0 | 0 | 0 |
| Units Generation (histórias → unidades) | 40 (US1.1–US6.3) | 40 | 0 | 0 | 0 | 0 | 0 |

## Itens adiados

| ID | Status | Destino | Observação |
|---|---|---|---|
| NFR10 (escala sem reescrita) | Deferred | NFR Requirements | Prática de construção e operação, sem ação de usuário (`stories.md`, "Fora das histórias") |
| NFR11 (qualidade e CI) | Deferred | NFR Requirements | Já aplicado em cada Bolt pelo `npm run verify` e pelo CI (`bolt-plan.md`) |
| NFR12 (backup e restauração) | Deferred | NFR Requirements | Tratado na Operação |

## Consistência entre etapas

- **Mesmas histórias:** o Domain Design e o Units Generation rastreiam o mesmo conjunto de 40 histórias, e nenhuma ficou de fora numa etapa e presente na outra.
- **Mapa de histórias:** cada história do Units Generation aponta para uma unidade que aparece na sua linha de `unit-of-work-story-map.md`.
- **Plano de Bolts:** cada unidade do grafo de `unit-of-work-dependency.md` tem exatamente um Bolt em `inception/delivery-planning/bolt-plan.md`, e a ordem dos Bolts respeita as dependências.

## Pontos aceitos como risco nas revisões

As revisões da Concepção deixaram pontos abertos que você aceitou como risco ao aprovar. Eles não são falhas de rastreabilidade e ficaram com uma unidade dona nas notas de implementação ou nas perguntas em aberto:

| Origem | Pontos | Dono |
|---|---|---|
| Domain Design | R-01 (garantir o mês), R-05 (cartão apagado) | U4 |
| Domain Design | R-03 (divisão de meses passados) | U6 |
| Domain Design | R-06 (provedor de email e fonte do nome) | U3, U7 |
| Contract Design | Transação com a sessão da pessoa | U1, no NFR Design |

- [ ] Aprovação humana da fronteira (registrada na aprovação do Delivery Planning)
