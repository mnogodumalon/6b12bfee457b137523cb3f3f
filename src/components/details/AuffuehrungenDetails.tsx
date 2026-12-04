import type { Auffuehrungen, Reservierungen, Platzbelegungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface AuffuehrungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Auffuehrungen;
  /** 1:N „Reservierungen" (auffuehrung): VOLLE Liste — der Block filtert auf diesen Record. */
  reservierungenList: Reservierungen[];
  /** Zeilen-Klick → overlay.push auf das Reservierungen-Detail (nie der Edit-Dialog). */
  onOpenReservierungen: (record: Reservierungen) => void;
  /** Kontextuelles „+": öffnet den Reservierungen-Dialog mit diesem Record vorgesetzt. */
  onAddReservierungen?: () => void;
  /** 1:N „Platzbelegungen" (auffuehrung): VOLLE Liste — der Block filtert auf diesen Record. */
  platzbelegungenList: Platzbelegungen[];
  /** Zeilen-Klick → overlay.push auf das Platzbelegungen-Detail (nie der Edit-Dialog). */
  onOpenPlatzbelegungen: (record: Platzbelegungen) => void;
  /** Kontextuelles „+": öffnet den Platzbelegungen-Dialog mit diesem Record vorgesetzt. */
  onAddPlatzbelegungen?: () => void;
}

export function AuffuehrungenDetails({
  record,
  reservierungenList,
  onOpenReservierungen,
  onAddReservierungen,
  platzbelegungenList,
  onOpenPlatzbelegungen,
  onAddPlatzbelegungen,
}: AuffuehrungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('auffuehrungen', 'titel')} value={record.fields.titel} format="text" />
        <RecordField label={fieldLabel('auffuehrungen', 'beginn')} value={record.fields.beginn} format="datetime" />
        <RecordField label={fieldLabel('auffuehrungen', 'spielort')} value={record.fields.spielort} format="text" />
        <RecordField label={fieldLabel('auffuehrungen', 'anzahl_plaetze')} value={record.fields.anzahl_plaetze} format="text" />
        <RecordField label={fieldLabel('auffuehrungen', 'preis_erwachsene')} value={record.fields.preis_erwachsene} format="text" />
        <RecordField label={fieldLabel('auffuehrungen', 'preis_ermaessigt')} value={record.fields.preis_ermaessigt} format="text" />
        <RecordField label={fieldLabel('auffuehrungen', 'hinweis_abendkasse')} value={record.fields.hinweis_abendkasse} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('reservierungen')}
        items={reservierungenList.filter(r => extractRecordId(r.fields.auffuehrung) === record.record_id)}
        map={r => ({ name: displayNameOf('reservierungen', r.fields as Record<string, unknown>) || appLabel('reservierungen'), meta: displayPart(r.fields.bezahlt_am) })}
        onOpen={onOpenReservierungen}
        onAdd={onAddReservierungen}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={appLabel('platzbelegungen')}
        items={platzbelegungenList.filter(r => extractRecordId(r.fields.auffuehrung) === record.record_id)}
        map={r => ({ name: displayNameOf('platzbelegungen', r.fields as Record<string, unknown>) || appLabel('platzbelegungen'), meta: undefined })}
        onOpen={onOpenPlatzbelegungen}
        onAdd={onAddPlatzbelegungen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.AUFFUEHRUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('auffuehrungen')} />
    </>
  );
}
