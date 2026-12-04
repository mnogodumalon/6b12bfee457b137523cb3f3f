import type { Platzbelegungen, Reservierungen } from './app';

export type EnrichedReservierungen = Reservierungen & {
  auffuehrungName: string;
};

export type EnrichedPlatzbelegungen = Platzbelegungen & {
  reservierungName: string;
  auffuehrungName: string;
};
