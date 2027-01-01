import {
  BedDouble, BookOpen, Brush, Camera, Crown, Drama, Drum, Feather, Flame, Flower2, Footprints, Gem, Guitar, Headphones, Heart,
  Landmark, Lightbulb, Megaphone, Mic, Music, Palette, Piano, Printer, Speaker, Star, Sun, Theater, Users, UtensilsCrossed, Video,
  type LucideIcon,
} from 'lucide-react'

/**
 * The look of a role in Upgrade profile: its icon and colour theme. The website keeps the same keys and colours
 * (src/lib/roleLook.ts there), so what the team picks here is what people see there.
 */
export const ROLE_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  mic: { icon: Mic, label: 'Singer' },
  music: { icon: Music, label: 'Music' },
  guitar: { icon: Guitar, label: 'Guitar' },
  drum: { icon: Drum, label: 'Drum' },
  piano: { icon: Piano, label: 'Keys' },
  headphones: { icon: Headphones, label: 'Headphones' },
  speaker: { icon: Speaker, label: 'Sound' },
  lightbulb: { icon: Lightbulb, label: 'Light' },
  palette: { icon: Palette, label: 'Art' },
  brush: { icon: Brush, label: 'Painting' },
  camera: { icon: Camera, label: 'Photo' },
  drama: { icon: Drama, label: 'Acting' },
  flower: { icon: Flower2, label: 'Flowers' },
  flame: { icon: Flame, label: 'Aarti' },
  landmark: { icon: Landmark, label: 'Temple' },
  bed: { icon: BedDouble, label: 'Stay' },
  users: { icon: Users, label: 'Group' },
  printer: { icon: Printer, label: 'Print' },
  utensils: { icon: UtensilsCrossed, label: 'Food' },
  star: { icon: Star, label: 'Star' },
  crown: { icon: Crown, label: 'Crown' },
  heart: { icon: Heart, label: 'Heart' },
  book: { icon: BookOpen, label: 'Katha' },
  feather: { icon: Feather, label: 'Poetry' },
  footprints: { icon: Footprints, label: 'Dance' },
  megaphone: { icon: Megaphone, label: 'Speaker' },
  video: { icon: Video, label: 'Video' },
  sun: { icon: Sun, label: 'Sun' },
  gem: { icon: Gem, label: 'Gem' },
  theater: { icon: Theater, label: 'Jhanki' },
}

/**
 * The icon a role's name points to (a 'Bhajan singer' sings, a 'Jhanki' is a tableau), for a role with no icon of its own, or
 * one that is no longer offered, so every role shows an icon that fits its name. The first match wins.
 */
const BY_NAME: [RegExp, string][] = [
  [/jhank|tableau|झांकी/i, 'theater'],
  [/sing|vocal|gayak|गायक|bhajan|qawwal/i, 'mic'],
  [/kirtan|jagran|chowki|mandali|tabla|dhol|drum|nagada|mridang|pakhawaj/i, 'drum'],
  [/danc|kathak|nrity|नृत्य|garba|ghoomar|odissi|bharatanatyam/i, 'footprints'],
  [/guitar|sitar|veena/i, 'guitar'],
  [/piano|keyboard|harmonium/i, 'piano'],
  [/music|flute|bansuri|shehnai|instrument|संगीत/i, 'music'],
  [/sound|\bdj\b|mixing/i, 'speaker'],
  [/light|\bled\b/i, 'lightbulb'],
  [/darbar|phool|flower|decor|bangla|shringar|श्रृंगार/i, 'flower'],
  [/print|flex|banner|invitation/i, 'printer'],
  [/prasad|parshad|bhandara|halwai|cater|food|bhog|langar/i, 'utensils'],
  [/photo|camera/i, 'camera'],
  [/video|film/i, 'video'],
  [/paint|rangoli|craft|sculpt|\bart\b|artist/i, 'palette'],
  [/katha|pravachan/i, 'book'],
  [/poet|kavi|shayar/i, 'feather'],
  [/anchor|host|manch/i, 'megaphone'],
  [/actor|drama|natak|kalakar|nukkad/i, 'drama'],
  [/temple|mandir|dham|shrine/i, 'landmark'],
  [/dharamshala|stay|guest|bhawan|hotel/i, 'bed'],
  [/mandal|samiti|trust|organi|committee|group|team/i, 'users'],
  [/aarti|jyot|diya/i, 'flame'],
]

