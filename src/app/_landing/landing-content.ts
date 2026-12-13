// Intent 261211 (FR2, NFR6): every text of the landing page, in pt-BR, in one place for the product
// owner to review. Only what the product does today and what the legal texts in force say: no
// prices, testimonials, user counts or future features (FR2.2, Q1 A). Step 18 of the plan: a point
// of view said plainly, one idea per section and the math shown instead of promised. Only the
// principles of other companies are used; no text, brand or image of theirs. Every amount below is
// fictitious, in integer cents.

export const LANDING_META = {
  title: "Orçabeto · As contas da casa, divididas do jeito justo",
  // Intent 261213 (FR5.1, FR5.2): free during the launch, financial data kept in Brazil.
  description:
    "Organizem os gastos da casa a dois e dividam as contas pela renda de cada um. Grátis durante o lançamento, sem anúncios e com os dados financeiros guardados no Brasil.",
  headline: "As contas da casa, divididas do jeito justo",
  ogTagline: "Grátis durante o lançamento · Sem anúncios · Dados financeiros guardados no Brasil",
  ogImageAlt:
    "Orçabeto: as contas da casa, divididas do jeito justo. Grátis durante o lançamento, sem anúncios e com os dados financeiros guardados no Brasil.",
} as const;

export const LANDING_CTA = {
  signup: "Criar conta grátis",
  signin: "Entrar",
  signinLead: "Já tem conta?",
  microcopy: "Grátis durante o lançamento. Sem cartão de crédito.",
} as const;

/** The opening: a point of view, with one word in the brand's terracotta (FR2.1). */
export const LANDING_HERO = {
  /** Kept on one line, so the hyphen never breaks it. */
  titleFirstWord: "Metade-metade",
  titleBefore: " nem sempre é ",
  titleHighlight: "justo",
  titleAfter: ".",
  support:
    "Quando um ganha mais que o outro, dividir tudo ao meio pesa mais para um lado. O Orçabeto divide as contas da casa de vocês dois na proporção da renda de cada um.",
} as const;

export type SimulatorFieldId = "higher" | "lower" | "bill";

/** The split simulator of the opening: the same rule as the app's Divisão (FR2.1, NFR1). */
export const LANDING_SIMULATOR = {
  title: "Façam a conta",
  intro: "Troquem pelos valores da casa. É a mesma conta da Divisão do app.",
  fields: [
    { id: "higher", label: "Renda de quem ganha mais", initialCents: 650_000 },
    { id: "lower", label: "Renda de quem ganha menos", initialCents: 450_000 },
    { id: "bill", label: "Conta do mês", initialCents: 200_000 },
  ] as const satisfies readonly { id: SimulatorFieldId; label: string; initialCents: number }[],
  resultTitle: "Quanto cada um paga",
  rows: { higher: "Quem ganha mais", lower: "Quem ganha menos" },
  /** The visual key of the struck-through amounts; screen readers hear `halfScreenReader`. */
  legend: { struck: "Riscado", rest: ": metade-metade" },
  halfScreenReader: "No metade-metade seria",
  ofTheBill: "da conta",
  difference: (amount: string) =>
    `Quem ganha menos paga ${amount} a menos por mês do que no metade-metade.`,
  equal: "Com rendas iguais, a divisão pela renda dá o próprio metade-metade.",
  missingBill: "Falta a conta do mês.",
  missingIncome: "Falta pelo menos uma renda.",
  tooLarge: "Use valores de até R$ 9.999.999,99.",
  notice: "Simulação. Nada do que você digita é guardado.",
} as const;

export type LandingScreenId = "painel" | "registro-rapido" | "divisao" | "fatura";

/** The six features that exist in the published product (FR2.2). */
export type LandingFeatureId =
  | "registro-rapido"
  | "organizador-compartilhado"
  | "divisao-pela-renda"
  | "cartoes-compartilhados"
  | "investimentos"
  | "vr-va";

export const LANDING_FEATURE_IDS: readonly LandingFeatureId[] = [
  "registro-rapido",
  "organizador-compartilhado",
  "divisao-pela-renda",
  "cartoes-compartilhados",
  "investimentos",
  "vr-va",
];

/** The description of each screenshot (FR2.5). */
export const LANDING_SCREEN_ALT: Record<LandingScreenId, string> = {
  painel:
    "Tela do Painel do Orçabeto num celular, com o saldo do mês de dezembro e o cartão da casa compartilhado de um casal fictício, em reais.",
  "registro-rapido":
    "Tela de registro rápido do Orçabeto num celular, com um gasto de exemplo de R$ 89,90 na categoria Mercado e o botão Registrar.",
  divisao:
    "Tela da Divisão do Orçabeto num celular: o casal fictício Ana e Bruno, com 59,1% e 40,9% das despesas da casa, calculados pela renda, em reais.",
  fatura:
    "Tela da fatura do cartão da casa no Orçabeto num celular, com o total de R$ 308,90, a parte de Bruno a repassar e compras de exemplo.",
};

