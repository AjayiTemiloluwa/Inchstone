/**
 * Opportunity Scout sections — grad school, fully funded tech events, scholarships, fellowships,
 * jobs, internships, grants and competitions. Each section knows:
 *   - where to look (feeds that were checked to answer, plus search queries built from the user's wants)
 *   - how to judge (who must be able to apply, what funding counts)
 *   - which details to pull out of the opportunity's own page
 *
 * What a person wants comes from their profile, and in "tailored" mode a section may set its own
 * goal / field / expertise / level / local-global (ScoutProfile.sections). `effectiveSection`
 * resolves that; it is pure, so the scout (server) and the settings preview (client) share it.
 */

export type SectionType = 'school' | 'event' | 'scholarship' | 'fellowship' | 'job' | 'internship' | 'grant' | 'competition'
export type SectionScope = 'both' | 'local' | 'global'

interface Feed { name: string; url: string }

export interface SectionDef {
  type: SectionType
  label: string
  short: string
  /** Plural name for the section tabs. */
  tab: string
  blurb: string
  levelHint: string
  /** Grad school, events and scholarships: "only fully funded" applies. */
  funded: boolean
  feeds: Feed[]
  /** The facts worth pulling out of the opportunity's page, shown under "Details". */
  details: { key: string; label: string }[]
  /** Extra judging rules for the AI. */
  rules: string
  /** Query templates: {t} = a topic, {lvl} = level, {y} = this year, {y1} = next year, {c} = home country, {n} = nationality. */
  queries: string[]
}

const OD = 'https://opportunitydesk.org'
const OFA = 'https://www.opportunitiesforafricans.com'

/** Feeds shared by most sections (checked 21 Dec 2026: all answer with items). */
const GENERAL: Feed[] = [
  { name: 'Opportunity Desk', url: `${OD}/feed/` },
  { name: 'Opportunities for Africans', url: `${OFA}/feed/` },
  { name: 'Opportunities for Youth', url: 'https://www.opportunitiesforyouth.org/feed/' },
  { name: 'Youth Opportunities Hub', url: 'https://www.youthopportunitieshub.com/feed/' },
  { name: 'Opportunities Corners', url: 'https://opportunitiescorners.com/feed/' },
]

