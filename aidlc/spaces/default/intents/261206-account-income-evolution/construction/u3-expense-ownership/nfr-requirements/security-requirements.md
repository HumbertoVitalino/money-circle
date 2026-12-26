# Requisitos de segurança — U3 ("de quem é" e confirmação)

**Entradas:**
- o desenho funcional de U3: `rules.md` (BR2.3, BR2.6, BR3.6, BR6.1, BR7.4, BR7.5, BR8.1 e BR8.3) e `functional-spec.md` (F2, F3 e F5);
- NFR2, NFR5 e NFR7 de `requirements`;
- ADR-014 e os contratos 2, 12 e 16 de `contract-summary`;
- os requisitos de segurança de U1 e U2, que continuam valendo.

U3 não cria tabela. Ele muda três tabelas que já têm RLS forçada por membro ativo do organizador e acrescenta caminhos restritos que escrevem a situação da confirmação. As metas abaixo garantem que só a pessoa nomeada responda e que ninguém mude a situação por fora desses caminhos.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR2.14 | Só a pessoa nomeada, ativa, responde a confirmação. | Teste de integração: chamar `app.answer_expense_confirmation` como quem lançou, como outro membro ativo, como ex-membro nomeado, como não membro e sem sessão recebe 42501, e nada muda. Como a pessoa nomeada, num gasto que não espera, recebe 40001. Uma resposta inválida recebe 22023. | AC2.2.3, BR2.3, ADR-014 |
| NFR2.15 | Ninguém muda a situação da confirmação por UPDATE direto. | Teste de integração: UPDATE de `confirmation_status` ou `confirmation_answered_at` como `authenticated`, nas três tabelas, falha por privilégio (42501). O catálogo confere que `authenticated` não tem UPDATE nessas duas colunas. | BR2.6, ADR-014 |
| NFR2.16 | Uma gravação comum não consegue escolher a situação que quer. | Teste de integração: INSERT ou UPDATE comum que tenta gravar `confirmed` (por exemplo, nomeando outra pessoa já como confirmado) recebe a situação que o gatilho decide (BR3.6). A marca sozinha não basta: o gatilho só aceita a situação gravada quando a marca está ligada **e** `current_user` é o dono das funções restritas (elas rodam como `security definer`); para `authenticated`, a marca é ignorada. Teste de integração: como `authenticated`, ligar a marca à mão com `set_config` e então fazer INSERT direto com `confirmed` e UPDATE de outra coluna num gasto esperando; nos dois casos o gatilho decide a situação como numa gravação comum. | BR3.6, revisão 1 (R-01) |
| NFR2.17 | A função da saída aceita só uma participação encerrada na mesma transação. | Teste de integração: chamar a função da saída para uma participação ativa, ou encerrada numa transação anterior com gastos ainda esperando, recebe 42501. Repetida na mesma saída, devolve 0. `execute` só para `authenticated`, nunca para `anon`. | BR6.1, contrato 16 |
| NFR2.18 | As funções novas seguem o padrão das restritas. | `security definer`, `search_path` vazio e `revoke all from public, anon`. Conferido no catálogo pelo teste de privilégios, como em U1 e U2. | ADR-014, NFR2 |
| NFR2.19 | As leituras da porta trazem só o que é da pessoa. | Teste de integração: `listMyPendingConfirmations`, `listMyRefusedExpenses` e `getMyShareInputs` de uma pessoa não trazem gasto de organizador em que ela não é ativa. `getMyShareInputs` não traz descrição nem autor. Outro membro não vê os itens de outra pessoa por essas leituras. | BR7.4, BR7.5, contrato 2 |
| NFR2.20 | As ações novas exigem mesma origem e sessão. | Teste: as ações de confirmar, recusar e decidir um recusado, chamadas de outra origem, são recusadas por `guarded`, como as de hoje. | NFR2, BR9.2 |
| NFR7.12 | Os registros não levam dados do gasto. | Teste do registrador e de integração: os códigos `transaction.ownership`, `transaction.confirm` e `transaction.refuse` saem como estão (nunca `unknown`), só com código e resultado, sem valor, descrição, nome ou identificador da pessoa nomeada. | NFR7, BR8.3, AC7.1.4 |
| NFR4.3 | Os dados continuam em São Paulo. | Nenhum serviço, região ou banco novo: as colunas novas ficam no Supabase em `sa-east-1`, e as ações nas funções da Vercel em `gru1`. Conferido na revisão do plano de código e pela conferência de homologação de hoje. | NFR4 |
| NFR5.3 | Nenhum segredo novo. | Nenhuma variável de ambiente nem chave nova; o `gitleaks` do CI continua passando. | NFR5 |

**Sem segredos novos** (NFR5) e **sem dados novos da pessoa**: U3 não muda a exclusão de conta. Os gastos continuam sendo apagados pelo caminho de exclusão de organizador que existe, e a saída de cada vínculo passa pela regra de BR6.1.
