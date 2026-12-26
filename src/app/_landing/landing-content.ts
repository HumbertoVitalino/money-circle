// Intent 261211 (FR2, NFR6): every text of the landing page, in pt-BR, in one place for the product
// owner to review. Only what the product does today and what the legal texts in force say: no
// prices, testimonials, user counts or future features (FR2.2, Q1 A). Only the principles of other
// companies are used; no text, brand or image of theirs. Every amount below is fictitious, in
// integer cents.
// Intent 261214 (FR5.2, FR13.1): the Aconchego tone, warm with a smile and no cat puns. The main
// message is broad (your money in order, alone or together) and the fair split by income comes
// right below the opening. The questions, the privacy commitments and the legal links keep the
// texts in force (FR5.5, FR13.2). The kitten of the brand is never named in any text (FR3.2).
import type { IconName } from "@/ui-kit/Icon/icon-paths";

export const LANDING_META = {
  title: "Orçabeto · Seu dinheiro em ordem. Sozinho ou junto.",
  // Intent 261213 (FR5.1, FR5.2): free during the launch, financial data kept in Brazil.
  description:
    "Registre os gastos em segundos e veja quanto sobra no mês. Se a casa é a dois, dividam as contas pela renda de cada um. Grátis durante o lançamento, sem anúncios e com os dados financeiros guardados no Brasil.",
  headline: "Seu dinheiro em ordem. Sozinho ou junto.",
  ogTagline: "Grátis durante o lançamento · Sem anúncios · Dados financeiros guardados no Brasil",
  ogImageAlt:
    "Orçabeto, com a gatinha da marca deitada: seu dinheiro em ordem, sozinho ou junto, e as contas da casa divididas pela renda. Grátis durante o lançamento, sem anúncios e com os dados financeiros guardados no Brasil.",
} as const;

/** The routes of the buttons and of the legal links: the same as before the redesign (FR5.5). */
export const LANDING_ROUTES = {
  home: "/",
  signup: "/criar-conta",
  signin: "/entrar",
  privacy: "/politica-de-privacidade",
  terms: "/termos-de-uso",
} as const;

export const LANDING_CTA = {
  signup: "Criar conta grátis",
  signin: "Entrar",
  microcopy: "Grátis durante o lançamento. Sem cartão de crédito.",
} as const;

/** The opening: the broad message in two sentences, in the hand-lettered font (FR5.2). */
export const LANDING_HERO = {
  titleLines: ["Seu dinheiro em ordem.", "Sozinho ou junto."],
  support:
    "Registre gastos em segundos, veja quanto sobra no mês e, se mora com alguém, divida as contas pela renda de cada um.",
  /** The two commitments already published (intent 261213), right under the actions (FR5.5). */
  guarantees: ["Grátis durante o lançamento", "Dados guardados no Brasil"],
} as const;

/** The band of the fair split, in sand, right below the opening, with the simulator (FR5.2). */
export const LANDING_SPLIT_BAND = {
  title: "As contas da casa, divididas do jeito justo.",
  text: "Quando um ganha mais que o outro, dividir tudo ao meio pesa mais para um lado. O Orçabeto divide as contas da casa na proporção da renda de cada um, mês a mês.",
  /** On the simulator: the amounts are an example, not data of anyone. */
  exampleLabel: "Exemplo",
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

export interface LandingFeature {
  feature: LandingFeatureId;
  /** One of the icons drawn for Orçabeto (src/ui-kit/Icon). */
  icon: IconName;
  screen: LandingScreenId;
  title: string;
  text: string;
}

/** The three features of the product, in three columns, each with its screenshot (FR5.1). */
export const LANDING_FEATURES: readonly LandingFeature[] = [
  {
    feature: "registro-rapido",
    icon: "plus",
    screen: "registro-rapido",
    title: "Registre em segundos.",
    text: "Toque no (+), digite o valor e escolha a categoria. Pronto: o gasto já entra no mês e, se for da casa, na divisão.",
  },
  {
    feature: "divisao-pela-renda",
    icon: "income",
    screen: "divisao",
    title: "Cada um paga o que cabe no bolso.",
    text: "Cada pessoa informa a própria renda, e a Divisão do mês mostra em reais a parte de cada um. Se preferir, a outra pessoa vê só a proporção, não o valor da sua renda.",
  },
  {
    feature: "cartoes-compartilhados",
    icon: "cards",
    screen: "fatura",
    title: "A fatura da casa, sem planilha.",
    text: "As compras no cartão compartilhado entram na fatura, com o pagamento e o quanto cada um repassa ao outro.",
  },
];

/** "E mais": the other features, in one editorial paragraph, with the Painel (FR2.2). */
export const LANDING_MORE = {
  title: "E mais",
  items: [
    {
      id: "organizador-compartilhado",
      lead: "Um organizador da casa",
      rest: " para dividir com quem mora com você, com convite por email.",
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
      rest: ", que mostra o mês inteiro numa olhada.",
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
  title: "Que tal pôr o mês em ordem hoje?",
} as const;

export const LANDING_FOOTER = {
  positioning: "Seu dinheiro em ordem. Sozinho ou junto.",
  legalNav: "Links do Orçabeto",
} as const;

export const LANDING_LINKS = {
  privacy: "Política de privacidade",
  terms: "Termos de uso",
  signup: "Criar conta",
  signin: "Entrar",
} as const;
