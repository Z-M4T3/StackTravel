import { apiClient } from './apiClient.js';
import { CONFIG } from '../config.js';

export function getCategoryImage(category, categoryPhotoMap = {}) {
  if (category && typeof category === 'string') {
    const directPhoto = categoryPhotoMap[category] || categoryPhotoMap[category.toLowerCase()];
    if (directPhoto && (/^https?:\/\//i.test(directPhoto) || directPhoto.startsWith('/'))) {
      return directPhoto;
    }

    const normalized = category.toLowerCase().trim();
    if (normalized.includes('múzeum') || normalized.includes('museum') || normalized.includes('galéria') || normalized.includes('kiállítás')) {
      return CONFIG.CATEGORY_IMAGES['Múzeum'];
    }
    if (normalized.includes('szórakozó') || normalized.includes('nightlife') || normalized.includes('bár') || normalized.includes('kocsma') || normalized.includes('klub') || normalized.includes('pub')) {
      return CONFIG.CATEGORY_IMAGES['Szórakozóhely'];
    }
    if (normalized.includes('étterem') || normalized.includes('restaurant') || normalized.includes('gasztro') || normalized.includes('kávé') || normalized.includes('bistr') || normalized.includes('csárda')) {
      return CONFIG.CATEGORY_IMAGES['Étterem'];
    }
    if (normalized.includes('természet') || normalized.includes('nature') || normalized.includes('erdő') || normalized.includes('hegy') || normalized.includes('tó')) {
      return CONFIG.CATEGORY_IMAGES['Természet'];
    }
    if (normalized.includes('park') || normalized.includes('kert') || normalized.includes('arborétum') || normalized.includes('séta')) {
      return CONFIG.CATEGORY_IMAGES['Park'];
    }
    if (normalized.includes('történelmi') || normalized.includes('vár') || normalized.includes('kastély') || normalized.includes('műemlék') || normalized.includes('templom') || normalized.includes('dóm') || normalized.includes('bazilika')) {
      return CONFIG.CATEGORY_IMAGES['Történelmi látványosság'];
    }
    if (normalized.includes('kultúra') || normalized.includes('színház') || normalized.includes('opera') || normalized.includes('művészet')) {
      return CONFIG.CATEGORY_IMAGES['Kultúra'];
    }
    if (normalized.includes('strand') || normalized.includes('fürdő') || normalized.includes('termál') || normalized.includes('spa') || normalized.includes('wellness')) {
      return CONFIG.CATEGORY_IMAGES['Strand'];
    }
  }
  return CONFIG.CATEGORY_IMAGES['default'];
}

export function parseDurationToMinutes(durationValue) {
  if (typeof durationValue === 'number' && !Number.isNaN(durationValue) && durationValue > 0) {
    return Math.round(durationValue);
  }
  if (!durationValue || typeof durationValue !== 'string') {
    return CONFIG.DEFAULT_DURATION_MINUTES;
  }

  const lower = durationValue.toLowerCase().replace(',', '.').trim();

  if (/^\d+(\.\d+)?$/.test(lower)) {
    const num = parseFloat(lower);
    return num <= 12 ? Math.round(num * 60) : Math.round(num);
  }

  const hourMinMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:óra|ora|h|hour|hours)\s*(\d+)\s*(?:perc|p|min|m)/);
  if (hourMinMatch) {
    return Math.round(parseFloat(hourMinMatch[1]) * 60 + parseInt(hourMinMatch[2], 10));
  }

  const rangeHourMatch = lower.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*(?:óra|ora|h|hour|hours)/);
  if (rangeHourMatch) {
    const avg = (parseFloat(rangeHourMatch[1]) + parseFloat(rangeHourMatch[2])) / 2;
    return Math.max(15, Math.round((avg * 60) / 15) * 15);
  }

  const singleHourMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:óra|ora|h|hour|hours)/);
  if (singleHourMatch) {
    return Math.max(15, Math.round(parseFloat(singleHourMatch[1]) * 60));
  }

  const rangeMinMatch = lower.match(/(\d+)\s*-\s*(\d+)\s*(?:perc|p|min|minutes|m)/);
  if (rangeMinMatch) {
    return Math.max(15, Math.round((parseInt(rangeMinMatch[1], 10) + parseInt(rangeMinMatch[2], 10)) / 2));
  }

  const singleMinMatch = lower.match(/(\d+)\s*(?:perc|p|min|minutes|m)/);
  if (singleMinMatch) {
    return Math.max(15, parseInt(singleMinMatch[1], 10));
  }

  return CONFIG.DEFAULT_DURATION_MINUTES;
}

export const placesService = {
  getCategoryImage,
  parseDurationToMinutes,

  async getDatabaseCards(destination, category = '', count = CONFIG.CARD_GENERATION_COUNT, categoryPhotoMap = {}) {
    const targetDestination = (destination || CONFIG.DEFAULT_DESTINATION).trim();
    const targetCategory = (!category || category === 'Összes') ? '' : category.trim();

    const response = await apiClient.get('/cards', {
      destination: targetDestination,
      category: targetCategory,
      count
    });

    const list = Array.isArray(response) ? response : [];
    return list.map(item => ({
      id: item.id,
      tempId: `db-${item.id}`,
      source: 'db',
      name: item.name || `${targetDestination} látványosság`,
      description: item.description || '',
      category: item.category || '',
      location: item.location || targetDestination,
      destination: item.destination || targetDestination,
      webpage: item.webpage || '',
      duration: item.duration || '',
      picture: item.picture || getCategoryImage(item.category, categoryPhotoMap),
      createdAt: item.createdAt || null
    }));
  },

  async generateCards(destination, category = null, count = CONFIG.CARD_GENERATION_COUNT, categoryPhotoMap = {}) {
    const targetDestination = (destination || CONFIG.DEFAULT_DESTINATION).trim();
    const params = {
      destination: targetDestination,
      count
    };

    if (category && category !== 'Összes') {
      params.category = category.trim();
    }

    const response = await apiClient.get('/cards/generate', params);
    const list = Array.isArray(response) ? response : [];

    return list.map((item, index) => {
      const itemCategory = item.category || (category && category !== 'Összes' ? category : '');
      return {
        id: null,
        tempId: `ai-${Date.now()}-${index}`,
        source: 'ai',
        name: item.name || `${targetDestination} látványosság`,
        description: item.description || '',
        category: itemCategory,
        location: item.location || targetDestination,
        destination: targetDestination,
        webpage: item.webpage || '',
        duration: item.duration || '',
        picture: getCategoryImage(itemCategory, categoryPhotoMap)
      };
    });
  },

  async getCardById(cardId, categoryPhotoMap = {}) {
    const item = await apiClient.get(`/cards/${cardId}`);
    return {
      ...item,
      source: 'db',
      picture: item.picture || getCategoryImage(item.category, categoryPhotoMap)
    };
  },

  async createCard(cardDto) {
    return await apiClient.post('/cards', cardDto);
  },

  async deleteCard(cardId) {
    return await apiClient.delete(`/cards/${cardId}`);
  }
};
