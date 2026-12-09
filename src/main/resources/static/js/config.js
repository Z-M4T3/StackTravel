export const CONFIG = {
  API_BASE_URL: '/api',
  REQUEST_TIMEOUT: 30000,
  STORAGE_KEYS: {
    AUTH_TOKEN: 'stacktravel_auth_token'
  },
  DEFAULT_DESTINATION: 'Budapest',
  CARD_GENERATION_COUNT: 7,
  DEFAULT_DURATION_MINUTES: 60,
  FALLBACK_CATEGORIES: [
    'Összes',
    'Múzeum',
    'Szórakozóhely',
    'Étterem'
  ],
  CATEGORY_IMAGES: {
    'Múzeum': 'https://images.unsplash.com/photo-1565008447742-97f6f38c985c?w=700&auto=format&fit=crop&q=80',
    'Szórakozóhely': 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=700&auto=format&fit=crop&q=80',
    'Étterem': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=700&auto=format&fit=crop&q=80',
    'Park': 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?w=700&auto=format&fit=crop&q=80',
    'Természet': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=700&auto=format&fit=crop&q=80',
    'Kultúra': 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?w=700&auto=format&fit=crop&q=80',
    'Strand': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=700&auto=format&fit=crop&q=80',
    'Történelmi látványosság': 'https://images.unsplash.com/photo-1549877452-9c387954fbc2?w=700&auto=format&fit=crop&q=80',
    'default': 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=700&auto=format&fit=crop&q=80'
  }
};
