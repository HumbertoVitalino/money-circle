# Operação e entrega: o que toda nova implementação precisa considerar

Conhecimento do time para os agentes do AI-DLC, escrito depois da primeira publicação de homologação (2026-12-05). O passo a passo de cada ambiente e o estado atual estão em `docs/operacao/ambientes.md` (seção 8). Este arquivo diz o que muda no desenho, no código e no plano de uma funcionalidade nova por causa da operação.

## Como o código chega aos ambientes

- **Fluxo:** branch curta → PR em `develop` (o CI precisa passar) → merge publica em **homologação** → PR de `develop` em `main` → merge publica em **produção**. Ninguém faz commit direto nas duas branches, e o merge é sempre feito pela pessoa.
- **Quem publica:** só o `.github/workflows/deliver.yml`. A Vercel não é ligada ao Git. São três partes:
  - **migrar:** confere se o projeto Supabase está ativo, roda a conferência do Auth e aplica as migrações (`supabase db push`, modo de sessão do pooler);
  - **publicar:** `vercel pull`, `vercel build` e `vercel deploy` com `--environment=preview|production` explícito; em homologação, aponta o endereço fixo para a publicação nova;
  - **conferir:** `/api/saude`, a saúde do SMTP, o Google, o teste ponta a ponta com a conta fixa e o Lighthouse.
- **Regiões:** banco em `sa-east-1` e funções em `gru1` (São Paulo). Nada de dados de usuário fora do Brasil (regra do projeto).

## Checklist de uma funcionalidade nova

| Se a mudança… | Então também… |
| --- | --- |
| cria uma variável de ambiente | põe em `.env.example`, em `scripts/local-env.mjs` (se o local precisar), na seção 3 de `docs/operacao/ambientes.md` e na **lista de passos manuais** do plano: Vercel em Preview **e** Production, com Sensitive desligado, e o GitHub se o `deliver.yml` usar. Sem o valor na Vercel, a publicação sobe e quebra na hora de rodar. |
| cria uma migração | conta que ela roda sozinha no merge, nos dois ambientes; ela precisa funcionar sobre dados reais (não só do zero) e manter RLS em toda tabela nova. Papéis com senha (como `app_server`) exigem um passo manual no SQL Editor de cada ambiente. |
| leva o navegador para outro domínio (formulário, redirecionamento, script, imagem, `fetch`) | atualiza `src/platform/http/security-headers.ts` só na diretiva necessária, com teste. A política é só `'self'`; a única exceção é o `form-action` do login com Google (origem do Supabase e `accounts.google.com`). O navegador bloqueia em silêncio, e os testes locais não pegam integrações externas. |
| muda caminhos de volta do Auth (confirmação, convite, recuperação, Google) | atualiza `expectedRedirects` em `scripts/check-auth-config.mjs` e roda `scripts/apply-auth-config.mjs` em cada ambiente **antes** do merge; senão a conferência do Auth bloqueia a publicação. |
| muda modelos ou limites de email do Auth | no plano gratuito do Supabase, isso só é aceito com SMTP próprio (já configurado); aplique pelo `scripts/apply-auth-config.mjs`. |
| publica uma versão nova dos termos ou da política (`src/account/legal/`) | inclui no plano: entrar com a conta de teste de homologação e aceitar de novo, porque toda conta volta para "Antes de começar" e a conferência para ali. |
| depende do Google, do SMTP real ou de outro serviço externo | prevê um passo de verificação manual em homologação: o ambiente local não tem Google, e o email local vai para o capturador. |
| envia email | usa o Brevo por SMTP (remetente `contato@orcabeto.com.br`, cota diária limitada; os convites ficam em até 100 por dia). |

## Armadilhas já encontradas

- **Primeira publicação de um projeto Vercel:** sem `--environment` no `build` e no `deploy`, a Vercel a tornou produção. Já está corrigido; não remova o `--environment`.
- **Senha do `app_server` diferente da `DATABASE_URL`:** `/api/saude` responde 503, e os logs só mostram um tipo de erro minificado. O banco recusa com `28P01`.
- **Teste ponta a ponta instável:** a tela de membros apaga convites vencidos ao carregar (BR10.8). Um teste que mexe em datas no banco precisa sair dessa tela antes.
- **Conta de teste:** a conferência de homologação usa a conta fixa (`E2E_TEST_EMAIL` e `E2E_TEST_PASSWORD`). Trocou a senha, atualize o segredo; saiu termo novo, aceite de novo.
- **Google em modo de teste:** só as contas cadastradas em Test users conseguem entrar, até a tela de consentimento ser publicada.

## O que ainda falta antes de produção

Está na seção 8 de `docs/operacao/ambientes.md`: o projeto Supabase de produção, as variáveis e os segredos de produção, o domínio na Vercel, o cliente Google de produção com a tela de consentimento publicada, a revisão dos textos legais (o Brevo como operador, na União Europeia), o backup e endurecer o DMARC.
