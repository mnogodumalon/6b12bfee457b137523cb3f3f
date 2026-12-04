// Auto-generated. Per-entity form-enhancements config for "Aufführungen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["titel", "beginn", "spielort", "anzahl_plaetze", {"row": ["preis_erwachsene", "preis_ermaessigt"], "cols": "1fr 1fr"}, "hinweis_abendkasse"],
  defaults: {
    'beginn': { kind: 'today', withTime: true },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
