# Resultados das Conferências Rápidas — Intenção 261206

**Entradas:** a execução 48803824985 do `deliver.yml` (job `conferir`), `cd-config.md`, `deployment-strategy.md` e `construction/build-and-test/test-results.md`.

**Resultado: PASSOU** em homologação, com 9 de 9 conferências. Em produção, ainda não se aplica.

## Conferências automáticas do `deliver.yml` (homologação, commit `4fcbd58`)

| # | Conferência | O que prova | Resultado |
|---|---|---|---|
| 1 | `/api/saude` responde 200 | A aplicação e o banco estão no ar | success |
| 2 | `/api/saude/email` responde 200 | A saída e a credencial SMTP do Brevo funcionam, sem enviar email | success |
| 3 | Textos legais respondem 200 sem sessão | A política 2026-12-v2 e os termos estão publicados | success |
| 4 | Retorno do Google sem código vai para "Entrar" | O caminho de volta do Google não quebra | success |
| 5 | `/api/saude/config` responde `ok` | As variáveis de ambiente obrigatórias estão definidas | success |
| 6 | O Google do ambiente responde | O cliente OAuth de homologação está ligado | success |
| 7 | Ponta a ponta com a conta de teste (`e2e/homologacao/entrega.spec.ts`) | Entrar, o painel e as telas Investimentos e VR/VA abrindo pelos blocos, com o "VR (referência)" | success, 1 passed em 12,6 s |
| 8 | Lighthouse do painel, celular com 4G simulado, mediana de 3 | NFR1.1, NFR1.40 e NFR1.70: LCP até 3.000 ms | **2.406 ms** (2.490, 2.397 e 2.406) |
| 9 | Lighthouse da fatura do "Cartão (referência)" | NFR1.52: LCP até 3.000 ms | **919 ms** (919, 925 e 880) |

O LCP do painel em homologação (2.406 ms) é maior que o do CI (868 ms), por três motivos: o banco fica em outra máquina, a função começa fria e a conta de teste tem 36 meses e três organizadores. Ele continua abaixo do limite de 3.000 ms, com uma folga de 594 ms. Essa folga fica marcada para a Performance Validation.

## Conferências minhas em homologação (2026-12-11, depois da entrega)

| Conferência | Resultado |
|---|---|
| `/api/saude`, 5 chamadas seguidas | `200` nas 5; 1,34 s na primeira (função fria), depois entre 70 e 116 ms |
| `/entrar` sem sessão | `200` |
| `/vr-va` e `/painel` sem sessão | `307` para `/entrar`: as telas novas não abrem sem login |
| Região das funções | Cabeçalho `X-Vercel-Id: gru1::gru1::…` (São Paulo) |
| Cabeçalhos de segurança | `Content-Security-Policy` com `default-src 'self'` e `Strict-Transport-Security` com 2 anos, como antes |

## O que só você pode conferir

A demonstração da fatia 4 em homologação, com duas contas, está na lista de `liberacao.md` ("Intenção 261206, U7: VR/VA"). Ela cobre:
- cadastrar o VR;
- registrar uma recarga de R$ 800,00;
- lançar na Casa um gasto de R$ 90,00 pago com o VR;
- conferir o saldo do mês e o saldo do VR;
- conferir que o outro membro vê só "VR/VA";
- arquivar e restaurar;
- a passagem por "Antes de começar" de uma conta que só tinha a política v1.

Essa demonstração está no PR #15.
