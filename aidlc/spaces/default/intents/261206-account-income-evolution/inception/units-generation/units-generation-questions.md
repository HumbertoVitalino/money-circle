# Perguntas — Geração de Unidades

**Entradas:**
- `inception/domain-design/components.md`: 14 componentes, 5 deles novos;
- `inception/domain-design/decisions.md`: ADR-011 a ADR-018;
- `inception/requirements-analysis/requirements.md`: FR1 a FR17 e NFR1 a NFR10;
- `inception/user-stories/stories.md`: US1.1 a US7.2, 25 histórias em 4 fatias;
- `inception/refined-mockups/mockups.md` (R1 a R14) e `interaction-spec.md`;
- as práticas da equipe em `team.md`.

Uma unidade é um pedaço do produto que passa sozinho pelas etapas de Construção (desenho funcional, requisitos não funcionais, código e testes) e termina funcionando junto com o que já existe. Esta etapa decide como recortar a mudança em unidades e o que depende de quê. A ordem de entrega fica para o Planejamento de Entrega.

## Já definido (não perguntado de novo)

- **Fatia fina primeiro.** A primeira unidade é a renda informada no perfil chegando à Divisão de um organizador compartilhado, publicada em homologação:
  - US1.1 e US1.2;
  - a migração de US1.5 (AC1.5.3 e AC1.5.4), que descarta a renda por vínculo e os lançamentos e categorias de entrada numa entrega só.

  Fonte: `team.md`, seções Walking Skeleton e Deployment, exceção declarada.
- **Publicação.** Continua uma única aplicação Next.js na Vercel, com um banco Supabase por ambiente. Toda unidade é módulo do mesmo repositório e entra no mesmo deploy; as unidades são do tipo `service`, porque cada uma leva regras, tabelas e telas.
- **Fatias.** Cada fatia do escopo tem a sua branch curta a partir de `develop`. Nada vai para produção antes do fim da fatia 4 (`team.md`, Way of Working e Deployment).
- **Dependências.** Só as reais de código: uma unidade depende de outra quando o código ou os testes dela precisam do código da outra.

**Proposta de partida** (usada como exemplo na Q1):

| Unidade | O que entrega | Histórias | Fatia |
|---|---|---|---|
| U1 `u1-thin-slice` | Fontes de rendimento no Perfil, Divisão pela renda do perfil, migração que retira a renda por vínculo e as entradas | US1.1, US1.2, migração de US1.5 | 1 |
| U2 `u2-personal-income` | Ajuste do mês, entrada avulsa, congelamento com a renda do perfil, entradas só no Perfil (registro rápido sem entrada) | US1.3, US1.5 | 1 |
| U3 `u3-expense-ownership` | "De quem é", confirmar, recusar e reconfirmar | US2.1, US2.2, US2.3 | 1 |
| U4 `u4-personal-balance` | Boas-vindas e patrimônio, saldo, recálculo, painel, Pendências, topo do organizador | US1.4, US3.1 a US3.5 | 1 |
| U5 `u5-shared-cards` | Componente Cards, compartilhar, compra no cartão, fatura, pagamento e repasse | US4.1 a US4.6 | 2 |
| U6 `u6-savings` | Caixinhas | US5.1 | 3 |
| U7 `u7-benefits` | VR/VA e gasto pago com benefício | US6.1, US6.2 | 4 |

---

## Q1. [Arquitetura] Qual o tamanho das unidades?

A. Sete unidades, como na proposta de partida: a fatia fina e depois uma unidade por grupo de histórias, cada uma com o seu componente (recomendado: cada unidade é demonstrável e mexe em poucos módulos)
B. Quatro unidades, uma por fatia: Núcleo (com a fatia fina dentro), Cartões, Caixinhas e VR/VA
C. Mais fina: separar também o painel (US3.3, US3.4) do saldo (US3.1, US3.2) e a fatura (US4.4 a US4.6) do compartilhamento (US4.1 a US4.3), chegando a nove unidades
X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Onde ficam a privacidade (US7.1) e a exclusão de conta (US7.2), que passam por todos os componentes novos?

A. Em cada unidade: cada uma faz o isolamento por dono, os testes de "outra pessoa não lê", a reação a `AccountDeleted` e o seu lugar na ordem do ADR-018 (recomendado: nada fica sem dono, e cada fatia já sai protegida para homologação)
B. Numa unidade própria no fim, depois de todas as outras, que faz o isolamento, a exclusão e os testes de tudo
C. O isolamento em cada unidade, e a exclusão de conta com o teste de ponta a ponta "nada sobrou" numa unidade própria no fim
X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Em que unidade entram os textos legais novos (US6.3)?

Os textos novos cobrem rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado. O aceite vem antes das boas-vindas (FR3.3), que estão em U4.

A. Em U7, no fim, com uma versão só que cobre tudo; até lá, as fatias 1 a 3 rodam em homologação com o aceite da versão atual (recomendado: os textos são escritos uma vez, e produção só recebe as quatro fatias juntas)
B. Em U4, já na fatia 1, com os textos completos de uma vez, cobrindo também o que só chega nas fatias 2 a 4
C. Em cada unidade que traz dado novo, cada uma publicando uma versão nova dos textos
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Sete unidades, todas `service` (Q1).** Cada unidade leva as regras, as tabelas e as telas do seu grupo de histórias. Todas entram na mesma aplicação, no mesmo deploy.
- **U1 `u1-thin-slice` (fatia fina, fatia 1):**
  - fontes de rendimento no Perfil (US1.1);
  - a Divisão calculada pela renda do perfil (US1.2);
  - a migração que retira a renda por vínculo e os lançamentos e categorias de entrada (US1.5, AC1.5.3 e AC1.5.4);
  - publicação em homologação.
- **Demais unidades:**
  - U2 `u2-personal-income` (fatia 1): ajuste do mês, entrada avulsa, congelamento e entradas só no Perfil (US1.3, US1.5);
  - U3 `u3-expense-ownership` (fatia 1): "de quem é", confirmar, recusar e reconfirmar (US2.1 a US2.3);
  - U4 `u4-personal-balance` (fatia 1): boas-vindas e patrimônio, saldo, recálculo, painel, Pendências e topo do organizador (US1.4, US3.1 a US3.5);
  - U5 `u5-shared-cards` (fatia 2): componente Cards com a mudança dos cartões vindos do Account, compartilhar, compra no cartão, fatura, pagamento e repasse (US4.1 a US4.6);
  - U6 `u6-savings` (fatia 3): caixinhas (US5.1);
  - U7 `u7-benefits` (fatia 4): VR/VA, gasto pago com benefício e os textos legais novos (US6.1 a US6.3).
- **Dependências (só as reais de código):**
  - U2 e U3 dependem de U1;
  - U4 depende de U2 e U3;
  - U5 depende de U3 e U4;
  - U6 depende de U4;
  - U7 depende de U3 e U4;
  - não há ciclos.
  - U2 e U3 podem ser feitas ao mesmo tempo, assim como U5, U6 e U7.
- **Privacidade e exclusão de conta (Q2):** cada unidade faz o isolamento por dono dos seus dados, os testes de "outra pessoa não lê nem muda", a reação a `AccountDeleted` e o seu lugar na ordem do ADR-018. US7.1 e US7.2 aparecem em todas as unidades que guardam dado da pessoa.
- **Textos legais (Q3):** uma versão nova só, em U7, cobrindo tudo. Até lá, as fatias 1 a 3 rodam em homologação com o aceite atual. A produção recebe as quatro fatias juntas.

- Looks correct
- Request changes

[Answer]: Looks correct
