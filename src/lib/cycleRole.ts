import type { PhaseKey } from './cyclePhases';

/**
 * Who tracks and who follows along (pure, so it can be tested on its own).
 *
 * Someone who answered "male" never edits a cycle: they get a read-only page with the whole of their partner's tracker.
 * Everyone else (female, or not answered yet) has the tracker itself.
 * The database enforces both rules too (supabase/migrations: gender_and_partner_cycle, partner_sees_whole_cycle).
 */
export type Gender = 'female' | 'male';

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];

export const toGender = (v: unknown): Gender | null => (v === 'female' || v === 'male' ? v : null);

/** true = the read-only partner page instead of the tracker */
export const followsPartner = (gender: Gender | null) => gender === 'male';

/** for the partner: what this part of the cycle tends to be like, and small ways to help. General tips, not medical advice. */
export const PARTNER_CARE: Record<PhaseKey, { headline: string; about: string; tips: string[] }> = {
  period: {
    headline: 'A time to be gentle',
    about: 'Period days can bring cramps, tiredness and a lower mood. It is different for everyone, so ask.',
    tips: ['Offer a warm water bottle or a heat pad', 'Take a chore or two off the list', 'Suggest a quiet night in, with no pressure to go out'],
  },
  follicular: {
    headline: 'Energy is coming back',
    about: 'In the days after a period, energy and mood often start to lift.',
    tips: ['A good time to plan a date', 'Try something new or active together', 'Talk about the plans you have been putting off'],
  },
  fertile: {
    headline: 'The ovulation days',
    about: 'Many people feel energetic and social now. Pregnancy is most likely in these days.',
    tips: ['Plan some time just for the two of you', 'Say what you appreciate', 'These are estimates: never use them as birth control'],
  },
  luteal: {
    headline: 'Patience helps now',
    about: 'Before the next period, mood and energy can dip, with bloating or cravings.',
    tips: ['Listen first, fix later', 'Keep a favourite snack nearby', 'Protect an early night'],
  },
};

/** for the partner: one thing to do about a symptom logged today */
export const SYMPTOM_HELP: Record<string, string> = {
  Cramps: 'Bring a heat pad or make a warm drink.',
  Bloating: 'Ginger or peppermint tea can help. Skip comments about food.',
  Headache: 'Bring water, dim the lights and keep it quiet.',
  'Mood changes': 'Stay close and listen. Try not to take it personally.',
  Acne: 'No comments on skin. A kind word goes further.',
  'Breast tenderness': 'Go gently with hugs and ask what feels comfortable.',
  'Back pain': 'Offer a slow back rub.',
  Fatigue: 'Take over dinner or the dishes tonight.',
  'Food cravings': 'Surprise them with the thing they are craving.',
  Nausea: 'Plain snacks and fresh air. Avoid strong cooking smells.',
  'Sleep changes': 'Keep the evening calm and screens low.',
};
