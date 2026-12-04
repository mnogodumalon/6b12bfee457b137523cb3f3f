import type { Reservierungen, Auffuehrungen, Platzbelegungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface ReservierungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Reservierungen;
  /** N:1-Ziel „Auffuehrungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  auffuehrungenList: Auffuehrungen[];
  /** Klick auf die Auffuehrungen-Relation → overlay.push auf dessen Detail. */
  onOpenAuffuehrungen?: (record: Auffuehrungen) => void;
  /** 1:N „Platzbelegungen" (reservierung): VOLLE Liste — der Block filtert auf diesen Record. */
  platzbelegungenList: Platzbelegungen[];
  /** Zeilen-Klick → overlay.push auf das Platzbelegungen-Detail (nie der Edit-Dialog). */
  onOpenPlatzbelegungen: (record: Platzbelegungen) => void;
  /** Kontextuelles „+": öffnet den Platzbelegungen-Dialog mit diesem Record vorgesetzt. */
  onAddPlatzbelegungen?: () => void;
}

export function ReservierungenDetails({
  record,
  auffuehrungenList,
  onOpenAuffuehrungen,
  platzbelegungenList,
  onOpenPlatzbelegungen,
  onAddPlatzbelegungen,
}: ReservierungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const auffuehrungTarget = auffuehrungenList.find(r => r.record_id === extractRecordId(record.fields.auffuehrung));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('reservierungen', 'besucher_vorname')} value={record.fields.besucher_vorname} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'besucher_nachname')} value={record.fields.besucher_nachname} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'email')} value={record.fields.email} format="email" />
        <RecordField label={fieldLabel('reservierungen', 'telefon')} value={record.fields.telefon} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'reservierungscode')} value={record.fields.reservierungscode} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'anzahl_erwachsene')} value={record.fields.anzahl_erwachsene} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'anzahl_ermaessigt')} value={record.fields.anzahl_ermaessigt} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'gesamtpreis')} value={record.fields.gesamtpreis} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'freunde')} value={record.fields.freunde} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('reservierungen', 'status')} value={record.fields.status} format="pill" />
        <RecordField label={fieldLabel('reservierungen', 'bezahlt_am')} value={record.fields.bezahlt_am} format="datetime" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('reservierungen', 'auffuehrung')}
          name={auffuehrungTarget ? (displayNameOf('auffuehrungen', auffuehrungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[auffuehrungTarget?.fields.spielort].filter(Boolean).join(' · ') || undefined}
          onClick={auffuehrungTarget && onOpenAuffuehrungen ? () => onOpenAuffuehrungen!(auffuehrungTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={appLabel('platzbelegungen')}
        items={platzbelegungenList.filter(r => extractRecordId(r.fields.reservierung) === record.record_id)}
        map={r => ({ name: displayNameOf('platzbelegungen', r.fields as Record<string, unknown>) || appLabel('platzbelegungen'), meta: undefined })}
        onOpen={onOpenPlatzbelegungen}
        onAdd={onAddPlatzbelegungen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.RESERVIERUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('reservierungen')} />
    </>
  );
}