export const SECTIONS: SectionDef[] = [
  {
    type: 'school', label: "Grad school (Master's & PhD)", short: 'Grad school', tab: 'Grad school', funded: true,
    blurb: 'Funded master’s and PhD places, studentships, assistantships and fee waivers — including the little-known ones advertised by departments and professors.',
    levelHint: "e.g. Master's, PhD, postdoc",
    feeds: [
      { name: 'Scholars4Dev', url: 'https://www.scholars4dev.com/feed/' },
      { name: 'Scholarship Region', url: 'https://scholarshipregion.com/feed/' },
      { name: 'Scholarship Roar', url: 'https://www.scholarshiproar.com/feed/' },
      { name: 'Opportunities for Africans · Scholarships', url: `${OFA}/category/scholarships/feed/` },
      { name: 'Mladiinfo', url: 'https://www.mladiinfo.eu/feed/' },
    ],
    details: [
      { key: 'university', label: 'University' }, { key: 'country', label: 'Country' }, { key: 'degree', label: 'Degree' },
      { key: 'field', label: 'Field' }, { key: 'covers', label: 'Funding covers' }, { key: 'stipend', label: 'Stipend' },
      { key: 'requirements', label: 'Requirements' }, { key: 'tests', label: 'Tests (GRE/IELTS/TOEFL)' },
      { key: 'appFee', label: 'Application fee' }, { key: 'start', label: 'Starts' }, { key: 'documents', label: 'Documents' },
      { key: 'supervisor', label: 'Supervisor / contact' }, { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'Keep only a specific funded place, studentship, assistantship (RA/TA), fee waiver or graduate scholarship tied to a degree. A general university advert or ranking is not an opportunity.',
    queries: [
      'fully funded {lvl} {t} {y} international students apply',
      '"PhD studentship" {t} {y} international applicants fully funded',
      'graduate assistantship {t} {y} tuition waiver stipend international students',
      '"fully funded" {lvl} {t} {y} {y1} Africans',
      '{t} PhD position {y} funded "international" apply professor lab',
      'application fee waiver graduate {t} {y} African applicants',
    ],
  },
  {
    type: 'event', label: 'Tech events (fully funded)', short: 'Tech event', tab: 'Tech events', funded: true,
    blurb: 'International conferences, summits, hackathons, bootcamps and exchanges with flights, visa and stay paid — open to Nigerians.',
    levelHint: 'e.g. conference, summit, hackathon, bootcamp',
    feeds: [...GENERAL, { name: 'Mladiinfo', url: 'https://www.mladiinfo.eu/feed/' }],
    details: [
      { key: 'dates', label: 'Event dates' }, { key: 'venue', label: 'Where' }, { key: 'covers', label: 'Covered' },
      { key: 'notCovered', label: 'Not covered' }, { key: 'visa', label: 'Visa support' }, { key: 'who', label: 'Who it is for' },
      { key: 'selection', label: 'Selection' }, { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'Keep only an event a person travels to or joins (conference, summit, forum, hackathon, bootcamp, exchange, residency) that pays travel and stay, or offers a travel grant / diversity scholarship that does. Count funding "full" only when flights AND accommodation are paid — or when the event is online/virtual and free to join (nothing to travel for).',
    queries: [
      'fully funded {t} conference {y} Africans travel grant',
      '"travel grant" {t} conference {y} Africa apply',
      'diversity scholarship {t} conference {y} travel lodging',
      'fully funded summit {y} young Africans {t}',
      '"all expenses paid" {t} programme {y} Nigerians',
      '{t} hackathon {y} travel covered international participants',
    ],
  },
  {
    type: 'scholarship', label: 'Scholarships', short: 'Scholarship', tab: 'Scholarships', funded: true,
    blurb: 'Scholarships, short courses and online certificates that pay fees.',
    levelHint: "e.g. Master's, short course, online certificate",
    feeds: [
      { name: 'Scholars4Dev', url: 'https://www.scholars4dev.com/feed/' },
      { name: 'Scholarship Region', url: 'https://scholarshipregion.com/feed/' },
      { name: 'Scholarship Roar', url: 'https://www.scholarshiproar.com/feed/' },
      { name: 'Opportunities for Africans · Scholarships', url: `${OFA}/category/scholarships/feed/` },
      ...GENERAL,
    ],
    details: [
      { key: 'covers', label: 'Covers' }, { key: 'level', label: 'Level' }, { key: 'country', label: 'Where you study' },
      { key: 'requirements', label: 'Requirements' }, { key: 'documents', label: 'Documents' }, { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'Keep only one named scholarship programme.',
    queries: [
      'fully funded {lvl} scholarship {t} {y} {y1} for {n}s',
      '{t} scholarship {y} international students apply deadline',
      'scholarship {y} African students {t} fully funded',
    ],
  },
  {
    type: 'fellowship', label: 'Fellowships', short: 'Fellowship', tab: 'Fellowships', funded: false,
    blurb: 'Paid fellowships, leadership programmes and research fellowships.',
    levelHint: 'e.g. early-career, mid-career, research',
    feeds: [
      { name: 'ProFellow', url: 'https://www.profellow.com/feed/' },
      { name: 'Opportunity Desk · Fellowships', url: `${OD}/category/fellowships/feed/` },
      { name: 'Opportunities for Africans · Fellowships', url: `${OFA}/category/fellowships/feed/` },
      ...GENERAL,
    ],
    details: [
      { key: 'duration', label: 'Duration' }, { key: 'stipend', label: 'Stipend / pay' }, { key: 'where', label: 'Where' },
      { key: 'requirements', label: 'Requirements' }, { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'Keep only one named fellowship.',
    queries: ['{t} fellowship {y} Africans apply paid', '{lvl} fellowship {t} {y} international applicants stipend', '{t} fellowship {y} open to {n}s'],
  },
  {
    type: 'job', label: 'Jobs', short: 'Job', tab: 'Jobs', funded: false,
    blurb: 'Remote jobs open to Nigeria, jobs in Nigeria, and roles that sponsor visas.',
    levelHint: 'e.g. entry-level, mid-level, senior',
    feeds: [
      { name: 'Himalayas (remote)', url: 'https://himalayas.app/jobs/rss' },
      { name: 'We Work Remotely', url: 'https://weworkremotely.com/remote-jobs.rss' },
      { name: 'Jobicy (remote)', url: 'https://jobicy.com/?feed=job_feed' },
      { name: 'HN Who is hiring', url: 'https://hnrss.org/whoishiring/jobs' },
      { name: 'Hot Nigerian Jobs', url: 'https://hotnigerianjobs.com/feed/' },
    ],
    details: [
      { key: 'company', label: 'Company' }, { key: 'pay', label: 'Pay' }, { key: 'where', label: 'Where / remote from' },
      { key: 'visa', label: 'Visa sponsorship' }, { key: 'requirements', label: 'Requirements' }, { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'A remote job counts only if people in the home country may work from there (worldwide, EMEA, Africa, or the country named); "US only", "EU only" or a required work permit the person lacks means keep false, unless visa sponsorship is offered.',
    queries: ['remote {t} jobs {y} worldwide hiring Africa', '{t} jobs visa sponsorship {y} international applicants', '{t} jobs {c} {y} hiring now'],
  },
  {
    type: 'internship', label: 'Internships', short: 'Internship', tab: 'Internships', funded: false,
    blurb: 'Paid internships and graduate programmes, remote or abroad.',
    levelHint: 'e.g. summer, graduate, paid',
    feeds: [...GENERAL],
    details: [
      { key: 'duration', label: 'Duration' }, { key: 'pay', label: 'Pay' }, { key: 'where', label: 'Where' },
      { key: 'requirements', label: 'Requirements' }, { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'Keep only one named internship or graduate programme.',
    queries: ['paid {t} internship {y} international students Africa', '{t} internship {y} remote open to {n}s', '{t} graduate programme {y} {c}'],
  },
  {
    type: 'grant', label: 'Grants & funding', short: 'Grant', tab: 'Grants', funded: false,
    blurb: 'Research grants, startup grants and equity-free funding.',
    levelHint: 'e.g. research grant, startup grant',
    feeds: [
      { name: 'Funds for NGOs', url: 'https://www.fundsforngos.org/feed/' },
      { name: 'Opportunity Desk · Grants', url: `${OD}/category/grants/feed/` },
      ...GENERAL,
    ],
    details: [
      { key: 'amount', label: 'Amount' }, { key: 'who', label: 'Who can apply' }, { key: 'use', label: 'What it funds' },
      { key: 'howToApply', label: 'How to apply' },
    ],
    rules: 'Keep only one named grant or funding call.',
    queries: ['{t} grant {y} African researchers apply', 'equity-free grant {y} African startups {t}', '{t} research funding call {y} open to {n}s'],
  },
  {
    type: 'competition', label: 'Competitions & awards', short: 'Competition', tab: 'Competitions', funded: false,
    blurb: 'Hackathons, case competitions, challenges and prizes.',
    levelHint: 'e.g. hackathon, case competition, essay prize',
    feeds: [...GENERAL],
    details: [
      { key: 'prize', label: 'Prize' }, { key: 'format', label: 'Format' }, { key: 'dates', label: 'Dates' },
      { key: 'who', label: 'Who can enter' }, { key: 'howToApply', label: 'How to enter' },
    ],
    rules: 'Keep only one named competition, hackathon, challenge or award.',
    queries: ['{t} hackathon {y} open to Africans prize', '{t} competition {y} international participants apply', '{t} challenge award {y} young Africans'],
  },
]

export const SECTION_TYPES = SECTIONS.map((s) => s.type)
export const sectionOf = (type: string) => SECTIONS.find((s) => s.type === type)

// ── What a person wants, per section ─────────────────────────────────────────

export interface SectionPrefs { custom: boolean; goal: string; field: string; expertise: string; level: string; scope: SectionScope }
export interface MainProfile { interests: string; education: string; expertise: string; sectionMode: string; sections: unknown; types: string }
export const BLANK_SECTION: SectionPrefs = { custom: false, goal: '', field: '', expertise: '', level: '', scope: 'both' }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Clean whatever was stored or sent into a well-formed map (unknown sections and fields dropped). */
export function parseSections(raw: unknown): Partial<Record<SectionType, SectionPrefs>> {
  const out: Partial<Record<SectionType, SectionPrefs>> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const s of SECTIONS) {
    const v = (raw as Record<string, unknown>)[s.type]
    if (!v || typeof v !== 'object') continue
    const o = v as Record<string, unknown>
    out[s.type] = {
      custom: o.custom === true, goal: str(o.goal, 500), field: str(o.field, 200), expertise: str(o.expertise, 300),
      level: str(o.level, 120), scope: o.scope === 'local' || o.scope === 'global' ? o.scope : 'both',
    }
  }
  return out
}

export const enabledTypes = (p: Pick<MainProfile, 'types'>) =>
  p.types.split(',').map((t) => t.trim()).filter((t): t is SectionType => (SECTION_TYPES as string[]).includes(t))

export interface Effective { type: SectionType; label: string; from: 'section' | 'profile'; goal: string; field: string; expertise: string; level: string; scope: SectionScope }

/** What one section searches and scores with. Blank tailored fields fall back to the main profile. */
export function effectiveSection(p: MainProfile, type: SectionType): Effective {
  const meta = sectionOf(type)!
  const own = parseSections(p.sections)[type]
  const tailored = p.sectionMode === 'tailored' && own?.custom
  return {
    type, label: meta.label, from: tailored ? 'section' : 'profile',
    goal: (tailored && own.goal) || p.interests,
    field: (tailored && own.field) || p.education,
    expertise: (tailored && own.expertise) || p.expertise,
    level: tailored ? own.level : '',
    scope: tailored ? own.scope : 'both',
  }
}

/** One line describing a section's wants, for the AI and for the settings preview. */
export function describe(e: Effective): string {
  return [
    e.goal && `wants: ${e.goal.slice(0, 600)}`, e.field && `field/education: ${e.field}`, e.expertise && `expertise: ${e.expertise}`,
    e.level && `level: ${e.level}`, e.scope !== 'both' && `${e.scope} only`,
  ].filter(Boolean).join('; ') || 'nothing specific given; judge general usefulness'
}

/** Short search topics from a section's wants: "climate finance", "energy forecasting"… */
export function topicsOf(e: Effective): string[] {
  const raw = [e.goal, e.field, e.expertise].join(',')
    .replace(/background:[\s\S]*$/i, '') // a long "Background: …" sentence is not a search topic
    .split(/[,;\n.]| and (?=[a-z])/i)
    .map((t) => t.replace(/\b(prefers?|open to|fully funded|or paid|opportunities)\b.*$/i, '').trim())
    .filter((t) => t.length >= 3 && t.split(/\s+/).length <= 6)
  return [...new Set(raw.map((t) => t.toLowerCase()))].slice(0, 8)
}

/**
 * Search queries for one section. `turn` rotates through the topics and templates, so runs on the
 * same day search different things and coverage grows over the day instead of repeating.
 */
export function sectionQueries(e: Effective, ctx: { country: string; nationality: string; turn: number }, count = 6): string[] {
  const def = sectionOf(e.type)!
  const y = new Date().getFullYear()
  const topics = topicsOf(e)
  const lvl = e.level || (e.type === 'school' ? "master's OR PhD" : '')
  const out: string[] = []
  for (let i = 0; out.length < count && i < count * 3; i++) {
    const tpl = def.queries[(ctx.turn + i) % def.queries.length]
    const t = topics.length ? topics[(ctx.turn * 2 + i) % topics.length] : ''
    const q = tpl.replace(/\{t\}/g, t).replace(/\{lvl\}/g, lvl).replace(/\{y\}/g, String(y)).replace(/\{y1\}/g, String(y + 1))
      .replace(/\{c\}/g, ctx.country).replace(/\{n\}/g, ctx.nationality).replace(/\s+/g, ' ').trim()
    if (q && !out.includes(q)) out.push(q)
  }
  return out
}
export type SectionMode = 'flow' | 'tailored'
