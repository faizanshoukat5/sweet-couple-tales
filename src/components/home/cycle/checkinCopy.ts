/** a short, kind reply that shows beside "How are you feeling?" once a mood is picked (kept short: it shares a line with the heading on a phone) */
export const MOOD_REACTIONS: Record<string, string> = {
  Happy: 'Lovely, hold on to that.',
  Calm: 'Nice and steady.',
  Energetic: 'Great energy today!',
  Tired: 'Be gentle with yourself.',
  Irritable: "That's allowed. Breathe.",
  Crampy: 'Sorry. Warmth helps.',
};

/** what can help, shown when a symptom is ticked. General comfort tips, not medical advice. */
export const SYMPTOM_TIPS: Record<string, string> = {
  Cramps: 'A warm compress, gentle stretching and a slow walk can ease cramps.',
  Bloating: 'Less salt, plenty of water and ginger or peppermint tea can calm bloating.',
  Headache: 'Water, a dark quiet room and a short rest often help. A skipped meal can make it worse.',
  'Mood changes': 'Hormones move your mood. Sleep, daylight and a chat with someone close can steady it.',
  Acne: 'Be gentle: a mild cleanser, no squeezing, and a fresh pillowcase now and then.',
  'Breast tenderness': 'A supportive bra and a warm compress can ease it. Less caffeine may help too.',
  'Back pain': 'Heat, light stretching and changing position often loosen an aching back.',
  Fatigue: 'An earlier night, iron-rich food, some daylight and a little movement can lift your energy.',
  'Food cravings': 'Cravings are normal. Pair what you want with protein or fibre so it keeps you full.',
  Nausea: 'Small plain snacks, ginger or peppermint tea and fresh air can settle your stomach.',
  'Sleep changes': 'Keep a steady bedtime, cool the room and skip screens and caffeine late in the day.',
};

export const TIP_FOOTER = 'See a doctor if it is severe.';
