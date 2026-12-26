# Visão de negócio

## Propósito

O money-circle (nome do produto: **Orçabeto**) é um organizador financeiro pessoal e de casal que torna registrar um gasto tão simples quanto anotar um lembrete. Cada pessoa tem um espaço pessoal ("Pessoal") e pode criar organizadores compartilhados, convidar outras pessoas por email e controlar o dinheiro em conjunto. A interface é em português do Brasil, os valores são em reais (BRL) e os dados dos usuários ficam no Brasil (Supabase em `sa-east-1`, funções da Vercel em `gru1`).

A primeira entrega (intenção 261127, sete unidades U1 a U7) está publicada em homologação desde 2026-12-05; a intenção 261206-account-income-evolution acrescentou as unidades U1 a U4 da fatia 1 ("Núcleo"), integradas em `develop` (commit `03d7278`), e a U5 da fatia 2 (cartões compartilhados, fatura, pagamento e repasse; PR #11, presente no commit `5a798c4`). A intenção 261209-homologation-quick-wins (paleta "Grafite e coral", folhas acima do teclado, meses futuros na Início e no Resumo, valor da parcela) também está no código desse commit. A produção ainda depende dos passos listados em `docs/operacao/ambientes.md`, seção 8.

Nota de 2026-12-11 (intenção 261211-sales-landing-page, commit `faf3f4f`): nas pastas lidas, já estão no código as entregas da intenção 261209-usability-quick-wins (barra de navegação inferior `BottomNav`, botão (+) do registro rápido no Painel, toast que nomeia a fatura com "Ver fatura" e o texto novo das boas-vindas), as U6 (caixinhas de investimento, `src/savings/`, tela `/investimentos`) e U7 (VR/VA, `src/benefits/`, tela `/vr-va`) da intenção 261206, só percorridas, e a versão `2026-12-v2` da política de privacidade (em vigor desde 2026-12-10), que cobre rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado. O produto hoje é gratuito: os termos de uso em vigor (`2026-12-v1`) dizem que o serviço é oferecido "como está, sem custo". Não existe no código nenhum conceito de plano, preço, assinatura, cobrança ou período de teste (busca em `src/` em 2026-12-11; "plano contratado" na política fala do plano dos fornecedores, e a variante `gold` do `Button`, "reservada para o premium", só aparece num teste).

Nota de 2026-12-13 (intenção 261213-pre-release-admin, commit `1272e9c`): a intenção 261211-sales-landing-page já está no código (página de apresentação pública em `src/app/_landing/`, commit `4de02c7`, e política de privacidade `2026-12-v3`, em vigor desde 2026-12-11, com a seção de cookies). A produção ainda não foi publicada.

Nota de 2026-12-14 (intenção 261214-brand-identity, commit `7a7a559`): a intenção 261213-pre-release-admin já está no código nas pastas lidas: o painel administrativo `/admin` (`src/app/(app)/admin/`, que responde "página não encontrada" a quem não é administrador), `/cartoes`, `/investimentos` e `/admin` em `PROTECTED_PREFIXES` do `proxy` e o link "Enviar sugestão ou relatar problema" no Perfil (`mailto:contato@orcabeto.com.br`). A produção ainda não foi publicada.

Nota de 2026-12-16 (intenção 261215-keyboard-and-date, commit `db1bd1d` com a árvore de trabalho): a intenção 261214-brand-identity está no meio do caminho na branch `feature/brand-identity-rest`. Já têm commit a folha comum `Sheet` e os componentes na identidade "Aconchego" (U3, commit `e7896e1`) e os emails e o kit da marca (U5); a passagem das telas e do registro rápido para a identidade nova (U4) está na árvore de trabalho, sem commit. As fontes agora são Shantell Sans (títulos) e Atkinson Hyperlegible Next (leitura), e `design-system/` ficou só com um `README.md` que a declara obsoleta e aponta para `docs/marca/`. As regras de negócio não mudaram.

Nota de 2026-12-20 (intenção 261220-guided-onboarding, commit `5bd57e3`): a intenção 261214-brand-identity está completa em `develop` (PR #22, commit `5171036`) e a 261215-keyboard-and-date está no código da branch `feature/keyboard-date-amount` (commit `d290546`): folhas acima do teclado do iPhone, "Novo gasto" sem abrir o teclado, linha "Quando" com "Hoje", "Ontem" e "Outra data", e valores digitados a partir dos centavos. Onde uma nota de 2026-12-16 diz que isso falta, vale esta.

## Conceitos do domínio

| Conceito | O que é hoje no código |
| --- | --- |
| Pessoa / conta | `app.user_profile` (nome de exibição e email verificado), com a credencial no Supabase Auth. Ativada na primeira entrada, depois do aceite da política de privacidade e dos termos de uso. |
| Organizador | Espaço de lançamentos. `kind = 'personal'` (um por pessoa, "Pessoal", nunca compartilhado) ou `kind = 'shared'` (criado pela pessoa, com convidados). "Organizador" é a palavra da tela; "separador" não existe em nenhum texto do produto, e "espaço" aparece em alguns como sinônimo (verificado em 2026-12-20). |
| Vínculo (membership) | Liga uma pessoa a um organizador com papel `owner` ou `member` e estado `active` ou `ended`. É a base de todo o isolamento de dados e o autor dos lançamentos. Ao terminar, perde a pessoa e o nome (aparece como "ex-membro"). |
| Convite | Convite pendente por email para um organizador compartilhado, válido 7 dias, com o código guardado só como SHA-256. Só vale para o email convidado; qualquer membro ativo convida; até 10 envios por pessoa em 24 h, 1 por convite a cada 10 minutos e 100 por dia no produto inteiro. Aceito, cancelado ou vencido, é apagado, sem avisar ninguém (relido em 2026-12-20). |
| Boas-vindas | Tela única, só sobre renda e patrimônio, mostrada ao chegar ao Painel enquanto a pessoa não tem fonte de renda, nem patrimônio, nem tocou em "Fazer depois" (`app.user_profile.welcome_deferred_at`, escrita uma vez e nunca desfeita). É o único estado de primeiro uso guardado; não há marca de "primeiros passos" (2026-12-20). |
| Categoria | Por organizador e por tipo (gasto ou entrada). Lista padrão: 10 de gasto (Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer, Educação, Contas, Compras, Outras) e 5 de entrada (Salário, Freelance, Rendimentos, Presentes, Outras). |
| Lançamento | Gasto ou entrada de um organizador, em centavos inteiros, com data, categoria, descrição opcional e autor (o vínculo de quem registrou). |
| Série recorrente | Lançamento repetido todo mês no mesmo dia; as ocorrências são escritas pelo banco quando o mês é aberto ("garantir o mês"). |
| Compra parcelada | Gasto no cartão em 2 a 24 parcelas; o mês da primeira parcela depende do dia de fechamento do cartão. |
| Cartão | Cartão de crédito **da pessoa**, com nome e dia de fechamento. Desde a U5 de 261206 (módulo `src/cards/`), pode ser compartilhado com um convidado e tem **fatura por mês**, situação (`open`, `partially-paid`, `paid`), pagamentos da dona e repasses do convidado. Atualizado em 2026-12-09 (intenção 261209-usability-quick-wins); a versão anterior desta linha dizia que não existia fatura. |
| Mês da fatura e mês em que o gasto conta | Um gasto no cartão entra na fatura do mês da compra até o dia de fechamento, e na do mês seguinte depois dele (`app.invoice_month`, `invoiceMonth`). Todo leitor de mês conta esse gasto no **mês da fatura** (`transaction.counting_month`); sem cartão, no mês da data. Ver `architecture.md`, Interação 9. |
| Marca de divisão | Em gasto de organizador compartilhado: `split` ("dividida", padrão) ou `individual`. Entradas e o Pessoal não têm marca. |
| Renda mensal | Renda de **um vínculo** em **um organizador compartilhado** e **um mês** (`app.monthly_income`), informada à parte, só para a Divisão. Não é um lançamento. |
| Preferência de renda | Consentimento e visibilidade (`proportion`, padrão, ou `amount`) de um vínculo (`app.income_sharing_settings`). |
| Divisão do mês | Cotas dos gastos "divididos" do mês proporcionais às rendas dos membros ativos, calculadas pelo banco. Estados: `frozen`, `missing`, `no-split`, `complete`. |
| Mês congelado | Divisão guardada (`app.split_snapshot` e `app.split_snapshot_share`) quando um membro sai, é removido, exclui a conta ou retira o consentimento. |
| Saldo do mês | Entradas menos gastos de um organizador num mês (BalanceCard), a partir dos lançamentos. |
| Texto legal (versão) | Política de privacidade e termos de uso, cada versão um arquivo Markdown imutável em `src/account/legal/<tipo>/<versão>.md`, com data de vigência no fuso de Brasília (`LEGAL_DOCUMENTS` em `catalog.ts`). A versão atual de cada tipo é a de vigência mais recente já alcançada; quem aceitou outra volta para "Antes de começar". Verificado em 2026-12-11. |
| Tema | Preferência de aparência deste navegador: "Automático" (padrão, segue o aparelho), "Claro" ou "Escuro", guardada só no cookie `theme` (BR21.15), nunca no servidor nem como dado pessoal; escolhida hoje só no Perfil. Verificado em 2026-12-14. |
| Data do gasto | Data civil (`YYYY-MM-DD`, fuso de São Paulo) do lançamento. No registro rápido começa em hoje (ou num dia do mês futuro mostrado na Início) e vai até o mesmo dia 12 meses à frente. Fica à vista na linha "Quando", com "Hoje", "Ontem" e "Outra data"; o organizador tem um controle próprio. Atualizado em 2026-12-20 (a versão de 2026-12-16 dizia que a data só aparecia na linha "Hoje · [organizador]"); ver `component-inventory.md` (UiKit, "Campos de data"). |

## Funcionalidades existentes (por unidade da entrega anterior)

- **U1, acesso e registro mínimo**: criar conta com email e senha, confirmar por link, entrar, ativação com espaço "Pessoal" e categorias padrão, registro rápido de um gasto, lista do mês paginada.
- **U2, categorias**: criar, renomear, arquivar e restaurar categorias; ordem do registro rápido pelas mais usadas.
- **U3, organizadores compartilhados**: criar organizador, trocar de organizador (com saldos), convidar por email (cotas diárias), aceitar convite, sair, remover membro, excluir organizador, passagem de dono para o membro mais antigo.
- **U4, lançamentos completos**: entrada ou gasto, data, descrição, desfazer em 5 s, edição e exclusão, séries recorrentes ("só este mês" ou "este e os próximos"), compras parceladas, cartões (criar, renomear, mudar dia de fechamento, arquivar).
- **U5, visão do mês**: BalanceCard na Início, navegação de mês compartilhada, aba Resumo (totais, barras por categoria, últimos 6 meses), saldos no seletor de organizador, exportação CSV dos lançamentos.
- **U6, divisão por renda**: aba Divisão (só em organizador compartilhado com 2 ou mais membros ativos), informar renda do mês com sugestão do mês anterior, consentimento, escolha de visibilidade, faixa de renda pendente na Início, marca "dividida"/"individual", congelamento na saída, "Parar de usar minha renda".
- **U7, conta e privacidade**: aceite versionado de política e termos (tela "Antes de começar"), entrar com Google, recuperação de senha, sessão com expiração por 30 dias de inatividade, tema, "Privacidade e dados", sair, excluir conta (tudo ou nada), tarefas agendadas de limpeza.

## Regras de negócio que moldam a próxima evolução

- Dinheiro é sempre centavo inteiro (ou decimal exato), nunca ponto flutuante; limite de R$ 9.999.999,99 por valor.
- Cada tabela do banco isola os dados por Row Level Security; quem não é membro ativo recebe "não encontrado", nunca uma pista de que o organizador existe.
- A renda escondida de um membro nunca sai do banco para outro membro (ADR-005, BR20.12); só a função `app.month_split` lê as rendas dos outros.
- O consentimento de uso da renda é dado por organizador ("Concordo em usar minha renda só para calcular a divisão deste organizador").
- O CSV de exportação nunca leva dados de renda (FR9.1).
- Eventos de domínio carregam só identificadores, nunca nome, email ou valor.
- Uma versão publicada de um texto legal nunca muda; qualquer mudança é uma versão nova, com data de vigência, e pede o aceite de novo de toda conta (BR21.4, BR21.23).
- Nenhum dado pessoal é vendido nem usado para anúncios (política `2026-12-v2`, "Para que usamos").
- O nome da gata mascote nunca aparece em textos do produto; ela aparece só como desenho (regra do projeto, aprendida em 2026-12-14). Vale também para texto alternativo, `aria-label` e títulos de ilustração.
- A data de um gasto vai até o mesmo dia 12 meses à frente (BR14.2, `validateOccurredOn` no domínio e `maxDate` na tela); não há limite para trás no registro rápido.

## Evolução da intenção 261206-account-income-evolution (U1 a U5, já no código)

Verificado nas pastas varridas em 2026-12-09 (detalhes em `component-inventory.md`). Onde a tabela "Conceitos do domínio" acima fala em lançamento de entrada, renda por vínculo, marca `split`/`individual` e saldo "entradas menos gastos", vale o que segue:

- **U1, renda da pessoa**: os organizadores guardam só gastos (`TransactionKind = "expense"`; `validateKind` recusa entrada com `kind.expenseOnly`); o registro rápido não tem mais "Saída / Entrada". A renda passou a ser da pessoa, em Perfil > Rendimentos (`src/personal-income/`: fontes de renda com valor padrão por mês).
- **U2, ajustes do mês**: entradas do mês, ajustes por fonte e entradas avulsas na tela de Rendimentos (`MonthIncomeDialog`, `OneOffIncomeForm`).
- **U3, "De quem é"**: a marca `split`/`individual` deu lugar a `ownership` (`split` "Dividida", `author` "Só de quem lançou", `member` "Só de [nome]", com confirmação `pending`/`confirmed`/`refused` decidida pelo banco), escolhida em `OwnershipChoice` dentro de "Mais opções"; Pendências decide os gastos recusados ou pendentes.
- **U4, saldo da pessoa e painel**: patrimônio inicial (`StartingWealthForm`), saldo do mês da pessoa (`src/personal-balance/`), Painel (`/painel`) com blocos por organizador e categoria, "Gastos do mês" (`/painel/gastos`), Pendências (`/pendencias`) e boas-vindas (`/boas-vindas`). O topo de cada organizador mostra "Saídas do mês" e "Minha parte".
- **U5, cartões compartilhados** (verificado em 2026-12-09, intenção 261209-usability-quick-wins): tela `/cartoes` (seus cartões com "(seu)", os compartilhados com você com "(de [nome])", convites recebidos, arquivados), fatura `/cartoes/[cardId]/fatura?mes=` com total, situação, "Pago", "Falta pagar" e, com compartilhamento, parte do convidado, repasse e "Falta repassar"; bloco "Cartões" no Painel; escolha do cartão em qualquer gasto do registro rápido (começa em "Sem cartão") com a prévia "Entra na fatura de [mês]". `/perfil/cartoes` redireciona para `/cartoes`.
- **U6, investimentos** (só percorrido em 2026-12-11): caixinhas da pessoa com aplicar e resgatar (`src/savings/`, `SavingsPortV1`, migração `20261210114600_u6_savings.sql`), tela `/investimentos` e bloco "Investimentos" no Painel; o patrimônio total soma saldo e caixinhas.
- **U7, VR/VA** (só percorrido em 2026-12-11): benefícios VR e VA da pessoa com recargas e a marca "Pago com" nos gastos (`src/benefits/`, `BenefitsPortV1`, migração `20261211023306_u7_benefits.sql`), tela `/vr-va` com "Lançar gasto" em cada benefício ativo (o mesmo `PanelQuickAdd`, com `launch`), bloco "VR/VA" no Painel; gasto pago com VR/VA é só da pessoa e fica fora da Divisão.

## Contexto para a intenção 261220-guided-onboarding

Pedido da pessoa (2026-12-20), nas palavras dela: "o pessoal está passando por muitas dificuldades no fluxo inicial, convidar o parceiro criar o separador, precisamos criar um processo de onboarding para que fique simples e compreensivel da pessoa entender". "Separador" deve ser o organizador compartilhado (inferência pelo contexto; a palavra não existe no produto e precisa ser confirmada). Varredura focada na entrada, nas boas-vindas, no convite e nas telas do organizador, no commit `5bd57e3`. Cada achado está registrado uma vez, no artefato indicado; as telas, uma a uma, com os textos, estão no `developer-scan.md` da intenção:

1. **As boas-vindas só falam de renda e patrimônio**: nenhuma tela do primeiro uso cita organizador compartilhado, convite ou Divisão. Ver `architecture.md` (Interação 20).
2. **Criar e convidar são dois caminhos separados e escondidos**: 4 toques e 1 campo para criar, mais 3 toques e 1 campo para convidar, sem ligação entre os dois. Ver `component-inventory.md` (Web App, "Primeiro uso e convite").
3. **O convite só sai por email e o convidado chega a "Entrar"**, mesmo sem ter conta; quem cria a conta por email passa por dois emails e termina sem uma tela que diga que entrou. Ver `architecture.md` (Interação 21).
4. **Entrar com Google com um convite aberto perde o convite** (achado por leitura, não reproduzido). Ver `code-quality-assessment.md` (dívida 34).
5. **A Divisão é invisível até a segunda pessoa aceitar**, e depois pede de cada uma a renda no perfil e o consentimento no organizador, em telas diferentes. Ver `component-inventory.md` (Web App, "Primeiro uso e convite").
6. **Quase todo passo de um guia pode ser derivado dos dados de hoje**; falta expor o convite pendente na `OrganizersPortV1`. Ver `api-documentation.md` (seção 4).
7. **Restrições e testes que fixam o fluxo**: aceite legal antes de tudo, RLS e funções restritas, conta fixa de homologação. Ver `code-quality-assessment.md` (Riscos para a intenção 261220-guided-onboarding).

## Contexto para a intenção 261215-keyboard-and-date

Nota de 2026-12-20: os dois pedidos estão no código (commit `d290546`); os itens 2, 3 e 4 abaixo descrevem o estado anterior. O estado de hoje está em `component-inventory.md` (UiKit, "Folha comum, teclado e data" e "Campos de data").

Pedido da pessoa (2026-12-15), duas correções rápidas no celular: (1) ao abrir a folha de preencher um gasto, a folha sobe e o teclado cobre os campos, e não dá para ver o que se digita; (2) preencher a data do gasto não é intuitivo, talvez junto da identidade visual em andamento (intenção 261214-brand-identity). Varredura focada na folha comum, no teclado e nos campos de data, dentro de `src/ui-kit/`, `src/app/` e `design-system/`, no commit `db1bd1d` com a árvore de trabalho. Cada achado está registrado uma vez, no artefato indicado:

1. **A folha de "Novo gasto" é o `QuickAdd` dentro do `Sheet` comum**, aberto pelo (+) da Início e do Painel (e por "Lançar gasto" do VR/VA); o mesmo `Sheet` serve às 13 folhas com campos. Ver `component-inventory.md` (UiKit, "Folha comum, teclado e data").
2. **O teclado abre sozinho enquanto a folha sobe**: o `Sheet` põe o foco no primeiro campo ao abrir, que no `QuickAdd` é o valor com teclado numérico, e a folha está presa à base da viewport de layout. O tratamento de teclado da intenção 261209 (`interactiveWidget: "resizes-content"` e o `ViewportFit`) cobre o Android e deixa o iOS de fora; a causa provável é hipótese até ser vista num aparelho. Ver `architecture.md` (Interação 18).
3. **A data fica escondida**: só aparece depois de tocar em "Hoje · [organizador]", que junta data e organizador num botão com cara de texto, e é um `<input type="date">` nativo, diferente em cada sistema. Há seis campos de data no produto, cada um com os seus limites e sem componente comum; só dois usam o estilo de campo comum. Ver `architecture.md` (Interação 19) e `component-inventory.md` (UiKit, "Campos de data").
4. **Testes e trabalho em andamento**: o foco no primeiro campo, a data atrás de "Hoje · Casa" e o teclado emulado estão fixados em testes, e a U4 da intenção 261214 mexe nos mesmos arquivos sem commit. Ver `code-quality-assessment.md` (Riscos para a intenção 261215-keyboard-and-date).

## Contexto para a intenção 261214-brand-identity

Pedido da pessoa (2026-12-14), a partir de retornos antes da primeira subida para a produção: dar ao Orçabeto uma identidade de marca própria (tokens claro e escuro, tipografia, logo, ilustrações e animações), uma página de apresentação nova, o redesenho de todas as telas do aplicativo e uma troca rápida de tema com sol e lua, sem mudar nenhuma regra de negócio. Varredura focada na camada visual (`src/ui-kit/`, `src/app/`, `design-system/`) no commit `7a7a559`. Cada achado está registrado uma vez, no artefato indicado:

1. **Uma só fonte de cor**: toda cor da interface sai de `src/ui-kit/tokens.css` (claro, escuro do aparelho e escuro escolhido) e chega aos componentes pelo `@theme inline` de `src/app/globals.css`; trocar os valores muda quase todo o aplicativo de uma vez. As exceções que leem cores fixas ou tokens crus (marca, favicon, imagem de compartilhamento, barra do navegador, celular da apresentação, sobreposições dos diálogos, emails) estão listadas. Ver `technology-stack.md` (Tokens e temas).
2. **Tipografia sem escala**: Fraunces (títulos) e Inter (interface) vêm de `next/font/google` e são servidas pela aplicação; os tamanhos são escritos em pixels em cada componente, sem uma escala nomeada. Ver `technology-stack.md` (Tipografia).
3. **Marca em quatro cópias**: o símbolo da moeda com "ç" está desenhado no `BrandLockup`, no favicon, na imagem de compartilhamento e nos SVG do protótipo, estes ainda verdes e dourados. Não há ilustração nem mascote no código; as imagens da apresentação são capturas reais das telas atuais. Ver `technology-stack.md` (Marca e ativos) e `component-inventory.md` (Design System Reference).
4. **Movimento quase ausente**: só a abertura e alguns detalhes da apresentação, setas que giram e blocos de carregamento se movem; folhas, diálogos, toast e troca de tema aparecem de uma vez; o movimento reduzido é respeitado de forma global. Ver `technology-stack.md` (Movimento e animações).
5. **Tema com três opções, só no Perfil**: "Automático", "Claro" e "Escuro" num grupo de opções; o cookie é lido pelo servidor antes da primeira pintura. Um atalho sol e lua de dois estados precisa decidir o que fazer com "Automático" e onde fica nas páginas sem sessão. Ver `architecture.md` (Interação 16).
6. **Três cascas de página e nenhum 404 próprio**: coluna de até 480 px com a barra inferior no grupo `(app)`, a mesma coluna sem barra nas páginas de conta, e uma casca própria de até 1200 px na apresentação; o "não encontrado" usa a página padrão do Next.js. Ver `component-inventory.md` (Web App, Mapa visual das rotas).
7. **Testes que fixam a identidade atual**: valores de token, contraste, classes conferidas em testes de componente, o tema por teclado num ponta a ponta, o axe nos dois temas e o Lighthouse da apresentação com nota mínima. Ver `code-quality-assessment.md` (Riscos para a intenção 261214-brand-identity).
8. **O navegador só aceita a própria origem**: fontes, imagens, ilustrações e animações novas precisam ser servidas pela própria aplicação. Ver `technology-stack.md` (Restrições do navegador para a camada visual).

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): os itens 2 e 4 estão superados no código lido. Há uma escala de texto nomeada (`type-display`, `type-title`, `type-section`, `type-sheet`, `type-body`, `type-label`, `type-caption` em `globals.css`), as fontes são Shantell Sans e Atkinson Hyperlegible Next, e folhas, sobreposições, toast e cartões têm movimento só em CSS (`motion-sheet`, `motion-overlay`, `motion-notice`, `motion-settle`, `motion-press`), desligado por inteiro com "reduzir movimento". Ver `technology-stack.md` (nota de 2026-12-16).

## Contexto para a intenção 261213-pre-release-admin

Pedido da pessoa (2026-12-13), antes da primeira subida para a produção: proteger `/cartoes` e `/investimentos` no `proxy`; números diários do funil (cadastros, aceites, organizadores compartilhados, convites aceitos e primeiro gasto) junto do alerta `indicators.yml`; duas frases da página de apresentação ("Grátis durante o lançamento" e "Seus dados financeiros ficam guardados no Brasil"); um link "Enviar sugestão ou relatar problema" no Perfil para `contato@orcabeto.com.br`; e um painel administrativo para acompanhar os dados que viabilizam a ideia. Varredura focada no commit `1272e9c`. Cada achado está registrado uma vez, no artefato indicado:

1. **`/cartoes` e `/investimentos` escapam do `proxy`** (confirmado): não estão em `PROTECTED_PREFIXES`; a página só confere a identidade, sem aceite das versões atuais e sem a inatividade de 30 dias pelo cookie. Ver `architecture.md` (Interação 14) e `code-quality-assessment.md` (item 21 e Riscos para a intenção 261213-pre-release-admin).
2. **Não existe administrador**: nenhum papel, tela, variável de ambiente nem tabela de administração; o operador só age fora da aplicação, como dono do banco (scripts na máquina da pessoa e o fluxo de indicadores). Ver `architecture.md` (Key Design Decisions, "Acesso ao banco e operador").
3. **O alerta diário só mede saúde técnica**: `scripts/check-daily-indicators.mjs` lê `private.request_metric` (erros inesperados e p95 do registro), só em `main` e na produção. Ver `architecture.md` (Interação 15) e `component-inventory.md` (Operations Scripts).
4. **Os dados do funil existem, mas o passado se perde**: convite aceito é apagado, vínculo encerrado perde a pessoa, conta excluída leva o aceite e o perfil, conta não ativada some em 7 dias. Ver `dependencies.md` (Dados do funil).
5. **Textos da apresentação num arquivo só** (`src/app/_landing/landing-content.ts`) e **itens do Perfil por registro** (`ProfileItemV1`). Ver `code-structure.md` (Arquivos centrais para a intenção 261213-pre-release-admin).

## Contexto para a intenção 261211-sales-landing-page

Pedido da pessoa: "queria fazer algo para viabilizar a venda, começar com uma landpaging eu acho". Varredura focada na superfície pública em 2026-12-11. Cada achado está registrado uma vez, no artefato indicado:

1. **Não há página pública de apresentação**: `/` só redireciona para `/painel`, e quem não tem sessão acaba em `/entrar`. As únicas páginas sem sessão são entrar, criar conta, recuperar senha e os dois textos legais. Ver `architecture.md` (Interação 13) e `api-documentation.md` (seção 3).
2. **A política de segurança do navegador só aceita a própria origem**: imagens, fontes, scripts (análise de visitas, chat, pagamento), vídeos incorporados e formulários de terceiros são bloqueados. Ver `architecture.md` (Key Design Decisions, "Superfície pública e CSP").
3. **Vender muda os termos**: os termos em vigor dizem "sem custo"; cobrar exige uma versão nova dos termos (e talvez da política), que manda toda conta de volta para "Antes de começar". Ver `code-quality-assessment.md` (Riscos para a intenção 261211-sales-landing-page).
4. **Marca e estilo já disponíveis no código**: marca em SVG (`BrandLockup`), frase "Seu dinheiro, em ordem. Sozinho ou junto.", fontes Fraunces e Inter servidas pela própria aplicação, paleta "Grafite e coral" em temas claro e escuro. Faltam favicon, imagem de compartilhamento e metadados de busca. Ver `technology-stack.md` (Tokens e temas; Metadados e ativos públicos).
5. **Uma só casca de página, pensada para o celular**: `AppShell` é uma coluna de até 480 px. Ver `component-inventory.md` (UiKit).
6. **Qualquer fornecedor novo muda a política de privacidade**: a política `2026-12-v2` lista quem recebe dados (Supabase, Vercel, Brevo, Google) e diz "Não vendemos dados, não mostramos anúncios e não usamos os seus dados para outros fins". Uma ferramenta de análise de visitas, de captura de contatos ou de pagamento entra como versão nova da política. Ver `code-quality-assessment.md` (Riscos para a intenção 261211-sales-landing-page).
7. **Nenhuma captura de interesse fora do cadastro**: o único formulário público que guarda algo é "Criar conta"; não há lista de espera, contato comercial nem registro de origem da visita. Ver `api-documentation.md` (seção 1).

Nota de 2026-12-14 (intenção 261214-brand-identity): os itens 1 e 4 estão superados no código; `/` mostra a apresentação ao visitante, e favicon, imagem de compartilhamento, `robots` e `sitemap` existem (ver `technology-stack.md`, Metadados e ativos públicos).

## Contexto para a intenção 261209-usability-quick-wins

Pedido da pessoa: um pacote rápido de usabilidade nas telas existentes, achado num passeio pelo produto. Cada achado está registrado uma vez, no artefato indicado:

1. **Compra parcelada que "some"**: o gasto no cartão conta no mês da fatura; o registro termina com o toast genérico "Gasto registrado.", a lista só recebe o item novo se a data for do mês mostrado, a linha do cartão mostra a fatura do mês do calendário (não a fatura aberta) e o Painel não vai a meses futuros. Ver `architecture.md` (Interação 9) e `code-quality-assessment.md` (Riscos para a intenção 261209-usability-quick-wins).
3. **Painel sem "+"**: o registro rápido só existe na Início, preso ao organizador atual. Ver `architecture.md` (Interação 10) e `code-structure.md` (Arquivos centrais para a intenção 261209-usability-quick-wins).
4. **Navegação que some**: não há navegação comum; cada tela monta a sua volta, e `/cartoes` não tem nenhuma. Ver `architecture.md` (Interação 11) e `component-inventory.md` (Web App).
5. **Boas-vindas com texto de migração**: "Bem-vindo ao novo Orçabeto" e "Agora sua renda e seu patrimônio ficam no seu perfil…" aparecem também para quem acabou de criar a conta. Ver `component-inventory.md` (Web App).
6. **"Registrar" desativado sem motivo**: falta categoria e nenhum texto diz isso. Ver `component-inventory.md` (UiKit).
7. **Cartão escondido**: a escolha do cartão fica em "Mais opções", fechado, com "Sem cartão" de início. Ver `component-inventory.md` (UiKit).
9. **"R$ 0,00" no gasto aguardando confirmação**: a linha do Painel mostra o que conta para a pessoa, que é zero enquanto o gasto não é confirmado. Ver `architecture.md` (Interação 12).

Nota de 2026-12-11 (intenção 261211-sales-landing-page): os pedidos 3, 4 e 5 e a confirmação do pedido 1 estão no código lido (`PanelQuickAdd` com o (+) no Painel; `BottomNav` com Painel, Lançamentos, Cartões e Perfil; boas-vindas "Bem-vindo ao Orçabeto" para quem acabou de chegar; toast "Compra lançada na fatura de [mês]." ou "N parcelas a partir da fatura de [mês]." com "Ver fatura" por 8 s, `recorded-toast.ts`). O Painel continua sem meses futuros (`panelMonthOf`); os pedidos 6, 7 e 9 não foram revarridos.

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): os pedidos 6 e 7 estão no código lido. O `QuickAdd` mostra o primeiro motivo que falta acima de "Registrar", inclusive "Escolha uma categoria" (`amount-hint`), e o cartão é um seletor visível na linha de "Hoje · [organizador]" (`record-card`), começando no cartão lembrado neste aparelho.

