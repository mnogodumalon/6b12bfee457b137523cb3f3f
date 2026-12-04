import type { EnrichedPlatzbelegungen, EnrichedReservierungen } from '@/types/enriched';
import type { Auffuehrungen, Platzbelegungen, Reservierungen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface ReservierungenMaps {
  auffuehrungenMap: Map<string, Auffuehrungen>;
}

export function enrichReservierungen(
  reservierungen: Reservierungen[],
  maps: ReservierungenMaps
): EnrichedReservierungen[] {
  return reservierungen.map(r => ({
    ...r,
    auffuehrungName: resolveDisplay(r.fields.auffuehrung, maps.auffuehrungenMap, 'titel'),
  }));
}

interface PlatzbelegungenMaps {
  reservierungenMap: Map<string, Reservierungen>;
  auffuehrungenMap: Map<string, Auffuehrungen>;
}

export function enrichPlatzbelegungen(
  platzbelegungen: Platzbelegungen[],
  maps: PlatzbelegungenMaps
): EnrichedPlatzbelegungen[] {
  return platzbelegungen.map(r => ({
    ...r,
    reservierungName: resolveDisplay(r.fields.reservierung, maps.reservierungenMap, 'besucher_vorname'),
    auffuehrungName: resolveDisplay(r.fields.auffuehrung, maps.auffuehrungenMap, 'titel'),
  }));
}
