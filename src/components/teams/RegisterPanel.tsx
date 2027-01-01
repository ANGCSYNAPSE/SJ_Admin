import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Crown,
  Building2,
  Check,
  Flag,
  Globe2,
  Home,
  Landmark,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pencil,
  Search,
  Trees,
  UploadCloud,
  UserCheck,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { uploadFile } from '../../api/uploads'
import { fetchUsers } from '../../api/users'
import { createBody, PAYMENT_METHODS, bodyPath, fetchBalance, registerPerson, rupees, type Designation, type OrgBody, type PaymentInput, type Quote, type TeamKey } from '../../api/teams'
import type { AdminUser } from '../../types/api'
import { useToast } from '../ui/Toast'
import { FileDropZone } from '../ui/FileDropZone'
import { Combobox } from '../ui/Combobox'
import { districtOptions, isUnionTerritory, stateOptions, townOptions, useDistrictPlaces, villageOptions } from '../../data/places'

type Pay = 'received' | 'complimentary' | 'later'
type PlaceField = 'state' | 'district' | 'town' | 'sector' | 'village'
/** The places each National Team level asks for, in order: the same as the website's application. */
const FIELDS: Partial<Record<string, PlaceField[]>> = {
  state: ['state'],
  district: ['state', 'district'],
  town: ['state', 'district', 'town'],
  sector: ['state', 'district', 'town', 'sector'],
  village: ['state', 'district', 'village'],
}
const PLACE: Record<PlaceField, { label: string; placeholder: string }> = {
  state: { label: 'State / Union Territory', placeholder: 'Choose the state' },
  district: { label: 'District', placeholder: 'Choose the district' },
  town: { label: 'City / Town', placeholder: 'Choose the city or town' },
  sector: { label: 'Sector / Colony', placeholder: 'e.g. Sector 21 or Shyam Colony' },
  village: { label: 'Village', placeholder: 'Choose the village' },
}
const NO_PLACE: Record<PlaceField, string> = { state: '', district: '', town: '', sector: '', village: '' }
/** The kind of body a chosen place becomes, when it is not in Teams & bodies yet. */
const kindOf = (f: PlaceField, name: string) => (f === 'state' ? (isUnionTerritory(name) ? 'Union Territory' : 'State') : f === 'district' ? 'District' : f === 'town' ? 'City' : f === 'sector' ? 'Sector' : 'Village')
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
type Errors = Partial<Record<string, string>>

const STEPS = ['Person', 'Team', 'Place', 'Designation', 'Payment', 'Review']
const REVIEW = 5
type LevelKey = 'patrons' | 'national' | 'state' | 'district' | 'town' | 'sector' | 'village' | 'management' | 'international'
/**
 * The teams as the website's application offers them. `types` are the kinds of body that team serves at (as the server's
 * designation lists read them); `apart` teams sit below, in the darker cards.
 */
const LEVELS: {
  key: LevelKey
  name: string
  text: string
  icon: LucideIcon
  team: TeamKey
  types: string[]
  apart?: boolean
  /** what to call the choice on the Place step, when it is not a place */
  pick?: string
}[] = [
  {
    key: 'patrons',
    name: 'Patrons & Advisory Board',
    text: 'Appoint a Chief Patron, a Patron or an Advisory Board member.',
    icon: Crown,
    team: 'patrons',
    types: ['Chief Patron', 'Patron', 'Advisory Board'],
    pick: 'post',
  },
  {
    key: 'national',
    name: 'National Team',
    text: "Guide Shyam Jagat's work across all of India.",
    icon: Flag,
    team: 'national',
    types: ['Country'],
  },
  {
    key: 'state',
    name: 'State Team',
    text: 'Lead and support the teams in a whole state.',
    icon: Landmark,
    team: 'national',
    types: ['State', 'Union Territory'],
  },
  {
    key: 'district',
    name: 'District Team',
    text: 'Bring together devotees across a district.',
    icon: MapIcon,
    team: 'national',
    types: ['District'],
  },
  {
    key: 'town',
    name: 'City / Town Team',
    text: 'Organise seva and events in a city or town.',
    icon: Building2,
    team: 'national',
    types: ['City', 'Town', 'Tehsil'],
  },
  {
    key: 'sector',
    name: 'Sector / Colony Team',
    text: 'Serve the families in one neighbourhood.',
    icon: Home,
    team: 'national',
    types: ['Sector', 'Colony', 'Society', 'Locality'],
  },
  {
    key: 'village',
    name: 'Village Team',
    text: "Serve Baba Shyam's devotees in a village.",
    icon: Trees,
    team: 'national',
    types: ['Village'],
  },
  {
    key: 'management',
    name: 'Management Team',
    text: "Help run Shyam Jagat's central work and planning.",
    icon: Briefcase,
    team: 'management',
    types: ['Management', 'Department'],
    apart: true,
  },
  {
    key: 'international',
    name: 'International Team',
    text: "Serve Baba Shyam's devotees outside India.",
    icon: Globe2,
    team: 'international',
    types: ['International', 'Country'],
    apart: true,
  },
]
const PAY_OPTIONS: [Pay, string, string][] = [
  ['received', 'Payment received', 'Record the money they gave.'],
  ['complimentary', 'Complimentary', 'No fee, with a reason kept on record.'],
  ['later', 'Not paid yet', 'They get a pay-the-fee notice after you approve them.'],
]
const input =
  'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-heading shadow-sm transition placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20 focus:outline-none'