## Contexto para a intenção 261209-homologation-quick-wins (histórico)

Pedido da pessoa: ajustes rápidos de homologação numa entrega curta. Nota de 2026-12-09 (intenção 261209-usability-quick-wins, só percorrido): os quatro pedidos estão no código do commit `5a798c4` (paleta "Grafite e coral" em `tokens.css`, `interactiveWidget: "resizes-content"` e a utilidade `sheet-fit`, `lastMonth` no `MonthNav` da Início e do Resumo, "Valor total | Valor da parcela"). Cada achado está registrado uma vez, no artefato indicado:

1. **Nova identidade visual "Grafite e coral"** (temas claro e escuro, no lugar do verde): a paleta não existe em nenhum arquivo do repositório; o verde está nos tokens de `src/ui-kit/tokens.css` e em poucas exceções cruas. Ver `technology-stack.md` (Tokens e temas) e `code-quality-assessment.md` (Riscos para a intenção 261209-homologation-quick-wins).
2. **Campos de modais escondidos pelo teclado do celular**: todas as folhas inferiores com campos usam o mesmo posicionamento fixo, sem tratamento de teclado virtual. Ver `architecture.md` (Interação 7) e `component-inventory.md` (UiKit).
3. **Navegar para meses futuros até o mês da última parcela ou lançamento**: hoje toda tela para no mês atual (`resolveMonth`, `MonthNav` e mais cinco regras próprias). Ver `architecture.md` (Interação 8) e `api-documentation.md` (seção 3).
4. **Compra parcelada informando o valor da parcela ou o total**: hoje só o total é digitado e guardado. Ver `architecture.md` (Interação 1) e `api-documentation.md` (seção 1).

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): o pedido 2 voltou como pedido da intenção 261215; o tratamento que existe hoje e o que ele não cobre estão em `architecture.md`, Interação 18.

