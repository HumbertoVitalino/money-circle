# Desenho de Observabilidade — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos: NFR13.1–NFR13.6 e NFR11.3 de `construction/u1-walking-skeleton/nfr-requirements/observability-requirements.md` e `security-requirements.md`.
- Stack: só os registros da Vercel (Q6 de NFR Requirements), conforme `tech-stack-decisions.md`.
- Erros: `Result` e `DomainError` de `inception/contract-design/contract-summary.md`.
- Regra BR5.2 de `construction/u1-walking-skeleton/functional-design/functional-spec.md`.

## Linha de registro

Cada pedido ao servidor escreve uma linha JSON na saída padrão, que a Vercel guarda nos registros do projeto:

```json
{"ts":"2026-11-28T15:00:00.000Z","level":"info","correlationId":"9f1c…","route":"action:recordTransaction","outcome":"ok","durationMs":212}
```

**Campos permitidos (lista fechada):**
- `ts`;
- `level` (`info`, `warn` ou `error`);
- `correlationId`;
- `route`, o nome da ação ou da rota, nunca a URL com parâmetros;
- `outcome`, que vale `ok`, o código do `DomainError` ou `unexpected`;
- `errorType`, o nome da classe do erro, só em `unexpected`;
- `durationMs`.

**Campos fora da lista:** qualquer outro campo é descartado pelo registrador antes de escrever. Assim, um nome, email, valor, descrição, token ou senha nunca chega ao registro, mesmo que um código tente (NFR13.1). A mensagem de erro e a pilha também não são escritas, porque podem conter dados. Fica só o tipo.

**Identificador de correlação:** é gerado no início de cada pedido pelo intermediário do servidor. É devolvido ao navegador no cabeçalho da resposta e mostrado na mensagem de erro inesperado (NFR13.2).

## Métricas guardadas no banco (achado da revisão desta etapa)

**Por que no banco:** os registros da Vercel no plano gratuito ficam guardados por pouco tempo, cerca de uma hora segundo a documentação do produto. O B1 confere esse prazo. Por isso, os indicadores não dependem só deles.

**Como cada ação grava a sua métrica:**
- Depois de responder, cada ação do servidor e cada rota de autenticação chama `private.record_metric(route, outcome, duration_ms)` pelo caminho sem pessoa (`security-design.md`, seção 3).
- A chamada usa o recurso do Next.js de executar trabalho depois de enviar a resposta, para não somar tempo ao pedido.
- Se ela falhar, a falha é só registrada, e o pedido não é afetado.

**A tabela `private.request_metric`:**
- Guarda dia, rota, resultado e duração, sem nenhum dado pessoal.
- As linhas com mais de 90 dias são apagadas pela própria função.
- Os registros da Vercel continuam para olhar um erro na hora.

## Indicadores

| Indicador | Como é obtido | Requisito |
|---|---|---|
| Saúde | `/api/saude` responde 200 depois de cada publicação; o teste ponta a ponta de homologação começa por ele | NFR13.4, NFR9.6 |
| Taxa de erros inesperados | Por dia, as linhas de `private.request_metric` com `outcome = 'unexpected'` sobre o total; a consulta SQL fica em `docs/operacao/observabilidade.md` e roda pela CLI com a sua credencial | NFR13.5 |
| Tempo do registro | Percentil 95 de `duration_ms` nas linhas com `route = 'action:recordTransaction'`, pela mesma consulta | NFR13.6, NFR1.3 |

**Sem alertas e sem rastreio distribuído no MVP:**
- **Rastreio:** a aplicação é um só processo por pedido, e o identificador de correlação basta para seguir um pedido.
- **Alertas:** não há serviço de alertas no plano escolhido. A taxa de erros é conferida por você uma vez por dia.

## Saída do `npm run verify` (NFR11.3)

**Como o script roda:** cada etapa roda em sequência e imprime o seu nome e o resultado. A primeira falha para o script com código de saída diferente de zero e diz qual etapa falhou:
1. tipos;
2. lint;
3. formatação;
4. unidade;
5. integração;
6. ponta a ponta;
7. cobertura.