const edge = (error?: string) => (error ? 'border-red-400' : 'border-card-border')
const option = (on: boolean, dark = false) =>
  `relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${on ? 'border-orange bg-gradient-to-br from-[#fff3e0] to-[#ffe7c2] shadow-sm' : dark ? 'border-[#e0c193] bg-[#f7e2c0] hover:border-[#d9a55c] hover:shadow-sm' : 'border-card-border-alt bg-white hover:border-[#e8b678] hover:shadow-sm'}`

/**
 * The team registers a person directly, one part at a time like the website's application: who (an account or a new
 * person), the team, the place in it (level by level), the designation open there, the payment, then everything on one
 * page to check before it is saved.
 */
export function RegisterPanel({
  teams,
  bodies,
  designations,
  onDone,
}: {
  teams: { key: TeamKey; name: string; rootId: string | null }[]
  bodies: OrgBody[]
  designations: Designation[]
  onDone: () => void
}) {
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Errors>({})
  const [users, setUsers] = useState<AdminUser[]>([])
  const [who, setWho] = useState<'existing' | 'new'>('existing')
  const [search, setSearch] = useState('')
  const [user, setUser] = useState<AdminUser | null>(null)
  const [person, setPerson] = useState({
    fullName: '',
    email: '',
    mobile: '',
    location: '',
  })
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [bio, setBio] = useState('')
  const [tags, setTags] = useState('')
  const [levelKey, setLevelKey] = useState<LevelKey | ''>('')
  const [path, setPath] = useState<string[]>([])
  const [places, setPlaces] = useState<Record<PlaceField, string>>(NO_PLACE)
  const [designationId, setDesignationId] = useState('')
  const [pay, setPay] = useState<Pay>('later')
  const [payment, setPayment] = useState<PaymentInput>({
    amount: 0,
    method: 'cash',
    reference: '',
    note: '',
  })
  const [reason, setReason] = useState('')
  const [approve, setApprove] = useState(true)
  const [isPublic, setIsPublic] = useState(true)
  const [adminNote, setAdminNote] = useState('')
  const [balance, setBalance] = useState<Quote | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchUsers()
      .then((list) => setUsers(list.filter((u) => u.role !== 'admin')))
      .catch(() => setUsers([]))
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchBalance(user.id)
      .then((q) => !cancelled && setBalance(q))
      .catch(() => !cancelled && setBalance(null))
    return () => {
      cancelled = true
    }
  }, [user])

  const level = LEVELS.find((l) => l.key === levelKey) ?? null
  const team: TeamKey | '' = level?.team ?? ''
  const root = teams.find((t) => t.key === team)?.rootId ?? null
  const kids = useMemo(() => {
    const map = new Map<string, OrgBody[]>()
    for (const b of bodies) {
      if (!b.parentId || !b.isActive) continue
      map.set(b.parentId, [...(map.get(b.parentId) ?? []), b])
    }
    for (const list of map.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    return map
  }, [bodies])
  const fields = FIELDS[levelKey] ?? null
  const district = useDistrictPlaces(fields && (fields.includes('town') || fields.includes('village')) ? places.state : undefined, places.district)
  /**
   * The chosen places matched to Teams & bodies, from the top: the deepest one already there, and the ones still to add
   * (they are added under it when the person is registered). A village may sit deeper (under a tehsil or block).
   */
  const resolved = useMemo(() => {
    if (!fields) return null
    let at = root
    const missing: { name: string; type: string }[] = []
    for (const f of fields) {
      const name = places[f].trim()
      if (!name) break
      let found: OrgBody | undefined
      if (!missing.length && at) {
        found = (kids.get(at) ?? []).find((b) => same(b.name, name))
        if (!found && f === 'village') {
          const queue = [...(kids.get(at) ?? [])]
          while (queue.length && !found) {
            const b = queue.shift()!
            if (b.type === 'Village' && same(b.name, name)) found = b
            else queue.push(...(kids.get(b.id) ?? []))
          }
        }
      }
      if (found) at = found.id
      else missing.push({ name, type: kindOf(f, name) })
    }
    return { at, missing }
  }, [fields, places, root, kids])
  const bodyId = (resolved ? resolved.at : (path.at(-1) ?? root)) ?? ''
  const body = bodies.find((b) => b.id === bodyId) ?? null
  /** The kind of body they will serve at: a place still to add counts as what it will be. */
  const placeType = resolved?.missing.at(-1)?.type ?? body?.type ?? ''
  /** A National-team level is reached once each of its places is chosen; Management and International go as deep as they like. */
  const reached = !!level && (fields ? fields.every((f) => places[f].trim()) : !!body && (level.apart || level.types.includes(body.type)))
  /** The National Team serves all of India: there is no place to choose. */
  const skips = (st: number) => st === 2 && levelKey === 'national'
  const where = fields
    ? ['India', ...fields.map((f) => places[f].trim()).filter(Boolean)].join(' / ')
    : body
      ? bodyPath(bodies, body.id)
          .map((b) => b.name)
          .join(' / ')
      : ''
  const open = useMemo(
    () => designations.filter((d) => d.isActive && !!team && d.teams.includes(team) && (!placeType || !d.bodyTypes.length || d.bodyTypes.includes(placeType))),
    [designations, team, placeType],
  )
  const designation = open.find((d) => d.id === designationId) ?? null
  const name = who === 'existing' ? (user?.fullName ?? '') : person.fullName.trim()
  const q = search.trim().toLowerCase()
  const matches = q ? users.filter((u) => [u.fullName, u.email, u.mobile].some((v) => v?.toLowerCase().includes(q))).slice(0, 6) : []

  /** What is still missing on a step. */
  function check(s: number): Errors {
    const e: Errors = {}
    if (s === 0) {
      if (who === 'existing' && !user) e.user = 'Choose the person.'
      if (who === 'new') {
        if (person.fullName.trim().length < 2) e.fullName = 'Write their full name.'
        if (!/^\d{10}$/.test(person.mobile)) e.mobile = 'Write a 10-digit mobile number.'
        if (!/^\S+@\S+\.\S+$/.test(person.email.trim())) e.email = 'Write a correct email.'
      }
    }
    if (s === 1 && !level) e.team = 'Choose the team.'
    if (s === 2 && fields) for (const f of fields) if (!places[f].trim()) e[f] = `Choose the ${PLACE[f].label.toLowerCase()}.`
    if (s === 2 && !reached && !fields) e.place = `Choose the ${level?.pick ?? level?.types[0].toLowerCase() ?? 'place'} they will serve.`
    if (s === 3 && !designation) e.designation = 'Choose a designation.'
    if (s === 4) {
      if (pay === 'received' && !payment.amount) e.amount = 'Enter the amount received.'
      if (pay === 'complimentary' && reason.trim().length < 5) e.reason = 'Give a reason (at least 5 letters).'
    }
    return e
  }
  const reach = (until: number) => {
    for (let s = 0; s < until; s++) if (Object.keys(check(s)).length) return s
    return until
  }
  function goTo(s: number) {
    setErrors({})
    setStep(s)
  }
  function next() {
    const found = check(step)
    if (Object.keys(found).length) return setErrors(found)
    goTo(skips(step + 1) ? step + 2 : step + 1)
  }

  async function upload(file: File) {
    setUploading(true)
    try {
      setPhotoUrl((await uploadFile(file, 'team')).url)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not upload the photo.'))
    } finally {
      setUploading(false)
    }
  }

  async function submit() {
    const s = reach(REVIEW)
    if (s !== REVIEW) {
      setStep(s)
      return setErrors(check(s))
    }
    setBusy(true)
    try {
      // the places not in Teams & bodies yet are added first, each under the one before it
      let serveAt = bodyId
      for (const place of resolved?.missing ?? []) serveAt = (await createBody({ parentId: serveAt, name: place.name, type: place.type })).id
      const result = await registerPerson({
        ...(who === 'existing'
          ? { userId: user!.id }
          : {
              person: {
                ...person,
                email: person.email.trim(),
                location: person.location.trim() || undefined,
              },
            }),
        ...(photoUrl ? { photoUrl } : {}),
        bodyId: serveAt,
        designationId,
        planId: null,
        bio: bio.trim() || null,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
        ...(pay === 'received'
          ? {
              payment: {
                ...payment,
                reference: payment.reference || null,
                note: payment.note || null,
              },
            }
          : {}),
        ...(pay === 'complimentary' ? { complimentaryReason: reason.trim() } : {}),
        approve,
        isPublic,
      })
      toast.success(result.message)
      setUser(null)
      setPerson({ fullName: '', email: '', mobile: '', location: '' })
      setPhotoUrl(null)
      setBio('')
      setTags('')
      setDesignationId('')
      setAdminNote('')
      setReason('')
      setPayment({ amount: 0, method: 'cash', reference: '', note: '' })
      setStep(0)
      onDone()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not register this person.'))
    } finally {
      setBusy(false)
    }
  }

  function levelCard(l: (typeof LEVELS)[number]) {
    const on = levelKey === l.key
    return (
      <button
        key={l.key}
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => {
          if (l.key !== levelKey) {
            setLevelKey(l.key)
            // another team starts again; a level of the same team keeps the places down to its own kind
            if (l.team !== team) setPath([])
            else {
              const at = path.findIndex((id) => l.types.includes(bodies.find((b) => b.id === id)?.type ?? ''))
              if (at >= 0) setPath(path.slice(0, at + 1))
            }
            // the places the new level also asks for stay; the rest start again
            setPlaces((p) => Object.fromEntries(Object.entries(p).map(([f, v]) => [f, FIELDS[l.key]?.includes(f as PlaceField) ? v : ''])) as Record<PlaceField, string>)
            setDesignationId('')
          }
          setErrors({})
        }}
        className={`${option(on, l.apart)} items-start`}
      >
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors ${on ? 'bg-gradient-to-br from-orange to-[#d4af37] text-white' : l.apart ? 'bg-[#7a1f1f] text-[#ffe0a3]' : 'bg-[#fdf1df] text-[#c2560c]'}`}
        >
          <l.icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[17px] leading-tight font-bold text-heading">{l.name}</span>
          <span className="mt-1 block text-[13px] leading-snug text-body">{l.text}</span>
        </span>
        <Dot on={on} />
      </button>
    )
  }

  return (
    <section className="sj-rise flex flex-col gap-6 rounded-[20px] border border-card-border-alt bg-white/95 p-5 shadow-sm sm:p-7">
      <Stepper step={step} canOpen={(s) => s !== step && !busy && reach(s) >= s && !skips(s)} onOpen={goTo} />

      <div key={step} className="sj-rise">
        {step === 0 && (
          <>
            <Heading title="Who are you registering?" text="Someone who already has an account, or a new person (an account is made for them)." />
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['existing', 'Has an account', 'Find them by name, email or mobile.', UserCheck],
                  ['new', 'New person', 'They set a password later with “Forgot password”.', UserPlus],
                ] as const
              ).map(([value, title, text, Icon]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setWho(value)
                    setErrors({})
                  }}
                  className={option(who === value)}
                  aria-pressed={who === value}
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${who === value ? 'bg-gradient-to-br from-orange to-[#d4af37] text-white' : 'bg-[#fdf1df] text-[#c2560c]'}`}
                  >
                    <Icon size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[17px] font-bold text-heading">{title}</span>
                    <span className="block text-[13px] text-body">{text}</span>
                  </span>
                  <Dot on={who === value} />
                </button>
              ))}
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {who === 'existing' ? (
                <Field wide label="The person" required error={errors.user}>
                  {(p) =>
                    user ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50/70 px-4 py-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-green-700 text-white">
                          <Check size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <b className="block text-sm text-heading">{user.fullName}</b>
                          <span className="block truncate text-xs text-body">{[user.mobile, user.email].filter(Boolean).join(' · ')}</span>
                        </span>
                        <button type="button" onClick={() => setUser(null)} className="rounded-lg p-1.5 text-body hover:bg-white" aria-label="Choose someone else">
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
                        <input {...p} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or mobile" className={`${input} pl-10 ${edge(errors.user)}`} />
                        {matches.length > 0 && (
                          <ul className="sj-pop absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e7d3b4] bg-[#fffaf2] p-1 shadow-[0_16px_40px_rgba(62,24,21,0.22)]">
                            {matches.map((u) => (
                              <li key={u.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUser(u)
                                    setSearch('')
                                    setErrors({})
                                  }}
                                  className="w-full rounded-lg px-3 py-2 text-left text-[13px] hover:bg-[#ffe6c4]"
                                >
                                  <b className="text-heading">{u.fullName}</b>{' '}
                                  <span className="text-muted">
                                    · {u.mobile} · {u.email}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        {q && !matches.length && <p className="mt-1.5 text-xs text-muted">No one found. Try “New person”.</p>}
                      </div>
                    )
                  }
                </Field>
              ) : (
                <>
                  <Field label="Full name" required error={errors.fullName}>
                    {(p) => (
                      <input
                        {...p}
                        value={person.fullName}
                        onChange={(e) => setPerson({ ...person, fullName: e.target.value })}
                        placeholder="e.g. Ramesh Kumar"
                        className={`${input} ${edge(errors.fullName)}`}
                      />
                    )}
                  </Field>
                  <Field label="Mobile number" required error={errors.mobile}>
                    {(p) => (
                      <input
                        {...p}
                        inputMode="numeric"
                        value={person.mobile}
                        onChange={(e) =>
                          setPerson({
                            ...person,
                            mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                          })
                        }
                        placeholder="10 digits"
                        className={`${input} ${edge(errors.mobile)}`}
                      />
                    )}
                  </Field>
                  <Field label="Email address" required error={errors.email}>
                    {(p) => (
                      <input
                        {...p}
                        type="email"
                        value={person.email}
                        onChange={(e) => setPerson({ ...person, email: e.target.value })}
                        placeholder="name@example.com"
                        className={`${input} ${edge(errors.email)}`}
                      />
                    )}
                  </Field>
                  <Field label="City, State">
                    {(p) => (
                      <input
                        {...p}
                        value={person.location}
                        onChange={(e) => setPerson({ ...person, location: e.target.value })}
                        placeholder="e.g. Jaipur, Rajasthan"
                        className={`${input} ${edge()}`}
                      />
                    )}
                  </Field>
                </>
              )}
              <Field wide label="About them" hint="Shown on their card in the team directory.">
                {(p) => (
                  <textarea
                    {...p}
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, 1000))}
                    placeholder="e.g. Serving at the Khatu Shyam langar for ten years"
                    className={`${input} ${edge()} resize-y`}
                  />
                )}
              </Field>
              <Field label="Tags" hint="Comma separated, e.g. Seva, Bhajan">
                {(p) => <input {...p} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Seva, Bhajan" className={`${input} ${edge()}`} />}
              </Field>
              <Field label="Photo">
                {() => (
                  <FileDropZone accept="image/*" label="Upload a photo" onFile={upload} disabled={uploading} className="flex items-center gap-3 rounded-xl border-dashed px-3.5 py-2">
                    {photoUrl ? (
                      <img src={resolveUploadUrl(photoUrl) ?? undefined} alt="" className="size-9 rounded-full object-cover" />
                    ) : uploading ? (
                      <Loader2 size={16} className="animate-spin text-orange" />
                    ) : (
                      <UploadCloud size={16} className="text-orange" />
                    )}
                    <span className="text-[13px] text-heading">{photoUrl ? 'Change photo' : 'Choose or drop a photo'}</span>
                  </FileDropZone>
                )}
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <Heading title="Which team will they join?" text="It decides the places and designations they can have." />
            <div role="radiogroup" aria-label="Team" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {LEVELS.filter((l) => !l.apart).map(levelCard)}
              {/* the two other teams, across the whole width below */}
              <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2 xl:col-span-3">{LEVELS.filter((l) => l.apart).map(levelCard)}</div>
            </div>
            <Problem>{errors.team}</Problem>
          </>
        )}

        {step === 2 && (
          <>
            <Heading title="Where will they serve?" text={`${level?.name ?? 'The team'}: choose each place in order. You can type to find one.`} />
            {fields ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {fields.map((f) => {
                  const choose = (v: string) => {
                    // choosing a bigger place clears the ones inside it
                    const after = fields.slice(fields.indexOf(f) + 1)
                    setPlaces((p) => ({ ...p, ...(same(v, p[f]) ? {} : Object.fromEntries(after.map((x) => [x, '']))), [f]: v }))
                    setDesignationId('')
                    setErrors({})
                  }
                  const above = fields[fields.indexOf(f) - 1]
                  const waits = above && !places[above].trim() ? `Choose the ${PLACE[above].label.toLowerCase()} first.` : undefined
                  if (f === 'sector')
                    return (
                      <Field key={f} label={PLACE[f].label} required error={errors[f]} hint={waits}>
                        {(p) => <input {...p} value={places.sector} disabled={!!waits} maxLength={60} onChange={(e) => choose(e.target.value)} placeholder={PLACE[f].placeholder} className={`${input} ${edge(errors[f])} disabled:bg-search-bg`} />}
                      </Field>
                    )
                  const local = f === 'town' || f === 'village'
                  const loading = local && !!places.district && district === undefined
                  const options =
                    f === 'state' ? stateOptions() : f === 'district' ? districtOptions(places.state) : f === 'town' ? townOptions(places.state, places.district, district) : villageOptions(district)
                  return (
                    <Field key={f} label={PLACE[f].label} required error={errors[f]} hint={waits ?? (local ? (loading ? 'Loading the places…' : 'Not in the list? Type the name, then choose it.') : undefined)}>
                      {(p) => (
                        <Combobox
                          key={f === 'state' ? f : `${f}/${places.state}/${places.district}`}
                          id={p.id}
                          value={places[f]}
                          onChange={choose}
                          options={options}
                          placeholder={loading ? 'Loading…' : PLACE[f].placeholder}
                          disabled={!!waits}
                          invalid={!!errors[f]}
                          allowCustom={local}
                        />
                      )}
                    </Field>
                  )
                })}
              </div>
            ) : root ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {[root, ...path].map((parentId, i) => {
                  const here = bodies.find((b) => b.id === parentId)
                  // the level's own place is chosen: nothing deeper to ask
                  if (level && !level.apart && here && level.types.includes(here.type) && i > 0) return null
                  const list = kids.get(parentId) ?? []
                  if (!list.length) return null
                  const parent = bodies.find((b) => b.id === parentId)
                  const kinds = [...new Set(list.map((b) => b.type))].join(' / ')
                  return (
                    <Field key={`${i}-${parentId}`} label={kinds} required={!level?.apart} hint={level?.apart ? `Leave it on “All of ${parent?.name ?? ''}” to serve there.` : undefined}>
                      {(p) => (
                        <Combobox
                          id={p.id}
                          value={path[i] ?? ''}
                          onChange={(v) => {
                            setPath(v ? [...path.slice(0, i), v] : path.slice(0, i))
                            setDesignationId('')
                            setErrors({})
                          }}
                          options={[...(level?.apart ? [{ value: '', label: `All of ${parent?.name ?? ''}` }] : []), ...list.map((b) => ({ value: b.id, label: b.name, hint: b.type }))]}
                          placeholder={`Choose the ${kinds.toLowerCase()}`}
                        />
                      )}
                    </Field>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-muted">This team has no bodies yet. Add them in Teams & bodies.</p>
            )}
            {reached && (
              <p className="mt-5 flex items-start gap-2 rounded-2xl border border-card-border-alt bg-[#fffaf2] px-4 py-3 text-sm text-heading">
                <MapPin size={16} className="mt-0.5 shrink-0 text-orange" />
                <span>
                  They will serve in <b>{where}</b> <span className="text-muted">({placeType})</span>
                  {!!resolved?.missing.length && (
                    <span className="mt-0.5 block text-[12px] text-muted">
                      {resolved.missing.map((m) => m.name).join(' / ')} {resolved.missing.length === 1 ? 'is not in Teams & bodies yet; it is' : 'are not in Teams & bodies yet; they are'} added there when you register them.
                    </span>
                  )}
                </span>
              </p>
            )}
            <Problem>{errors.place}</Problem>
          </>
        )}

        {step === 3 && (
          <>
            <Heading title="Which designation?" text={`Only the designations open for ${placeType || 'this level'} in this team are shown. Set them in Teams & bodies.`} />
            {open.length ? (
              <div role="radiogroup" aria-label="Designation" className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {open.map((d) => {
                  const on = designationId === d.id
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setDesignationId(d.id)
                        setErrors({})
                      }}
                      className={option(on)}
                    >
                      <Dot on={on} />
                      <span className="min-w-0 flex-1 text-[15px] font-semibold text-heading">{d.name}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="rounded-2xl bg-search-bg px-4 py-3 text-sm text-body">No designation is open at this level. Choose another place, or open one in Teams & bodies.</p>
            )}
            <Problem>{errors.designation}</Problem>
          </>
        )}

        {step === 4 && (
          <>
            <Heading title="Payment and publishing" text="If nothing was paid yet, they are asked to pay the fee on the website once you approve them." />
            <div role="radiogroup" aria-label="Payment" className="grid gap-3 md:grid-cols-3">
              {PAY_OPTIONS.map(([value, title, text]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={pay === value}
                  onClick={() => {
                    setPay(value)
                    setErrors({})
                  }}
                  className={`${option(pay === value)} items-start`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-heading">{title}</span>
                    <span className="block text-[12.5px] text-body">{text}</span>
                  </span>
                  <Dot on={pay === value} />
                </button>
              ))}
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              {pay === 'received' && (
                <>
                  <Field label="Amount (₹)" required error={errors.amount}>
                    {(p) => (
                      <input
                        {...p}
                        type="number"
                        min={1}
                        value={payment.amount || ''}
                        onChange={(e) =>
                          setPayment({
                            ...payment,
                            amount: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          })
                        }
                        placeholder="Amount"
                        className={`${input} ${edge(errors.amount)}`}
                      />
                    )}
                  </Field>
                  <Field label="Paid by">
                    {(p) => (
                      <Combobox
                        id={p.id}
                        value={payment.method}
                        onChange={(v) =>
                          setPayment({
                            ...payment,
                            method: v as PaymentInput['method'],
                          })
                        }
                        options={PAYMENT_METHODS.map(([value, label]) => ({
                          value,
                          label,
                        }))}
                        searchable={false}
                      />
                    )}
                  </Field>
                  <Field label="Transaction / reference no.">
                    {(p) => (
                      <input
                        {...p}
                        value={payment.reference ?? ''}
                        onChange={(e) =>
                          setPayment({
                            ...payment,
                            reference: e.target.value.slice(0, 120),
                          })
                        }
                        placeholder="e.g. UPI ref"
                        className={`${input} ${edge()}`}
                      />
                    )}
                  </Field>
                  <Field wide3 label="Note about the payment">
                    {(p) => (
                      <input
                        {...p}
                        value={payment.note ?? ''}
                        onChange={(e) =>
                          setPayment({
                            ...payment,
                            note: e.target.value.slice(0, 1000),
                          })
                        }
                        placeholder="Anything to remember"
                        className={`${input} ${edge()}`}
                      />
                    )}
                  </Field>
                </>
              )}
              {pay === 'complimentary' && (
                <Field wide3 label="Reason" required error={errors.reason}>
                  {(p) => <input {...p} value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))} placeholder="Kept on the record" className={`${input} ${edge(errors.reason)}`} />}
                </Field>
              )}
            </div>
            <div className="mt-6 grid gap-3 border-t border-card-border-alt pt-5 sm:grid-cols-2">
              <Toggle on={approve} onChange={setApprove} title="Approve now" text="When nothing is left to pay." />
              <Toggle on={isPublic} onChange={setIsPublic} title="Show in the team directory" text="On the website’s Team pages." />
              <div className="sm:col-span-2">
                <Field label="Internal note" hint="Only the team sees it.">
                  {(p) => <textarea {...p} rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value.slice(0, 1000))} className={`${input} ${edge()} resize-y`} />}
                </Field>
              </div>
            </div>
          </>
        )}

        {step === REVIEW && (
          <>
            <Heading title="Check before registering" text="You can change any part before it is saved." />
            <div className="grid gap-3 lg:grid-cols-3">
              <Summary title="Person" onEdit={() => goTo(0)}>
                <p className="font-display text-lg font-bold text-heading">{name}</p>
                <p className="text-xs break-words text-body">{who === 'existing' ? [user?.mobile, user?.email].filter(Boolean).join(' · ') : [person.mobile, person.email].join(' · ')}</p>
                {who === 'new' && <p className="mt-1 text-[11px] text-muted">A new account will be made.</p>}
              </Summary>
              <Summary title="Team and place" onEdit={() => goTo(skips(2) ? 1 : 2)}>
                <p className="font-semibold text-heading">{level?.name}</p>
                <p className="flex items-start gap-1.5 text-[13px] text-body">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-orange" /> {where}
                </p>
              </Summary>
              <Summary title="Designation" onEdit={() => goTo(3)}>
                <p className="font-semibold text-heading">{designation?.name}</p>
              </Summary>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Summary title="Payment and publishing" onEdit={() => goTo(4)}>
                <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
                  <Detail
                    label="Payment"
                    value={
                      pay === 'received'
                        ? `${rupees(payment.amount)} by ${PAYMENT_METHODS.find(([v]) => v === payment.method)?.[1] ?? payment.method}${payment.reference ? ` (${payment.reference})` : ''}`
                        : pay === 'complimentary'
                          ? `Complimentary: ${reason}`
                          : 'Not paid yet'
                    }
                  />
                  <Detail label="Approval" value={approve ? 'Approve now, when nothing is due' : 'Leave for approval'} />
                  <Detail label="Directory" value={isPublic ? 'Shown on the website' : 'Hidden'} />
                  <Detail label="Internal note" value={adminNote.trim()} />
                </dl>
              </Summary>
              <div className="flex flex-col gap-1.5 rounded-2xl bg-gradient-to-br from-[#6b1f1f] to-[#3d1010] p-4 text-white">
                <p className="text-[12px] font-semibold text-white/70">Fees</p>
                <p className="text-2xl font-bold">{pay === 'complimentary' ? 'Waived' : pay === 'received' ? rupees(payment.amount) : 'After approval'}</p>
                {pay === 'received' && <p className="text-[12px] text-white/80">Received now</p>}
                {pay === 'later' && <p className="text-[12px] text-white/80">They are asked to pay on the website.</p>}
                {typeof balance?.paid === 'number' && (
                  <p className="text-[11px] text-white/70">
                    Paid before: {rupees(balance.paid)} (counted against this). Already owing: {rupees(balance.due ?? 0)}.
                  </p>
                )}
                <p className="mt-auto text-[11px] text-white/60">The server works out what is due when you register.</p>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-card-border-alt pt-5 sm:flex-row sm:items-center">
        {step > 0 && (
          <button
            type="button"
            onClick={() => goTo(skips(step - 1) ? step - 2 : step - 1)}
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl border border-card-border bg-white px-5 py-2.5 text-sm font-bold text-maroon transition hover:bg-[#fff8ec] disabled:opacity-60"
          >
            <ArrowLeft size={15} /> Back
          </button>
        )}
        <button
          type="button"
          onClick={() => (step === REVIEW ? void submit() : next())}
          disabled={busy}
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f47700] to-[#ff9417] px-7 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-105 disabled:opacity-60 sm:ml-auto"
        >
          {step === REVIEW ? (
            <>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {busy ? 'Registering…' : 'Register'}
            </>
          ) : (
            <>
              Next <ArrowRight size={15} />
            </>
          )}
        </button>
      </div>
    </section>
  )
}

/* ───────── Small parts ───────── */

function Stepper({ step, canOpen, onOpen }: { step: number; canOpen: (s: number) => boolean; onOpen: (s: number) => void }) {
  return (
    <nav aria-label="Registration steps">
      <ol className="flex items-center">
        {STEPS.map((label, s) => {
          const done = s < step
          return (
            <li key={label} className={`flex items-center ${s < STEPS.length - 1 ? 'flex-1' : ''}`}>
              <button
                type="button"
                onClick={() => onOpen(s)}
                disabled={!canOpen(s)}
                aria-current={s === step ? 'step' : undefined}
                aria-label={`Step ${s + 1}: ${label}`}
                className="flex items-center gap-2 rounded-lg enabled:hover:opacity-80"
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold transition-colors ${
                    s === step ? 'bg-orange text-white ring-4 ring-orange/20' : done ? 'bg-maroon text-white' : 'border border-card-border bg-white text-muted'
                  }`}
                >
                  {done ? <Check size={15} /> : s + 1}
                </span>
                <span className={`hidden text-[13px] font-semibold lg:block ${s === step ? 'text-heading' : 'text-muted'}`}>{label}</span>
              </button>
              {s < STEPS.length - 1 && <span aria-hidden className={`mx-2 h-0.5 min-w-3 flex-1 rounded-full ${done ? 'bg-maroon' : 'bg-card-border-alt'}`} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h3 className="font-display text-xl font-bold text-maroon">{title}</h3>
      <p className="mt-0.5 text-[13.5px] text-body">{text}</p>
    </div>
  )
}

function Dot({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? 'border-orange bg-orange text-white' : 'border-[#d9c8b0] bg-white'}`}>
      {on && <Check size={12} strokeWidth={3.5} />}
    </span>
  )
}

function Problem({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">
      {children}
    </p>
  ) : null
}

function Toggle({ on, onChange, title, text }: { on: boolean; onChange: (on: boolean) => void; title: string; text: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex items-center gap-3 rounded-2xl border border-card-border-alt bg-white p-3.5 text-left hover:border-[#e8b678]"
    >
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-green-600' : 'bg-[#d9cfc4]'}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      <span>
        <span className="block text-sm font-semibold text-heading">{title}</span>
        <span className="block text-[12px] text-muted">{text}</span>
      </span>
    </button>
  )
}

function Field({
  label,
  required,
  error,
  hint,
  wide,
  wide3,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  hint?: string
  wide?: boolean
  wide3?: boolean
  children: (props: { id: string; 'aria-invalid'?: true }) => ReactNode
}) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${wide ? 'sm:col-span-2' : ''} ${wide3 ? 'sm:col-span-3' : ''}`}>
      <label htmlFor={id} className="flex items-baseline gap-1.5 text-[13px] font-semibold text-heading">
        {label}
        {required ? <span className="text-red-600">*</span> : <span className="text-xs font-normal text-muted">(optional)</span>}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined })}
      {note && <p className={`text-xs ${error ? 'font-medium text-red-600' : 'text-muted'}`}>{note}</p>}
    </div>
  )
}

function Summary({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-card-border-alt bg-[#fffdf9] p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h4 className="text-[12.5px] font-bold text-[#8a6a3f]">{title}</h4>
        <button type="button" onClick={onEdit} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-bold text-[#c2560c] hover:bg-[#fff1dc]">
          <Pencil size={13} /> Edit
        </button>
      </div>
      {children}
    </section>
  )
}

function Detail({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="break-words text-heading">{value}</dd>
    </div>
  )
}
