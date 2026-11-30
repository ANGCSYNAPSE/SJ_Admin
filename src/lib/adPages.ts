/**
 * Every page of the website that can show advertisements. `value` is what is saved on an ad (the website reads the same
 * names); `spots` is how many ad areas that page has, from the top.
 */
export interface AdPage {
  value: string
  label: string
  /** The address on the website, for the "open page" link. Empty when it stands for several pages. */
  path: string
  spots: number
  /** Older names for the same page: ads saved under them are listed here too. */
  also?: string[]
  note?: string
}

export const ALL_PAGES = 'All Pages'
export const FOOTER_PAGE = 'Footer (all pages)'

export const AD_PAGES: AdPage[] = [
  { value: 'Homepage', label: 'Home', path: '/', spots: 4, also: ['Home Page Hero', 'Home Page Sidebar'] },
  { value: 'Baba Shyam Page', label: 'Baba Shyam', path: '/baba-shyam', spots: 5, also: ['Knowledge Hub'] },
  { value: 'About Page', label: 'About Us', path: '/about', spots: 2 },
  { value: 'Initiatives Page', label: 'Our Initiatives', path: '/initiatives', spots: 3 },
  { value: 'Events Page', label: 'Events (and each event’s page)', path: '/events', spots: 3 },
  { value: 'Donation Page', label: 'Donation', path: '/donation', spots: 3 },
  { value: 'Seva Page', label: 'Seva', path: '/seva', spots: 2 },
  { value: 'Temple Directory', label: 'Temples', path: '/temple-directory', spots: 3 },
  { value: 'Dharamshala Page', label: 'Dharamshalas', path: '/dharamshala', spots: 1 },
  { value: 'Organisations Page', label: 'Organisations', path: '/organisations', spots: 1 },
  { value: 'Artists Page', label: 'Artists', path: '/artists', spots: 2 },
  { value: 'Blog Listing', label: 'Blog (and each article)', path: '/blog', spots: 3, also: ['Knowledge Hub'] },
  { value: 'Team Pages', label: 'Team pages', path: '/team', spots: 1, note: 'Each team page has one to three spots.' },
  { value: 'Contact Page', label: 'Contact Us', path: '/contact', spots: 1 },
  { value: 'Aarti & Darshan Page', label: 'Aarti & Darshan', path: '/aarti/darshan', spots: 1 },
  { value: 'Registration Pages', label: 'Registration forms', path: '', spots: 2, note: 'The artist, dancer, musician and temple registration forms.' },
  { value: FOOTER_PAGE, label: 'Footer (bottom of every page)', path: '', spots: 1, note: 'Only ads booked here show in the footer.' },
]

export const adPageLabel = (value: string | null) => (!value || value === ALL_PAGES || value === 'Site-wide Popup' ? ALL_PAGES : (AD_PAGES.find((p) => p.value === value || p.also?.includes(value))?.label ?? value))

/** Whether an ad shows on a page: booked on it, or booked on every page (the footer only takes its own). */
export const bookedOn = (adPage: string | null, page: AdPage) => {
  if (page.value === FOOTER_PAGE) return adPage === FOOTER_PAGE
  if (!adPage || adPage === ALL_PAGES || adPage === 'Site-wide Popup') return true
  return adPage === page.value || Boolean(page.also?.includes(adPage))
}

/** The same artwork booked on several pages is one ad, as the website sees it. */
export const creativeOf = (ad: { imageUrl: string | null; headline: string | null; linkUrl: string | null }) => ad.imageUrl || [ad.headline, ad.linkUrl].join('|')