## Lacunas registradas antes da intenção 261206-account-income-evolution (histórico)

A intenção leva renda, patrimônio, saldo, investimentos e VR/VA para o nível da pessoa, cria um painel geral, cartões compartilhados com pagamento de fatura e repasse, e "de quem é o gasto" (dividido, só meu, só da outra pessoa, com confirmação). No código daquele momento (commit `51408f3`; renda por pessoa, patrimônio inicial e saldo, painel e "de quem é" foram tratados pelas U1 a U4 acima, e fatura e cartão compartilhado pela U5; investimentos e VR/VA ficam para as próximas fatias, conforme o comentário de `src/app/(app)/painel/page.tsx`):

- não há renda por pessoa: a renda é por vínculo e organizador, e só existe em organizador compartilhado com 2 ou mais membros ativos;
- não há patrimônio, saldo de conta, investimentos nem benefício VR/VA (nenhuma tabela, tipo ou tela);
- não há painel que junte os organizadores da pessoa: a Início mostra sempre um organizador (o último usado);
- não há fatura, pagamento de fatura nem repasse: o cartão é privado da pessoa e só posiciona parcelas;
- a marca de divisão não diz de quem é o gasto nem pede confirmação: só `split` ou `individual`.

Ver `architecture.md` (seção de interações) e `code-quality-assessment.md` (riscos) para o que cada mudança toca.
