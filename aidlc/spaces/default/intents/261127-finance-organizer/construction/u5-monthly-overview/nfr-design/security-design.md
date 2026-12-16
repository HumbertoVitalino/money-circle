# Desenho de Segurança — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:**
- `security-requirements.md`, `performance-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` em `construction/u5-monthly-overview/nfr-requirements/`.
- `functional-spec.md` da U5 (F1–F5 e "Pontos para o NFR Design").
- `LedgerPortV1`, `OrganizersPortV1`, `CategoriesPortV1` e `MonthlyOverviewPortV1` em `contract-summary`.

A U5 não cria tabela, política nem função no banco. Toda leitura usa o caminho da U1: a transação da pessoa, com a sessão dela e Row Level Security. Nenhum caso de uso usa chave de serviço.

## Isolamento (NFR3.23, NFR3.24)

| Leitura | Como fica isolada |
|---|---|
| Resumo e início | Cada porta do Ledger confere membro ativo (`requireActiveMembership`) e devolve `NOT_FOUND`; a tela mostra "não encontrado" |
| Saldos do seletor | A U5 lista os organizadores da pessoa por `listMyOrganizers` e só pede saldos desses ids; ids recebidos do navegador que não estão na lista são descartados antes de qualquer leitura |
| Exportação | Os organizadores vêm só de `listMyOrganizers`, nunca do pedido; organizadores de que a pessoa saiu não aparecem nessa lista |

## Exportação como ação protegida (NFR14.6)

O revisor dos requisitos apontou que um download por `GET` não passa pela conferência de origem do `proxy` (só métodos não seguros são conferidos) e que caminhos `/api/` não exigem sessão no `proxy`. Por isso:
- **Rota:** `POST /perfil/exportar`, fora de `/api/`. O Perfil envia um formulário, e o `proxy` confere a origem (NFR14.2) e a sessão como em qualquer rota do app.
- **Sessão no próprio manipulador:** o manipulador lê a identidade da sessão e responde 401 sem ela, sem depender só do `proxy`.
- **Resposta:** `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="orcabeto-lancamentos-AAAA-MM-DD.csv"`, `Cache-Control: no-store` e `X-Content-Type-Options: nosniff`. O arquivo não é guardado em lugar nenhum.

## CSV sem fórmula (NFR3.25)

Uma função pura formata cada célula. Para as células de texto (organizador, categoria, descrição, quem registrou), ela:
1. Põe um apóstrofo na frente quando o primeiro caractere é `=`, `+`, `-`, `@`, tabulação ou retorno de carro.
2. Põe a célula entre aspas, com as aspas internas dobradas, quando ela contém `;`, aspas ou quebra de linha.

A coluna de valor sai da formatação de centavos (BR19.10) e não passa pelo passo 1.

## Sem renda (NFR7.11)

O módulo `src/monthly-overview/` não importa nada de IncomeSplit. Um teste de dependências falha se algum arquivo do módulo importar `@/income-split`. O cabeçalho do CSV é uma constante testada.

## Registros, métricas e URLs (NFR7.12)

- O mês vai no endereço como `?mes=YYYY-MM`. Nenhum id de organizador vai na URL além do que a U3 já usa.
- O nome do arquivo leva só a data.
- Os registros seguem `observability-design.md`.

## Testes de segurança

1. Segunda pessoa pede o Resumo, o saldo e a exportação de um organizador da primeira; recebe "não encontrado", nada ou nenhuma linha dele (NFR3.23, NFR3.24).
2. Pessoa sai de um compartilhado e exporta; nenhuma linha dele (NFR3.24).
3. `POST /perfil/exportar` de outra origem recebe 403; sem sessão, 401 (NFR14.6).
4. Cada caractere inicial perigoso em cada coluna de texto, e um valor de saída intacto (NFR3.25).
5. Cabeçalho sem renda e o teste de dependências (NFR7.11).
