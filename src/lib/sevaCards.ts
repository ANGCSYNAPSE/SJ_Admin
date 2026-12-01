/**
 * The website's "Give Seva" cards as they are written in its code (SSJ: src/lib/data/seva.ts). The team's changes are laid
 * over these; if the website's own wording changes, bring this copy up to date.
 */
export interface SevaCard {
  slug: string
  title: string
  hindi: string
  about: string
  offerings: { amount: number; label: string }[]
  /** The card's own colours: [light, deep]. */
  tone: [string, string]
}

export const SEVA_CARDS: SevaCard[] = [
  {
    slug: "annadan",
    title: "Annadan Seva",
    hindi: "अन्नदान",
    about: "Your seva goes towards cooking and sharing simple, clean meals at bhandaras, temples and places where people go without food.",
    tone: ["#f59e3b","#c2570c"],
    offerings: [
      { amount: 501, label: "Towards meals for a small group" },
      { amount: 1100, label: "Towards a day of meal-sharing" },
      { amount: 2100, label: "Towards a larger bhandara" },
      { amount: 5100, label: "Towards a festival bhandara" },
    ],
  },
  {
    slug: "gaushala",
    title: "Gau Seva",
    hindi: "गौ सेवा",
    about: "Your seva goes towards fodder, clean water and basic care for cows in the gaushalas we work with.",
    tone: ["#6fbf5a","#2f6f2a"],
    offerings: [
      { amount: 101, label: "Towards a day of fodder" },
      { amount: 501, label: "Towards fodder for a week" },
      { amount: 1100, label: "Towards fodder and care for a month" },
      { amount: 2100, label: "Towards a gaushala's larger need" },
    ],
  },
  {
    slug: "education",
    title: "Bal Vidya Seva (Children)",
    hindi: "बाल विद्या सेवा",
    about: "Your seva goes towards what a child needs to keep learning: books, stationery, uniforms and school fees.",
    tone: ["#5aa2f0","#1f4f9e"],
    offerings: [
      { amount: 251, label: "Towards books and stationery" },
      { amount: 1100, label: "Towards a school kit and uniform" },
      { amount: 2100, label: "Towards a child's fees for a term" },
      { amount: 5100, label: "Towards a child's learning for the year" },
    ],
  },
  {
    slug: "pani-ki-pyau",
    title: "Jal Seva (Pani Ki Pyau)",
    hindi: "जल सेवा",
    about: "Your seva goes towards setting up and looking after drinking-water points, especially in the hot months.",
    tone: ["#38c2c7","#0b6f78"],
    offerings: [
      { amount: 251, label: "Towards a water point's upkeep" },
      { amount: 501, label: "Towards clean water for a month" },
      { amount: 1100, label: "Towards matkas, cups and cleaning" },
      { amount: 2100, label: "Towards a new water point" },
    ],
  },
  {
    slug: "juta-seva",
    title: "Juta Seva (Footwear)",
    hindi: "जूता सेवा",
    about: "Your seva goes towards footwear for people who walk long distances, and towards looking after the footwear of devotees at the temple.",
    tone: ["#e07a8a","#a02a43"],
    offerings: [
      { amount: 201, label: "Towards a pair of chappals" },
      { amount: 501, label: "Towards footwear for a few people" },
      { amount: 1100, label: "Towards footwear for a family" },
      { amount: 2100, label: "Towards a footwear drive" },
    ],
  },
  {
    slug: "health",
    title: "Health Care Seva",
    hindi: "स्वास्थ्य सेवा",
    about: "Your seva goes towards health camps, basic check-ups and medicines for people who cannot easily afford them.",
    tone: ["#52c1a0","#136f55"],
    offerings: [
      { amount: 251, label: "Towards basic medicines" },
      { amount: 1100, label: "Towards a person's check-up and medicines" },
      { amount: 2100, label: "Towards a health camp's needs" },
      { amount: 5100, label: "Towards a larger medical need" },
    ],
  },
  {
    slug: "ambulance",
    title: "Ambulance Seva",
    hindi: "एम्बुलेंस सेवा",
    about: "Your seva goes towards helping people in an emergency reach a hospital: fuel, upkeep and the people who drive.",
    tone: ["#ef6a5a","#a52118"],
    offerings: [
      { amount: 501, label: "Towards fuel for a few trips" },
      { amount: 1100, label: "Towards a day of running" },
      { amount: 2100, label: "Towards upkeep and supplies" },
      { amount: 5100, label: "Towards a month of running" },
    ],
  },
  {
    slug: "vriddhashram",
    title: "Vriddh Seva (Elders)",
    hindi: "वृद्ध सेवा",
    about: "Your seva goes towards meals, medicines and a little comfort for elders who have no one to look after them.",
    tone: ["#b48be6","#5c3a99"],
    offerings: [
      { amount: 501, label: "Towards an elder's meals and medicines" },
      { amount: 1100, label: "Towards a week of care" },
      { amount: 2100, label: "Towards warm clothes and bedding" },
      { amount: 5100, label: "Towards a month of care" },
    ],
  },
  {
    slug: "rain-basera",
    title: "Rain Basera Seva (Shelter)",
    hindi: "रैन बसेरा सेवा",
    about: "Your seva goes towards bedding, blankets and upkeep of a night shelter for people who have nowhere to stay.",
    tone: ["#7d8fe0","#2c3a8c"],
    offerings: [
      { amount: 301, label: "Towards a blanket" },
      { amount: 1100, label: "Towards bedding for a few people" },
      { amount: 2100, label: "Towards a shelter's winter needs" },
      { amount: 5100, label: "Towards a shelter's upkeep" },
    ],
  },
  {
    slug: "your-choice",
    title: "Seva of Own Wish",
    hindi: "अपनी इच्छा की सेवा",
    about: "Give for something that is not listed. Write what you would like your seva to go towards, and our team will get in touch to see how it can be done. What others have given in their own wish is shown on the Seva page.",
    tone: ["#f2b53f","#9a5b00"],
    offerings: [
      { amount: 501, label: "A seva gift" },
      { amount: 1100, label: "A seva gift" },
      { amount: 2100, label: "A seva gift" },
      { amount: 5100, label: "A seva gift" },
    ],
  },
]

/** What the team has changed on a card. Anything left out is as written above. */
export type SevaCardChange = Partial<Pick<SevaCard, 'title' | 'hindi' | 'about' | 'offerings'>>
export type SevaCardChanges = Record<string, SevaCardChange>

/** The cards as the website shows them. */
export const cardsWith = (changes: SevaCardChanges) => SEVA_CARDS.map((card) => ({ ...card, ...changes[card.slug] }))

/** Only what differs from the card's own wording, so the rest keeps following the website. */
export function changesFrom(card: SevaCard): SevaCardChange {
  const usual = SEVA_CARDS.find((c) => c.slug === card.slug)
  if (!usual) return {}
  const change: SevaCardChange = {}
  if (card.title !== usual.title) change.title = card.title
  if (card.hindi !== usual.hindi) change.hindi = card.hindi
  if (card.about !== usual.about) change.about = card.about
  if (JSON.stringify(card.offerings) !== JSON.stringify(usual.offerings)) change.offerings = card.offerings
  return change
}
