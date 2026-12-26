# Perguntas — Incident Response (intenção 261206)

**Entradas:**
- `operation/observability-setup/alarms.md` e `dashboards.md`.
- `construction/<unidade>/nfr-design/reliability-design.md` e `security-design.md` de U1 a U7.
- `construction/<unidade>/infrastructure-design/infrastructure-specification.md` de U1 a U7.
- `docs/operacao/volta-atras.md`, `backup.md` e `segredos.md`.

**O que já existe e não volta a ser perguntado:**
- **Volta atrás por assunto:** em `volta-atras.md`, uma seção por unidade de U1 a U7, mais a primeira publicação de produção.
- **Restauração do backup:** com a reexclusão de quem excluiu a conta depois dele (`backup.md`, `ops:redelete`).
- **Troca de um segredo:** `segredos.md`.
- **Os alertas de produção:** o monitor de `/api/saude` e o job diário (`alarms.md`), que apontam para `docs/operacao/incidentes.md`. Esse arquivo é escrito nesta etapa.
- **Pessoas:** o projeto é solo, então você é a única pessoa que responde. O contato público é `contato@orcabeto.com.br`.

**O que a leitura mostrou:**
- **O backup de produção é manual e semanal,** além de ser feito antes de cada merge com migração em `main`. Ele fica num disco seu no Brasil, criptografado. O CI não faz backup, porque o arquivo iria para fora do Brasil.
- **Por isso, o pior caso de perda de dados é de até 7 dias,** se o banco de produção se perder logo antes do backup da semana. O plano gratuito do Supabase não tem recuperação para um ponto no tempo.
- **Incidente de segurança com dado pessoal:** a LGPD exige comunicar a ANPD e as pessoas afetadas. O plano desta etapa segue a Resolução CD/ANPD nº 15/2024, com prazo de 3 dias úteis. Confirme o prazo com quem cuida da parte jurídica.

---

## Q1. [Operação] Quanto dado se aceita perder (RPO) e em quanto tempo voltar (RTO)

A. Assumir agora **RPO de 7 dias e RTO de 4 horas** e manter o backup manual semanal, que respeita a regra de dados no Brasil. Rever quando a produção passar de 50 pessoas ativas, na etapa de Feedback (recomendado: é o que o plano gratuito e o backup no seu disco permitem, e o produto está em validação)
B. **RPO de 1 dia:** fazer o backup manual todo dia (`scripts/backup.sh`, cerca de 2 minutos), com o mesmo cuidado com o Brasil
C. **RPO de minutos:** passar a produção para o Supabase Pro (cerca de US$ 25 por mês) e ligar a recuperação para um ponto no tempo, que é um adicional pago; o backup semanal no seu disco continua
X. Other (please specify)

[Answer]: A
