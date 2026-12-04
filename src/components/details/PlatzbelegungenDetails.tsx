import type { Platzbelegungen, Reservierungen, Auffuehrungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface PlatzbelegungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Platzbelegungen;
  /** N:1-Ziel „Reservierungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  reservierungenList: Reservierungen[];
  /** Klick auf die Reservierungen-Relation → overlay.push auf dessen Detail. */
  onOpenReservierungen?: (record: Reservierungen) => void;
  /** N:1-Ziel „Auffuehrungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  auffuehrungenList: Auffuehrungen[];
  /** Klick auf die Auffuehrungen-Relation → overlay.push auf dessen Detail. */
  onOpenAuffuehrungen?: (record: Auffuehrungen) => void;
}

export function PlatzbelegungenDetails({
  record,
  reservierungenList,
  onOpenReservierungen,
  auffuehrungenList,
  onOpenAuffuehrungen,
}: PlatzbelegungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const reservierungTarget = reservierungenList.find(r => r.record_id === extractRecordId(record.fields.reservierung));
  const auffuehrungTarget = auffuehrungenList.find(r => r.record_id === extractRecordId(record.fields.auffuehrung));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('platzbelegungen', 'reihe')} value={record.fields.reihe} format="text" />
        <RecordField label={fieldLabel('platzbelegungen', 'sitznummer')} value={record.fields.sitznummer} format="text" />
        <RecordField label={fieldLabel('platzbelegungen', 'preisart')} value={record.fields.preisart} format="pill" />
        <RecordField label={fieldLabel('platzbelegungen', 'preis')} value={record.fields.preis} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('platzbelegungen', 'reservierung')}
          name={reservierungTarget ? (displayNameOf('reservierungen', reservierungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[reservierungTarget?.fields.email, reservierungTarget?.fields.telefon].filter(Boolean).join(' · ') || undefined}
          onClick={reservierungTarget && onOpenReservierungen ? () => onOpenReservierungen!(reservierungTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('platzbelegungen', 'auffuehrung')}
          name={auffuehrungTarget ? (displayNameOf('auffuehrungen', auffuehrungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[auffuehrungTarget?.fields.spielort].filter(Boolean).join(' · ') || undefined}
          onClick={auffuehrungTarget && onOpenAuffuehrungen ? () => onOpenAuffuehrungen!(auffuehrungTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.PLATZBELEGUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('platzbelegungen')} />
    </>
  );
}
