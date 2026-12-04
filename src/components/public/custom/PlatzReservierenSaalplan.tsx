// block-brief: 69030d8ba16b
import type { UnitsBlockContract } from '@/lib/journey/usePublicEntry';
import { IconX } from '@tabler/icons-react';

type Unit = Record<string, string>;

const sameUnit = (a: Unit, b: Unit) => a.reihe === b.reihe && a.sitznummer === b.sitznummer;

export default function PlatzReservierenSaalplan(props: UnitsBlockContract) {
  const { id, stock, taken, value, max, rejected, locked, onChange } = props;
  const rows = stock.reihe ?? [];
  const seats = stock.sitznummer ?? [];

  const isTaken = (u: Unit) => taken.some((t) => sameUnit(t, u));
  const isChosen = (u: Unit) => value.some((v) => sameUnit(v, u));
  const isRejected = (u: Unit) => rejected.some((r) => sameUnit(r.value, u));
  const full = max !== null && value.length >= max;

  const toggle = (u: Unit) => {
    if (locked || isTaken(u)) return;
    if (isChosen(u)) {
      onChange(value.filter((v) => !sameUnit(v, u)).map((v) => ({ reihe: v.reihe, sitznummer: v.sitznummer })));
      return;
    }
    if (full) return;
    onChange([...value.map((v) => ({ reihe: v.reihe, sitznummer: v.sitznummer })), u]);
  };

  return (
    <div id={id} className="w-full space-y-3">
      <div className="overflow-x-auto">
        <div className="min-w-max mx-auto space-y-2">
          <div
            className="mx-auto rounded-md bg-muted border border-border text-center text-sm font-medium text-muted-foreground py-2"
            style={{ width: '80%' }}
          >
            Bühne
          </div>
          <div role="group" aria-label="Saalplan" className="space-y-1">
            {rows.map((reihe) => (
              <div key={reihe} className="flex items-center gap-1">
                <span className="w-11 shrink-0 text-center text-sm font-medium text-muted-foreground">
                  {reihe}
                </span>
                {seats.map((nr) => {
                  const unit: Unit = { reihe, sitznummer: nr };
                  const t = isTaken(unit);
                  const c = isChosen(unit);
                  const r = isRejected(unit);
                  const blocked = !t && !c && full;
                  const cls = t
                    ? 'bg-muted text-muted-foreground border-border opacity-60 cursor-not-allowed line-through'
                    : c
                      ? 'bg-primary text-primary-foreground border-primary font-semibold'
                      : 'bg-background text-foreground border-border hover:bg-muted';
                  return (
                    <button
                      key={nr}
                      type="button"
                      data-block-value={JSON.stringify(unit)}
                      {...(t ? { 'data-block-unavailable': '' } : {})}
                      {...(c ? { 'data-block-chosen': '' } : {})}
                      {...(r ? { 'data-block-rejected': '' } : {})}
                      aria-pressed={c}
                      aria-disabled={t || locked || blocked}
                      aria-label={`Reihe ${reihe}, Platz ${nr}${t ? ', belegt' : c ? ', gewählt' : ''}`}
                      onClick={() => toggle(unit)}
                      className={`relative flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border text-sm ${cls} ${
                        r ? 'ring-2 ring-offset-1 ring-primary' : ''
                      } ${blocked ? 'opacity-60' : ''}`}
                    >
                      {t ? <IconX size={16} aria-hidden="true" /> : nr}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <ul className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-border bg-background" /> Frei
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-primary bg-primary" /> Gewählt
        </li>
        <li className="flex items-center gap-2">
          <span className="flex h-4 w-4 items-center justify-center rounded border border-border bg-muted">
            <IconX size={10} aria-hidden="true" />
          </span>
          Belegt
        </li>
      </ul>
      {rejected.length > 0 && (
        <ul className="text-sm text-destructive space-y-1" role="alert">
          {rejected.map((r, i) => (
            <li key={i}>
              Reihe {r.value.reihe}, Platz {r.value.sitznummer}: {r.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