/** The key of a role's icon: its own when it is offered, else the one its name points to, else a star. */
export function roleIconKey(key?: string | null, name?: string | null) {
  if (key && ROLE_ICONS[key]) return key
  return (name && BY_NAME.find(([re]) => re.test(name))?.[1]) || 'star'
}

export const roleIcon = (key?: string | null, name?: string | null) => ROLE_ICONS[roleIconKey(key, name)].icon

export interface RoleTheme {
  name: string
  /** what it suits, shown under the swatch */
  hint: string
  /** the two ends of the hero gradient */
  from: string
  to: string
  accent: string
  /** text on the hero */
  ink: string
  dark: boolean
}

export const ROLE_THEMES: Record<string, RoleTheme> = {
  saffron: { name: 'Saffron', hint: 'The website’s own', from: '#fff7ec', to: '#fbd9ae', accent: '#e87722', ink: '#6b1f1f', dark: false },
  stage: { name: 'Stage gold', hint: 'Singers, kirtan', from: '#0d0a12', to: '#33204a', accent: '#f5b942', ink: '#ffffff', dark: true },
  midnight: { name: 'Concert blue', hint: 'Musicians, sound, light', from: '#050a1c', to: '#123070', accent: '#3b9bff', ink: '#ffffff', dark: true },
  rose: { name: 'Dance rose', hint: 'Dancers, jhanki', from: '#1f0818', to: '#6a1447', accent: '#ff5d93', ink: '#ffffff', dark: true },
  lotus: { name: 'Lotus violet', hint: 'Artists, kalakar', from: '#160d2b', to: '#4f1f9a', accent: '#c99bff', ink: '#ffffff', dark: true },
  royal: { name: 'Royal maroon', hint: 'Temples, darbar', from: '#260810', to: '#742029', accent: '#e3b84a', ink: '#ffffff', dark: true },
  emerald: { name: 'Temple green', hint: 'Mandals, trusts', from: '#04211a', to: '#0f5a3a', accent: '#3ee0a0', ink: '#ffffff', dark: true },
  sky: { name: 'Calm sky', hint: 'Dharamshalas, stays', from: '#eaf6fd', to: '#b9def6', accent: '#0a7fc2', ink: '#0c3b5e', dark: false },
  earth: { name: 'Earth', hint: 'Prasad, printing', from: '#1d1209', to: '#63401d', accent: '#f6a623', ink: '#ffffff', dark: true },
}

export const roleTheme = (key?: string | null) => ROLE_THEMES[key ?? ''] ?? ROLE_THEMES.saffron

export type RoleGroup = 'artists' | 'services' | 'places' | 'organisations'
export const ROLE_GROUPS: { key: RoleGroup; label: string; hint: string }[] = [
  { key: 'artists', label: 'Artists', hint: 'Singers, musicians, dancers, kalakar · shown on the Artists page' },
  { key: 'services', label: 'Services', hint: 'Sound, light, darbar, prasad, printing · shown on the Artists page' },
  { key: 'places', label: 'Places', hint: 'Temples and dharamshalas' },
  { key: 'organisations', label: 'Organisations', hint: 'Mandals, trusts, committees' },
]

export interface Showcase {
  listed: boolean
  gallery: boolean
  videos: boolean
  events: boolean
  socials: boolean
  playlist: boolean
  achievements: boolean
  bookings: boolean
  photos: number
  clips: number
}

export const DEFAULT_SHOWCASE: Showcase = { listed: true, gallery: true, videos: true, events: true, socials: true, playlist: true, achievements: true, bookings: false, photos: 2, clips: 2 }

/** The parts of an approved profile the team can switch on or off for a role. */
export const SHOWCASE_PARTS: { key: keyof Omit<Showcase, 'photos' | 'clips'>; label: string; hint: string }[] = [
  { key: 'listed', label: 'Listed on the website', hint: 'Approved people appear in the directory with their own page' },
  { key: 'gallery', label: 'Photo gallery', hint: 'Photos of their work and events' },
  { key: 'videos', label: 'Videos', hint: 'Performance videos, played on their page' },
  { key: 'events', label: 'Events', hint: 'Past and upcoming events, with date and place' },
  { key: 'socials', label: 'Social links', hint: 'YouTube, Instagram, Facebook, Spotify, website' },
  { key: 'playlist', label: 'Playlist', hint: 'Their songs or bhajans (YouTube or Spotify links)' },
  { key: 'achievements', label: 'Achievements', hint: 'Awards, titles and milestones, like a resume' },
  { key: 'bookings', label: 'Booked dates', hint: 'Dates and times they are already booked' },
]
