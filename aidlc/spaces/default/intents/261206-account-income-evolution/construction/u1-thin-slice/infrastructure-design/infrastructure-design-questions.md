# Perguntas — Desenho da infraestrutura de U1 (fatia fina)

## Já definido (não precisa responder)

- Nenhum serviço, segredo ou variável de ambiente novo. A Vercel fica em `gru1` e os dois projetos Supabase em `sa-east-1` (NFR4.1, NFR5.1).
- A publicação continua só pelo `.github/workflows/deliver.yml` (migrar, publicar, conferir), sem mudar as partes.
- A migração de U1 é aplicada pelo `supabase db push` no merge, nos dois ambientes (NFR10.1).
- O backup da homologação roda na sua máquina, antes do merge do PR da fatia fina, porque o backup nunca roda no CI (NFR10.2, `docs/operacao/backup.md`).
- Sem alerta nem painel novo; os códigos novos de registro entram em `docs/operacao/observabilidade.md` (NFR7.3).
- Os testes de desempenho e de concorrência rodam no `npm run verify`, contra o Supabase local do CI.

## Q1. Como a homologação confere a fatia fina

Hoje a conferência automática de homologação usa uma conta de teste fixa e registra um gasto. A fatia fina é "a renda do perfil chegando à Divisão de um organizador compartilhado", que precisa de duas pessoas. Como conferir isso na homologação?

A. Acrescentar à conferência automática uma passagem só de leitura: a conta de teste abre Perfil > Rendimentos e vê a lista. A Divisão com duas pessoas fica coberta pelos testes ponta a ponta locais com duas contas e pela sua conferência manual em homologação, na aprovação da fatia fina
B. Criar uma segunda conta de teste fixa (dois segredos novos no GitHub) e um teste de homologação que mantém um organizador compartilhado entre as duas e confere a Divisão calculada
C. Deixar a conferência automática como está; tudo de U1 é conferido à mão em homologação
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Com a resposta, a infraestrutura de U1 fica assim:
- **Nada novo de infraestrutura:** mesma Vercel em `gru1`, mesmos projetos Supabase em `sa-east-1`, nenhum segredo nem variável nova.
- **Publicação:** o `deliver.yml` aplica a migração de U1 no merge, como qualquer migração; o backup da homologação roda na sua máquina antes do merge do PR da fatia fina.
- **Conferência de homologação (Q1 A):** a conferência automática ganha uma passagem só de leitura em Perfil > Rendimentos com a conta de teste; a Divisão com duas pessoas fica nos testes locais com duas contas e na sua conferência manual, na aprovação da fatia fina.
- **Monitoramento:** sem alerta nem painel novo; os códigos novos de registro entram em `docs/operacao/observabilidade.md`.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
