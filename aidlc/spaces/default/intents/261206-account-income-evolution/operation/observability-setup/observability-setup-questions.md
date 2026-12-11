# Perguntas — Observability Setup (intenção 261206)

**Entradas:**
- `construction/<unidade>/nfr-design/performance-design.md`, `security-design.md` e `reliability-design.md` de U1 a U7.
- `construction/<unidade>/infrastructure-design/monitoring-design.md` e `infrastructure-specification.md` de U1 a U7.
- `operation/deployment-execution/deployment-log.md` e `health-check-report.md`.
- `docs/operacao/observabilidade.md`.

**O que já existe e não volta a ser perguntado:**
- **Linha de registro JSON** por pedido nos registros da Vercel, com `correlationId`, `route`, `outcome`, `durationMs` e `errorType`. Os campos formam uma lista fechada e não levam dados pessoais.
- **A métrica `private.request_metric`**, guardada por 90 dias, com as consultas do dia em `observabilidade.md`.
- **Os códigos de rota das sete unidades** desta intenção, documentados em `observabilidade.md`.
- **A saúde:** `/api/saude`, `/api/saude/email` e `/api/saude/config`, conferidas pelo `deliver.yml` a cada publicação.
- **Os SLOs:**
  - 99% dos pedidos sem erro inesperado em 30 dias corridos;
  - 95% dos registros em até 700 ms em 30 dias;
  - 100% das conferências pós-publicação aprovadas em produção.
- **Rastreio:** não há rastreio distribuído. Tudo roda numa função da Vercel e numa chamada ao banco, ligadas pelo `correlationId` (`monitoring-design.md` de U7).

**O que mudou desde a decisão de não ter alertas (intenção 261127, Q6):**
- **Até agora:** todo alerta é a conferência de uma entrega (`entrega-homologacao`, CI vermelho), e o acompanhamento diário é você rodar a consulta à mão. Isso foi escolhido para o MVP em validação, quando só a homologação existia.
- **Com a promoção do PR #15:** a produção abre o cadastro para pessoas de fora (`liberacao.md`). Sem um alerta, uma queda da produção entre duas conferências só aparece quando você roda a consulta ou quando alguém reclama.
- **Regra da fase de Operação:** os limites de alerta precisam ficar abaixo do ponto em que o SLO é rompido, para dar tempo de agir.

---

## Q1. [Operação] Alerta automático para a produção

A. Dois alertas baratos, prontos antes da promoção, ambos sem enviar nenhum dado de pessoa:
   1. um monitor externo gratuito (por exemplo UptimeRobot), que chama `https://<produção>/api/saude` a cada 5 minutos e manda email depois de 2 falhas seguidas. Você cria a conta, e eu escrevo o passo a passo;
   2. um job diário do GitHub Actions no ambiente `producao` que roda a consulta do dia e falha quando a taxa de erros passa de 0,5% ou o p95 dos registros passa de 600 ms, abaixo dos limites do SLO. O GitHub manda email quando um job agendado falha.

   (recomendado: cobre a queda total em minutos e a piora lenta em um dia, sem serviço pago)
B. Só o job diário do GitHub Actions, sem serviço externo
C. Manter como a Q6 decidiu: sem alerta automático, com a consulta diária feita por você
X. Other (please specify)

[Answer]: A
