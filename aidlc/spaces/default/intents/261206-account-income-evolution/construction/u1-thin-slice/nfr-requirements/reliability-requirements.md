# Requisitos de confiabilidade — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `functional-spec.md` e `rules.md` de U1;
- NFR3, NFR8 e NFR10 de `requirements`;
- os eventos `MembershipEnded` e `AccountDeleted` e os contratos 11 e 16 de `contract-summary`;
- a stack atual (`technology-stack`);
- a resposta Q3.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.2 | As cotas somam sempre exatamente o total dividido, inclusive com sobra de vários centavos, empate de renda e empate no horário do consentimento. | Testes de unidade com propriedades sobre rendas e totais aleatórios, e teste de equivalência TypeScript/SQL das cotas. | NFR3, BR2.4 |
| NFR3.3 | A reação a `MembershipEnded` é tudo ou nada e pode ser repetida. O congelamento roda na transação de quem publica, e uma repetição devolve 0 sem mudar nada. | Testes de integração publicando o evento duas vezes, na mesma transação e em outra, e forçando falha no meio. | NFR3, BR2.7, contrato 11 |
| NFR3.4 | A exclusão de conta segue a ordem do ADR-018. Primeiro o Organizers encerra os vínculos, com marca e congelamento. Depois o PersonalIncome apaga as fontes. Uma falha em qualquer passo desfaz tudo. | Teste de integração com dois vínculos e uma falha forçada depois do primeiro congelamento: nada muda. Teste da ordem dos assinantes de `AccountDeleted`. | NFR3, BR5.4, BR5.5, AC7.2.1, AC7.2.3 |
| NFR3.5 | Uma mudança de fonte ao mesmo tempo que um congelamento dá um resultado coerente: o congelamento inclui a mudança inteira ou não inclui nada dela. | Teste de integração com os dois pedidos em paralelo, conferindo que as cotas guardadas batem com um dos dois estados. | NFR3, BR2.8 |
| NFR3.6 | Uma falha ao salvar uma fonte mantém o que foi digitado e oferece [Tentar de novo]. Salvar duas vezes a mudança do mesmo mês não duplica a linha de valor. | Teste ponta a ponta com a rede cortada, e teste de integração com dois envios da mesma mudança. | NFR3, F1, F2, BR1.6 |
| NFR10.1 | A migração única roda numa transação só. Ela funciona sobre dados existentes e sobre um banco vazio, e mantém os gastos e os meses congelados. | Teste de integração sobre dados de demonstração com rendas, entradas, séries, consentimentos e gastos, e outro do zero. | NFR10, BR4.3, BR4.4, AC1.5.3, AC1.5.4 |
| NFR10.2 | Antes do merge do PR da fatia fina em `develop`, é feito um backup da homologação com `scripts/backup.sh` (Q3), com `BACKUP_DB_URL` apontando para o pooler em modo de sessão do projeto Supabase de homologação, e não para o de produção. | O passo está na lista do PR da fatia fina. O arquivo gerado é descriptografado e listado como no passo 2 de "Restaurar num Supabase local" de `docs/operacao/backup.md`, e a lista mostra as tabelas de renda por vínculo e de lançamentos, antes do merge. | NFR10, Q3 |
| NFR10.3 | Voltar atrás em U1 é voltar o código pela Vercel e corrigir com uma migração nova. As rendas e entradas apagadas na homologação voltam, se preciso, pelo backup de NFR10.2, seguindo o roteiro de restauração de `docs/operacao/backup.md`. O caminho de restauração já é ensaiado pelo teste `tests/integration/u7/restore.test.ts`. | `docs/operacao/volta-atras.md` ganha uma nota sobre a migração de U1 que aponta para esse roteiro, e o teste de restauração continua passando. | NFR10, team.md (Deployment) |
