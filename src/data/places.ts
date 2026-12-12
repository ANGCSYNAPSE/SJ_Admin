import { useEffect, useState } from 'react'
import { fetchSetup, siteAddress } from '../api/certificates'
import { CITIES_BY_STATE, DISTRICTS_BY_STATE, DISTRICT_HQ, UNION_TERRITORIES } from './indiaPlaces'
import type { ComboOption } from '../components/ui/Combobox'

/**
 * The same places the website's team application offers: every state and district, a district's cities and towns, and its
 * tehsils and villages from the Government of India's Local Government Directory (one file per district, served by the
 * website at /places/<state>/<district>.json).
 */
export interface DistrictPlaces {
  /** [tehsil name, its villages] */
  tehsils: [string, string[]][]
}

const byName = (a: ComboOption, b: ComboOption) => a.label.localeCompare(b.label)
/** The government's list marks a village that is really a town: "Bay (Ct)" is a census town. */
const CENSUS_TOWN = /\s*\(\s*ct\s*\)\s*$/i
const first = (name: string) => name.replace(/\(.*\)/, '').split(/[\s-]+/)[0]

export const isUnionTerritory = (state: string) => UNION_TERRITORIES.includes(state)
export const stateOptions = (): ComboOption[] =>
  Object.keys(DISTRICTS_BY_STATE)
    .map((s) => ({ value: s, label: s, hint: isUnionTerritory(s) ? 'Union Territory' : undefined }))
    .sort(byName)
export const districtOptions = (state: string): ComboOption[] => (DISTRICTS_BY_STATE[state] ?? []).map((d) => ({ value: d, label: d })).sort(byName)

/** A district's cities and towns: its headquarters, the state's listed cities named after it, its tehsil towns and census towns. */
export function townOptions(state: string, district: string, data?: DistrictPlaces | null): ComboOption[] {
  if (!district) return []
  const found = new Map<string, ComboOption>()
  const add = (name: string, hint?: string) => {
    if (name && !found.has(name.toLowerCase())) found.set(name.toLowerCase(), { value: name, label: name, hint })
  }
  const hq = DISTRICT_HQ[district] ?? district
  const cities = CITIES_BY_STATE[state] ?? []
  for (const c of [hq, ...cities.filter((c) => c !== hq && first(c) === first(district) && c.length > 3)]) add(c, cities.includes(c) ? 'City' : 'Town')
  for (const [tehsil, villages] of data?.tehsils ?? []) {
    add(tehsil, 'Tehsil town')
    for (const v of villages) if (CENSUS_TOWN.test(v)) add(v.replace(CENSUS_TOWN, ''), `${tehsil} tehsil`)
  }
  return [...found.values()].sort(byName)
}

/** A district's villages, each with its tehsil. */
export function villageOptions(data?: DistrictPlaces | null): ComboOption[] {
  const found = new Map<string, ComboOption>()
  for (const [tehsil, villages] of data?.tehsils ?? [])
    for (const v of villages) if (!CENSUS_TOWN.test(v) && !found.has(v.toLowerCase())) found.set(v.toLowerCase(), { value: v, label: v, hint: `${tehsil} tehsil` })
  return [...found.values()].sort(byName)
}

/** The same file name the website's build script writes. */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

let site: Promise<string> | null = null
const siteBase = () => (site ??= fetchSetup().then((s) => siteAddress(s.siteUrl)).catch(() => siteAddress('')))
const files = new Map<string, Promise<DistrictPlaces | null>>()

function loadDistrict(state: string, district: string) {
  const key = `${slug(state)}/${slug(district)}`
  if (!files.has(key)) {
    files.set(
      key,
      siteBase()
        .then((base) => (base ? fetch(`${base}/places/${key}.json`) : null))
        .then((r) => (r?.ok ? (r.json() as Promise<DistrictPlaces>) : null))
        .catch(() => {
          files.delete(key) // a network failure may be tried again
          return null
        }),
    )
  }
  return files.get(key)!
}

/** A district's tehsils and villages: undefined while loading, null when there are none (or the website cannot be reached). */
export function useDistrictPlaces(state?: string, district?: string) {
  const [data, setData] = useState<DistrictPlaces | null | undefined>(null)
  useEffect(() => {
    if (!state || !district) return setData(null)
    let cancelled = false
    setData(undefined)
    loadDistrict(state, district).then((d) => !cancelled && setData(d))
    return () => {
      cancelled = true
    }
  }, [state, district])
  return data
}
