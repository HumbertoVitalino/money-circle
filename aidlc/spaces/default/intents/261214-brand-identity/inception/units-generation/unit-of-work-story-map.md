# Mapa de requisitos para unidades

Fontes:
- `inception/requirements-analysis/requirements.md` (FR1 a FR13 e NFR1 a NFR9);
- `unit-of-work.md` (desta etapa);
- `inception/refined-mockups/mockups.md` (grupos G1 a G10) e `interaction-spec.md`.

Não há histórias de usuário nesta intenção (a etapa está fora do plano), então as linhas usam as subdivisões `FR{n}.{m}`.

## Requisitos funcionais

| Requisito | Unidades | Diretórios |
|---|---|---|
| FR1.1 | U1 | u1-brand-foundation |
| FR1.2 | U1 | u1-brand-foundation |
| FR1.3 | U1 | u1-brand-foundation |
| FR1.4 | U1; U5 | u1-brand-foundation; u5-emails-kit-guide |
| FR1.5 | U1 | u1-brand-foundation |
| FR2.1 | U1 | u1-brand-foundation |
| FR2.2 | U1 | u1-brand-foundation |
| FR2.3 | U1 | u1-brand-foundation |
| FR3.1 | U1 | u1-brand-foundation |
| FR3.2 | U1 | u1-brand-foundation |
| FR3.3 | U1; U2; U3; U4 | u1-brand-foundation; u2-landing; u3-shared-components; u4-app-screens |
| FR3.4 | U1 | u1-brand-foundation |
| FR4.1 | U1 | u1-brand-foundation |
| FR4.2 | U1 | u1-brand-foundation |
| FR4.3 | U1; U3 | u1-brand-foundation; u3-shared-components |
| FR4.4 | U1 | u1-brand-foundation |
| FR4.5 | U1 | u1-brand-foundation |
| FR4.6 | U1 | u1-brand-foundation |
| FR5.1 | U2 | u2-landing |
| FR5.2 | U2 | u2-landing |
| FR5.3 | U2; U4 | u2-landing; u4-app-screens |
| FR5.4 | U2 | u2-landing |
| FR5.5 | U2 | u2-landing |
| FR5.6 | U2 | u2-landing |
| FR6.1 | U4; U1 | u4-app-screens; u1-brand-foundation |
| FR6.2 | U4; U1 | u4-app-screens; u1-brand-foundation |
| FR6.3 | U4 | u4-app-screens |
| FR6.4 | U4 | u4-app-screens |
| FR6.5 | U3 | u3-shared-components |
| FR7.1 | U3; U4 | u3-shared-components; u4-app-screens |
| FR7.2 | U3 | u3-shared-components |
| FR8.1 | U3 | u3-shared-components |
| FR8.2 | U3 | u3-shared-components |
| FR9.1 | U3; U1 | u3-shared-components; u1-brand-foundation |
| FR9.2 | U3 | u3-shared-components |
| FR10.1 | U5 | u5-emails-kit-guide |
| FR10.2 | U5 | u5-emails-kit-guide |
| FR11.1 | U5; U1 | u5-emails-kit-guide; u1-brand-foundation |
| FR12.1 | U5 | u5-emails-kit-guide |
| FR12.2 | U5 | u5-emails-kit-guide |
| FR13.1 | U5; U2; U3; U4 | u5-emails-kit-guide; u2-landing; u3-shared-components; u4-app-screens |
| FR13.2 | U4 | u4-app-screens |

## Requisitos que atravessam várias unidades

