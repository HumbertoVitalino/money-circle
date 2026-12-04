# Dependências Externas por Bolt — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Plano: `bolt-plan.md`.
- Dependências externas dos componentes: `inception/domain-design/components.md`.
- Restrições e perguntas em aberto: `inception/requirements-analysis/requirements.md`.
- Perguntas em aberto dos contratos: `inception/contract-design/contract-summary.md`.
- Ambientes e branches: `inception/practices-discovery/team-practices.md`.
- Resposta Q4 de `delivery-planning-questions.md`.

**Bolt:** uma passada de construção sobre um pedaço do trabalho, que termina em algo que roda, com testes e com a sua aprovação.

**Quem é responsável:** o projeto é solo, então toda dependência externa é sua. São contas, configurações e textos que o agente de desenvolvimento não cria sozinho, porque pedem as suas credenciais ou a sua decisão.

**Segredos:** as chaves geradas por esses serviços ficam só nas variáveis de ambiente da Vercel e no ambiente local, nunca no repositório (regra do projeto, NFR4).

| Dependência | Responsável | Prazo estimado | Bolt bloqueado | Se atrasar |
|---|---|---|---|---|
| Repositório no GitHub com `develop` e `main` protegidas e o CI exigido no merge | Você | Menos de 1 hora | B1 | O B1 não integra em `develop`; nada é publicado em homologação |
| Projeto Supabase de homologação | Você | Menos de 1 hora | B1 | Os testes de integração rodam só no banco local, e a demonstração da fatia fina espera |
| Projeto Supabase de produção em `sa-east-1` (São Paulo) | Você | Menos de 1 hora | B1 (criação), B7 (abertura) | A produção não é criada; a regra de dados no Brasil impede usar outra região |
| Projeto na Vercel ligado ao repositório, com homologação a partir de `develop` e produção a partir de `main` | Você | Menos de 1 hora | B1 | A fatia fina não é publicada; a demonstração espera |
| Limites dos planos gratuitos conferidos na documentação: pausa por inatividade do Supabase, região e tempo máximo das funções da Vercel no plano Hobby (`requirements.md`, perguntas em aberto) | Você, com o agente | 1 dia | B1 | O B1 mede em homologação e registra o que achar; uma limitação séria volta para o NFR Design |
| Provedor de email para os convites, com o limite de envios do plano gratuito (R-06 do Domain Design) | Você escolhe, o agente integra | 1 a 2 dias | B4 | Convidar fica sem envio de email; o B4 não fecha |
| Cliente OAuth do Google, no Google Cloud, configurado no Supabase Auth | Você | Menos de 1 dia | B7 | "Entrar com Google" fica fora; o B7 não fecha |
| Textos da política de privacidade e dos termos de uso, com o email para pedidos de titulares e o prazo de resposta (FR9.3, FR9.4; Q4) | Você | A definir por você; prontos antes do B7 começar | B7 | O B7 não começa; a produção continua fechada a pessoas de fora |
| Correção das inconsistências do design system Orçabeto: dois seletores de tema escuro, o token `--gold` e a variante `gold` em sintaxe antiga (`requirements.md`, perguntas em aberto) | O agente, no B1 | Dentro do B1 | B1 | Os temas claro e escuro ficam inconsistentes |
