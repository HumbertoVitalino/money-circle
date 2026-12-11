# Desenho de Confiabilidade — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos: NFR9.1–NFR9.6 e NFR12.1 de `construction/u1-walking-skeleton/nfr-requirements/reliability-requirements.md`.
- Desenho funcional: os fluxos F2 e F4 e a regra BR4.6 de `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- Contratos: as reações na mesma transação de `inception/contract-design/contract-summary.md`.
- Stack: `tech-stack-decisions.md`.

| Requisito | Desenho |
|---|---|
| NFR9.1 — nada do que foi digitado se perde | Os formulários guardam o estado no navegador até a resposta de sucesso. Um erro de validação, de rede ou do servidor só mostra a mensagem e mantém os campos. A chave de idempotência do registro continua a mesma até o sucesso, e só uma nova abertura do registro gera outra. |
| NFR9.2 — mensagens claras | Cada falha esperada tem uma mensagem em português ligada ao campo ou ao formulário (`rules.md`). Uma falha inesperada mostra "Algo deu errado. Tente de novo." com o identificador de correlação para suporte. |
| NFR9.3 — ativação inteira ou nada | A entrada chama `activatePerson` dentro de `withPersonTransaction`. Ela começa gravando o perfil com `ON CONFLICT DO NOTHING`, e só quem gravou publica `AccountActivated` (`security-design.md`, seção 3). Os assinantes de `AccountActivated` e de `OrganizerCreated` rodam na mesma transação, e uma exceção em qualquer um desfaz tudo, inclusive o perfil. A próxima entrada repete. |
| NFR9.4 — sem duplicar | A unicidade de `(author_membership_id, idempotency_key)` no banco é a garantia final. O registro usa `INSERT ... ON CONFLICT DO NOTHING RETURNING`, que não aborta a transação. Se nada voltar, lê o lançamento existente na mesma transação e compara tipo, valor, categoria e organizador. Se forem iguais, devolve o existente; se forem diferentes, devolve `CONFLICT`. A data não entra na comparação, para uma nova tentativa depois da meia-noite não dar conflito (achado da revisão do Functional Design). |
| NFR9.5 — banco pausado | O acesso a dados reconhece a falha de conexão e devolve uma falha inesperada com o tipo "banco indisponível". A tela mostra "Não foi possível carregar. Tentar de novo.". O prazo de pausa do plano gratuito fica registrado no B1. |
| NFR9.6 — verificação de saúde | A rota `/api/saude` chama `private.health()` pelo caminho sem pessoa (`security-design.md`, seção 3). A função responde se o banco está no ar, e a rota responde 200 com `{"status":"ok"}` ou 503 com `{"status":"indisponível"}`, sem detalhes. |
| NFR12.1 — backup | Desenho completo em `security-design.md`, seção 7. Pela CLI do Supabase, na sua máquina, com a credencial do dono do banco pelo pooler em modo de sessão. Faz o despejo dos esquemas `app` e `auth`, criptografa e grava num disco seu no Brasil, com 4 cópias. O passo a passo de restauração fica em `docs/operacao/backup.md`. |

## Tempo limite e novas tentativas

| Chamada | Tempo limite | Nova tentativa |
|---|---|---|
| Consulta ao Postgres | 5 s por comando, pelo tempo limite do comando no banco | Nenhuma automática: a pessoa vê o erro e tenta de novo, e a chave evita duplicar |
| Supabase Auth | 5 s | Nenhuma automática nas ações de cadastro e entrada, que respondem com erro claro |
| Execução da função na Vercel | O máximo do plano | — |

**Por que sem retentativa automática:**
- **No servidor:** uma ação que grava dinheiro não deve se repetir sem a pessoa ver.
- **No limitador:** repetir em segundo plano gastaria tentativas do limitador.
- **Como a pessoa repete:** a repetição é sempre pela tela, com a mesma chave.
