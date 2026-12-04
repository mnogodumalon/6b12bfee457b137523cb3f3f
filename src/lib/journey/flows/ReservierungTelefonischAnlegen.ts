/**
 * useReservierungTelefonischAnlegenFlow — the plumbing of the flow « Reservierung für Anrufer anlegen », generated from the plan.
 *
 * Writes `reservierungen`: asks `auffuehrung`, `besucher_vorname`, `besucher_nachname`, `email`, `telefon`, `anzahl_erwachsene`, `anzahl_ermaessigt`, `freunde`; sets `status` itself.
Writes `platzbelegungen` SEVERAL times — one record per entry of `flow.lists.platzbelegungen`; the form is the editor of one entry: asks `auffuehrung`, `reihe`, `sitznummer`, `preisart`; links `reservierung` ← the created `reservierungen`.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 5)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   Lists (several records of one entity per run): `flow.lists.<key>` holds the
 *   entries — `add()` validates the editor form and takes its values as one more
 *   record, `remove(id)`, `edit(id)` (back into the editor), `entries`, `count`.
 *   Render the editor's fields INSIDE <ListEntries list={flow.lists.<key>}> (the
 *   block adds „Hinzufügen“ and the entry list); „Weiter“ on that step takes a
 *   filled editor as one more entry and needs at least one entry.
 *   compute   REQUIRED — the plan says these values are computed in the flow
 *             but leaves the rule to you: `reservierungscode` (derived:computed:Zufälliger, eindeutiger Code aus sechs Großbuchstaben und Ziffern, der bei keiner anderen Reservierung vorkommt), `preis` (derived:computed:Preis Erwachsene oder Preis ermäßigt der gewählten Aufführung je nach Preisart) *
 *   const flow = useReservierungTelefonischAnlegenFlow({
 *     steps: { auffuehrung: 2, besucher_vorname: 3, besucher_nachname: 3, email: 3, telefon: 3, anzahl_erwachsene: 3, anzahl_ermaessigt: 3, freunde: 3, reihe: 4, sitznummer: 4, preisart: 4 },
 *     items: { auffuehrung: r => ({ id: r.id, title: fieldText(r, 'titel') }) },
 *     compute: { reservierungscode: forms => null, preis: forms => null },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <EntitySelectStep {...flow.picks.auffuehrung.select} {...flow.pick('auffuehrung')} />
 *     <EntitySelectStep {...flow.picks.platzbelegungen_auffuehrung.select} {...flow.pick('auffuehrung')} />
 *     <Bound form={flow.forms.reservierungen} name="besucher_vorname" />
 *     <Bound form={flow.forms.reservierungen} name="besucher_nachname" />
 *     <Bound form={flow.forms.reservierungen} name="email" />
 *     <Bound form={flow.forms.reservierungen} name="telefon" />
 *     <Bound form={flow.forms.reservierungen} name="anzahl_erwachsene" />
 *     <Bound form={flow.forms.reservierungen} name="anzahl_ermaessigt" />
 *     <Bound form={flow.forms.reservierungen} name="freunde" />
 *     <ListEntries list={flow.lists.platzbelegungen}><Bound form={flow.forms.platzbelegungen} name="reihe" /><Bound form={flow.forms.platzbelegungen} name="sitznummer" /><Bound form={flow.forms.platzbelegungen} name="preisart" /></ListEntries>
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type PlanContext, type SummaryItem,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type ReservierungTelefonischAnlegenFieldKey = 'anzahl_ermaessigt' | 'anzahl_erwachsene' | 'auffuehrung' | 'besucher_nachname' | 'besucher_vorname' | 'email' | 'freunde' | 'preisart' | 'reihe' | 'sitznummer' | 'telefon';

export interface ReservierungTelefonischAnlegenForms {
  reservierungen: StepForm<'reservierungen'>;
  platzbelegungen: StepForm<'platzbelegungen'>;
}

// Alias so the option generics stay readable.
type Key = ReservierungTelefonischAnlegenFieldKey;

export interface ReservierungTelefonischAnlegenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    auffuehrung?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    platzbelegungen_auffuehrung?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    auffuehrung?: (record: JourneyRecord) => boolean;
    platzbelegungen_auffuehrung?: (record: JourneyRecord) => boolean;
  };
  /** The plan computes these in the flow but leaves the rule to the page. */
  compute: {
    reservierungscode: (forms: ReservierungTelefonischAnlegenForms) => unknown;   // derived:computed:Zufälliger, eindeutiger Code aus sechs Großbuchstaben und Ziffern, der bei keiner anderen Reservierung vorkommt
    preis: (forms: ReservierungTelefonischAnlegenForms) => unknown;   // derived:computed:Preis Erwachsene oder Preis ermäßigt der gewählten Aufführung je nach Preisart
  };
  /** The plan's checks BEFORE the write (custom-block spec, step 2: they had no way into the send — the page may
   *  not call useJourneySubmit next to its hook): fresh reads, the sentence that refuses, or null. */
  check?: (ctx: PlanContext) => Promise<string | null | undefined> | string | null | undefined;
}

