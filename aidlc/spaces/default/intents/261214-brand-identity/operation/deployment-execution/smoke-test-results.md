# Testes de fumaça: identidade visual Aconchego em homologação

Ambiente: `https://orcabeto-homologacao.vercel.app`, publicação do commit `51710363` (PR #22).

## No `conferir` do `deliver.yml` (execução 49768291128)

| Teste | Resultado | Detalhe |
| --- | --- | --- |
| Textos legais respondem 200 sem sessão | success | termos e privacidade com a nova página legal (FR13.2) |
| Retorno do Google sem código volta para Entrar | success | login pelo Google sem mudança nesta intenção |
| Google do ambiente responde | success | |
| Ponta a ponta de homologação com a conta fixa | success | `e2e/homologacao/entrega.spec.ts`: "entrar, registrar R$ 50,00 e ver no topo", 1 de 1 em 18,0 s, já pelas telas redesenhadas |
| Lighthouse do painel e da fatura (celular, 4G simulado, mediana de 3) | success | 2 endereços, 6 execuções; assertivas passaram, inclusive LCP até 3.000 ms (NFR1.1, NFR1.40, NFR1.52) |
| Lighthouse de `/` como visitante (celular, 4G simulado, mediana de 3) | success | 3 execuções contra `lighthouserc.landing.json`, desempenho mínimo 0,9 (NFR3); é a primeira vez com as imagens da U4 na apresentação, e passou |

## Conferência feita por mim depois da publicação

| Endereço | Código | Tempo | O que mostra |
| --- | --- | --- | --- |
| `/` | 200 | 0,31 s | a apresentação com a descrição nova "Seu dinheiro em ordem." |
| `/api/saude` | 200 | 0,57 s | servidor e banco no ar |
| `/entrar` | 200 | 0,12 s | tela de entrada |
| `/pagina-inexistente-teste` | 404 | 0,08 s | página de não encontrado (a da gatinha) responde com 404, não 200 |
| `/email/logo.png` | 200 | 0,09 s | logotipo usado pelos emails do Auth |

## Conferência feita por você

| Teste | Resultado |
| --- | --- |
| Emails do Auth (confirmação e troca de senha) com a marca nova, depois do `apply-auth-config.mjs` | funcionando (mensagem 3fb54493) |

## Ainda não feito

A conferência à mão nos dois temas, a troca de tema sem piscar, as animações com e sem movimento reduzido e a rodada com pelo menos 5 pessoas são da lista de `docs/operacao/liberacao.md`, a fazer por você antes da promoção para `main`.
