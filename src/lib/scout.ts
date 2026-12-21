// Opportunity Scout: finds grad school places, fully funded tech events, scholarships, fellowships,
// jobs, internships, grants and competitions for one user. Each run scans a few sections: their
// opportunity feeds, the user's own sites, and many searches (DuckDuckGo/Tavily/Brave plus Bing's
// RSS web and news results) built from the user's wants. The AI judges every lead strictly — one real
// opportunity, still open, open to the user's nationality, funded as they asked — and the strongest
// finds are read in full to pull out their details and check the verdict against the page itself.

import prisma from '@/lib/prisma'
import { chat } from '@/lib/ai/llm'
import { parseJson } from '@/lib/learning'
import { APPLICATION_TYPES, DEFAULT_ITEM_STATUS, starterItemsFor } from '@/lib/applications'
import { readFeed, readPage, rssSearch, webSearch } from '@/lib/web'
import { sendEmail } from '@/lib/email'
import { describeSchedule, digestSelection } from '@/lib/digest'
import { digestEmailHtml } from '@/lib/digestEmail'
import { SECTIONS, SECTION_TYPES, describe, effectiveSection, enabledTypes, sectionOf, sectionQueries, topicsOf, type Effective, type SectionType } from '@/lib/scoutSections'

/** Every feed the sections read (for the settings page's "well-known sites" list). */
export const BUILT_IN_SOURCES = [...new Map(SECTIONS.flatMap((s) => s.feeds).map((f) => [f.url, f])).values()]

const TYPES: string[] = APPLICATION_TYPES.map((t) => t.value)
/** Sections scanned per background run; the hourly cron rotates through the rest. */
const PER_RUN = 2

export async function scoutProfile(userId: string) {
  return (await prisma.scoutProfile.findUnique({ where: { userId } }))
    ?? prisma.scoutProfile.create({ data: { userId } })
}

interface Candidate { title: string; url: string; text: string; source: string; date?: Date | null; section: SectionType; site?: boolean }
/** "114 Fully Funded PhD Scholarships for Africans", "Top 10 …", "New scholarships in …": a list worth opening. */
const ROUNDUP = /^(\d+\+?|top \d+\+?|new|latest|list of|best)\b.*\b(scholarships|fellowships|grants|phds?|programmes|programs|opportunities|conferences|internships|jobs|competitions|hackathons|studentships|positions)\b/i
interface Judged {
  n: number; keep: boolean; title?: string; organization?: string; type?: string; scope?: string; location?: string
  deadline?: string | null; value?: string; summary?: string; eligibility?: string; match?: number; reason?: string
  eligible?: string; funding?: string
}
type Row = {
  userId: string; url: string; source: string; title: string; organization: string | null; type: string; scope: string
  location: string | null; deadline: Date | null; value: string | null; summary: string | null; eligibility: string | null
  match: number; matchReason: string | null; eligible: string | null; funding: string | null; details?: Record<string, string>
}

