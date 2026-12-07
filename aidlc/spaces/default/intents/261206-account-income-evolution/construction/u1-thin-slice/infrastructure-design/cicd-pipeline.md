# Pipeline de entrega — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `reliability-design.md` e `observability-design.md` de U1, `bolt-plan.md` (B1 e o PR próprio da fatia fina), `team.md` (Way of Working e Deployment), `.github/workflows/ci.yml`, `.github/workflows/deliver.yml`, `docs/operacao/backup.md` e a resposta Q1.

Os dois fluxos não mudam de forma. U1 acrescenta testes ao `npm run verify`, uma passagem à conferência de homologação e passos manuais ao PR da fatia fina.

## Caminho de U1

1. **Branch:** `feature/slice-1-core`, criada de `develop`.
2. **CI (`ci.yml`, verificação `ci`)** em cada push do PR: `npm run db:start` e `npm run verify` (tipos, lint, formatação, unidade, integração, ponta a ponta, cobertura). Entram aqui os testes de U1:
   - RLS das tabelas novas e o catálogo depois da migração (NFR2.1, NFR2.5);
   - o congelamento nos três casos, as quatro recusas e o 22023 (NFR2.3);
   - concorrência: fonte durante congelamento, duas criações no limite, congelamento com aceite de convite e com criação de cartão (NFR1.9, NFR3.5);
   - desempenho com 100 medidas e contagem de instruções (NFR1.1 a NFR1.4, NFR1.7);
   - a migração sobre dados existentes e do zero (NFR10.1);
   - equivalência TypeScript/SQL (NFR8.3);
   - ponta a ponta com duas contas e o axe.
3. **Antes do merge, na sua máquina:** o backup da homologação com `scripts/backup.sh`, `BACKUP_DB_URL` apontando para o pooler em modo de sessão da homologação, conferido pelo passo 2 de "Restaurar num Supabase local" de `docs/operacao/backup.md` (NFR10.2). O PR traz esse passo na lista.
4. **Merge do PR da fatia fina em `develop`**, por você, com merge commit. Dispara o `deliver.yml`:
   - **migrar:** projeto ativo, conferência do Auth, `supabase db push` aplica a migração de U1;
   - **publicar:** Vercel com `--environment=preview` e o endereço fixo;
   - **conferir:** saúde, email, textos legais, Google, o teste ponta a ponta de homologação e o Lighthouse.
5. **Conferência de homologação (Q1 A):** `e2e/homologacao/entrega.spec.ts` ganha, depois do gasto, uma passagem só de leitura: abrir Perfil > Rendimentos e ver o título da seção e a lista (vazia ou não). Não grava nada.
6. **Sua conferência manual da fatia fina** em homologação, com duas contas suas num organizador compartilhado: criar fontes, dar o consentimento e ver a Divisão calculada. É a aprovação da fatia fina.
7. **O resto da fatia 1** (U2 a U4) segue na mesma branch e entra num segundo PR.
8. **Produção:** nada vai para `main` antes do fim da fatia 4.

## Etapas e o que bloqueia

| Etapa | Bloqueia | Verificação |
|---|---|---|
| CI do PR | Merge em `develop` | `ci` |
| Backup da homologação | Merge do PR da fatia fina (passo manual) | Lista do PR |
| Migrar, publicar e conferir | Promoção para `main` | `entrega-homologacao` |
| Sua conferência manual | Início de U2 | Aprovação da fatia fina |

## Volta atrás

- **Código:** Instant Rollback ou Promote da publicação anterior na Vercel. A publicação anterior espera a tabela de renda por vínculo, que a migração apagou. Por isso, depois do merge de U1, voltar o código não basta: o caminho é corrigir para a frente com uma migração nova (`team.md`, Deployment).
- **Dados da homologação:** pelo backup do passo 3, seguindo `docs/operacao/backup.md`.
- `docs/operacao/volta-atras.md` ganha a seção "Migração da renda (U1)" (NFR10.3).

## Segredos

Nenhum segredo novo. A conferência de homologação usa os que já existem (`E2E_TEST_EMAIL` e `E2E_TEST_PASSWORD`). `BACKUP_DB_URL` fica só no seu ambiente local, nunca no GitHub.
