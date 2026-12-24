/**
 * Which blocks the dashboard shows, and in what order ("Customise your dashboard"). Pure: no React, no storage here,
 * so every rule can be tested on its own. The page keeps the result in localStorage per user.
 */

export type SectionKey = 'love-note' | 'add-memory' | 'on-this-day' | 'mood' | 'coming-up' | 'cycle' | 'date-ideas' | 'love-language' | 'memories';

/** the order a new visitor sees */
export const DEFAULT_ORDER: SectionKey[] = ['love-note', 'add-memory', 'on-this-day', 'mood', 'coming-up', 'cycle', 'date-ideas', 'love-language', 'memories'];

export interface Layout {
  /** every section, in display order (hidden ones keep their place so they come back where they were) */
  order: SectionKey[];
  /** sections the user switched off */
  hidden: SectionKey[];
}

const KNOWN = new Set<string>(DEFAULT_ORDER);
const isKey = (k: unknown): k is SectionKey => typeof k === 'string' && KNOWN.has(k);

export const defaultLayout = (): Layout => ({ order: [...DEFAULT_ORDER], hidden: [] });

/**
 * Turn whatever was stored into a valid layout: unknown or repeated keys are dropped, and any section added to the
 * app since the layout was saved goes in after the block it follows by default (so people who saved a layout see it too,
 * near where new visitors do).
 */
export function normalizeLayout(raw: unknown): Layout {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { order?: unknown; hidden?: unknown };
  const order: SectionKey[] = [];
  for (const k of Array.isArray(r.order) ? r.order : []) if (isKey(k) && !order.includes(k)) order.push(k);
  DEFAULT_ORDER.forEach((k, i) => {
    if (order.includes(k)) return;
    const before = DEFAULT_ORDER.slice(0, i).reverse().find(b => order.includes(b));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, k);
  });
  const hidden: SectionKey[] = [];
  for (const k of Array.isArray(r.hidden) ? r.hidden : []) if (isKey(k) && !hidden.includes(k)) hidden.push(k);
  return { order, hidden };
}

/** the sections to draw, in order */
export const visibleOrder = (l: Layout): SectionKey[] => l.order.filter(k => !l.hidden.includes(k));

export const isHidden = (l: Layout, key: SectionKey) => l.hidden.includes(key);

export function toggleSection(l: Layout, key: SectionKey): Layout {
  return { ...l, hidden: l.hidden.includes(key) ? l.hidden.filter(k => k !== key) : [...l.hidden, key] };
}

/** move a section one place up (-1) or down (+1); at either end nothing happens */
export function moveSection(l: Layout, key: SectionKey, dir: -1 | 1): Layout {
  const i = l.order.indexOf(key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= l.order.length) return l;
  const order = [...l.order];
  [order[i], order[j]] = [order[j], order[i]];
  return { ...l, order };
}

export const isDefaultLayout = (l: Layout) =>
  l.hidden.length === 0 && l.order.every((k, i) => k === DEFAULT_ORDER[i]);

/**
 * Lay the visible sections out in rows: the two half-width cards (Coming up, Cycle) share a row when they sit next
 * to each other, everything else gets a full-width row of its own.
 */
export const HALF_WIDTH: SectionKey[] = ['coming-up', 'cycle'];
export function toRows(keys: SectionKey[]): SectionKey[][] {
  const rows: SectionKey[][] = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (HALF_WIDTH.includes(k) && i + 1 < keys.length && HALF_WIDTH.includes(keys[i + 1])) {
      rows.push([k, keys[i + 1]]);
      i++;
    } else {
      rows.push([k]);
    }
  }
  return rows;
}

export const layoutStorageKey = (userId: string) => `cc_dash_layout_v1:${userId}`;
