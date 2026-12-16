# Pipeline de entrega — U3 ("de quem é" e confirmação)

**Entradas:**
- `reliability-design.md` e `observability-design.md` de U3;
- o pipeline de U1 e U2;
- `team.md` (Way of Working e Deployment);
- `.github/workflows/ci.yml` e `.github/workflows/deliver.yml`;
- `e2e/homologacao/entrega.spec.ts`.

Os dois fluxos não mudam de forma. U3 acrescenta testes ao `npm run verify`.

## Caminho de U3

1. **Branch:** `feature/slice-1-core`, a mesma de U1 e U2. U3 é commitada nessa branch ao fim da unidade aprovada, em três commits:
   - os registros da intenção (`chore(aidlc)`);
   - o código e os testes (`feat(ledger)`);
   - a operação (`docs(operacao)`).
2. **CI (`ci.yml`, verificação `ci`):** roda em cada push do segundo PR da fatia 1, com `npm run db:start` e `npm run verify`. Entram aqui os testes de U3:
   - o gatilho em cada tabela: a situação decidida, a revisão e as colunas que reabrem (NFR2.16, NFR3.16, NFR3.23);
   - a ponte com `split_mode` e a ordem dos passos (NFR3.20);
   - a resposta: recusas, grupo tudo ou nada, revisão e concorrência (NFR2.14, NFR3.14 a NFR3.16);
   - a gravação junto com a saída da pessoa nomeada (NFR3.17);
   - a saída: a guarda, a repetição, a falha que desfaz tudo e as séries de Q2 (NFR2.17, NFR3.18, NFR3.19);
   - a marca: forjada por `authenticated`, desligada ao fim e o conjunto fechado de funções que a ligam (NFR2.16, NFR3.22);
   - o catálogo: privilégios por coluna, donos e `revoke` (NFR2.15, NFR2.18);
   - as leituras da porta e a atualidade (NFR2.19, NFR1.23);
   - o desempenho com o volume de Q1 e os planos com 1.000 organizadores de fundo (NFR1.19 a NFR1.26, NFR1.31);
   - a soma ao centavo (NFR3.21);
   - a equivalência entre TypeScript e SQL (NFR8.7);
   - a migração sobre dados existentes e do zero, com o código anterior gravando depois (NFR10.6);
   - os códigos do registrador (NFR7.12 a NFR7.14);
   - ponta a ponta com o axe e o teclado no `OwnershipChoice` e nas ações (NFR6.3).
3. **Sem backup antes do merge em `develop`.** A migração não apaga dados, e a homologação não guarda dados de usuários. Na promoção final de `develop` para `main`, depois da fatia 4, o pull request vai trazer esta migração. Ali vale a regra de `team.md`: o backup de produção do dia (`scripts/backup.sh`) antes do merge.
4. **Merge do segundo PR da fatia 1 em `develop`:** traz U2, U3 e U4 juntas (U4 ainda vai ser construída). Você faz o merge, com merge commit. Isso dispara o `deliver.yml`:
   - **migrar:** `supabase db push` aplica a migração de U3;
   - **publicar:** Vercel com `--environment=preview`;
   - **conferir:** os passos de hoje.
5. **Conferência de homologação:** `e2e/homologacao/entrega.spec.ts` não muda. O passo de hoje que registra R$ 50,00 grava no organizador Pessoal da conta de teste fixa. Ali o gatilho novo roda, mas toma o caminho curto (sem "de quem é"). Por isso essa conferência só garante que a gravação comum no Pessoal continua funcionando depois da migração. O caminho do organizador compartilhado (`app.ledger_write_context`, a trava e a decisão da situação) fica coberto pelos testes de integração e ponta a ponta do passo 2 e pela sua conferência manual do passo 6, porque a conta de teste não tem um segundo membro.
6. **Sua conferência manual** em homologação, com duas contas suas num organizador compartilhado:
   - registrar "Só de [outra conta]" e ver "aguardando confirmação";
   - confirmar pela outra conta e ver a Divisão sem esse gasto;
   - recusar outro gasto e decidir "Fica só minha";
   - editar o valor de um confirmado e ver o gasto voltar a esperar.
7. **Produção:** nada vai para `main` antes do fim da fatia 4.

## Etapas e o que bloqueia

| Etapa | Bloqueia | Verificação |
|---|---|---|
| CI do segundo PR da fatia 1 | Merge em `develop` | `ci` |
| Migrar, publicar e conferir | Promoção para `main` | `entrega-homologacao` |
| Sua conferência manual | Fim da fatia 1 | Sua aprovação |

## Volta atrás

- **Código:** Instant Rollback ou Promote da publicação anterior na Vercel. O código de U2 continua gravando `split_mode`, e a ponte mantém `ownership` igual. Os gastos "Só de [nome]" aparecem para o código anterior como Individual, fora da Divisão. Um efeito a saber: se o código anterior editar o modo de um gasto "Só de [nome]", a ponte limpa a pessoa nomeada e a confirmação (BR8.4), e um pedido de confirmação que estava esperando some sem aviso. Por isso a volta atrás do código deve ser curta, até a correção pelo fluxo normal.
- **Banco:** a migração não é revertida. Um defeito é corrigido com uma migração nova (`team.md`, Deployment).
- `docs/operacao/volta-atras.md` ganha a seção "De quem é e confirmação (U3)" (NFR10.7).

## Segredos

Nenhum segredo novo. A conferência de homologação usa os que já existem (`E2E_TEST_EMAIL` e `E2E_TEST_PASSWORD`).
