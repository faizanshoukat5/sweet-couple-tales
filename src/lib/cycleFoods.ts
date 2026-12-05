import type { PhaseKey } from './cyclePhases';

/**
 * Foods that suit each phase of the cycle, with approximate nutrition for one typical serving
 * (rounded values from standard food-composition tables). General wellness guidance, not medical advice.
 * Emoji are limited to ones every system can draw (newer ones such as the bell pepper show as an empty box on Windows 10).
 */
export interface PhaseFood {
  id: string;
  emoji: string;
  name: string;
  /** what one serving is */
  serving: string;
  kcal: number;
  /** grams per serving */
  protein: number;
  carbs: number;
  fat: number;
  /** the one nutrient it is picked for (shown as a chip) */
  nutrient: string;
  /** one friendly sentence on why it helps in this phase */
  why: string;
}

export const PHASE_FOODS: Record<PhaseKey, PhaseFood[]> = {
  period: [
    { id: 'spinach', emoji: '🥬', name: 'Spinach', serving: '1 cup, cooked', kcal: 41, protein: 5.3, carbs: 6.8, fat: 0.5, nutrient: 'Iron', why: 'Iron and folate help replace what you lose during your period and fight tiredness.' },
    { id: 'lentils', emoji: '🥣', name: 'Lentils', serving: '½ cup, cooked', kcal: 115, protein: 9, carbs: 20, fat: 0.4, nutrient: 'Iron + fibre', why: 'Plant protein and iron in one bowl keep energy steady and keep you full.' },
    { id: 'salmon', emoji: '🐟', name: 'Salmon', serving: '100 g, cooked', kcal: 206, protein: 22, carbs: 0, fat: 12, nutrient: 'Omega-3', why: 'Omega-3 fats may ease cramps and are good for your mood.' },
  ],
  follicular: [
    { id: 'eggs', emoji: '🥚', name: 'Eggs', serving: '2 large', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, nutrient: 'Protein', why: 'Protein and B12 support the energy that is building as your cycle restarts.' },
    { id: 'broccoli', emoji: '🥦', name: 'Broccoli', serving: '1 cup, cooked', kcal: 55, protein: 3.7, carbs: 11, fat: 0.6, nutrient: 'Fibre', why: 'Fibre and vitamin C: light, fresh food for your rising energy.' },
    { id: 'strawberries', emoji: '🍓', name: 'Strawberries', serving: '1 cup', kcal: 49, protein: 1, carbs: 11.7, fat: 0.5, nutrient: 'Vitamin C', why: 'Vitamin C and antioxidants for a sweet, low-calorie boost.' },
  ],
  fertile: [
    { id: 'quinoa', emoji: '🌾', name: 'Quinoa', serving: '¾ cup, cooked', kcal: 168, protein: 6.2, carbs: 30, fat: 2.7, nutrient: 'Protein + fibre', why: 'A complete plant protein that fuels the peak-energy days around ovulation.' },
    { id: 'avocado', emoji: '🥑', name: 'Avocado', serving: '½ fruit', kcal: 160, protein: 2, carbs: 9, fat: 15, nutrient: 'Healthy fats', why: 'Healthy fats and vitamin E support hormone balance.' },
    { id: 'tomato', emoji: '🍅', name: 'Tomato', serving: '1 medium', kcal: 22, protein: 1.1, carbs: 4.8, fat: 0.2, nutrient: 'Vitamin C', why: 'Vitamin C and lycopene for very few calories: fresh and light for your peak days.' },
  ],
  luteal: [
    { id: 'sweetpotato', emoji: '🍠', name: 'Sweet potato', serving: '1 medium, baked', kcal: 117, protein: 2.6, carbs: 27, fat: 0.2, nutrient: 'Slow carbs', why: 'Slow-release carbs and B6 tame cravings and mood dips before your period.' },
    { id: 'banana', emoji: '🍌', name: 'Banana', serving: '1 medium', kcal: 105, protein: 1.3, carbs: 27, fat: 0.4, nutrient: 'Vitamin B6', why: 'Vitamin B6 and potassium help with bloating and low mood.' },
    { id: 'chocolate', emoji: '🍫', name: 'Dark chocolate', serving: '20 g, 70%+', kcal: 120, protein: 1.6, carbs: 9, fat: 8.6, nutrient: 'Magnesium', why: 'Magnesium for cravings and cramps: a small square goes a long way.' },
  ],
};

/** "5.3" -> "5.3", "12.0" -> "12": whole grams when they are whole, one decimal otherwise */
export const grams = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
