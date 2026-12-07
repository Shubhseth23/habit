export const HABIT_ICONS = [
  { id: 'drop', label: 'Water drop', emoji: '💧' },
  { id: 'book', label: 'Book', emoji: '📖' },
  { id: 'sun', label: 'Sun', emoji: '☀️' },
  { id: 'sprout', label: 'Sprout', emoji: '🌱' },
  { id: 'bird', label: 'Bird', emoji: '🐦' },
  { id: 'flower', label: 'Flower', emoji: '🌼' },
  { id: 'spark', label: 'Sparkle', emoji: '✨' },
  { id: 'focus', label: 'Focus', emoji: '🎯' },
  { id: 'pond', label: 'Pond', emoji: '🪷' },
]

export const SHOP_ITEMS = [
  { id: 'berry-garden', name: 'Berry garden', cost: 28, icon: 'berry', category: 'Garden', coinsPerSixHours: 1, description: 'A patient patch that grows one dew-coin every six hours.' },
  { id: 'mushroom-lamp', name: 'Mushroom lamp', cost: 18, icon: 'lamp', category: 'Light', description: 'A soft glow for late-night daydreams.' },
  { id: 'stone-path', name: 'Stepping stones', cost: 14, icon: 'stone', category: 'Path', description: 'For important little journeys.' },
  { id: 'wildflowers', name: 'Wildflowers', cost: 22, icon: 'flower', category: 'Garden', description: 'A cheerful patch of color.' },
  { id: 'birdhouse', name: 'Birdhouse', cost: 36, icon: 'bird', category: 'Home', description: 'Room for one very opinionated bird.' },
  { id: 'tiny-pond', name: 'Tiny pond', cost: 48, icon: 'pond', category: 'Water', description: 'A mirror for the sky (and frogs).' },
  { id: 'reading-nook', name: 'Reading nook', cost: 52, icon: 'book', category: 'Rest', description: 'For books and dramatic little sighs.' },
  { id: 'star-stone', name: 'Wish stone', cost: 62, icon: 'spark', category: 'Magic', description: 'A tiny reminder that you are doing great.' },
]

export const DECORATIONS = SHOP_ITEMS
export const DECORATION_IDS = new Set(DECORATIONS.map((item) => item.id))

export const COMPANIONS = [
  { id: 'mossling', name: 'Moss', emoji: '🌿', title: 'Your brave little forest guide', description: 'Likes soft moss and your excellent company.' },
  { id: 'moth', name: 'Mallow', emoji: '🦋', title: 'Night-light enthusiast', description: 'Believes every lamp is a tiny moon.' },
  { id: 'snail', name: 'Pip', emoji: '🐌', title: 'Unhurried, undefeated', description: 'Has never been late to a very slow race.' },
  { id: 'mushroom', name: 'Button', emoji: '🍄', title: 'Hat collector', description: 'Owns one hat. It is the mushroom.' },
  { id: 'frog', name: 'Puddle', emoji: '🐸', title: 'Pond inspector', description: 'The pond has received a glowing review.' },
  { id: 'bird', name: 'Pipkin', emoji: '🐦', title: 'Shiny-things enthusiast', description: 'Collects little treasures and compliments.' },
  { id: 'bee', name: 'Bumble', emoji: '🐝', title: 'Pollen-powered optimist', description: 'Has a very positive buzz about your progress.' },
]

export function itemById(id) {
  return SHOP_ITEMS.find((item) => item.id === id) ?? null
}

export function companionById(id) {
  return COMPANIONS.find((companion) => companion.id === id) ?? null
}