| Requisito | Como se divide |
|---|---|
| FR1.4 (cor só de token) | U1 em todo o `src/`, inclusive no email de convite; U5 nos modelos de `supabase/templates/` |
| FR4.3 (onde fica o botão de tema) | U1 em todas as telas que existem hoje; U3 no "não encontrado", que é novo |
| FR5.3 (capturas) | U2 refaz as quatro; U4 refaz de novo no fim, com as telas prontas |
| FR3.3 (onde a gatinha aparece) | U1 no símbolo; U2 na apresentação; U3 no vazio, no não encontrado e no erro; U4 nas boas-vindas |
| FR6.1, FR6.2 (redesenho e um destaque por tela) | U1 no Painel (Q2 B); U4 em todas as outras telas |
| FR7.1 (gatinha e frase no vazio) | U3 cria o `EmptyState`; U4 põe a frase e a ação de cada lista |
| FR9.1 (animações) | U1 na gatinha e na troca de tema do botão; U3 em folhas, avisos, cards e toque |
| FR11.1 (kit) | U1 na imagem de compartilhamento do site; U5 no avatar e na capa |
| FR13.1 (tom de voz) | U2 na apresentação; U3 no estado vazio comum e nos erros; U4 nas boas-vindas e na frase de cada lista vazia; U5 nos emails e no guia |
| NFR1 (contraste) | U1 cria a tabela no `tokens.test.ts`; toda unidade que usa um par novo o acrescenta |
| NFR2 (axe nos dois temas) | toda unidade, para as telas que entrega |
| NFR3 (Lighthouse e fontes) | U1 no orçamento de fontes; U2 na nota da apresentação |
| NFR4 (movimento reduzido) | U3 no e2e; U1 na gatinha e no botão de tema |
| NFR5 (sem origem externa) | toda unidade; `security-headers.test.ts` sem mudança |
| NFR6 (`npm run verify` e cobertura) | toda unidade |
| NFR7 (360 a 1440 px) | U2 na apresentação; U1, U3 e U4 no app |
| NFR8 (licenças) | U1 nas fontes e nos ícones |
| NFR9 (sem piscar o tema) | U1 |

## Telas, controles e ações dos mockups

| Grupo ou item dos mockups | Unidade que o constrói |
|---|---|
| G1. Base da marca (símbolo, assinatura, favicon, ícone da tela inicial, imagem de compartilhamento, `themeColor`, botão de tema) | U1 |
| G2. Apresentação no celular e no computador | U2 |
| G3. Conta e entrada, boas-vindas, páginas legais | U4 |
| G4. Painel, com todos os blocos, o (+) e a barra inferior | U1 |
| G5. Lançamentos (com Resumo e Divisão), gastos do mês, pendências, membros, edição | U4 |
| G6. Cartões e Fatura | U4 |
| G7. Perfil e subpáginas, Investimentos, VR/VA; seletor de tema do Perfil | U4; o seletor é da U1 |
| G8. Folha comum, confirmações, diálogo legal, aviso, aviso de cookies | U3 (componentes); U4 (cada folha passa a usá-los) |
| G9. Não encontrado, erro geral, erro por rota | U3 |
| G10. Emails, avatar, capa | U5; a imagem de compartilhamento é da U1 |
| `ThemeToggle` em todos os lugares da tabela de `interaction-spec.md` | U1 (inclusive nas telas que a U4 redesenha depois; a U4 mantém o botão onde ele está); U3 no "não encontrado" |

## Ordem dentro de cada unidade

- **U1:**
  1. primitivas e tokens, com a tabela de contraste;
  2. fontes e escala;
  3. `Icon` e `BrandMascot`;
  4. `BrandLockup` e os ativos (favicon, ícone, imagem de compartilhamento, `themeColor`);
  5. `ThemeToggle` e a sincronia com o Perfil;
  6. componentes do Painel e o Painel;
  7. as verificações do nome e de cor fixa;
  8. a atualização dos testes que fixavam a identidade antiga.
- **U2:**
  1. estrutura e cabeçalho;
  2. primeiro bloco;
  3. divisão justa;
  4. recursos, perguntas e rodapé;
  5. textos;
  6. capturas;
  7. a nota do Lighthouse.
- **U3:**
  1. `Button` e campos;
  2. `Sheet`;
  3. `States`;
  4. `Toast` e a camada fixa;
  5. as páginas de erro;
  6. movimento e e2e do movimento reduzido.
- **U4:** grupo por grupo:
  1. G3;
  2. G5;
  3. G6;
  4. G7;
  5. G8 (cada folha na `Sheet`);
  6. a retirada do `lucide-react` e as capturas da apresentação.

  Cada grupo fecha com o axe nos dois temas e os e2e do grupo.
- **U5:**
  1. guia da marca;
  2. emails e o envio a cada ambiente;
  3. kit;
  4. retirada de `design-system/`.

## Conferência da cobertura

- **Requisitos:** as 42 subdivisões funcionais (`FR1.1` a `FR13.2`) têm pelo menos uma unidade.
- **Unidades:** as cinco unidades aparecem em linhas: U1 em 22, U2 em 8, U3 em 10, U4 em 9 e U5 em 7.
- **Telas:** toda tela e todo controle dos mockups têm a unidade que o constrói.
- **`/admin`:** só herda tokens e fontes, e fica sem unidade de redesenho, como diz a premissa dos requisitos.
