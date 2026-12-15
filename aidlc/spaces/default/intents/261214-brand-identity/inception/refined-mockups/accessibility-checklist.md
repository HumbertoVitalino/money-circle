# Checklist de acessibilidade (WCAG 2.1 AA)

Fontes:
- `mockups.md`, `interaction-spec.md` e `design-system-mapping.md` (deste estágio);
- `inception/requirements-analysis/requirements.md` (NFR1, NFR2, NFR4, NFR7, NFR9, FR4.6);
- os testes de hoje (`tokens.test.ts`, axe em 44 cenários), segundo `aidlc/spaces/default/codekb/money-circle/code-quality-assessment.md`.

## Contraste conferido (NFR1)

Os pares abaixo foram calculados pela fórmula de luminância da WCAG e devem virar casos do `tokens.test.ts`.

| Par | Claro | Escuro | Mínimo |
|---|---|---|---|
| texto / fundo | 14,2:1 | 16,5:1 | 4,5:1 |
| texto / card | 15,1:1 | 14,9:1 | 4,5:1 |
| texto / superfície 2 | 12,1:1 | 12,9:1 | 4,5:1 |
| texto suave / fundo | 6,1:1 | 7,3:1 | 4,5:1 |
| texto suave / superfície 2 | 5,1:1 | 5,7:1 | 4,5:1 |
| texto de destaque / fundo | 5,3:1 | 9,1:1 | 4,5:1 |
| texto de destaque / card | 5,7:1 | 8,2:1 | 4,5:1 |
| texto sobre damasco | 4,5:1 (`#2B2320` sobre `#DB6B31`) | 7,4:1 | 4,5:1 |
| damasco / fundo (forma do botão e do (+)) | 3,2:1 | 7,4:1 | 3:1 |
| entrada / fundo | 5,3:1 | 9,5:1 | 4,5:1 |
| entrada / superfície 2 | 4,5:1 | 7,4:1 | 4,5:1 |
| erro / fundo | 6,1:1 | 7,4:1 | 4,5:1 |
| gráficos 1 a 5 / card | 3,9 a 6,5:1 | 6,6 a 7,5:1 | 3:1 |

O "texto sobre damasco" no claro fica no limite, com 4,52:1. O teste guarda esse valor como mínimo: se o damasco mudar, o teste avisa.

## Checklist

- [ ] Todos os pares acima passam em `tokens.test.ts`, nos dois temas (NFR1).
- [ ] A proibição dos verdes antigos no `tokens.test.ts` vira a proibição das cores antigas (grafite, coral, dourado, esmeralda), e o verde-sálvia novo não cai nela.
- [ ] Cor nunca é o único sinal:
  - entrada tem "+";
  - saldo negativo tem "−";
  - erro tem texto;
  - aba ativa tem sublinhado e negrito;
  - destino ativo da barra tem pílula e negrito;
  - categoria escolhida tem `aria-pressed` ou `aria-checked`.
- [ ] O botão de tema é um `button` nativo, com nome de ação, alvo de 44 × 44 px e foco visível (FR4.6).
- [ ] O seletor de tema do Perfil é um grupo de rádio com setas do teclado e o nome "Tema".
- [ ] O foco tem 3 px na cor do texto, 2 px afastado, visível sobre fundo, card, superfície 2 e damasco.
- [ ] Alvos de toque têm pelo menos 44 × 44 px: botões, itens da barra, pílulas de categoria, fechar, setas do mês e ações do aviso.
- [ ] A folha comum prende o foco, fecha com Esc e devolve o foco a quem a abriu. O título é anunciado.
- [ ] Os desenhos da gatinha são `aria-hidden`. Onde houver descrição, ela diz "a gatinha do Orçabeto", sem nome próprio (FR3.2).
- [ ] O símbolo na assinatura é `aria-hidden`, e o nome "orçabeto" é texto.
- [ ] Os títulos de cada tela são `h1` visíveis, exceto o Painel, que mantém o `h1` só para leitor de tela.
- [ ] Os títulos de bloco e de folha são `h2`.
- [ ] Os valores em reais são lidos com o "R$" e o sinal (o texto visível já carrega "+" e "−").
- [ ] Com "reduzir movimento", nada se mexe. Isso é conferido por e2e (NFR4).
- [ ] A primeira pintura já sai no tema escolhido. Isso é conferido por e2e com a classe de `<html>` antes da hidratação (NFR9).
- [ ] As páginas de não encontrado e de erro geral entram nos testes do axe nos dois temas (NFR2).
- [ ] O axe passa nos dois temas em todos os cenários que já rodam nos dois. As telas de cada grupo de `mockups.md` entram no axe dos dois temas (NFR2).
- [ ] De 360 px a 1440 px não há rolagem horizontal, conferido no Pixel 7 e em 1280 px na apresentação (NFR7).
- [ ] O texto aumentado a 200% no navegador não corta títulos na letra à mão. A Shantell é mais larga, e os títulos quebram linha em vez de cortar.
- [ ] O texto do produto respeita a regra: nenhuma frase em caixa alta, e rótulos em caixa de frase.
- [ ] Nos emails, o botão tem texto real (não imagem), e o logotipo tem `alt="Orçabeto"`.
