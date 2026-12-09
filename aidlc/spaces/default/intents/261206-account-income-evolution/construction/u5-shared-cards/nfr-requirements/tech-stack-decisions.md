# Decisões de stack — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- a stack atual (`technology-stack`);
- ADR-012, ADR-013, ADR-014 e ADR-018;
- o desenho funcional de U5;
- as respostas Q1 a Q3 de `nfr-requirements-questions.md`;
- os requisitos de U1 a U4.

U5 não muda a stack. Tudo cabe no que já existe, sem biblioteca nova.

## Decisões

| Decisão | Escolha | Motivo |
|---|---|---|
| Onde fica o cartão | Um módulo novo `src/cards/`, com o esqueleto de sempre (`domain/`, `application/`, `infrastructure/`, `contracts/`), que recebe a tabela `app.card` e o caso de uso de cartões do Account e oferece `CardsPortV1` (ADR-013). A tabela não muda de nome. | O cartão e tudo o que gira em volta dele ficam com um dono só. Alternativa recusada: manter o cartão no Account e criar outro módulo para a fatura, o que daria dois donos ao cartão (ADR-013). |
| Fatura | A função `app.card_invoice`, SECURITY DEFINER com `search_path` vazio, monta tudo numa consulta: compras visíveis, soma do resto, parte da convidada, pagamentos, repasses e situação (NFR2.31, NFR1.47). | É a única forma de somar compras de organizadores que quem lê não pode ver pela RLS sem trazê-las ao servidor da Vercel (ADR-013). Alternativa recusada: montar no TypeScript lendo o Ledger, que exigiria o Ledger devolver dados que a pessoa não pode ler. |
| Cota da convidada | Calculada dentro de `app.card_invoice`, com a proporção da Divisão de cada organizador no mês da fatura e o arredondamento de `app.month_split` (NFR3.35). Há também uma função pura no domínio do Cards, só para o teste de equivalência e os dublês (NFR8.11). | A cota precisa das compras somadas, que não saem do banco. O arredondamento é o mesmo da Divisão para a conta fechar com o que o organizador mostra. |
| Mês da fatura | Calculado por um gatilho no banco ao gravar `card_id` ou a data (NFR2.34). O TypeScript calcula o mesmo só para a prévia do registro rápido e para os dublês, com teste de equivalência (NFR8.10). | O banco é a autoridade, e a API direta não consegue forçar um mês. Alternativa recusada: confiar no mês enviado pelo Ledger, que deixaria um cliente mudar o mês em que uma compra conta. |
| Compartilhamento | Tabela `app.card_share`, com índice único parcial em `card_id` para `invited` e `active`, e escrita só por quatro funções SECURITY DEFINER (NFR2.29). | O índice garante BR2.2 mesmo com pedidos ao mesmo tempo (NFR3.38). As funções conferem no banco a elegibilidade (BR2.1). |
| Pagamento e repasse | Tabelas `app.invoice_payment` e `app.invoice_transfer`, com `amount_cents bigint` e check de 1 a 9.999.999.999. Cada uma tem índice único em `(recorded_by_person_id, idempotency_key)`, e a escrita passa só por funções (NFR2.32, NFR2.33, NFR3.37). | Centavos inteiros (regra do projeto), idempotência como no registro rápido (Q3), e nenhuma edição (Q3 do desenho). |
| Reações a eventos | O Cards assina `MembershipEnded` e `AccountDeleted` pelo barramento de hoje (`src/platform/events/bus.ts`), na mesma transação e na ordem do ADR-018 (NFR3.39, NFR3.40). | É o padrão de U1 a U4. Nenhuma fila nova. |
| Telas | Server Components com renderização por pedido e um `Suspense` por bloco (NFR1.53, NFR3.42); diálogos e formulários com os componentes do `ui-kit` de hoje (`ConfirmDialog`, `QuickAdd`). | É o mesmo padrão do painel de U4. |
| Testes | Vitest (unidade, componentes, integração contra o Supabase local em `tests/integration/u5-cards/`), Playwright com o axe em `e2e/u5-cards/`, e o Lighthouse (`@lhci/cli` de hoje) medindo também a fatura (NFR1.52). | `team.md`, Testing Posture. As pastas `u5/` já existem para a primeira entrega e ficam como estão. |

## Qualidade e acessibilidade

- WCAG 2.1 AA (NFR6).
- **NFR6.6:** a situação da fatura ("em aberto", "paga em parte", "paga"), "Parte parcial", os avisos de valor acima do total ou do que falta, "(seu)" e "(de [nome])", e as marcas de confirmação aparecem em texto, nunca só pela cor. O axe passa em R10, R11, R12, nos formulários de pagamento e repasse e no convite em Pendências.
- **NFR6.7:** o seletor `< fatura de [mês] >`, os diálogos de compartilhar, pagar, repassar e confirmar e o menu [...] funcionam só com o teclado. O foco vai para o diálogo ao abrir e volta ao botão de origem ao fechar. A troca de mês avisa o novo mês por uma região `aria-live` educada.
- Formatação, lint e tipos seguem como hoje: Prettier, ESLint sem aviso e TypeScript `strict`. A regra própria do ESLint que limita o acesso ao banco não muda: os repositórios de `src/cards/infrastructure/` usam `withPersonTransaction` e `withServerCall`, como os outros módulos. A regra de U4 contra ponto flutuante em dinheiro (NFR3.24) passa a valer também em `src/cards/**`.
