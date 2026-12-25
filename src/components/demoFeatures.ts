/** The features you can try on the demo page. The home page links to them one by one (/demo?try=<key>). */
export const DEMO_FEATURES = [
  { key: 'memories', emoji: '📸', name: 'Memories', hint: 'Save a moment' },
  { key: 'albums', emoji: '🖼️', name: 'Albums', hint: 'Group your photos' },
  { key: 'cycle', emoji: '🌙', name: 'Cycle tracker', hint: 'Periods and phases' },
  { key: 'chat', emoji: '💬', name: 'Chat', hint: 'Send a message' },
  { key: 'notes', emoji: '💌', name: 'Love notes', hint: 'Leave sweet words' },
  { key: 'moods', emoji: '🥰', name: 'Moods', hint: 'Say how you feel' },
  { key: 'quizzes', emoji: '🧩', name: 'Quizzes', hint: 'Guess each other' },
  { key: 'favourites', emoji: '⭐', name: 'Favourites', hint: 'Star the best ones' },
  { key: 'search', emoji: '🔍', name: 'Search', hint: 'Find any moment' },
] as const;

export type DemoKey = (typeof DEMO_FEATURES)[number]['key'];
