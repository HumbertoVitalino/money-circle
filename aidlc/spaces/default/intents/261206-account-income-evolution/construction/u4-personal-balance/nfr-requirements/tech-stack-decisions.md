# Decisões de stack — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:** a stack atual (`technology-stack`), ADR-011, ADR-012, ADR-016 e ADR-018, o desenho funcional de U4, a decisão de U3 sobre a função restrita das somas e os requisitos de U1 a U3.

U4 não muda a stack. Tudo cabe no que já existe; nenhuma biblioteca nova.

## Decisões

| Decisão | Escolha | Motivo |
|---|---|---|
| Onde o saldo é calculado | No domínio do PersonalBalance em TypeScript, a cada leitura, a partir de três leituras por intervalo (entradas, somas da minha parte e Divisão) | ADR-012: sem saldo guardado, a atualidade (NFR9) vem de graça. Alternativa recusada agora: resumo guardado por mês, que só entra se NFR1.32 ou NFR1.42 falharem. |
| Somas da minha parte | Função `security definer` com `search_path` vazio que soma no banco por organizador, mês, categoria e regra, achando a pessoa por `auth.uid()` (NFR2.23) | Decisão de U3 (NFR1.23): a soma passando pela RLS linha a linha não cabe na meta de 36 meses. Padrão de `private.split_expense_total`. Alternativa recusada: ler os gastos um a um e somar no servidor da Vercel, que leva milhares de linhas por abertura. |
| Organizadores deixados | Dois caminhos com o mesmo limite (NFR2.24): no Ledger, a própria função restrita das somas lê também as participações encerradas da pessoa; no IncomeSplit, a leitura nova `app.my_left_month_splits(p_from, p_to)` (contrato 11) devolve a cota congelada e a situação dos meses | Sem elas, a pessoa perde o acesso pela RLS no dia em que sai e o saldo dos meses passados mudaria. Cada componente lê as próprias tabelas (o Ledger os gastos, o IncomeSplit a Divisão); o limite é o mesmo e tem os mesmos testes nos dois. Alternativa recusada: uma função só, nas tabelas dos dois componentes, que quebraria a regra de cada módulo ler só o que é seu. |
| Distribuição da cota | Maior resto em dois níveis, em inteiros, no domínio (BR3.6) | Fecha ao centavo (NFR3.25); sem ponto flutuante (regra do projeto). |
| Chave das categorias | `String.prototype.normalize('NFD')` e a remoção das marcas combinantes, numa função do domínio (NFR8.9) | Nativo do JavaScript; não precisa de biblioteca nem de extensão `unaccent` no banco, porque a junção é feita no domínio. |
| Patrimônio | Tabela `app.starting_wealth` com `person_id` único, `amount_cents bigint` com check de 0 a 9.999.999.999, RLS ligada e forçada pelo dono, só SELECT para `authenticated`; gravação só por `app.set_my_starting_wealth`, e um gatilho que recusa mudar `person_id` e `start_month` (NFR2.21, NFR3.31) | ADR-011 e regras do projeto (centavos inteiros, RLS em toda tabela). `start_month` nunca muda (BR1.2), e um GRANT de UPDATE por coluna não impediria a pessoa de mudá-lo pela API direta. Alternativa recusada: GRANT de INSERT e UPDATE com política de RLS, que deixaria escolher o `start_month` na primeira gravação. |
| Marca "Fazer depois" | Coluna `welcome_deferred_at` no perfil, sem UPDATE para `authenticated`; gravação só por `app.defer_my_welcome()`, com `coalesce` (NFR2.22) | A marca é gravada uma vez e nunca volta a vazio (BR2.3); o UPDATE por coluna do perfil de hoje deixaria gravar NULL ou outra data. |
| Exclusão | `app.delete_my_starting_wealth_on_account_deletion()`, assinante de `AccountDeleted` depois do Organizers e do PersonalIncome | Contrato 15 e ADR-018. |
| Painel | Server Components do Next.js com renderização por pedido e um `Suspense` por bloco; sem cache de dados entre pedidos (NFR9.1) | Cada bloco carrega e falha por si (NFR3.32); a atualidade não depende de invalidar cache. |
| Testes | Vitest (unidade, propriedade, componentes, integração contra o Supabase local), Playwright com o axe, e o Lighthouse (`@lhci/cli` de hoje) medindo o painel na conferência de homologação e no `npm run verify` (NFR1.40) | `team.md`, Testing Posture. O teste de propriedade de NFR3.25 usa geradores simples escritos no próprio teste, sem biblioteca nova. |

## Qualidade e acessibilidade

- WCAG 2.1 AA (NFR6).
- NFR6.4: saldo negativo, "parcial", as marcas da lista ("Dividida, minha parte", zero, "você saiu") e as contagens das Pendências aparecem em texto, nunca só pela cor; o axe passa no painel, na lista do mês, nas Pendências, nas boas-vindas e no formulário do patrimônio.
- NFR6.5: o seletor de mês, os filtros e [Ver todas] funcionam só com o teclado, e a troca de mês avisa o novo mês por uma região `aria-live` educada.
- Formatação, lint e tipos como hoje (Prettier, ESLint sem aviso, TypeScript `strict`).
