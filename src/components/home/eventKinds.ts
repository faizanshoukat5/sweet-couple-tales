/**
 * The kinds of important date: names, emoji and the colours used to tint a date's day on the small calendar, its row
 * and the front-page card's date tile. The date's `type` is a free text column, so older entries ('custom') and
 * anything unexpected simply show as "Other". There is no legend or colour-code panel anywhere in the module.
 *
 *  color    the solid colour (calendar day fill, row bar, timing pill)
 *  onColor  readable text on top of `color`
 *  tint     the pale background (emoji chip, date tile)
 *  text     readable coloured text on `tint`
 */
export interface EventKind {
  key: string;
  label: string;
  emoji: string;
  color: string;
  onColor: string;
  tint: string;
  text: string;
  /** repeats every year */
  recurring: boolean;
  hint: string;
}

export const EVENT_KINDS: EventKind[] = [
  { key: 'anniversary', label: 'Anniversary', emoji: '\u{1F495}', color: '#B73158', onColor: '#FFFFFF', tint: '#FBE3E8', text: '#9B2548', recurring: true, hint: 'Repeats every year' },
  { key: 'birthday', label: 'Birthday', emoji: '\u{1F382}', color: '#F2A93B', onColor: '#4A2330', tint: '#FFF0D2', text: '#8A5200', recurring: true, hint: 'Repeats every year' },
  { key: 'date', label: 'Date night', emoji: '\u{1F339}', color: '#FF8D86', onColor: '#4A2330', tint: '#FFE5E0', text: '#B03A40', recurring: false, hint: 'A plan for the two of you' },
  { key: 'appointment', label: 'Appointment', emoji: '\u{1F4C5}', color: '#267D79', onColor: '#FFFFFF', tint: '#DDF1EF', text: '#1F6B67', recurring: false, hint: 'Doctor, dentist, a booking' },
  { key: 'custom', label: 'Other', emoji: '✨', color: '#85656E', onColor: '#FFFFFF', tint: '#F3EAEC', text: '#6E555C', recurring: false, hint: 'Anything else' },
];

/** the kind for a stored `type` string; anything unknown is "Other" */
export function kindOf(type: string): EventKind {
  return EVENT_KINDS.find(k => k.key === type) ?? EVENT_KINDS[EVENT_KINDS.length - 1];
}

/** a stable order for kinds (anniversary first): picks which colour fills a busy day and which date leads */
export const kindRank = (type: string) => EVENT_KINDS.findIndex(k => k.key === kindOf(type).key);