export interface LandingShowcase {
  feature: LandingFeatureId;
  screen: LandingScreenId;
  title: string;
  text: string;
}

/** The product, large, one idea per section (FR2.2, FR2.5). */
export const LANDING_SHOWCASE: readonly LandingShowcase[] = [
  {
    feature: "registro-rapido",
    screen: "registro-rapido",
    title: "Um gasto, um toque.",
    text: "Tocou no (+), digitou o valor, escolheu a categoria. O gasto já entra no mês e na divisão da casa.",
  },
  {
    feature: "divisao-pela-renda",
    screen: "divisao",
    title: "Cada um paga o que cabe no seu bolso.",
    text: "Cada pessoa informa a própria renda, e a Divisão do mês mostra em reais a parte de cada um. Se preferir, a outra pessoa vê só a proporção, não o valor da sua renda.",
  },
  {
    feature: "cartoes-compartilhados",
    screen: "fatura",
    title: "A fatura do cartão da casa, sem planilha.",
    text: "As compras no cartão compartilhado entram na fatura, com o pagamento e o quanto cada um tem de repassar ao outro.",
  },
];

/** "E mais": the other features, in one editorial paragraph, with the Painel (FR2.2). */
export const LANDING_MORE = {
  title: "E mais",
  items: [
    {
      id: "organizador-compartilhado",
      lead: "Um organizador da casa",
      rest: " para os dois, com convite por email para a outra pessoa.",
    },
    {
      id: "investimentos",
      lead: "Caixinhas de investimento",
      rest: " para guardar dinheiro, com as aplicações e os resgates.",
    },
    {
      id: "vr-va",
      lead: "O saldo do VR e do VA",
      rest: ", com os gastos pagos com eles.",
    },
    {
      id: "painel",
      lead: "E o Painel",
      rest: ", com o mês inteiro de relance.",
    },
  ] as const satisfies readonly {
    id: LandingFeatureId | "painel";
    lead: string;
    rest: string;
  }[],
} as const;

/** The commitments of the privacy policy in force, said without exaggeration (FR2.3). */
export const LANDING_PRIVACY = {
  title: "O que é de vocês fica com vocês.",
  facts: [
    {
      id: "brasil",
      title: "Guardados no Brasil.",
      text: "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo.",
    },
    {
      id: "sem-anuncios",
      title: "Sem anúncios, sem venda de dados.",
      text: "Não mostramos anúncios. Não vendemos os seus dados.",
    },
    {
      id: "exclusao",
      title: "Você decide quando sair.",
      text: "Você pode excluir a conta e todos os dados quando quiser, no próprio perfil.",
    },
  ],
  linksBefore: "Está tudo na",
  linksBetween: "e nos",
} as const;

export const LANDING_FAQ_TITLE = "Perguntas frequentes";

export const LANDING_FAQ: readonly { id: string; question: string; answer: string }[] = [
  {
    id: "custo",
    question: "Quanto custa?",
    answer:
      "Hoje o Orçabeto não custa nada e não pede cartão de crédito. Se um dia houver um plano pago, você fica sabendo antes, e nada muda sem o seu aceite.",
  },
  {
    id: "seguranca",
    question: "Meus dados estão seguros?",
    answer:
      "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo. Cada organizador só é visto pelas pessoas que participam dele e a sua renda aparece para a outra pessoa só como proporção, a não ser que você escolha mostrar o valor. Não vendemos dados nem mostramos anúncios.",
  },
  {
    id: "divisao",
    question: "Como funciona a divisão pela renda?",
    answer:
      "Cada pessoa informa a própria renda. Na Divisão do mês, os gastos do organizador são repartidos na proporção dessas rendas: quem ganha mais fica com uma parte maior, e o Orçabeto mostra em reais a parte de cada um.",
  },
  {
    id: "outra-pessoa",
    question: "Preciso que a outra pessoa também crie conta?",
    answer:
      "Para dividir as contas, sim: cada pessoa tem a própria conta e entra no organizador pelo convite. Sozinho, você já pode usar o Orçabeto para organizar os seus gastos.",
  },
];

export const LANDING_HELP = {
  title: "Ainda com dúvidas?",
  policyText: "Leia a política de privacidade",
  contactLead: "ou escreva para",
} as const;

export const LANDING_CLOSING = {
  title: "Comecem pela conta deste mês.",
} as const;

export const LANDING_FOOTER = {
  positioning: "As contas da casa, organizadas a dois.",
  legalNav: "Links do Orçabeto",
} as const;

export const LANDING_LINKS = {
  privacy: "Política de privacidade",
  terms: "Termos de uso",
  signup: "Criar conta",
  signin: "Entrar",
} as const;
