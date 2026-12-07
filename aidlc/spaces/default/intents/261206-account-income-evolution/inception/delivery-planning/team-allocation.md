# Alocação — Quem constrói cada Bolt

**Entradas:**
- `bolt-plan.md` e `inception/units-generation/unit-of-work.md` (unit-of-work);
- `inception/practices-discovery/team-practices.md` (team-practices), com o projeto solo e o merge sempre feito por você.

A Formação de Time não rodou nesta intenção, e o projeto é solo.

Um **Bolt** é uma passada de construção sobre uma unidade de trabalho que termina em algo funcionando. Uma **mob** é o grupo que constrói um Bolt junto. Aqui ela é sempre a mesma: você e os agentes do AI-DLC.

## A mob

| Papel | Quem | O que faz em cada Bolt |
|---|---|---|
| Dono do produto e aprovador | Você | Responde às perguntas, aprova cada etapa e a conferência da unidade, faz os merges e confere em homologação |
| Desenho | Agente arquiteto | Lidera o desenho funcional, os requisitos não funcionais e o desenho deles |
| Código | Agente desenvolvedor | Escreve o código e os testes de cada camada, na ordem da unidade |
| Testes | Agente de qualidade | Lidera a etapa de construção e testes |
| Revisão | Agentes revisores | Revisam cada etapa antes da sua aprovação |

Não há outra pessoa revisando o código (`team.md`). A proteção das branches e o CI fazem o papel de revisão automatizada.

## Por Bolt

| Bolt | Unidade | Mob | O que é só seu |
|---|---|---|---|
| B1 | U1 | Você e os agentes | Merge do PR 1; conferência em homologação com duas contas; aprovação da fatia fina |
| B2 | U2 | Você e os agentes | Conferência da unidade |
| B3 | U3 | Você e os agentes | Conferência da unidade |
| B4 | U4 | Você e os agentes | Merge do PR 2; conferência da fatia 1 em homologação |
| B5 | U5 | Você e os agentes | Merge do PR 3; conferência do cartão compartilhado com duas contas |
| B6 | U6 | Você e os agentes | Merge do PR 4; preparativos de produção (`external-dependency-map.md`) |
| B7 | U7 | Você e os agentes | Merge do PR 5; aceite dos textos novos com a conta de teste; revisão jurídica e tela de consentimento do Google |
| Produção | — | Você | Lista de `docs/operacao/liberacao.md`, backup e merge de `develop` em `main` |

## Capacidade

- Os Bolts andam um de cada vez. Não há duas mobs, então não há um quadro de várias equipes.
- Os passos manuais nos painéis da Vercel, do Supabase, do Google e do GitHub são só seus. Os agentes não têm acesso a eles.
- Esses passos ficam listados no plano de código de cada unidade que precisar deles.
