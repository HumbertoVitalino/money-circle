# Rastreabilidade entre Unidades — Orçabeto (U1 a U7)

**Entradas:**
- O resultado de `aidlc engine sensor-traceability --stage build-and-test`.
- O `traceability.json` da Code Generation das sete unidades.

## Veredito

**PASS.** Na segunda execução, todo requisito funcional (FR1.1 a FR10.3), todo grupo de requisitos não funcionais (NFR1 a NFR14) e todo critério de aceite (AC1.1.1 a AC6.3.1) aparece coberto por pelo menos uma unidade.

## Primeira execução: FAIL

A primeira execução acusou dois grupos sem cobertura, ambos por registro incompleto e não por falta de código ou de teste.

| Grupo | O que faltava | Correção nesta etapa |
|---|---|---|
| NFR1 | NFR1.25 e NFR1.26 constavam como GAP no `traceability.json` da U7: as medições de tempo não tinham teste. | Os testes foram escritos nesta etapa: a parte de integração de NFR1.25 em `tests/integration/u7/server.test.ts` e NFR1.26 em `tests/integration/u7/deletion.test.ts`. Os dois passaram em 3 rodadas seguidas, e as duas entradas passaram a OK. |
| NFR11 | Nenhuma unidade listava NFR11.1 a NFR11.4, embora a U1 tenha construído o piso de cobertura em `vitest.config.ts`, o `scripts/verify.mjs` e o `.github/workflows/ci.yml`. | As quatro entradas foram acrescentadas ao `traceability.json` da U1, apontando para esses arquivos. |

## Identificadores marcados como não aplicáveis

| Identificador | Unidade | Motivo registrado |
|---|---|---|
| NFR4.1 | U2 | Nenhum segredo novo; vale o que a U1 entrega. |
| NFR6.1, NFR6.2 | U2 | Sem mudança de banco nem de região; vale a U1. |
| NFR12.1 | U2, U3, U4 | As tabelas novas entram no backup da U1, que cobre o banco inteiro. |
| AC2.1.4 | U1 | Pede um teste de uso com pelo menos 5 pessoas, fora do código. O caminho mínimo de toques é verificado por `e2e/u1/minimal-path.spec.ts`. |

## Identificadores repassados ou ainda abertos

| Identificador | Situação | Com quem fica |
|---|---|---|
| BR21.21 | Não construída: atualizar o email do perfil ao entrar exigiria uma função nova no modelo de dados. Continua GAP no `traceability.json` da U7. Você aceitou o risco no gate da Code Generation. | Uma unidade futura, se você decidir construí-la |
| NFR11.4 | A U1 escreveu o `ci.yml`, mas ele nunca rodou no GitHub. | CI Pipeline, later in this plan, sets up CI to run these tests before merge |
| Metas medidas só em homologação | NFR1.1, NFR1.3, NFR1.7, NFR1.10, NFR1.12, a parte de homologação de NFR1.24 e NFR1.25, NFR6.1, NFR6.2, NFR6.4, NFR7.5, NFR9.5, NFR13.4 a NFR13.6, NFR13.16 e NFR14.16. A homologação ainda não existe. | CI Pipeline (etapa 7 do `deliver.yml`) e você, no B1 |
| NFR12.1, NFR12.2 | O `scripts/backup.sh` não roda contra um banco real nesta etapa. | Operação (você, antes da abertura a pessoas de fora) |
| NFR7.19 | Os textos legais v1 são rascunhos, à espera da sua revisão como dono do produto. | Você, antes da liberação para produção (`docs/operacao/liberacao.md`) |

O veredito de cada meta mensurável está na `## Target Verification Matrix` de `build-and-test-summary.md`.
