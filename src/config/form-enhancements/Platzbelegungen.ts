// Auto-generated. Per-entity form-enhancements config for "Platzbelegungen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [{"row": ["reservierung", "auffuehrung"], "cols": "1fr 1fr"}, {"row": ["reihe", "sitznummer"], "cols": "2fr 1fr"}, {"row": ["preisart", "preis"], "cols": "1fr 1fr"}],
  defaults: {
    'preisart': { kind: 'lookup', key: 'erwachsene', label: 'Erwachsene' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
