import { apiClient } from './apiClient.js';
import { placesService } from './placesService.js';
import { extractDateOnly, generateDateRange, toLocalDateTime } from '../utils/domHelpers.js';

function normalizeTrip(tripDto, permissionLevel = 'OWNER') {
  const startDate = extractDateOnly(tripDto.startDate);
  const endDate = extractDateOnly(tripDto.endDate || tripDto.startDate);
  const dates = generateDateRange(startDate, endDate);
  return {
    id: tripDto.id,
    name: tripDto.name || '',
    publicKey: tripDto.publicKey || null,
    startDate,
    endDate,
    createdAt: tripDto.createdAt || null,
    permissionLevel,
    dates
  };
}

export const tripsService = {
  normalizeTrip,

  async getUserTrips(userId) {
    const userTrips = await apiClient.get(`/users/${userId}/trips`);
    if (!Array.isArray(userTrips) || userTrips.length === 0) {
      return [];
    }

    const detailed = await Promise.allSettled(
      userTrips.map(async ut => {
        const tripDto = await apiClient.get(`/trips/${ut.tripId}`);
        return normalizeTrip(tripDto, ut.permissionLevel);
      })
    );

    return detailed
      .filter(r => r.status === 'fulfilled' && r.value)
      .map(r => r.value)
      .sort((a, b) => a.id - b.id);
  },

  async getTripById(tripId, permissionLevel = 'OWNER') {
    const dto = await apiClient.get(`/trips/${tripId}`);
    return normalizeTrip(dto, permissionLevel);
  },

  async createTrip(userId, { name, startDate, endDate }) {
    const payload = {
      name: name ? name.trim() : 'Új utazás',
      startDate: toLocalDateTime(startDate, '00:00:00'),
      endDate: toLocalDateTime(endDate || startDate, '00:00:00')
    };

    const created = await apiClient.post('/trips', payload);
    await apiClient.post(`/users/${userId}/trip/${created.id}`);
    await apiClient.patch(`/users/${userId}/trip/${created.id}/change-permission/OWNER`);

    return normalizeTrip(created, 'OWNER');
  },

  async updateTrip(tripId, { name, startDate, endDate }, permissionLevel = 'OWNER') {
    const payload = {
      name: name ? name.trim() : 'Utazás',
      startDate: toLocalDateTime(startDate, '00:00:00'),
      endDate: toLocalDateTime(endDate || startDate, '00:00:00')
    };

    const updated = await apiClient.put(`/trips/${tripId}`, payload);
    return normalizeTrip(updated, permissionLevel);
  },

  async deleteTrip(tripId) {
    await apiClient.delete(`/trips/${tripId}`);
  },

  async addUserToTrip(userId, tripId) {
    return await apiClient.post(`/users/${userId}/trip/${tripId}`);
  },

  async getUserTrip(userId, tripId) {
    return await apiClient.get(`/users/${userId}/trip/${tripId}`);
  },

  async changeUserPermission(userId, tripId, permissionLevel) {
    return await apiClient.patch(`/users/${userId}/trip/${tripId}/change-permission/${encodeURIComponent(permissionLevel)}`);
  },

  async removeUserFromTrip(userId, tripId) {
    return await apiClient.delete(`/users/${userId}/trip/${tripId}`);
  },

  async shareTripByIdentifier(tripId, usernameOrEmail, permissionLevel) {
    return await apiClient.post(`/users/trip/${tripId}/share`, {
      usernameOrEmail: usernameOrEmail.trim(),
      permissionLevel
    });
  },

  async getTripMembers(tripId) {
    const res = await apiClient.get(`/users/trip/${tripId}/members`);
    return Array.isArray(res) ? res : [];
  },

  async removeTripMemberByIdentifier(tripId, usernameOrEmail) {
    const encoded = encodeURIComponent(usernameOrEmail.trim());
    return await apiClient.delete(`/users/trip/${tripId}/share?usernameOrEmail=${encoded}`);
  },

  async getTripCards(tripId, tripDates = [], categoryPhotoMap = {}) {
    const rawList = await apiClient.get(`/trips/${tripId}/cards`);
    if (!Array.isArray(rawList) || rawList.length === 0) {
      return [];
    }

    const hydrated = await Promise.allSettled(
      rawList.map(async tc => {
        let card = null;
        try {
          card = await placesService.getCardById(tc.cardId, categoryPhotoMap);
        } catch {
          card = {
            id: tc.cardId,
            name: `Program #${tc.cardId}`,
            description: '',
            category: '',
            location: '',
            destination: '',
            webpage: '',
            duration: '',
            picture: placesService.getCategoryImage(null, categoryPhotoMap)
          };
        }
        const dayIndex = Math.max(1, Number(tc.cardDay) || 1);
        const date = tripDates[dayIndex - 1] || (tc.startTime ? extractDateOnly(tc.startTime) : tripDates[0] || '');
        return {
          tripId: tc.tripId,
          cardId: tc.cardId,
          cardDay: dayIndex,
          date,
          startTime: tc.startTime || null,
          duration: tc.duration !== null && tc.duration !== undefined ? Number(tc.duration) : null,
          card
        };
      })
    );

    return hydrated
      .filter(r => r.status === 'fulfilled' && r.value)
      .map(r => r.value);
  },

  async addCardToTrip(tripId, addCardRequest) {
    return await apiClient.post(`/cards/trip/${tripId}`, addCardRequest);
  },

  async updateCardInTrip(tripId, cardId, tripCardDto) {
    return await apiClient.put(`/cards/${cardId}/trip/${tripId}`, tripCardDto);
  },

  async removeCardFromTrip(tripId, cardId) {
    return await apiClient.delete(`/trips/${tripId}/card/${cardId}`);
  }
};
