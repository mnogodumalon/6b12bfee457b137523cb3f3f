/**
 * Reservierung für Anrufer anlegen — 4-Schritt-Wizard.
 * Steps: 1) Aufführung wählen → 2) Besucherdaten und Freunde erfassen → 3) Plätze mit Reihe, Sitznummer und Preisart (max. 8) → 4) Prüfen & speichern.
 * Reads: auffuehrungen, platzbelegungen (Prüfung auf belegte Plätze). Writes: reservierungen, platzbelegungen (je Platz ein Datensatz).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, ListEntries, StepNav, SummaryStep, SuccessStep.
 */
import { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldDate, fieldRef, refFilter } from '@/lib/journey';
import {
  useReservierungTelefonischAnlegenFlow,
  type ReservierungTelefonischAnlegenFlow,
} from '@/lib/journey/flows/ReservierungTelefonischAnlegen';
import { tx } from '@/i18n';

const MAX_PLAETZE = 8;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return code;
}

function beginnText(iso: string | null): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy HH:mm');
  } catch {
    return iso;
  }
}

export default function ReservierungTelefonischAnlegenPage() {
  const [step, setStep] = useState(1);
  const flowRef = useRef<ReservierungTelefonischAnlegenFlow | null>(null);
  const codeRef = useRef<string>(randomCode());

  const flow = useReservierungTelefonischAnlegenFlow({
    steps: {
      auffuehrung: 1,
      besucher_vorname: 2, besucher_nachname: 2, email: 2, telefon: 2,
      anzahl_erwachsene: 2, anzahl_ermaessigt: 2, freunde: 2,
      reihe: 3, sitznummer: 3, preisart: 3,
    },
    items: {
      auffuehrung: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [beginnText(fieldDate(r, 'beginn')), fieldText(r, 'spielort')].filter(Boolean).join(' · '),
      }),
    },
    initial: { anzahl_erwachsene: 1, anzahl_ermaessigt: 0 },
    compute: {
      reservierungscode: () => codeRef.current,
      preis: forms => {
        const current = flowRef.current;
        const auffId = (forms.platzbelegungen.get('auffuehrung') ?? forms.reservierungen.get('auffuehrung')) as string | null;
        const record = auffId ? current?.picks.auffuehrung.recordOf(auffId) : undefined;
        if (!record) return null;
        const art = forms.platzbelegungen.get('preisart');
        return art === 'ermaessigt' ? fieldNumber(record, 'preis_ermaessigt') : fieldNumber(record, 'preis_erwachsene');
      },
    },
    check: async ctx => {
      const current = flowRef.current;
      const auffId = current?.forms.reservierungen.get('auffuehrung') as string | undefined;
      const entries = current?.lists.platzbelegungen.entries ?? [];
      if (!auffId) return null;
      const keys = entries.map(e => `${String(e.values.reihe ?? '').trim().toLowerCase()}|${String(e.values.sitznummer ?? '')}`);
      if (new Set(keys).size !== keys.length) return tx('Dieser Platz ist für die Aufführung schon belegt.');
      const existing = await ctx.port.list('platzbelegungen', { filter: refFilter('auffuehrung', auffId), limit: 1000 });
      const taken = new Set(
        existing
          .filter(r => fieldRef(r, 'auffuehrung') === auffId)
          .map(r => `${fieldText(r, 'reihe').trim().toLowerCase()}|${fieldNumber(r, 'sitznummer') ?? ''}`),
      );
      return keys.some(k => taken.has(k)) ? tx('Dieser Platz ist für die Aufführung schon belegt.') : null;
    },
  });
  flowRef.current = flow;

  const plaetze = flow.lists.platzbelegungen;
  const auffId = flow.forms.reservierungen.get('auffuehrung') as string | null;
  const auffRecord = auffId ? flow.picks.auffuehrung.recordOf(auffId) : undefined;
  const auffTitel = auffId ? flow.picks.auffuehrung.labelOf(auffId) : undefined;

  const nextPlaetze = () => {
    if (plaetze.count > MAX_PLAETZE) return tx`Höchstens ${MAX_PLAETZE} Plätze pro Reservierung.`;
    return flow.validateStep(3);
  };

  return (
    <IntentWizardShell
      title={tx('Reservierung für Anrufer anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege für einen telefonischen Besucher eine Reservierung mit nummerierten Plätzen an.'),
        needs: [tx('Name und Kontaktdaten des Anrufers'), tx('Gewünschte Aufführung'), tx('Reihe und Sitznummer je Platz')],
      }}
    >
      <WizardStep label={tx('Aufführung')} description={tx('Für welche Aufführung ruft der Besucher an?')}>
        <EntitySelectStep
          {...flow.picks.auffuehrung.select}
          {...flow.pick('auffuehrung')}
          searchPlaceholder={tx('Titel des Stücks …')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Besucher')}
        description={tx('Wer reserviert und mit wie vielen Personen?')}
        needs={['auffuehrung']}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Bound form={flow.forms.reservierungen} name="besucher_vorname" />
            <Bound form={flow.forms.reservierungen} name="besucher_nachname" />
            <Bound form={flow.forms.reservierungen} name="email" />
            <Bound form={flow.forms.reservierungen} name="telefon" />
            <Bound form={flow.forms.reservierungen} name="anzahl_erwachsene" />
            <Bound form={flow.forms.reservierungen} name="anzahl_ermaessigt" />
          </div>
          <Bound form={flow.forms.reservierungen} name="freunde" rows={3} hint={tx('Namen der Begleitpersonen, falls genannt')} />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Plätze')}
          />
        </div>
      </WizardStep>

      <WizardStep
        label={tx('Plätze')}
        description={tx('Reihe, Sitznummer und Preisart je Platz erfassen — höchstens 8.')}
        needs={['auffuehrung']}
      >
        <div className="space-y-4">
          {auffRecord && (
            <p className="text-sm text-muted-foreground">
              {tx`${auffTitel ?? ''} — ${fieldNumber(auffRecord, 'anzahl_plaetze') ?? '?'} Plätze insgesamt`}
              {' · '}
              {tx`${fieldNumber(auffRecord, 'preis_erwachsene') ?? '?'} € Erwachsene`}
              {' · '}
              {tx`${fieldNumber(auffRecord, 'preis_ermaessigt') ?? '?'} € ermäßigt`}
            </p>
          )}
          <ListEntries list={plaetze}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Bound form={flow.forms.platzbelegungen} name="reihe" />
              <Bound form={flow.forms.platzbelegungen} name="sitznummer" />
            </div>
            <Bound form={flow.forms.platzbelegungen} name="preisart" />
          </ListEntries>
          <StepNav
            onBack={() => setStep(2)}
            onNext={nextPlaetze}
            nextStepLabel={tx('Prüfen')}
          >
            <span className="text-sm text-muted-foreground">{tx`${plaetze.count} von ${MAX_PLAETZE} Plätzen`}</span>
          </StepNav>
        </div>
      </WizardStep>

      <WizardStep label={tx('Speichern')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'status', label: tx('Status'), value: tx('Reserviert') },
              { key: 'code', label: tx('Reservierungscode'), value: codeRef.current },
            ]}
            whatHappensNext={tx('Die Reservierung wird mit allen Plätzen angelegt, der Gesamtpreis wird automatisch berechnet.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Weitere Reservierung'), onClick: () => { codeRef.current = randomCode(); flow.reset(); setStep(1); } },
            { label: tx('Reservierung stornieren'), href: '#/intents/reservierung-stornieren' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Nenne dem Anrufer den Reservierungscode und den Gesamtpreis.')}
        />
      )}
    </IntentWizardShell>
  );
}
