'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BadgeCheck, Check, ChevronDown, ExternalLink, Globe2, Mail, MapPin, Plus, Radar, RotateCcw, SlidersHorizontal, Square, Wallet, X } from 'lucide-react'
import { Loader } from '@/components/ui/Loader'
import { useToast } from '@/components/ui/ToastProvider'
import { Badge, Button, EmptyState, Field, IconButton, Meter, Page, PageHeader, Panel, Segmented, cx, inputClass } from '@/components/ds'
import { ChallengeTabs } from '@/components/applications/ChallengeTabs'
import { EmailDigestSettings } from '@/components/applications/EmailDigestSettings'
import { APPLICATION_TYPES } from '@/lib/applications'
import { ScoutSections } from '@/components/applications/ScoutSections'

interface Opp {
  id: string; title: string; organization: string | null; url: string; type: string; scope: 'local' | 'global'
  location: string | null; deadline: string | null; value: string | null; summary: string | null; eligibility: string | null
  source: string | null; match: number; matchReason: string | null; status: 'new' | 'approved' | 'dismissed'; applicationId: string | null; foundAt: string
  funding: string | null; eligible: string | null; details: Record<string, string> | null
}
interface Profile {
  interests: string; education: string; expertise: string; homeCountry: string; nationality: string; types: string
  sectionMode: string; sections: unknown; fundedOnly: boolean; exclude: string
  sources: string[]; builtIn: boolean; emailDigest: boolean; lastRunAt: string | null; lastRunNote: string | null
}
interface SectionMeta { type: string; label: string; short: string; tab: string; blurb: string; funded: boolean; details: { key: string; label: string }[] }

type View = 'new' | 'approved' | 'dismissed'
type Scope = 'all' | 'local' | 'global'
type Sort = 'match' | 'deadline' | 'newest'

const typeLabel = (v: string) => APPLICATION_TYPES.find((t) => t.value === v)?.label ?? 'Other'
const DAY = 86_400_000
/** How many finds to draw at a time: hundreds at once made the page a hundred screens long. */
const PAGE = 20

