# Desenho de confiabilidade — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `reliability-requirements.md` (NFR3.2 a NFR3.6, NFR10.1 a NFR10.3) de U1;
- `functional-spec.md` (F1, F2, F10, F12) e `rules.md` (BR2.4, BR2.7, BR2.8, BR4.3, BR5.4, BR5.5) de U1;
- os eventos `MembershipEnded` e `AccountDeleted` e os contratos 11 e 16 de `contract-summary`;
- as respostas Q1 e Q2 de `nfr-design-questions.md`.

Não há chamada a serviço externo em U1, então não há disjuntor nem nova tentativa automática. A confiabilidade vem de transações curtas, reações na mesma transação e operações que podem ser repetidas.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR3.2 | A função de cotas em TypeScript ganha o desempate novo (consentimento mais antigo, depois `membershipId`). Testes com cenários aleatórios gerados no próprio teste (sem dependência nova), com semente fixa, e o teste de equivalência contra o SQL. | Fecha ao centavo em TypeScript e em SQL. |
| NFR3.3 | A reação a `MembershipEnded` continua no barramento síncrono, na transação de quem publica. O congelamento devolve 0 na repetição (BR2.7 caso 2), então reentregar não falha. | Tudo ou nada sem fila. |
| NFR3.4 | A ordem dos assinantes de `AccountDeleted` fica no registro de eventos (`src/platform/events/registry.ts`): Organizers antes de PersonalIncome. Um teste confere a ordem com `bus.subscribersOf('AccountDeleted')` (`src/platform/events/bus.ts`). Qualquer erro sobe e desfaz a transação inteira. | ADR-018. |
| NFR3.5 | A trava do perfil (Q1) serializa a escrita de fonte e o congelamento da mesma pessoa. O congelamento lê as rendas depois de tomar as travas, numa instrução só (Q2). | Ou entra a mudança inteira, ou nada dela. |
| NFR3.6 | A mudança de valor é `insert ... on conflict (source_id, from_month) do update`. A tela mantém os campos no erro e oferece [Tentar de novo], como os formulários de hoje. | Dois envios dão uma linha. |
| NFR10.1 | A migração é um arquivo só, que o `supabase db push` aplica numa transação. A ordem é a de BR4.3. Dois testes de integração: aplicar sobre dados de demonstração gerados pelas migrações anteriores, e aplicar do zero. | Exceção declarada em `team.md` (Deployment). |
| NFR10.2 | O passo do backup da homologação entra na descrição do PR da fatia fina, com o comando e a conferência pelo roteiro de `docs/operacao/backup.md`. | Q3 da etapa anterior. |
| NFR10.3 | `docs/operacao/volta-atras.md` ganha uma seção "Migração da renda (U1)": voltar o código pela Vercel não traz a tabela antiga de volta; corrigir com migração nova; dados de homologação pelo backup de NFR10.2. | O caminho de volta fica escrito. |

## Falhas e o que a pessoa vê

| Falha | Comportamento |
|---|---|
| Erro ao salvar uma fonte | Mensagem com [Tentar de novo]; campos mantidos; nada gravado |
| Erro no congelamento durante uma saída | A saída inteira é desfeita; a pessoa vê o erro da saída e pode tentar de novo |
| Erro numa etapa da exclusão de conta | Nada é excluído; a conta continua como estava |
| Falha da migração na publicação | A parte "migrar" do `deliver.yml` fica vermelha e a publicação não acontece |