/** Words that mark a link or title as an opportunity rather than site navigation or news. */
const OPP = /\b(scholarships?|fellowships?|studentships?|assistantships?|phd|master'?s|msc|mba|grants?|fund(ed|ing)|bursar(y|ies)|awards?|prizes?|competitions?|hackathons?|challenges?|calls? for|apply|applications?|vacanc(y|ies)|careers?|jobs?|hiring|positions?|internships?|programmes?|programs?|summits?|conferences?|bootcamps?|residenc(y|ies)|travel grants?|recruit)/i
const STOP = new Set(['with', 'from', 'that', 'this', 'your', 'their', 'apply', 'deadline', 'international', 'students', 'fully', 'funded', 'open'])
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 2)
const urlKey = (u: string) => u.replace(/[?#].*$/, '').replace(/\/$/, '').replace(/^https?:\/\/(www\.)?/, '').toLowerCase()
const titleKey = (t: string) => t.toLowerCase().replace(/\b(20\d\d|fully|funded|apply|now|open|call for applications?)\b/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 60)

/** Rough relevance before the AI sees anything, so the best candidates go first. */
function prescore(c: Candidate, keys: string[]) {
  const hay = `${c.title} ${c.text}`.toLowerCase()
  const fresh = c.date ? Math.max(0, 3 - (Date.now() - c.date.getTime()) / 86_400_000 / 3) : 0
  const funded = /fully[- ]funded|stipend|travel grant|all expenses|scholarship|paid/.test(hay) ? 1 : 0
  const opp = OPP.test(c.title) ? 2 : 0
  const site = c.site ? -2.5 : 0 // links scraped from a site's menus rank after real listings
  return Math.min(4, keys.reduce((n, k) => n + (hay.includes(k) ? 1 : 0), 0)) + fresh + funded + opp + site
}

interface JudgeCtx { e: Effective; nationality: string; country: string; fundedOnly: boolean; enabled: SectionType[] }

async function judge(batch: Candidate[], x: JudgeCtx): Promise<Judged[]> {
  const today = new Date().toISOString().slice(0, 10)
  const def = sectionOf(x.e.type)!
  const strictFunding = x.fundedOnly && def.funded
  const list = batch.map((c, i) => `#${i + 1} ${c.title}\nURL: ${c.url}\n${c.text.slice(0, 240)}`).join('\n\n')
  const reply = await chat([
    {
      role: 'system',
      content: `You screen opportunities for one person, strictly. Today is ${today}.
Person: a ${x.nationality} citizen living in ${x.country}. ${describe(x.e)}.
Section being scanned: ${def.label}. ${def.rules}
For each numbered candidate decide:
- keep: true ONLY if it is ONE specific, real opportunity (not a roundup/"top 10" list, news story, blog advice, ad or a closed call), still open (deadline ${today} or later, or not stated), and a ${x.nationality} living in ${x.country} can apply. Never drop a good opportunity just because it belongs to another section: if it is a real, open, applicable opportunity of another kind in this list, keep it and set its type: ${x.enabled.join(', ')}.
- eligible: "yes" when open to all nationalities, international applicants, Africans or ${x.country} by name; "likely" when international applicants are welcome but nationality rules are not stated; "no" when limited to other citizens, residents or regions (e.g. EU/EEA only, US citizens or permanent residents only, a country list without ${x.country}) — then keep false.
- funding: "full" (tuition and living costs; for events flights AND accommodation; for jobs/internships/fellowships a salary or stipend), "partial", "none" or "unknown".${strictFunding ? ' This person only wants FULLY funded ones: keep false when funding is "partial" or "none".' : ''}
Return one entry for EVERY numbered candidate. For one you do not keep, give only {"n":…,"keep":false,"eligible":"no" if that is why,"reason":"under 8 words"}. Judge relevance generously against the person's broad goals and background — match is where fit is scored; keep is for real, open, applicable opportunities.${strictFunding ? '' : ' Funding "unknown" is fine to keep.'}
Reply with JSON only:
{"items":[{"n":1,"keep":true,"type":"one of ${TYPES.join('|')}","eligible":"yes|likely","funding":"full|partial|none|unknown","title":"official name","organization":"who offers it","scope":"local if it is in or only for ${x.country}, otherwise global","location":"city/country or Remote","deadline":"YYYY-MM-DD or null","value":"what it is worth, short","summary":"one sentence","eligibility":"who can apply, short","match":0-100,"reason":"why it fits or not, under 15 words"}]}
Use only facts in the text; leave a field out when unknown. Score match against the person's wants.`,
    },
    { role: 'user', content: list },
  ], undefined, { maxTokens: 2200 })
  const out = parseJson<{ items?: Judged[] } | Judged[]>(reply.message.content || '')
  return (Array.isArray(out) ? out : out?.items ?? []).filter((j) => j && typeof j.n === 'number')
}

/**
 * Read a kept find's own page: pull out its section's details and check the verdict against the
 * page (still open? can this nationality apply? funded as asked?). Returns null to drop it.
 */
async function deepRead(row: Row, x: JudgeCtx): Promise<Row | null> {
  const def = sectionOf(row.type) ?? sectionOf(x.e.type)!
  let text = ''
  try { text = (await readPage(row.url, 7000)).text } catch { return row }
  if (text.length < 300) return row
  const today = new Date().toISOString().slice(0, 10)
  const keys = def.details.map((d) => d.key)
  try {
    const reply = await chat([
      {
        role: 'system',
        content: `Read this opportunity page for a ${x.nationality} citizen living in ${x.country}. Today is ${today}. Reply with JSON only:
{"open":true|false,"eligible":"yes|likely|no","funding":"full|partial|none|unknown","deadline":"YYYY-MM-DD or null","eligibility":"who can apply, short","value":"what it is worth, short","details":{${keys.map((k) => `"${k}":"…"`).join(',')}}}
open is false when the deadline has passed or applications are closed. eligible is "no" when this nationality cannot apply. Detail values are short plain text taken from the page; leave a key out when the page does not say.`,
      },
      { role: 'user', content: `${row.title}\n${row.url}\n\n${text}` },
    ], undefined, { maxTokens: 1200 })
    const d = parseJson<{ open?: boolean; eligible?: string; funding?: string; deadline?: string | null; eligibility?: string; value?: string; details?: Record<string, unknown> }>(reply.message.content || '')
    if (!d) return row
    if (d.open === false || d.eligible === 'no') return null
    const funding = ['full', 'partial', 'none', 'unknown'].includes(String(d.funding)) ? String(d.funding) : row.funding
    if (x.fundedOnly && def.funded && (funding === 'partial' || funding === 'none')) return null
    const deadline = d.deadline && /^\d{4}-\d{2}-\d{2}/.test(d.deadline) ? new Date(`${d.deadline.slice(0, 10)}T23:59:00Z`) : null
    if (deadline && !isNaN(deadline.getTime()) && deadline < new Date()) return null
    const details: Record<string, string> = {}
    for (const k of keys) { const v = d.details?.[k]; if (typeof v === 'string' && v.trim() && !/^(…|n\/a|unknown|not stated)$/i.test(v.trim())) details[k] = v.trim().slice(0, 400) }
    return {
      ...row,
      eligible: d.eligible === 'yes' || d.eligible === 'likely' ? d.eligible : row.eligible,
      funding,
      deadline: deadline && !isNaN(deadline.getTime()) ? deadline : row.deadline,
      eligibility: d.eligibility ? String(d.eligibility).slice(0, 600) : row.eligibility,
      value: d.value ? String(d.value).slice(0, 200) : row.value,
      details: Object.keys(details).length ? details : undefined,
    }
  } catch { return row }
}

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }

/**
 * One scouting run for one user. Scans `opts.sections` (or the next few in rotation) and stays
 * inside `budgetMs` (serverless time limits), saving whatever it has judged so far.
 */
export async function runScout(userId: string, budgetMs = 50_000, opts: { sections?: string[] } = {}) {
  const started = Date.now()
  const left = () => budgetMs - (Date.now() - started)
  /** Wait for work, but only until `margin` ms of the budget are left: a slow site or AI must not sink the run. */
  const within = (work: Promise<unknown>, margin: number) => Promise.race([work, new Promise((res) => setTimeout(res, Math.max(500, left() - margin)))])
  const p = await scoutProfile(userId)
  const enabled = enabledTypes(p).length ? enabledTypes(p) : SECTION_TYPES
  const asked = (opts.sections ?? []).filter((t): t is SectionType => enabled.includes(t as SectionType))
  const picked: SectionType[] = asked.length ? asked : Array.from({ length: Math.min(PER_RUN, enabled.length) }, (_, i) => enabled[(p.sectionCursor + i) % enabled.length])
  const turn = p.sectionCursor + Math.floor(Date.now() / 3_600_000) // rotates the searches, too
  const exclude = p.exclude.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean)
  const userSources = ((p.sources as unknown as string[]) ?? []).filter((s) => typeof s === 'string')
  const existing = await prisma.opportunity.findMany({ where: { userId }, select: { url: true, title: true } })
  const knownUrl = new Set(existing.map((o) => urlKey(o.url)))
  const knownTitle = new Set(existing.map((o) => titleKey(o.title)))
  const since = Date.now() - 30 * 86_400_000
  const cands: Candidate[] = []
  const notes: string[] = []
  const add = (c: Candidate) => {
    if (knownUrl.has(urlKey(c.url)) || !c.title) return
    const hay = `${c.title} ${c.text}`.toLowerCase()
    if (exclude.some((w) => hay.includes(w))) return
    cands.push(c)
  }

  // 1. Feeds: each picked section's own, plus the user's sites (filed under the first picked section).
  const feeds = picked.flatMap((t) => (p.builtIn ? sectionOf(t)!.feeds : []).map((f) => ({ ...f, section: t })))
  for (const u of userSources) feeds.push({ name: hostOf(u), url: u, section: picked[0] })
  const seenFeed = new Set<string>()
  const feedWork = Promise.all(feeds.filter((f) => !seenFeed.has(f.url + f.section) && seenFeed.add(f.url + f.section)).map(async (f) => {
    try {
      const items = await readFeed(f.url)
      if (items?.length) {
        for (const it of items) if (!it.date || it.date.getTime() >= since) add({ title: it.title, url: it.url, text: it.summary, source: f.name, date: it.date, section: f.section })
        return
      }
      const page = await readPage(f.url, 4000)
      page.links.slice(0, 80).filter((l) => l.url !== page.url && l.text.length > 12 && (OPP.test(l.text) || OPP.test(l.url))).slice(0, 10)
        .forEach((l) => add({ title: l.text, url: l.url, text: '', source: f.name, section: f.section, site: true }))
    } catch { notes.push(`${f.name} could not be read`) }
  }))

  // 2. Searches: several per section, on more than one engine, rotating topics and phrasings.
  const eff = new Map(picked.map((t) => [t, effectiveSection(p, t)]))
  {
    const jobs: Promise<void>[] = []
    /** A search hit must share real words with its query (keyless engines sometimes answer with noise). */
    const onTopic = (q: string, h: { title: string; snippet: string }) => {
      const want = words(q).filter((w) => w.length >= 5 && !STOP.has(w) && !/^\d+$/.test(w))
      const hay = `${h.title} ${h.snippet}`.toLowerCase()
      return !want.length || want.some((w) => hay.includes(w.slice(0, Math.max(5, w.length - 2))))
    }
    for (const t of picked) {
      const qs = sectionQueries(eff.get(t)!, { country: p.homeCountry, nationality: p.nationality, turn }, picked.length > 2 ? 4 : 6)
      qs.forEach((q, i) => {
        jobs.push(webSearch(q, 8).then((hs) => hs.filter((h) => onTopic(q, h)).forEach((h) => add({ title: h.title, url: h.url, text: h.snippet, source: 'Web search', section: t }))).catch(() => {}))
        jobs.push(rssSearch(q, { news: i % 3 === 2, count: 10 }).then((hs) => hs.filter((h) => onTopic(q, h)).forEach((h) => add({ title: h.title, url: h.url, text: h.snippet, source: i % 3 === 2 ? 'News search' : 'Bing search', section: t }))).catch(() => {}))
      })
    }
    // Feeds and searches together, for at most ~16 seconds.
    await within(Promise.all([feedWork, ...jobs]), budgetMs - 16_000)
  }

  // 2b. Lists ("114 fully funded PhD scholarships…") are opened, and each opportunity in them becomes a lead.
  if (left() > 28_000) {
    const lists = cands.filter((c) => ROUNDUP.test(c.title.trim())).slice(0, 4)
    await within(Promise.race([
      Promise.all(lists.map(async (c) => {
        try {
          const page = await readPage(c.url, 3000)
          const host = hostOf(page.url)
          page.links
            .filter((l) => l.text.length > 18 && l.text.length < 160 && OPP.test(l.text) && !ROUNDUP.test(l.text) && !/\b(category|tag|author|page\/\d|share|comment)\b/i.test(l.url))
            .slice(0, 40)
            .forEach((l) => add({ title: l.text, url: l.url, text: `Listed in "${c.title}" (${host})`, source: `${c.source} · list`, section: c.section }))
        } catch { /* a list that will not open is skipped */ }
      })),
      new Promise((res) => setTimeout(res, 6_000)),
    ]), 24_000)
  }

  // 3. Best first per section, deduped, then the AI judges them in parallel batches.
  const seen = new Set<string>()
  const bySection = new Map<SectionType, Candidate[]>()
  for (const t of picked) {
    const keys = words(`${topicsOf(eff.get(t)!).join(' ')} ${p.homeCountry} ${p.nationality}`)
    const list = cands
      .filter((c) => c.section === t)
      .filter((c) => { const k = urlKey(c.url); const tk = titleKey(c.title); if (seen.has(k) || (tk && knownTitle.has(tk))) return false; seen.add(k); return true })
      .sort((a, b) => prescore(b, keys) - prescore(a, keys))
      .slice(0, picked.length === 1 ? 60 : 36)
    bySection.set(t, list)
  }
  const ctxFor = (t: SectionType): JudgeCtx => ({ e: eff.get(t)!, nationality: p.nationality, country: p.homeCountry, fundedOnly: p.fundedOnly, enabled })
  const now = new Date()
  const kept: Row[] = []
  const batches: (() => Promise<void>)[] = []
  const tally = { judged: 0, passed: 0, rejected: 0, ineligible: 0, unfunded: 0, closed: 0, dup: 0 }
  for (const [t, list] of bySection) {
    for (let i = 0; i < list.length; i += 10) {
      const batch = list.slice(i, i + 10)
      batches.push(async () => {
        if (left() < 10_000) return
        let judged: Judged[] = []
        try { judged = await judge(batch, ctxFor(t)) } catch { notes.push('the AI was busy for one batch'); return }
        tally.judged += batch.length
        for (const j of judged) {
          const c = batch[j.n - 1]
          if (!c) continue
          if (j.eligible === 'no') { tally.ineligible++; continue }
          if (!j.keep) { tally.rejected++; continue }
          const funding = ['full', 'partial', 'none', 'unknown'].includes(String(j.funding)) ? String(j.funding) : 'unknown'
          // A find stays in the section that searched for it. Grad school and events always do (a funded
          // master's is a grad-school find even when the AI calls it a scholarship); others may move.
          const aiType = String(j.type)
          const stays = (t === 'school' && ['scholarship', 'fellowship'].includes(aiType)) || (t === 'event' && aiType === 'competition')
          const type = stays || !enabled.includes(aiType as SectionType) ? t : aiType
          if (p.fundedOnly && sectionOf(type)?.funded && (funding === 'partial' || funding === 'none')) { tally.unfunded++; continue }
          const deadline = j.deadline && /^\d{4}-\d{2}-\d{2}/.test(j.deadline) ? new Date(`${j.deadline.slice(0, 10)}T23:59:00Z`) : null
          if (deadline && !isNaN(deadline.getTime()) && deadline < now) { tally.closed++; continue }
          const tk = titleKey(String(j.title || c.title))
          if (tk && knownTitle.has(tk)) { tally.dup++; continue }
          tally.passed++
          knownTitle.add(tk)
          kept.push({
            userId, url: c.url.slice(0, 1000), source: c.source,
            title: String(j.title || c.title).slice(0, 200),
            organization: j.organization ? String(j.organization).slice(0, 160) : null,
            type, scope: j.scope === 'local' ? 'local' : 'global',
            location: j.location ? String(j.location).slice(0, 160) : null,
            deadline: deadline && !isNaN(deadline.getTime()) ? deadline : null,
            value: j.value ? String(j.value).slice(0, 200) : null,
            summary: j.summary ? String(j.summary).slice(0, 600) : null,
            eligibility: j.eligibility ? String(j.eligibility).slice(0, 600) : null,
            match: Math.max(0, Math.min(100, Math.round(Number(j.match) || 50))),
            matchReason: j.reason ? String(j.reason).slice(0, 200) : null,
            eligible: j.eligible === 'yes' || j.eligible === 'likely' ? j.eligible : 'likely',
            funding,
          })
        }
      })
    }
  }
  // Two batches at a time: free AI tiers cap tokens per minute, and a burst would be refused.
  const pool = async () => { for (let b = batches.shift(); b; b = batches.shift()) await b() }
  await within(Promise.all([pool(), pool()]), 8_000)

  // 4. Read the strongest finds in full: details, and a second look at eligibility and funding.
  const deep = [...kept].sort((a, b) => b.match - a.match).slice(0, 8)
  const finalRows = new Map(kept.map((r) => [r.url, r] as const))
  let dropped = 0
  if (left() > 8_000 && deep.length) {
    await within(Promise.all(deep.map(async (r) => {
      const out = await deepRead(r, ctxFor((sectionOf(r.type)?.type ?? picked[0]) as SectionType))
      if (out) finalRows.set(r.url, out); else { finalRows.delete(r.url); dropped++ }
    })), 3_000)
  }
  const rows = [...finalRows.values()]
  const added = rows.length
    ? (await prisma.opportunity.createMany({ data: rows.map((r) => ({ ...r, details: r.details ?? undefined })), skipDuplicates: true })).count
    : 0

  const labels = picked.map((t) => sectionOf(t)!.short).join(' + ')
  const judgedCount = [...bySection.values()].reduce((n, l) => n + l.length, 0)
  const why = [tally.rejected && `${tally.rejected} lists, news or off-topic`, tally.ineligible && `${tally.ineligible} not open to ${p.nationality}s`, tally.unfunded && `${tally.unfunded} not fully funded`, tally.closed && `${tally.closed} closed`, dropped && `${dropped} failed the page check`].filter(Boolean).join(', ')
  const note = `${labels}: judged ${tally.judged} of ${cands.length} leads from ${feeds.length} sites and ${picked.length * 6} searches; ${added} new${why ? ` (left out: ${why})` : ''}.${notes.length ? ` Note: ${[...new Set(notes)].slice(0, 3).join('; ')}.` : ''}`
  await prisma.scoutProfile.update({
    where: { userId },
    data: { lastRunAt: new Date(), lastRunNote: note, ...(asked.length ? {} : { sectionCursor: (p.sectionCursor + picked.length) % Math.max(1, enabled.length) }) },
  })
  return { added, checked: judgedCount, leads: cands.length, note, sections: picked }
}

