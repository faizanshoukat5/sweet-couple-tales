import type { PhaseKey } from './cyclePhases';

/**
 * Which health articles to put first on the cycle page, and the short food guide (pure, so it can be tested on its own).
 * The article texts are in healthTopics.ts. General information, not medical advice.
 */
export const TOPIC_IDS = [
  'period-pain', 'menstruation', 'pms', 'anemia', 'headache', 'back-pain', 'fatigue', 'nausea', 'acne', 'sleep', 'endometriosis', 'pcos',
] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

const BY_SYMPTOM: Record<string, TopicId> = {
  Cramps: 'period-pain', Bloating: 'pms', Headache: 'headache', 'Mood changes': 'pms', Acne: 'acne', 'Breast tenderness': 'pms',
  'Back pain': 'back-pain', Fatigue: 'fatigue', 'Food cravings': 'pms', Nausea: 'nausea', 'Sleep changes': 'sleep',
};

const BY_PHASE: Record<PhaseKey, TopicId[]> = {
  period: ['period-pain', 'menstruation', 'anemia'],
  follicular: ['menstruation', 'anemia', 'sleep'],
  fertile: ['menstruation', 'pcos', 'sleep'],
  luteal: ['pms', 'sleep', 'period-pain'],
};

/** today's symptoms first, then what suits the phase; `count` different articles */
export function pickTopics(phase: PhaseKey | null, symptoms: string[], count = 3): TopicId[] {
  const wanted = [...symptoms.map(s => BY_SYMPTOM[s]).filter(Boolean), ...BY_PHASE[phase ?? 'period'], ...TOPIC_IDS];
  return [...new Set(wanted)].slice(0, count);
}

/** from the MedlinePlus topics on PMS and nausea, and womenshealth.gov on PMS and iron-deficiency anaemia */
export const FOOD_GUIDE: { title: string; text: string }[] = [
  { title: 'Iron, for what you lose', text: 'Lentils, beans, chickpeas, spinach, eggs and red meat. Add fruit or tomato: vitamin C helps your body take in iron.' },
  { title: 'Calcium, may ease PMS', text: 'Milk, yoghurt and cheese.' },
  { title: 'Vitamin B6, may help mood', text: 'Bananas, chicken, fish and potatoes.' },
  { title: 'Drink enough', text: 'Water through the day. A warm drink can feel comforting.' },
  { title: 'Go easy on', text: 'Salt, sugar, caffeine and alcohol, most of all in the two weeks before a period.' },
  { title: 'If you feel sick', text: 'Plain food in small meals, more often. Skip spicy, fatty and salty food.' },
];

export const FOOD_SOURCES = [
  { label: 'MedlinePlus', url: 'https://medlineplus.gov/premenstrualsyndrome.html' },
  { label: "Women's Health: PMS", url: 'https://womenshealth.gov/menstrual-cycle/premenstrual-syndrome' },
  { label: "Women's Health: iron", url: 'https://womenshealth.gov/a-z-topics/iron-deficiency-anemia' },
];
