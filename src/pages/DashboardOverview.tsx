import { useMemo, useState } from 'react';
import { format, parseISO, subMinutes } from 'date-fns';
import { IconAlertTriangle, IconSearch, IconTicket, IconPhone, IconArmchair } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
// @ts-ignore — opens the flow that owns a change
import { flowActionFor } from '@/config/plan';
import type { EnrichedReservierungen } from '@/types/enriched';
import { extractRecordId } from '@/services/livingAppsService';
import { formatCurrency, formatDateTime, lookupKey } from '@/lib/formatters';
import { useClock, gruss, namen } from '@/lib/polish';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { DashboardGrid } from '@/components/DashboardGrid';
import { HeroBanner } from '@/components/HeroBanner';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { Input } from '@/components/ui/input';

type StatusFilter = 'all' | 'reserviert' | 'bezahlt' | 'storniert' | 'verfallen';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { auffuehrungen, reservierungen, platzbelegungen, reservierungenMap } = data;
  const crud = useEntityCrud(data);
  const enrichedReservierungen = crud.enriched.reservierungen;
  const clock = useClock();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [showFilter, setShowFilter] = useState<string | null>(null);

  const todayKey = format(clock, 'yyyy-MM-dd');

  const shows = useMemo(
    () => [...auffuehrungen].sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? '')),
    [auffuehrungen],
  );

  // seats of active (reserviert / bezahlt) reservations — cancelled and expired ones free their seats
  const { seatsByShow, seatsByRes } = useMemo(() => {
    const byShow = new Map<string, number>();
    const byRes = new Map<string, string[]>();
    for (const p of platzbelegungen) {
      const resId = extractRecordId(p.fields.reservierung);
      const res = resId ? reservierungenMap.get(resId) : undefined;
      const st = lookupKey(res?.fields.status);
      if (!res || (st !== 'reserviert' && st !== 'bezahlt')) continue;
      const showId = extractRecordId(p.fields.auffuehrung) ?? extractRecordId(res.fields.auffuehrung);
      if (showId) byShow.set(showId, (byShow.get(showId) ?? 0) + 1);
      const list = byRes.get(res.record_id) ?? [];
      list.push(`${p.fields.reihe ?? ''}${p.fields.sitznummer ?? ''}`);
      byRes.set(res.record_id, list);
    }
    return { seatsByShow: byShow, seatsByRes: byRes };
  }, [platzbelegungen, reservierungenMap]);

  const showStart = (showUrl: string | undefined) => {
    const id = extractRecordId(showUrl);
    const b = id ? data.auffuehrungenMap.get(id)?.fields.beginn : undefined;
    return b ? parseISO(b) : null;
  };

  const focusShow = useMemo(() => {
    const today = shows.find(s => (s.fields.beginn ?? '').slice(0, 10) === todayKey);
    if (today) return today;
    const next = shows.find(s => (s.fields.beginn ?? '') >= format(clock, "yyyy-MM-dd'T'HH:mm"));
    return next ?? shows[shows.length - 1];
  }, [shows, todayKey, clock]);
  const focusIsToday = !!focusShow && (focusShow.fields.beginn ?? '').slice(0, 10) === todayKey;

  const openForFocus = useMemo(
    () => enrichedReservierungen.filter(r =>
      lookupKey(r.fields.status) === 'reserviert' && focusShow && extractRecordId(r.fields.auffuehrung) === focusShow.record_id),
    [enrichedReservierungen, focusShow],
  );

  // not collected 15 minutes before start → seats expire
  const overdue = useMemo(
    () => enrichedReservierungen.filter(r => {
      if (lookupKey(r.fields.status) !== 'reserviert') return false;
      const s = showStart(r.fields.auffuehrung);
      return !!s && subMinutes(s, 15) <= clock;
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enrichedReservierungen, clock, data.auffuehrungenMap],
  );

  const countBy = (k: string) => reservierungen.filter(r => lookupKey(r.fields.status) === k).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedReservierungen
      .filter(r => statusFilter === 'all' || lookupKey(r.fields.status) === statusFilter)
      .filter(r => !showFilter || extractRecordId(r.fields.auffuehrung) === showFilter)
      .filter(r => !q
        || (r.fields.reservierungscode ?? '').toLowerCase().includes(q)
        || `${r.fields.besucher_vorname ?? ''} ${r.fields.besucher_nachname ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => (b.createdat ?? '').localeCompare(a.createdat ?? ''));
  }, [enrichedReservierungen, statusFilter, showFilter, query]);

  const latest = useMemo(
    () => [...enrichedReservierungen]
      .filter(r => lookupKey(r.fields.status) === 'reserviert')
      .sort((a, b) => (b.createdat ?? '').localeCompare(a.createdat ?? ''))
      .slice(0, 5),
    [enrichedReservierungen],
  );

  const fullName = (r: EnrichedReservierungen) => `${r.fields.besucher_vorname ?? ''} ${r.fields.besucher_nachname ?? ''}`.trim();
  const toggleStatus = (s: StatusFilter) => setStatusFilter(f => (f === s ? 'all' : s));
  const find = (id: string) => enrichedReservierungen.find(r => r.record_id === id);

  const payAction = (r: EnrichedReservierungen) =>
    lookupKey(r.fields.status) === 'reserviert'
      ? { label: tx('Bezahlt abhaken'), onClick: () => crud.reservierungen.openEdit(r) }
      : undefined;

  const stornoAction = (r: EnrichedReservierungen) => {
    const go = flowActionFor('reservierungen', 'status', r.record_id, 'storniert');
    return go ? { label: tx('Stornieren'), onClick: go } : undefined;
  };

  const statusWord = (r: EnrichedReservierungen) => {
    const k = lookupKey(r.fields.status);
    const cls = k === 'bezahlt' ? 'text-emerald-600' : k === 'reserviert' ? 'text-amber-600' : 'text-muted-foreground';
    return <span className={`font-medium ${cls}`}>{r.fields.status?.label ?? '—'}</span>;
  };

  const showLabel = (beginn: string | undefined) =>
    beginn ? format(parseISO(beginn), 'EEE d. MMM · HH:mm', { locale: dateFnsLocale() }) : '—';

  let contextLine: string;
  if (auffuehrungen.length === 0) {
    contextLine = tx('Lege die Aufführungen an, dann kann die Reservierung starten.');
  } else if (overdue.length > 0) {
    contextLine = tx`${namen(overdue.map(r => r.fields.besucher_vorname ?? ''))} sind nicht erschienen — die Plätze können verfallen.`;
  } else if (openForFocus.length > 0) {
    const label = focusIsToday ? tx('heute Abend') : tx('beim nächsten Termin');
    contextLine = tx`${namen(openForFocus.map(r => r.fields.besucher_vorname ?? ''))} ${label} noch nicht bezahlt.`;
  } else if (focusShow) {
    const free = (focusShow.fields.anzahl_plaetze ?? 120) - (seatsByShow.get(focusShow.record_id) ?? 0);
    const title = focusShow.fields.titel ?? '';
    contextLine = tx`„${title}“: noch ${free} Plätze frei, nichts offen.`;
  } else {
    contextLine = tx('Noch keine Reservierungen.');
  }

  const hero = overdue.length > 0 ? (
    <HeroBanner
      icon={<IconAlertTriangle size={18} />}
      action={{ label: tx('Verfallen setzen'), onClick: () => crud.reservierungen.openEdit(overdue[0]) }}
    >
      <b>{namen(overdue.map(r => fullName(r)))}</b>{' '}
      {tx('— nicht abgeholt, weniger als 15 Minuten bis Beginn. Die Plätze werden wieder frei, sobald der Status „Verfallen“ gesetzt ist.')}
    </HeroBanner>
  ) : undefined;

  const kpis = (
    <StatStrip>
      <StatStripItem title={tx('Reserviert')} value={countBy('reserviert')} tone="warning"
        onClick={() => toggleStatus('reserviert')} active={statusFilter === 'reserviert'} />
      <StatStripItem title={tx('Bezahlt')} value={countBy('bezahlt')} tone="success"
        onClick={() => toggleStatus('bezahlt')} active={statusFilter === 'bezahlt'} />
      <StatStripItem title={tx('Storniert')} value={countBy('storniert')}
        onClick={() => toggleStatus('storniert')} active={statusFilter === 'storniert'} />
      <StatStripItem title={tx('Verfallen')} value={countBy('verfallen')}
        onClick={() => toggleStatus('verfallen')} active={statusFilter === 'verfallen'} />
    </StatStrip>
  );

  const primary = (
    <div className="space-y-6">
      {/* Freie Plätze je Aufführung — capacity minus seats of active reservations */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{tx('Freie Plätze je Abend')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {shows.map(s => {
            const cap = s.fields.anzahl_plaetze ?? 120;
            const used = seatsByShow.get(s.record_id) ?? 0;
            const free = cap > used ? cap - used : 0;
            const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
            const active = showFilter === s.record_id;
            const bar = free === 0 ? 'bg-destructive' : free <= cap * 0.15 ? 'bg-amber-500' : 'bg-primary';
            return (
              <button
                key={s.record_id}
                type="button"
                onClick={() => setShowFilter(f => (f === s.record_id ? null : s.record_id))}
                className={`text-left rounded-2xl bg-card border p-4 overflow-hidden transition-colors hover:bg-muted/50 ${active ? 'border-primary ring-1 ring-primary' : 'border-border'}`}
              >
                <div className="text-xs text-muted-foreground truncate">{showLabel(s.fields.beginn)}</div>
                <div className="font-medium truncate">{s.fields.titel}</div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <IconArmchair size={16} className="shrink-0 text-muted-foreground self-center" />
                  <span className="text-2xl font-semibold tabular-nums">{free}</span>
                  <span className="text-sm text-muted-foreground">{tx`frei von ${cap}`}</span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div className={`h-full ${bar}`} style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-card border border-border overflow-hidden">
        <div className="p-4 space-y-3 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{appLabel('reservierungen')}</h2>
            {(statusFilter !== 'all' || showFilter) && (
              <button
                type="button"
                className="text-sm text-primary hover:underline"
                onClick={() => { setStatusFilter('all'); setShowFilter(null); }}
              >
                {tx('Filter zurücksetzen')}
              </button>
            )}
          </div>
          <div className="relative">
            <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={tx('Reservierungscode oder Name suchen')}
              className="pl-9"
            />
          </div>
        </div>
        {visible.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">{tx('Keine passende Reservierung gefunden.')}</div>
        ) : (
          <ul className="divide-y divide-border">
            {visible.slice(0, 40).map(r => {
              const seats = seatsByRes.get(r.record_id) ?? [];
              const pay = payAction(r);
              const storno = stornoAction(r);
              const active = lookupKey(r.fields.status) === 'reserviert';
              return (
                <li key={r.record_id} className="p-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => crud.reservierungen.openDetail(r)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-mono text-sm font-semibold">{r.fields.reservierungscode ?? '—'}</span>
                      <span className="truncate">{fullName(r)}</span>
                    </div>
                    <div className="text-sm truncate">
                      {statusWord(r)}
                      <span className="text-muted-foreground">
                        {' · '}{r.auffuehrungName}
                        {seats.length > 0 ? ` · ${seats.join(', ')}` : ''}
                        {' · '}{formatCurrency(r.fields.gesamtpreis)}
                      </span>
                    </div>
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {active && pay && (
                      <button type="button" onClick={pay.onClick}
                        className="rounded-lg bg-primary text-primary-foreground text-sm px-3 py-1.5">
                        {pay.label}
                      </button>
                    )}
                    {active && storno && (
                      <button type="button" onClick={storno.onClick}
                        className="rounded-lg border border-border text-sm px-3 py-1.5 hover:bg-muted">
                        {storno.label}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );

  const aside = (
    <>
      <WorkList
        title={focusIsToday ? tx('Heute Abend offen') : tx('Nächster Abend: offen')}
        items={openForFocus.map(r => {
          const act = payAction(r);
          return {
            id: r.record_id,
            title: fullName(r),
            secondLine: (
              <>
                <span className="font-medium text-amber-600">{r.fields.status?.label}</span>
                <span className="text-muted-foreground"> · {(seatsByRes.get(r.record_id) ?? []).length} {tx('Plätze')} · {formatCurrency(r.fields.gesamtpreis)}</span>
              </>
            ),
            action: act,
          };
        })}
        onItemClick={id => { const r = find(id); if (r) crud.reservierungen.openDetail(r); }}
        empty={{ text: focusShow ? tx`Alles erledigt — ${focusShow.fields.titel ?? ''} ist abgehakt.` : tx('Noch keine Aufführung angelegt.') }}
      />
      <WorkList
        title={tx('Neu reserviert')}
        items={latest.map(r => {
          const act = stornoAction(r);
          return {
            id: r.record_id,
            title: fullName(r),
            secondLine: <span className="text-muted-foreground">{r.auffuehrungName} · {formatDateTime(r.createdat)}</span>,
            action: act,
          };
        })}
        onItemClick={id => { const r = find(id); if (r) crud.reservierungen.openDetail(r); }}
        empty={{ text: tx('Keine offenen Reservierungen.') }}
      />
    </>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <IconTicket size={24} className="shrink-0 text-primary" />
            {gruss(clock)}
          </h1>
          <p className="text-muted-foreground mt-1">{contextLine}</p>
        </div>
        <a
          href="#/intents/reservierung-telefonisch-anlegen"
          className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground text-sm px-4 py-2"
        >
          <IconPhone size={16} className="shrink-0" />
          {tx('Reservierung für Anrufer')}
        </a>
      </div>

      <DashboardGrid variant="wide" hero={hero} kpis={kpis} aside={aside} primary={primary} />

      {crud.surfaces}
    </div>
  );
}
