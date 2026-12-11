# Requisitos de segurança — U6 (caixinhas)

**Entradas:**
- o desenho funcional de U6:
  - `rules.md`: BR1.1 a BR1.11 e BR3.1 a BR3.3;
  - `functional-spec.md`: F1 a F10 e "Mudanças nos contratos";
  - a revisão 1 dele, que pediu o caminho do banco para gravar e invalidar juntos e a ressalva da exclusão;
- NFR2, NFR4, NFR5 e NFR7 de `requirements`;
- contratos 5, 8 e 10 de `contract-summary`;
- ADR-012 e ADR-018;
- a stack atual (`technology-stack`): PostgreSQL do Supabase com RLS e funções SECURITY DEFINER.

Os requisitos de U1 a U5 continuam valendo: NFR2.1 a NFR2.38 e NFR7.1 a NFR7.26.

Esta etapa não teve perguntas, porque o desenho e as unidades anteriores já dão a resposta de cada ponto. As decisões tomadas aqui são minhas e seguem o padrão de U5. Você pediu para eu não perguntar enquanto dormia, e elas estão marcadas como **decisão** para você conferir.

## Ameaças consideradas

| Ameaça | Onde | Resposta |
|---|---|---|
| Outra pessoa, membro da mesma Casa ou não, lê ou muda a caixinha de alguém | `app.savings_box` | NFR2.39 |
| Alguém grava ou apaga um movimento direto pela API, sem mexer no valor da caixinha nem invalidar o saldo | `app.savings_movement` | NFR2.40 |
| Uma função de movimento é chamada para a caixinha de outra pessoa | funções `app.savings_*` | NFR2.41 |
| A reação a `AccountDeleted` é chamada fora da hora para apagar caixinhas | `app.delete_my_savings_on_account_deletion` | NFR2.42 |
| A exportação ou a fatura passam a levar caixinhas | exportação CSV | NFR2.43 |
| Os registros levam nome de caixinha ou valores | registros | NFR7.27 |

## Requisitos

| ID | Requisito | Como é verificado | Origem |
|---|---|---|---|
| NFR2.39 | `app.savings_box` tem RLS ligada e forçada, com `person_id` igual a `auth.uid()` em todas as políticas.<br>**SELECT:** a própria pessoa.<br>**INSERT:** só com `person_id = auth.uid()`.<br>**UPDATE:** só as próprias linhas; renomear, atualizar o valor, arquivar e restaurar passam por aqui. `person_id` e `created_at` não podem ser mudados: um gatilho os mantém.<br>**DELETE:** nenhum.<br>Mudar o valor da caixinha por aplicação ou resgate não passa por esse UPDATE, mas pelas funções de NFR2.41. As regras ficam no banco: o CHECK de "arquivada só com valor zero", o CHECK de valor entre 0 e 9.999.999.999 e o índice único parcial em `(person_id, lower(name))` onde `archived_at` é nulo (BR1.1). | Teste de integração: Rafa, membro da Casa de Ana, e uma pessoa de fora não leem nem mudam a caixinha de Ana (nenhuma linha). DELETE direto falha. Mudar `person_id` falha. Arquivar com valor falha pelo CHECK, e o servidor responde CONFLICT. | NFR2, FR17.1, BR1.1, BR1.7, BR1.8, BR3.1, AC7.1.1, AC7.1.2 |
| NFR2.40 | `app.savings_movement` tem RLS ligada e forçada; a própria pessoa lê. O papel `authenticated` não tem INSERT, UPDATE nem DELETE na tabela. A linha guarda `person_id`, para isolar sem depender da caixinha. **Decisão** (o caminho que a revisão do desenho pediu): gravar e apagar movimento passam só pelas funções de NFR2.41, que fazem numa transação só a trava da caixinha, o ajuste do valor, o movimento e a marca de invalidação do saldo. Não há gatilho: assim, o mesmo caminho serve à regra de lint que aceita só dois caminhos para o banco. | Teste de integração: INSERT, UPDATE e DELETE diretos falham com 42501 para a dona. Outra pessoa não lê nenhum movimento. | NFR2, FR17.1, BR1.4, BR1.6, BR1.10, BR2.2, revisão 1 |
| NFR2.41 | `app.savings_invest`, `app.savings_redeem` e `app.delete_savings_movement` são SECURITY DEFINER, com `search_path` vazio. Elas:<ul><li>acham quem chama por `auth.uid()`;</li><li>travam a caixinha com `for update`;</li><li>respondem NOT_FOUND quando a caixinha ou o movimento não é de quem chama, ou não existe;</li><li>chamam `private.invalidate_balance` a partir do mês do movimento.</li></ul>EXECUTE é revogado de `public` e `anon`. Valor, teto, data e arquivamento também são conferidos dentro delas, e não só no servidor. | Teste de integração: chamar com a caixinha ou o movimento de outra pessoa dá NOT_FOUND e não muda nada; sem sessão dá 42501. Teste do catálogo de funções: dono, `search_path` e quem executa. | NFR2, BR1.4, BR1.6, BR1.9, BR1.10, BR3.1, revisão 1 |
| NFR2.42 | `app.delete_my_savings_on_account_deletion()` tem a forma das outras funções de exclusão: SECURITY DEFINER, `search_path` vazio, e roda só enquanto `app.account_deleting` está ligado para quem chama; fora disso dá 42501. Ela apaga só as linhas de `auth.uid()`: primeiro os movimentos, depois as caixinhas. | Teste de integração: chamada fora da exclusão dá 42501; na exclusão, as caixinhas de outra pessoa ficam. | NFR2, BR3.3, contrato 10, ADR-018 |
| NFR2.43 | A exportação CSV continua sem caixinhas, movimentos, valores de caixinha ou patrimônio total. | O teste de colunas da exportação (NFR2.26) continua passando, sem coluna nova. | NFR2, FR17.2, AC7.1.3 |
| NFR4.6 | Nada de U6 sai do Brasil. As tabelas novas ficam no Supabase de `sa-east-1` e as telas rodam nas funções da Vercel em `gru1`. Nenhum serviço novo. | A migração roda nos dois projetos de hoje, e nenhuma configuração de região muda. | NFR4 |
| NFR5.6 | U6 não cria variável de ambiente nem segredo. | Revisão do pull request: `.env.example` e `docs/operacao/ambientes.md` não mudam. | NFR5 |
| NFR7.27 | Os registros, eventos e métricas de U6 levam só rota, resultado, duração e identificadores (`boxId`, `movementId`). Nunca levam nome da caixinha, valores (aplicação, resgate, valor da caixinha, saldo, patrimônio) nem email. | Teste do registrador com as ações de U6, como em U3 a U5 (NFR7.12, NFR7.17, NFR7.22). | NFR7, BR3.2, AC7.1.4 |
