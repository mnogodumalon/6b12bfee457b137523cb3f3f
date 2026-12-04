/**
 * Reservierung stornieren — 2-Schritt-Wizard.
 * Steps: 1) Offene Reservierung wählen → 2) Stornierung bestätigen (Prüfen).
 * Reads: reservierungen (Aufführung wird per Referenz aufgelöst). Writes: reservierungen (status = storniert, updateReservierungenEntry via Flow-Hook).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup } from '@/lib/journey';
import { useReservierungStornierenFlow } from '@/lib/journey/flows/ReservierungStornieren';
import { tx } from '@/i18n';

export default function ReservierungStornierenPage() {
  const [step, setStep] = useState(1);
  const flow = useReservierungStornierenFlow({
    steps: { reservierungen: 1 },
    items: {
      reservierungen: (r, ctx) => {
        const name = `${fieldText(r, 'besucher_vorname')} ${fieldText(r, 'besucher_nachname')}`.trim();
        const status = fieldLookup(r, 'status');
        return {
          id: r.id,
          title: fieldText(r, 'reservierungscode') || name,
          subtitle: [name, ctx.ref('auffuehrung')].filter(Boolean).join(' · '),
          status: status ?? undefined,
        };
      },
    },
    where: {
      reservierungen: r => {
        const key = fieldLookup(r, 'status')?.key;
        return key !== 'storniert' && key !== 'verfallen';
      },
    },
  });

  const result = flow.submit.result;

  return (
    <IntentWizardShell
      title={tx('Reservierung stornieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Storniere eine Reservierung, damit die Plätze wieder frei werden.'),
        needs: [tx('Reservierungscode oder Name des Besuchers')],
      }}
    >
      <WizardStep
        label={tx('Reservierung')}
        heading={tx('Reservierung wählen')}
        description={tx('Suche nach Code oder Name und wähle die Reservierung, die storniert werden soll.')}
      >
        <EntitySelectStep
          {...flow.picks.reservierungen.select}
          {...flow.pick('reservierungen')}
          avatar="initials"
          searchPlaceholder={tx('Code oder Name …')}
          emptyText={tx('Keine offene Reservierung gefunden — nur reservierte und bezahlte lassen sich stornieren.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Jetzt stornieren')}
            items={[{ key: 'neuer_status', label: tx('Neuer Status'), value: tx('Storniert') }]}
            whatHappensNext={tx('Die Reservierung wird als storniert markiert und die Plätze werden wieder frei.')}
          />
        )}
      </WizardStep>
      {result && (
        <SuccessStep
          result={result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          title={tx('Reservierung storniert')}
          facts={[
            { label: tx('Reservierungscode'), value: fieldText(result.primary, 'reservierungscode') || '—' },
            { label: tx('Status'), value: fieldLookup(result.primary, 'status')?.label ?? tx('Storniert') },
          ]}
          whatHappensNext={tx('Die Plätze sind wieder frei und können neu vergeben werden.')}
          next={[
            { label: tx('Weitere Reservierung stornieren'), onClick: () => { flow.submit.reset(); flow.reset(); setStep(1); } },
            { label: tx('Reservierung für Anrufer anlegen'), href: '#/intents/reservierung-telefonisch-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
