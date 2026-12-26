# Dependências de fora do código

**Entradas:**
- `bolt-plan.md`;
- `aidlc/spaces/default/knowledge/aidlc-shared/operacao-e-entrega.md`, com o checklist e o que falta antes da produção;
- `docs/operacao/ambientes.md` (seção 8) e `docs/operacao/liberacao.md`;
- `inception/practices-discovery/team-practices.md` (team-practices), seção Deployment;
- `inception/requirements-analysis/requirements.md` (requirements): NFR4 (dados no Brasil), NFR5 (segredos) e as restrições de plano gratuito;
- resposta Q3 de `delivery-planning-questions.md`.

Um **Bolt** é uma passada de construção sobre uma unidade de trabalho que termina em algo funcionando.

Nenhuma unidade depende de API de outra equipe nem de dado de fora: tudo é lançado à mão (D-15, D-16). As dependências de fora são serviços e passos manuais que só você faz.

## Já prontas e usadas desde o B1

| Dependência | Dono | Para que serve | Se falhar |
|---|---|---|---|
| Supabase de homologação (`sa-east-1`) | Você (painel do Supabase) | Banco de homologação; cada merge em `develop` aplica as migrações | O `deliver.yml` para na parte "migrar". No plano gratuito, um projeto parado por inatividade precisa ser retomado no painel |
| Vercel (`gru1`), endereço `orcabeto-homologacao.vercel.app` | Você | Publicação de homologação pela CLI, sempre com `--environment` | Voltar pela Vercel (Instant Rollback) e corrigir pelo fluxo normal (`docs/operacao/volta-atras.md`) |
| GitHub: branches protegidas, `ci` e `entrega-homologacao` | Você | Merge só por pull request com o CI verde | Sem o CI verde, o merge fica bloqueado. É o comportamento esperado |
| Brevo (SMTP), remetente `contato@orcabeto.com.br` | Você | Emails do Auth e convites (até 100 convites por dia) | A conferência do SMTP no `deliver.yml` acusa. Os Bolts não mandam email novo |
| Conta de teste fixa de homologação (`E2E_TEST_EMAIL`, `E2E_TEST_PASSWORD`) | Você | O ponta a ponta da entrega em homologação | Trocou a senha, atualize o segredo. Saiu texto legal novo (B7), aceite de novo |

Nenhum Bolt planeja variável de ambiente nova. Se o desenho funcional de alguma unidade criar uma, ela segue o checklist de `operacao-e-entrega.md`: `.env.example`, `scripts/local-env.mjs`, `docs/operacao/ambientes.md`, Vercel em Preview e Production, e GitHub.

## Preparativos de produção (Q3)

Todos seguram só a promoção de `develop` para `main`, depois de B7. Nenhum segura um Bolt.

| Item | Dono | Quando começa | Prazo esperado | Se atrasar |
|---|---|---|---|---|
| Projeto Supabase de produção em `sa-east-1` (o segundo projeto ativo do plano gratuito) | Você | Durante B6 (fatia 3) | Hipótese: menos de um dia | A promoção espera. Nada mais muda |
| Variáveis e segredos de produção (Vercel Production e GitHub) | Você | Durante B6, depois do projeto | Hipótese: menos de um dia | A promoção espera. Sem o valor na Vercel, a publicação sobe e quebra ao rodar |
| Domínio na Vercel | Você | Durante B6 | Hipótese: de horas a um dia, pela propagação do DNS | A promoção espera |
| Backup de produção (`scripts/backup.sh`) e o do dia da promoção | Você | Rotina durante B6; o do dia, antes do merge em `main` | Minutos | Sem o backup do dia, o modelo de pull request não deixa promover |
| DMARC mais rígido | Você | Durante B6 | Hipótese: alguns dias de observação dos relatórios | A promoção pode sair com o DMARC atual. Fica registrado como pendência |
| Revisão jurídica dos textos novos, com o Brevo como operador, na União Europeia | Você e quem revisar | Quando os textos de U7 ficarem prontos, em B7 | Hipótese: de dias a semanas; depende de quem revisa | A promoção espera. Os textos são obrigatórios antes de a produção receber dados (FR16) |
| Cliente Google de produção com a tela de consentimento publicada | Você (Google Cloud) | Em B7, com a política de privacidade nova publicada | Hipótese: de dias a semanas, se o Google pedir verificação | A produção pode sair só com login por email, e o Google entra depois, sem código novo |

Os prazos são hipóteses: nenhum foi medido neste projeto. Cada item é conferido na lista de `docs/operacao/liberacao.md` antes do merge em `main`.

## Passos manuais dentro dos Bolts

| Bolt | Passo | Por quê |
|---|---|---|
| B1 | Conferir em homologação, com duas contas, a Divisão pela renda do perfil | É a aprovação da fatia fina |
| B4 | Conferir a fatia 1 inteira em homologação | Fecha o PR 2 |
| B5 | Conferir o cartão compartilhado com duas contas | Fecha o PR 3 |
| B7 | Aceitar os textos novos com a conta de teste logo depois do merge do PR 5 | Senão a conferência de homologação para em "Antes de começar" |