/** One entry of a list the flow creates several records from (`flow.lists.<key>`). */
export interface ListEntry { id: string; values: FormValues; labels: Record<string, string>; rows: SummaryItem[] }

const DEFAULT_STEPS: Record<string, number> = {"anzahl_ermaessigt": 3, "anzahl_erwachsene": 3, "auffuehrung": 2, "besucher_nachname": 3, "besucher_vorname": 3, "email": 3, "freunde": 3, "preisart": 4, "reihe": 4, "sitznummer": 4, "telefon": 3};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const RESERVIERUNGTELEFONISCHANLEGEN_REVIEW_STEP = 5;

function fromPick<T>(pick: { recordOf(id: string): JourneyRecord | undefined }, form: StepForm, field: string, read: (r: JourneyRecord) => T): T | undefined {
  const id = form.get(field);
  const rec = typeof id === 'string' && id ? pick.recordOf(id) : undefined;
  return rec ? read(rec) : undefined;
}
// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}

export function useReservierungTelefonischAnlegenFlow(options: ReservierungTelefonischAnlegenFlowOptions) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const reservierungen = useStepForm('reservierungen', {
    fields: ["auffuehrung", "besucher_vorname", "besucher_nachname", "email", "telefon", "anzahl_erwachsene", "anzahl_ermaessigt", "freunde"],
    steps: only(steps, ["auffuehrung", "besucher_vorname", "besucher_nachname", "email", "telefon", "anzahl_erwachsene", "anzahl_ermaessigt", "freunde"]) as Record<string, number>,
    // the plan builds a value from these — required here, whatever the app's base view says
    required: { anzahl_ermaessigt: true, anzahl_erwachsene: true, auffuehrung: true },
    initial: only(options.initial as FormValues | undefined, ["auffuehrung", "besucher_vorname", "besucher_nachname", "email", "telefon", "anzahl_erwachsene", "anzahl_ermaessigt", "freunde"]),
    messages: only(options.messages as Record<string, string> | undefined, ["auffuehrung", "besucher_vorname", "besucher_nachname", "email", "telefon", "anzahl_erwachsene", "anzahl_ermaessigt", "freunde"]),
  });
  const platzbelegungen = useStepForm('platzbelegungen', {
    fields: ["auffuehrung", "reihe", "sitznummer", "preisart"],
    steps: only(steps, ["auffuehrung", "reihe", "sitznummer", "preisart"]) as Record<string, number>,
    // the plan builds a value from these — required here, whatever the app's base view says
    required: { preisart: true },
    initial: only(options.initial as FormValues | undefined, ["auffuehrung", "reihe", "sitznummer", "preisart"]),
    messages: only(options.messages as Record<string, string> | undefined, ["auffuehrung", "reihe", "sitznummer", "preisart"]),
  });
  const [platzbelegungenEntries, setPlatzbelegungenEntries] = useState<ListEntry[]>(() => readJourneyExtra<ListEntry[]>('reservierung-telefonisch-anlegen', 'list:platzbelegungen') ?? []);
  useEffect(() => { writeJourneyExtra('reservierung-telefonisch-anlegen', 'list:platzbelegungen', platzbelegungenEntries.length ? platzbelegungenEntries : null); }, [platzbelegungenEntries]);
  const forms: ReservierungTelefonischAnlegenForms = { reservierungen, platzbelegungen };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [reservierungen];
  const allForms: StepForm[] = [reservierungen, platzbelegungen];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  const searches = {
    auffuehrung: useRecordSearch(servicePort, 'auffuehrungen', withPickPolicy('auffuehrung', {
      searchFields: ["titel", "spielort"] as never,
      filter: "r.v_beginn > now()",
      where: (r: JourneyRecord) => ((fieldDate(r, "beginn") ?? '') > isoDaysFromToday(0)) && (options.where?.auffuehrung?.(r) ?? true),
      toItem: options.items?.auffuehrung as never,
      claim: 'reservierungen.auffuehrung',
    })),
    platzbelegungen_auffuehrung: useRecordSearch(servicePort, 'auffuehrungen', withPickPolicy('platzbelegungen_auffuehrung', {
      searchFields: ["titel", "spielort"] as never,
      filter: "r.v_beginn > now()",
      where: (r: JourneyRecord) => ((fieldDate(r, "beginn") ?? '') > isoDaysFromToday(0)) && (options.where?.platzbelegungen_auffuehrung?.(r) ?? true),
      toItem: options.items?.platzbelegungen_auffuehrung as never,
      claim: 'platzbelegungen.auffuehrung',
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:reservierung-telefonisch-anlegen:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:reservierung-telefonisch-anlegen:write:${entity}.${field}`,
  });
  // the numbers a choice is made with: how many `platzbelegungen` point at each card, per `preisart`
  const [tally_auffuehrung, setTally_auffuehrung] = useState<Record<string, Record<string, number>>>({});
  useEffect(() => {
    let alive = true;
    servicePort.list('platzbelegungen').then(rows => {
      const out: Record<string, Record<string, number>> = {};
      for (const r of rows) {
        const id = fieldRef(r, 'auffuehrung');
        const k = fieldLookup(r, 'preisart')?.key;
        if (!id || !k) continue;
        (out[id] ??= {})[k] = (out[id][k] ?? 0) + 1;
      }
      if (alive) setTally_auffuehrung(out);
    }).catch(() => { /* the cards stay without numbers — the pick itself still works */ });
    return () => { alive = false; };
  }, []);
  const withTally_auffuehrung = <T extends { id: string; stats?: { label: string; value: string | number }[] }>(items: T[]): T[] => items.map(it => ({
    ...it,
    stats: [...optionsOf('platzbelegungen', 'preisart').slice(0, 3).map(o => ({ label: o.label, value: tally_auffuehrung[it.id]?.[o.key] ?? 0 })), ...(it.stats ?? [])],
  }));
  // the numbers a choice is made with: how many `reservierungen` point at each card, per `status`
  const [tally_platzbelegungen_auffuehrung, setTally_platzbelegungen_auffuehrung] = useState<Record<string, Record<string, number>>>({});
  useEffect(() => {
    let alive = true;
    servicePort.list('reservierungen').then(rows => {
      const out: Record<string, Record<string, number>> = {};
      for (const r of rows) {
        const id = fieldRef(r, 'auffuehrung');
        const k = fieldLookup(r, 'status')?.key;
        if (!id || !k) continue;
        (out[id] ??= {})[k] = (out[id][k] ?? 0) + 1;
      }
      if (alive) setTally_platzbelegungen_auffuehrung(out);
    }).catch(() => { /* the cards stay without numbers — the pick itself still works */ });
    return () => { alive = false; };
  }, []);
  const withTally_platzbelegungen_auffuehrung = <T extends { id: string; stats?: { label: string; value: string | number }[] }>(items: T[]): T[] => items.map(it => ({
    ...it,
    stats: [...optionsOf('reservierungen', 'status').slice(0, 3).map(o => ({ label: o.label, value: tally_platzbelegungen_auffuehrung[it.id]?.[o.key] ?? 0 })), ...(it.stats ?? [])],
  }));
  const picks = {
    auffuehrung: { ...searches.auffuehrung, select: { ...searches.auffuehrung.select, items: withTally_auffuehrung(searches.auffuehrung.select.items), create: true as boolean, hint: hintFor('auffuehrung', 'auffuehrungen', {"conditions": [{"field": "beginn", "op": "gt", "value": {"rel": "now"}}], "mode": "all"} as PickWhere | null) } },
    platzbelegungen_auffuehrung: { ...searches.platzbelegungen_auffuehrung, select: { ...searches.platzbelegungen_auffuehrung.select, items: withTally_platzbelegungen_auffuehrung(searches.platzbelegungen_auffuehrung.select.items), create: true as boolean, hint: hintFor('platzbelegungen_auffuehrung', 'auffuehrungen', {"conditions": [{"field": "beginn", "op": "gt", "value": {"rel": "now"}}], "mode": "all"} as PickWhere | null) } },
  };

  // Lists — several records of one entity in one run („ein paar Termine“): the
  // editor form takes one entry at a time, `add()` validates it and puts it on
  // the list, the plan creates one record per entry (02.11.2026: the wish said
  // several, the flow made exactly one and nobody reported the difference)
  const lists = {
    platzbelegungen: {
      entries: platzbelegungenEntries,
      count: platzbelegungenEntries.length,
      label: nounOne('platzbelegungen', entityLabel('platzbelegungen')),
      /** Validates the editor and takes its values as one more `platzbelegungen`; false when a required field is empty. */
      add: (): boolean => {
        if (!platzbelegungen.validate()) return false;
        const rows = platzbelegungen.summary().filter(r => r.value !== '—');
        const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        // the snapshot is taken HERE, never inside the updater: React may run the updater in the
        // next render, after reset() below emptied the editor — and payload() reads the latest
        // values (EF-38), so every entry arrived without its dates (EF-41, Doodle KB 5)
        const values = platzbelegungen.payload();
        const labels = { ...platzbelegungen.labels };
        setPlatzbelegungenEntries(list => [...list, { id, values, labels, rows }]);
        platzbelegungen.reset();
        return true;
      },
      remove: (id: string) => setPlatzbelegungenEntries(list => list.filter(e => e.id !== id)),
      /** Takes an entry back into the editor to change it. */
      edit: (id: string) => {
        const e = platzbelegungenEntries.find(x => x.id === id);
        if (!e) return;
        setPlatzbelegungenEntries(list => list.filter(x => x.id !== id));
        platzbelegungen.reset(e.values, e.labels);
      },
    },
  };
  const plan: PlanStep[] = [
    {
      key: 'reservierungen', entity: 'reservierungen', form: reservierungen, label: nounOne('reservierungen', entityLabel('reservierungen')), primary: true,
      values: (): FormValues => ({
        status: policyFixedValue('reservierungen', 'status') ?? "reserviert",
        reservierungscode: options.compute.reservierungscode(forms),
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('reservierungen', 'status', policyFixedValue('reservierungen', 'status') ?? "reserviert")],
    },
    ...platzbelegungenEntries.map((entry, i) => ({
      key: `platzbelegungen:${entry.id}`, entity: 'platzbelegungen', label: `${nounOne('platzbelegungen', entityLabel('platzbelegungen'))} ${i + 1}`,
      needs: ['reservierungen'],
      link: { reservierung: 'reservierungen' },
      values: (): FormValues => ({
        ...entry.values,
        preis: options.compute.preis(forms),
      }),
      // the review lists every entry („1. Termin: …“); „Ändern“ leads back to the list's step
      review: () => entry.rows.map(r => ({ ...r, key: `platzbelegungen:${entry.id}:${r.key}`, label: `${i + 1}. ${r.label}`, step: steps[r.key] })),
    } as PlanStep)),
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'reservierung-telefonisch-anlegen', ...(options.check ? { check: options.check } : {}), onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    { const v = linkedParams.get('besucher_vorname'); if (v !== null && isEmptyValue(reservierungen.get('besucher_vorname'))) (reservierungen.set as (k: string, v: unknown) => void)('besucher_vorname', coerce(reservierungen, 'besucher_vorname', v)); }
    { const v = linkedParams.get('besucher_nachname'); if (v !== null && isEmptyValue(reservierungen.get('besucher_nachname'))) (reservierungen.set as (k: string, v: unknown) => void)('besucher_nachname', coerce(reservierungen, 'besucher_nachname', v)); }
    { const v = linkedParams.get('email'); if (v !== null && isEmptyValue(reservierungen.get('email'))) (reservierungen.set as (k: string, v: unknown) => void)('email', coerce(reservierungen, 'email', v)); }
    { const v = linkedParams.get('telefon'); if (v !== null && isEmptyValue(reservierungen.get('telefon'))) (reservierungen.set as (k: string, v: unknown) => void)('telefon', coerce(reservierungen, 'telefon', v)); }
    { const v = linkedParams.get('anzahl_erwachsene'); if (v !== null && isEmptyValue(reservierungen.get('anzahl_erwachsene'))) (reservierungen.set as (k: string, v: unknown) => void)('anzahl_erwachsene', coerce(reservierungen, 'anzahl_erwachsene', v)); }
    { const v = linkedParams.get('anzahl_ermaessigt'); if (v !== null && isEmptyValue(reservierungen.get('anzahl_ermaessigt'))) (reservierungen.set as (k: string, v: unknown) => void)('anzahl_ermaessigt', coerce(reservierungen, 'anzahl_ermaessigt', v)); }
    { const v = linkedParams.get('freunde'); if (v !== null && isEmptyValue(reservierungen.get('freunde'))) (reservierungen.set as (k: string, v: unknown) => void)('freunde', coerce(reservierungen, 'freunde', v)); }
    {
      const cur = forms.reservierungen.get('auffuehrung');
      const fromLink = linkedParams.get('auffuehrung');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.reservierungen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('auffuehrungen', id).then(rec => {
        if (!on || !rec) return;
        picks.auffuehrung.adopt(rec);
        const name = picks.auffuehrung.labelOf(rec.id) ?? rec.id;
        (forms.reservierungen.set as (k: string, v: unknown, l?: string) => void)('auffuehrung', rec.id, name);
        prefillFrom('auffuehrung', rec);
      }).catch(() => undefined);
    }
    {
      const cur = forms.platzbelegungen.get('auffuehrung');
      const fromLink = linkedParams.get('auffuehrung');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.platzbelegungen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('auffuehrungen', id).then(rec => {
        if (!on || !rec) return;
        picks.platzbelegungen_auffuehrung.adopt(rec);
        const name = picks.platzbelegungen_auffuehrung.labelOf(rec.id) ?? rec.id;
        (forms.platzbelegungen.set as (k: string, v: unknown, l?: string) => void)('auffuehrung', rec.id, name);
        prefillFrom('platzbelegungen_auffuehrung', rec);
      }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: ReservierungTelefonischAnlegenFieldKey) => {
    const owner = allForms.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: ReservierungTelefonischAnlegenFieldKey) => {
    const owner = allForms.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)))    // the list's step: a filled editor is taken as one more entry; at least one entry is needed
    && (steps['auffuehrung'] !== n || (hasValues(platzbelegungen) ? lists.platzbelegungen.add() : platzbelegungenEntries.length > 0 || platzbelegungen.validate()));
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); platzbelegungen.reset(); setPlatzbelegungenEntries([]); };

  return {
    slug: 'reservierung-telefonisch-anlegen' as const,
    draftKey: 'reservierung-telefonisch-anlegen' as const,    entity: 'reservierungen' as const,
    form: reservierungen,
    forms, formList, picks, submit, steps, lists,    reviewStep: RESERVIERUNGTELEFONISCHANLEGEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type ReservierungTelefonischAnlegenFlow = ReturnType<typeof useReservierungTelefonischAnlegenFlow>;