/** Approve: copy each opportunity into the Application Tracker with a starter checklist. */
export async function approveOpportunities(userId: string, ids: string[]) {
  const opps = await prisma.opportunity.findMany({ where: { userId, id: { in: ids }, status: { not: 'approved' } } })
  for (const o of opps) {
    const app = await prisma.application.create({
      data: {
        userId, title: o.title, organization: o.organization, type: o.type, url: o.url, location: o.location,
        value: o.value, deadline: o.deadline, status: 'researching', priority: o.match >= 75 ? 'high' : 'medium',
        summary: [o.summary, o.eligibility && `Who can apply: ${o.eligibility}`].filter(Boolean).join('\n\n') || null,
        whyApply: o.matchReason,
      },
    })
    await prisma.applicationItem.createMany({
      data: starterItemsFor(o.type as Parameters<typeof starterItemsFor>[0]).map((s, i) => ({ applicationId: app.id, userId, kind: s.kind, label: s.label, status: DEFAULT_ITEM_STATUS[s.kind], order: i })),
    })
    await prisma.opportunity.update({ where: { id: o.id }, data: { status: 'approved', applicationId: app.id } })
  }
  return opps.length
}

// ── Morning preview email ────────────────────────────────────────────────────

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const appUrl = () => process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')

/**
 * Email the user their digest: the opportunities waiting for review that pass
 * their digest settings (match, local/global, types, how many), grouped Local
 * and Global, best match first. The settings preview uses the same selection.
 */
export async function sendDigest(userId: string) {
  const [profile, settings] = await Promise.all([
    prisma.profile.findUnique({ where: { userId }, select: { email: true, name: true } }),
    scoutProfile(userId),
  ])
  if (!profile?.email) return { ok: false, reason: 'No email address on this account' }
  const all = await prisma.opportunity.findMany({ where: { userId, status: { not: 'approved' }, emailSkip: false } })
  const opps = digestSelection(settings, all)
  if (!opps.length) return { ok: false, reason: 'Nothing matches your digest settings right now' }
  const html = digestEmailHtml({ name: profile.name, opps, reviewUrl: `${appUrl()}/challenge/opportunities`, schedule: describeSchedule(settings) })
  const res = await sendEmail({ to: profile.email, subject: `${opps.length} new opportunities to review`, html })
  if (res.ok) await prisma.opportunity.updateMany({ where: { id: { in: opps.map((o) => o.id) } }, data: { emailedAt: new Date() } })
  return res.ok ? { ok: true, sent: opps.length, to: profile.email } : { ok: false, reason: res.reason === 'sender_not_verified' ? 'The email sender is not verified for this address yet' : res.detail || 'Email failed' }
}