export default function OpportunitiesPage() {
  const { showToast, confirm } = useToast()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [opps, setOpps] = useState<Opp[]>([])
  const [builtIns, setBuiltIns] = useState<{ name: string }[]>([])
  const [sectionDefs, setSectionDefs] = useState<SectionMeta[]>([])
  const [progress, setProgress] = useState<string | null>(null)
  const stopRef = useRef(false)
  const [openDetails, setOpenDetails] = useState<Set<string>>(new Set())
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [loading, setLoading] = useState(true)
  const [scouting, setScouting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [settings, setSettings] = useState(false)
  const [digest, setDigest] = useState(false)
  const [draft, setDraft] = useState<Profile | null>(null)
  const [site, setSite] = useState('')
  const [view, setView] = useState<View>('new')
  const [scope, setScope] = useState<Scope>('all')
  const [type, setType] = useState('all')
  const [sort, setSort] = useState<Sort>('match')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/opportunities', { cache: 'no-store' })
      if (!res.ok) return
      const d = await res.json()
      setProfile(d.profile)
      setOpps(d.opportunities)
      setBuiltIns(d.builtInSources)
      setSectionDefs(d.sections ?? [])
      setNowMs(Date.now())
      // First visit: open the settings so the scout knows what to look for.
      if (!d.profile.interests) { setDraft(d.profile); setSettings(true) }
    } finally { setLoading(false) }
  }, [])
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t) }, [load])

  const call = async (body: unknown, method = 'POST') => {
    const res = await fetch('/api/opportunities', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { showToast(data.error || 'Something went wrong', 'error'); return null }
    return data
  }

  /** Scout one section (the one you are looking at), or sweep every section on, one at a time. */
  const scout = async () => {
    const on = (profile?.types ?? '').split(',').filter(Boolean)
    const list = type !== 'all' ? [type] : sectionDefs.map((d) => d.type).filter((t) => on.includes(t))
    if (!list.length) { showToast('Turn on at least one section in Settings', 'error'); return }
    setScouting(true)
    stopRef.current = false
    let added = 0
    for (let i = 0; i < list.length && !stopRef.current; i++) {
      const label = sectionDefs.find((d) => d.type === list[i])?.short ?? list[i]
      setProgress(list.length > 1 ? `${label} (${i + 1} of ${list.length})` : label)
      const r = await call({ action: 'scout', section: list[i] })
      if (r) { added += r.added; if (r.added) await load() }
    }
    setScouting(false)
    setProgress(null)
    showToast(added ? `Found ${added} new ${added === 1 ? 'opportunity' : 'opportunities'}` : 'Nothing new this time. The scout keeps looking every two hours.', added ? 'success' : 'info')
    setView('new')
    await load()
  }

  const decide = async (action: 'approve' | 'dismiss' | 'restore', ids: string[]) => {
    if (!ids.length) return
    setBusy(true)
    const r = await call({ action, ids })
    setBusy(false)
    if (!r) return
    setSelected(new Set())
    if (action === 'approve') showToast(`Added ${r.approved} to your Application Tracker`, 'success')
    else showToast(action === 'dismiss' ? `Dismissed ${r.updated}` : `Moved ${r.updated} back to review`, 'success')
    await load()
  }

  const saveSettings = async () => {
    if (!draft) return
    const r = await call({ ...draft, types: draft.types.split(',').filter(Boolean), sections: draft.sections ?? {} }, 'PUT')
    if (!r) return
    setProfile(r.profile)
    setSettings(false)
    showToast('Scout settings saved', 'success')
  }

  const counts = useMemo(() => ({
    new: opps.filter((o) => o.status === 'new').length,
    approved: opps.filter((o) => o.status === 'approved').length,
    dismissed: opps.filter((o) => o.status === 'dismissed').length,
  }), [opps])

  const shown = useMemo(() => {
    const list = opps.filter((o) => o.status === view && (scope === 'all' || o.scope === scope) && (type === 'all' || o.type === type || (type === 'other' && !sectionDefs.some((d) => d.type === o.type))))
    const dl = (o: Opp) => (o.deadline ? new Date(o.deadline).getTime() : Infinity)
    return list.sort((a, b) => sort === 'deadline' ? dl(a) - dl(b) : sort === 'newest' ? +new Date(b.foundAt) - +new Date(a.foundAt) : b.match - a.match)
  }, [opps, view, scope, type, sort, sectionDefs])

  const listKey = [view, scope, type, sort].join()
  const [pages, setPages] = useState({ key: listKey, n: PAGE })
  const limit = pages.key === listKey ? pages.n : PAGE

  if (loading) return <Loader routeKey="challenge" />

  const inView = opps.filter((o) => o.status === view)
  const scopeCount = (s: 'local' | 'global') => inView.filter((o) => o.scope === s).length
  const shownIds = shown.map((o) => o.id)
  const allPicked = shownIds.length > 0 && shownIds.every((id) => selected.has(id))
  const picked = shownIds.filter((id) => selected.has(id))
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const ago = (iso: string) => { const h = Math.round((nowMs - +new Date(iso)) / 3_600_000); return h < 1 ? 'just now' : h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago` }
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((d) => d && { ...d, [k]: v })
  const secLabel = (t: string) => sectionDefs.find((d) => d.type === t)?.short ?? typeLabel(t)
  const typeCount = (t: string) => inView.filter((o) => (scope === 'all' || o.scope === scope) && o.type === t).length
  const toggleDetails = (id: string) => setOpenDetails((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <Page width="wide">
      <PageHeader
        eyebrow="Challenge"
        title="Opportunity Scout"
        description="Every two hours it searches the web, news, opportunity sites, job boards and the sites you choose — grad school places, fully funded tech events, scholarships, fellowships, jobs, internships, grants and competitions — and keeps only what you can apply for. Nothing reaches your tracker until you approve it."
        actions={
          <>
            <Button variant="ghost" icon={Mail} onClick={() => setDigest((v) => !v)} aria-expanded={digest}>Email digest</Button>
            <Button variant="ghost" icon={SlidersHorizontal} onClick={() => { setDraft(profile); setSettings((v) => !v) }}>Settings</Button>
            {scouting
              ? <Button variant="ghost" icon={Square} onClick={() => { stopRef.current = true }}>Stop after {progress ?? 'this'}</Button>
              : <Button variant="primary" icon={Radar} onClick={scout}>{type !== 'all' ? `Scout ${secLabel(type)}` : 'Scout every section'}</Button>}
          </>
        }
      />
      <ChallengeTabs />
      {digest && <EmailDigestSettings onClose={() => { setDigest(false); void load() }} />}

      {/* Settings: what to look for and where */}
      {settings && draft && (
        <Panel className="space-y-5 animate-fadeIn">
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field label="Your interests" hint="Fields, roles and goals, separated by commas. The scout searches and scores with these.">
              <textarea value={draft.interests} onChange={(e) => set('interests', e.target.value)} rows={3} placeholder="fintech, data science, software engineering, MBA, women in tech"
                className={cx(inputClass, 'py-2.5')} />
            </Field>
            <div className="grid gap-4">
              <Field label="Where you live" hint="Opportunities here, or only for people from here, count as Local.">
                <input value={draft.homeCountry} onChange={(e) => set('homeCountry', e.target.value)} placeholder="Nigeria" className={inputClass} />
              </Field>
              <Field label="Your passport" hint="Every find is checked: can this nationality apply?">
                <input value={draft.nationality} onChange={(e) => set('nationality', e.target.value)} placeholder="Nigerian" className={inputClass} />
              </Field>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Education" hint="Degrees and fields, e.g. BSc Petroleum Engineering, MSc Financial Engineering.">
              <input value={draft.education} onChange={(e) => set('education', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Expertise" hint="Skills to match on, e.g. Python, machine learning, financial modelling.">
              <input value={draft.expertise} onChange={(e) => set('expertise', e.target.value)} className={inputClass} />
            </Field>
          </div>
          <ScoutSections
            profile={{ ...draft, sections: draft.sections ?? {} }}
            onChange={(next) => setDraft((d) => d && { ...d, ...next })}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex items-start gap-2 rounded-xl border border-gold/15 p-3 text-sm text-parchment/80">
              <input type="checkbox" checked={draft.fundedOnly} onChange={(e) => set('fundedOnly', e.target.checked)} className="mt-1 accent-[rgb(var(--gold-rgb))]" />
              <span><span className="font-semibold text-parchment">Only fully funded</span><span className="block text-caption text-parchment/65">Grad school, scholarships and tech events must pay tuition and living costs, or flights and stay. Partly funded ones are left out.</span></span>
            </label>
            <Field label="Leave out" hint="Words that rule a find out, separated by commas, e.g. US citizens only, self-funded, unpaid.">
              <input value={draft.exclude} onChange={(e) => set('exclude', e.target.value)} placeholder="unpaid, self-funded" className={inputClass} />
            </Field>
          </div>
          <div className="space-y-2">
            <p className="font-medium text-[12px] text-parchment/65">Sites to check</p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const s = site.trim(); if (s && !draft.sources.includes(s)) set('sources', [...draft.sources, s]); setSite('') }}>
              <input value={site} onChange={(e) => setSite(e.target.value)} placeholder="Add a site, e.g. https://careers.flutterwave.com or a scholarship blog" inputMode="url" className={inputClass} />
              <Button type="submit" icon={Plus} disabled={!site.trim()}>Add</Button>
            </form>
            {draft.sources.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {draft.sources.map((s) => (
                  <li key={s} className="inline-flex items-center gap-1 rounded-full border border-gold/20 py-1 pl-3 pr-1 text-xs text-parchment/80">
                    {s.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                    <button type="button" aria-label={`Remove ${s}`} onClick={() => set('sources', draft.sources.filter((x) => x !== s))} className="tap rounded-full p-1 text-parchment/65 hover:text-ember"><X className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
            <label className="flex items-start gap-2 text-sm text-parchment/75">
              <input type="checkbox" checked={draft.builtIn} onChange={(e) => set('builtIn', e.target.checked)} className="mt-1 accent-[rgb(var(--gold-rgb))]" />
              <span>Also check well-known opportunity sites <span className="text-parchment/65">({builtIns.map((b) => b.name).join(', ')})</span></span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSettings(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveSettings}>Save</Button>
          </div>
        </Panel>
      )}

      {/* Last run */}
      {profile && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-parchment/65">
          {progress && <span role="status" className="inline-flex items-center gap-1.5 font-semibold text-gold"><Radar className="h-3.5 w-3.5 animate-pulse" aria-hidden />Scouting {progress}… each section takes up to a minute</span>}
          <span>{profile.lastRunAt ? <>Last scouted {ago(profile.lastRunAt)}</> : 'Not scouted yet. Press Scout now, or wait: it runs every two hours.'}</span>
          {profile.lastRunAt && profile.lastRunNote && (
            <details className="min-w-0"><summary className="flex min-h-11 cursor-pointer items-center text-gold-dim hover:text-gold pointer-fine:min-h-9">What it checked</summary><p className="pb-2 break-words">{profile.lastRunNote}</p></details>
          )}
          {counts.new > 0 && (
            <button type="button" onClick={() => setDigest(true)}
              className="inline-flex min-h-11 pointer-fine:min-h-9 items-center gap-1.5 text-gold-dim hover:text-gold"><Mail className="h-3.5 w-3.5" /> Choose what the email sends</button>
          )}
        </div>
      )}

      {/* Review */}
      <div className="space-y-3">
        <Segmented
          options={[
            { value: 'new', label: `To review · ${counts.new}` },
            { value: 'approved', label: `Approved · ${counts.approved}` },
            { value: 'dismissed', label: `Dismissed · ${counts.dismissed}` },
          ]}
          value={view} onChange={(v) => { setView(v); setSelected(new Set()) }} ariaLabel="Opportunity status" />

        {/* Sections */}
        <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Sections" data-lenis-prevent>
          {[{ type: 'all', tab: 'All sections' }, ...sectionDefs, ...(inView.some((o) => !sectionDefs.some((d) => d.type === o.type)) ? [{ type: 'other', tab: 'Other' }] : [])].map((d) => {
            const n = d.type === 'all' ? inView.filter((o) => scope === 'all' || o.scope === scope).length : typeCount(d.type)
            return (
              <button key={d.type} type="button" role="tab" aria-selected={type === d.type} onClick={() => { setType(d.type); setSelected(new Set()) }}
                className={cx('inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors pointer-fine:min-h-9',
                  type === d.type ? 'border-gold/60 bg-gold/15 font-semibold text-gold' : 'border-gold/15 text-parchment/65 hover:border-gold/35 hover:text-parchment')}>
                {d.tab}<span className={cx('rounded-full px-1.5 font-mono text-[12px]', type === d.type ? 'bg-gold/20' : 'bg-parchment/10 text-parchment/65')}>{n}</span>
              </button>
            )
          })}
        </div>
        {type !== 'all' && sectionDefs.find((d) => d.type === type) && (
          <p className="-mt-1 text-caption text-parchment/65">{sectionDefs.find((d) => d.type === type)!.blurb}</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-xl border border-gold/15 p-1" role="group" aria-label="Local or global">
            {([['all', `All · ${inView.length}`], ['local', `Local · ${scopeCount('local')}`], ['global', `Global · ${scopeCount('global')}`]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={scope === v} onClick={() => setScope(v)}
                className={cx('min-h-10 rounded-lg px-3 text-[13px] font-medium transition-colors pointer-fine:min-h-8', scope === v ? 'bg-gold/15 text-gold' : 'text-parchment/65 hover:text-parchment')}>{label}</button>
            ))}
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className={cx(inputClass, 'h-11 !w-auto')}>
            <option value="match">Best match first</option>
            <option value="deadline">Closing soonest</option>
            <option value="newest">Newest finds</option>
          </select>
        </div>

        {/* Bulk actions */}
        {shown.length > 0 && view !== 'approved' && (
          <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-gold/20 bg-surface-solid px-3 py-2">
            <label className="mr-auto flex min-h-11 pointer-fine:min-h-9 items-center gap-2 text-sm text-parchment/75">
              <input type="checkbox" checked={allPicked} onChange={() => setSelected(allPicked ? new Set() : new Set(shownIds))} className="h-5 w-5 accent-[rgb(var(--gold-rgb))]" />
              {picked.length ? `${picked.length} selected` : 'Select all'}
            </label>
            {view === 'new' && (picked.length ? (
              <>
                <Button size="sm" variant="ghost" icon={X} disabled={busy} onClick={() => decide('dismiss', picked)}>Dismiss selected</Button>
                <Button size="sm" variant="primary" icon={Check} disabled={busy} onClick={() => decide('approve', picked)}>Approve selected ({picked.length})</Button>
              </>
            ) : (
              <Button size="sm" variant="primary" icon={Check} disabled={busy} onClick={async () => {
                if (await confirm(`Add all ${shown.length} shown opportunities to your Application Tracker?`)) await decide('approve', shownIds)
              }}>Approve all ({shown.length})</Button>
            ))}
            {view === 'dismissed' && <Button size="sm" icon={RotateCcw} disabled={busy || !picked.length} onClick={() => decide('restore', picked)}>Back to review</Button>}
          </div>
        )}

        {shown.length === 0 ? (
          <EmptyState
            title={view === 'new' ? (opps.length ? 'All caught up' : 'Nothing found yet') : view === 'approved' ? 'Nothing approved yet' : 'Nothing dismissed'}
            body={view === 'new' ? 'New finds land here as the scout turns them up. Press Scout now to look straight away.' : undefined}
            action={view === 'new' ? <Button variant="primary" icon={Radar} disabled={scouting} onClick={scout}>{scouting ? 'Scouting…' : 'Scout now'}</Button> : undefined}
          />
        ) : (
          <ul className="overflow-hidden rounded-2xl border border-gold/15">
            <li aria-hidden className="hidden grid-cols-[2rem_minmax(0,1fr)_8.5rem_7.5rem_6rem_6.5rem] gap-3 border-b border-gold/15 bg-gold/[0.04] px-4 py-2 font-medium text-[12px] text-parchment/65 lg:grid">
              <span /><span>Opportunity</span><span>Where</span><span>Deadline</span><span>Match</span><span />
            </li>
            {shown.slice(0, limit).map((o) => {
              const days = o.deadline ? Math.ceil((+new Date(o.deadline) - nowMs) / DAY) : null
              return (
                <li key={o.id} className={cx('grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-2 border-b border-gold/10 px-4 py-3 last:border-0 lg:grid-cols-[2rem_minmax(0,1fr)_8.5rem_7.5rem_6rem_6.5rem] lg:items-center', selected.has(o.id) && 'bg-gold/[0.05]')}>
                  <span>
                    {view !== 'approved' && <label className="-ml-3 -mt-2.5 flex h-11 w-11 cursor-pointer items-center justify-center lg:mt-0"><input type="checkbox" aria-label={`Select ${o.title}`} checked={selected.has(o.id)} onChange={() => toggle(o.id)} className="h-5 w-5 accent-[rgb(var(--gold-rgb))]" /></label>}
                  </span>
                  <div className="min-w-0">
                    <a href={o.url} target="_blank" rel="noreferrer" className="group inline-flex items-baseline gap-1.5 font-semibold text-parchment hover:text-gold">
                      <span>{o.title}</span><ExternalLink className="h-3 w-3 shrink-0 text-parchment/65 group-hover:text-gold" aria-hidden />
                    </a>
                    <p className="text-caption text-parchment/65">{[o.organization, secLabel(o.type), o.value && !/^(unknown|n\/?a|none|not stated|null)$/i.test(o.value.trim()) ? o.value : null].filter(Boolean).join(' · ')}</p>
                    {(o.funding === 'full' || o.funding === 'partial' || o.eligible) && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {o.funding === 'full' && <Badge tone="moss"><Wallet className="h-3 w-3" />Fully funded</Badge>}
                        {o.funding === 'partial' && <Badge tone="gold"><Wallet className="h-3 w-3" />Partly funded</Badge>}
                        {o.eligible === 'yes' && <Badge tone="moss"><BadgeCheck className="h-3 w-3" />Open to {profile?.nationality ? `${profile.nationality}s` : 'you'}</Badge>}
                        {o.eligible === 'likely' && <Badge tone="neutral"><BadgeCheck className="h-3 w-3" />International applicants welcome</Badge>}
                      </div>
                    )}
                    {o.summary && <p className="mt-1 line-clamp-2 text-sm text-parchment/70">{o.summary}</p>}
                    {o.eligibility && <p className="mt-0.5 line-clamp-1 text-caption text-parchment/65">Who can apply: {o.eligibility}</p>}
                    {o.details && Object.keys(o.details).length > 0 && (
                      <>
                        <button type="button" onClick={() => toggleDetails(o.id)} aria-expanded={openDetails.has(o.id)}
                          className="mt-0.5 inline-flex min-h-11 pointer-fine:min-h-8 items-center gap-1 text-xs font-semibold text-gold-dim hover:text-gold">
                          <ChevronDown className={cx('h-3.5 w-3.5 transition-transform', openDetails.has(o.id) && 'rotate-180')} aria-hidden />
                          {openDetails.has(o.id) ? 'Hide details' : `Details (${Object.keys(o.details).length})`}
                        </button>
                        {openDetails.has(o.id) && (
                          <dl className="mt-1 grid gap-x-4 gap-y-1.5 rounded-xl border border-gold/10 bg-gold/[0.03] p-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
                            {(sectionDefs.find((d) => d.type === o.type)?.details ?? Object.keys(o.details).map((k) => ({ key: k, label: k })))
                              .filter((d) => o.details?.[d.key])
                              .map((d) => (
                                <div key={d.key} className="contents">
                                  <dt className="font-medium text-[12px] text-parchment/65 sm:pt-0.5">{d.label}</dt>
                                  <dd className="text-parchment/80">{o.details![d.key]}</dd>
                                </div>
                              ))}
                          </dl>
                        )}
                      </>
                    )}
                  </div>
                  {/* Small screens: meta under the title */}
                  <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-parchment/65 lg:col-start-auto lg:block lg:space-y-1">
                    <Badge tone={o.scope === 'local' ? 'moss' : 'gold'}>{o.scope === 'local' ? <MapPin className="h-3 w-3" /> : <Globe2 className="h-3 w-3" />}{o.scope}</Badge>
                    {o.location && <span className="block truncate lg:text-[12px]">{o.location}</span>}
                  </div>
                  <div className="col-start-2 text-caption lg:col-start-auto">
                    {o.deadline ? (
                      <>
                        <span className="text-parchment/80">{new Date(o.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        <span className={cx('ml-2 lg:ml-0 lg:block', days !== null && days <= 7 ? 'text-ember' : 'text-parchment/65')}>{days !== null && (days <= 0 ? 'today' : `in ${days} days`)}</span>
                      </>
                    ) : <span className="text-parchment/65">No closing date given</span>}
                  </div>
                  <div className="col-start-2 lg:col-start-auto" title={o.matchReason ?? undefined}>
                    <span className="font-mono text-sm tabular-nums text-parchment">{o.match}%</span>
                    <Meter value={o.match} tone={o.match >= 75 ? 'moss' : o.match >= 50 ? 'gold' : 'neutral'} className="mt-1 max-w-24" />
                    {o.matchReason && <p className="mt-1 line-clamp-2 text-[12px] text-parchment/65 lg:hidden">{o.matchReason}</p>}
                  </div>
                  <div className="col-start-2 flex items-center gap-1 lg:col-start-auto lg:justify-end">
                    {o.status === 'new' && (
                      <>
                        <Button size="sm" variant="primary" icon={Check} disabled={busy} onClick={() => decide('approve', [o.id])}>Approve</Button>
                        <IconButton icon={X} label={`Dismiss ${o.title}`} onClick={() => decide('dismiss', [o.id])} />
                      </>
                    )}
                    {o.status === 'approved' && o.applicationId && <Button size="sm" href={`/challenge/applications/${o.applicationId}`}>Open</Button>}
                    {o.status === 'dismissed' && (
                      <Button size="sm" icon={RotateCcw} disabled={busy} onClick={() => decide('restore', [o.id])}>Restore</Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {shown.length > limit && (
          <Button variant="secondary" className="w-full" onClick={() => setPages({ key: listKey, n: limit + PAGE })}>
            Show {Math.min(PAGE, shown.length - limit)} more of {shown.length}
          </Button>
        )}
      </div>
    </Page>
  )
}
