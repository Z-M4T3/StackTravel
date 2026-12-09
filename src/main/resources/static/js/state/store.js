import { authService } from '../api/authService.js';
import { tripsService } from '../api/tripsService.js';
import { placesService, parseDurationToMinutes } from '../api/placesService.js';
import { categoriesService } from '../api/categoriesService.js';
import { CONFIG } from '../config.js';
import {
  addDaysToDate,
  extractDateOnly,
  extractTimeHHMM,
  generateDateRange,
  minutesToTime,
  timeToMinutes,
  toLocalDateTime
} from '../utils/domHelpers.js';

class Store {
  constructor() {
    this.listeners = new Set();
    this.state = {
      user: null,
      categories: [],
      categoryPhotoMap: {},
      trips: [],
      tripCardCounts: {},
      activeTrip: null,
      tripItems: [],
      filters: {
        destination: CONFIG.DEFAULT_DESTINATION,
        category: 'Összes',
        isGenerating: false
      },
      places: [],
      placesSource: 'empty',
      generationError: null,
      activeView: 'planner',
      isLoadingTrips: false
    };
  }

  getState() {
    return this.state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(changedKey) {
    for (const listener of this.listeners) {
      listener(this.state, changedKey);
    }
  }

  getAvailableCategoryNames() {
    if (this.state.categories.length > 0) {
      return ['Összes', ...this.state.categories.map(c => c.name)];
    }
    return [...CONFIG.FALLBACK_CATEGORIES];
  }

  resolveValidDatabaseCategory(categoryName) {
    if (!categoryName || typeof categoryName !== 'string' || !categoryName.trim()) {
      return null;
    }
    if (this.state.categories.length === 0) {
      return null;
    }
    const target = categoryName.trim().toLowerCase();
    const match = this.state.categories.find(c => c.name && c.name.toLowerCase() === target);
    return match ? match.name : null;
  }

  canEditTrip(trip = this.state.activeTrip) {
    if (!this.state.user || !trip) return false;
    return String(trip.permissionLevel || 'OWNER').toUpperCase() !== 'VIEWER';
  }

  getTripDisplayTitle(trip) {
    if (!trip) return '';
    if (trip.name && trip.name.trim()) {
      return trip.name.trim();
    }
    return `Utazás #${trip.id}`;
  }

  handlePossibleAuthError(err) {
    if (err && err.status === 401) {
      this.handleLogout();
      return true;
    }
    return false;
  }

  async init() {
    if (authService.hasToken()) {
      try {
        const user = await authService.getProfile();
        this.state.user = user;
        await this.loadCategories();
        await this.loadTrips();
      } catch (err) {
        if (err && err.status === 401) {
          authService.clearToken();
        }
        this.state.user = null;
        this.state.trips = [];
        this.state.activeTrip = null;
        this.state.tripItems = [];
      }
    }

    if (this.state.user) {
      if (this.state.trips.length === 0) {
        this.state.activeView = 'trips';
      } else {
        this.state.activeView = 'planner';
      }
    } else {
      this.state.activeView = 'planner';
    }

    this.notify('init');

    const dest = this.inferInitialDestination();
    this.state.filters.destination = dest;
    await this.searchCards(dest, this.state.filters.category);
  }

  inferInitialDestination() {
    const firstCardWithDest = this.state.tripItems.find(it => it.card && it.card.destination);
    if (firstCardWithDest) {
      return firstCardWithDest.card.destination;
    }
    return this.state.filters.destination || CONFIG.DEFAULT_DESTINATION;
  }

  async loadCategories() {
    if (!this.state.user) {
      this.state.categories = [];
      this.state.categoryPhotoMap = {};
      this.notify('categories');
      return [];
    }

    try {
      const list = await categoriesService.getAllCategories();
      this.state.categories = list;
      const map = {};
      list.forEach(cat => {
        if (cat && cat.name && cat.photo) {
          map[cat.name] = cat.photo;
          map[cat.name.toLowerCase()] = cat.photo;
        }
      });
      this.state.categoryPhotoMap = map;
      this.notify('categories');
      return list;
    } catch (err) {
      this.handlePossibleAuthError(err);
      this.state.categories = [];
      this.state.categoryPhotoMap = {};
      return [];
    }
  }

  async loadTrips(preferredTripId = null) {
    if (!this.state.user || !this.state.user.id) {
      this.state.trips = [];
      this.state.tripCardCounts = {};
      this.state.activeTrip = null;
      this.state.tripItems = [];
      this.notify('trips');
      this.notify('activeTrip');
      this.notify('tripItems');
      return [];
    }

    this.state.isLoadingTrips = true;
    this.notify('trips');

    try {
      const trips = await tripsService.getUserTrips(this.state.user.id);
      this.state.trips = trips;

      const countEntries = await Promise.allSettled(
        trips.map(async trip => {
          const rawCards = await tripsService.getTripCards(trip.id, trip.dates, this.state.categoryPhotoMap);
          return [trip.id, rawCards];
        })
      );

      const counts = {};
      const cardsByTrip = new Map();
      countEntries.forEach(entry => {
        if (entry.status === 'fulfilled') {
          const [tid, list] = entry.value;
          counts[tid] = list.length;
          cardsByTrip.set(tid, list);
        }
      });
      this.state.tripCardCounts = counts;

      const targetId = preferredTripId !== null
        ? preferredTripId
        : (this.state.activeTrip ? this.state.activeTrip.id : null);

      let nextActive = trips.find(t => t.id === targetId) || null;
      if (!nextActive && trips.length > 0) {
        nextActive = trips[0];
      }

      this.state.activeTrip = nextActive;
      this.state.tripItems = nextActive ? (cardsByTrip.get(nextActive.id) || []) : [];
      this.state.isLoadingTrips = false;

      this.notify('trips');
      this.notify('activeTrip');
      this.notify('tripItems');
      return trips;
    } catch (err) {
      this.state.isLoadingTrips = false;
      this.handlePossibleAuthError(err);
      this.notify('trips');
      throw err;
    }
  }

  async loadActiveTripCards() {
    if (!this.state.user || !this.state.activeTrip) {
      this.state.tripItems = [];
      this.notify('tripItems');
      return [];
    }

    try {
      const items = await tripsService.getTripCards(
        this.state.activeTrip.id,
        this.state.activeTrip.dates,
        this.state.categoryPhotoMap
      );
      this.state.tripItems = items;
      this.state.tripCardCounts = {
        ...this.state.tripCardCounts,
        [this.state.activeTrip.id]: items.length
      };
      this.notify('tripItems');
      return items;
    } catch (err) {
      this.handlePossibleAuthError(err);
      throw err;
    }
  }

  setFilters(filtersUpdate) {
    this.state.filters = {
      ...this.state.filters,
      ...filtersUpdate
    };
    this.notify('filters');
  }

  setActiveView(view) {
    this.state.activeView = view;
    this.notify('activeView');
  }

  async searchCards(destination, category = null) {
    const dest = (destination !== undefined ? destination : this.state.filters.destination || CONFIG.DEFAULT_DESTINATION).trim();
    const cat = category !== null && category !== undefined ? category : this.state.filters.category;

    if (!dest) {
      this.state.places = [];
      this.state.placesSource = 'empty';
      this.state.generationError = 'Kérjük, adj meg egy úti célt a kereséshez.';
      this.notify('places');
      return [];
    }

    this.state.filters.destination = dest;
    this.state.filters.category = cat;
    this.state.filters.isGenerating = true;
    this.state.generationError = null;
    this.notify('generating');

    if (this.state.user) {
      try {
        const dbCards = await placesService.getDatabaseCards(
          dest,
          cat,
          CONFIG.CARD_GENERATION_COUNT,
          this.state.categoryPhotoMap
        );
        if (dbCards.length > 0) {
          this.state.places = dbCards;
          this.state.placesSource = 'db';
          this.state.generationError = null;
          this.state.filters.isGenerating = false;
          this.notify('places');
          return dbCards;
        }
      } catch (err) {
        if (this.handlePossibleAuthError(err)) {
          this.state.filters.isGenerating = false;
          this.notify('places');
          return [];
        }
      }
    }

    return await this.generateAICards(dest, cat);
  }

  async generateAICards(destination, category = null) {
    const dest = (destination !== undefined ? destination : this.state.filters.destination || CONFIG.DEFAULT_DESTINATION).trim();
    const cat = category !== null && category !== undefined ? category : this.state.filters.category;

    if (!dest) {
      this.state.places = [];
      this.state.placesSource = 'empty';
      this.state.generationError = 'Kérjük, adj meg egy úti célt a generáláshoz.';
      this.notify('places');
      return [];
    }

    this.state.filters.destination = dest;
    this.state.filters.category = cat;
    this.state.filters.isGenerating = true;
    this.state.generationError = null;
    this.notify('generating');

    try {
      const cards = await placesService.generateCards(
        dest,
        cat,
        CONFIG.CARD_GENERATION_COUNT,
        this.state.categoryPhotoMap
      );
      this.state.places = cards;
      this.state.placesSource = cards.length > 0 ? 'ai' : 'empty';
      this.state.generationError = null;
      this.state.filters.isGenerating = false;
      this.notify('places');
      return cards;
    } catch (err) {
      this.state.places = [];
      this.state.placesSource = 'empty';
      this.state.generationError = err.message || 'Hiba történt a kártyák lekérése közben.';
      this.state.filters.isGenerating = false;
      this.notify('places');
      return [];
    }
  }

  async createCustomCard(cardData, targetCardDay = null) {
    if (!this.state.user) {
      throw new Error('A saját kártya létrehozásához bejelentkezés szükséges.');
    }

    const dto = {
      name: cardData.name.trim(),
      description: cardData.description ? cardData.description.trim() : '',
      category: this.resolveValidDatabaseCategory(cardData.category),
      location: cardData.location.trim(),
      destination: cardData.destination.trim(),
      webpage: cardData.webpage ? cardData.webpage.trim() : null,
      duration: cardData.duration ? cardData.duration.trim() : null,
      picture: cardData.picture ? cardData.picture.trim() : null
    };

    const created = await placesService.createCard(dto);
    const normalized = {
      ...created,
      tempId: `db-${created.id}`,
      source: 'db',
      picture: created.picture || placesService.getCategoryImage(created.category, this.state.categoryPhotoMap)
    };

    this.state.places = [normalized, ...this.state.places];
    this.state.placesSource = 'db';
    this.notify('places');

    if (targetCardDay && this.state.activeTrip && this.canEditTrip()) {
      await this.addCardToTrip(normalized, Number(targetCardDay));
    }

    return normalized;
  }

  async createTrip({ name, startDate, endDate }) {
    if (!this.state.user || !this.state.user.id) {
      throw new Error('Utazás létrehozásához be kell jelentkezned.');
    }

    const created = await tripsService.createTrip(this.state.user.id, {
      name,
      startDate,
      endDate: endDate || startDate
    });

    this.state.trips = [...this.state.trips, created];
    this.state.tripCardCounts = {
      ...this.state.tripCardCounts,
      [created.id]: 0
    };
    this.state.activeTrip = created;
    this.state.tripItems = [];
    this.state.activeView = 'planner';

    this.notify('trips');
    this.notify('activeTrip');
    this.notify('tripItems');
    this.notify('activeView');

    return created;
  }

  async updateTrip(tripId, { name, startDate, endDate }) {
    if (!this.state.user) {
      throw new Error('Bejelentkezés szükséges.');
    }

    const existing = this.state.trips.find(t => t.id === tripId);
    const permissionLevel = existing ? existing.permissionLevel : 'OWNER';
    const resolvedName = (name && name.trim()) ? name.trim() : (existing && existing.name ? existing.name : `Utazás #${tripId}`);
    const newDates = generateDateRange(startDate, endDate || startDate);
    const newMaxDay = newDates.length;

    const existingCards = await tripsService.getTripCards(
      tripId,
      existing ? existing.dates : newDates,
      this.state.categoryPhotoMap
    );

    const overflowCards = existingCards.filter(item => item.cardDay > newMaxDay);
    for (const item of overflowCards) {
      await tripsService.removeCardFromTrip(tripId, item.cardId);
    }

    const updated = await tripsService.updateTrip(
      tripId,
      { name: resolvedName, startDate, endDate: endDate || startDate },
      permissionLevel
    );

    const remainingCards = existingCards.filter(item => item.cardDay <= newMaxDay);
    for (const item of remainingCards) {
      const targetDate = updated.dates[item.cardDay - 1];
      if (item.startTime && targetDate) {
        const hhmm = extractTimeHHMM(item.startTime);
        const currentDatePart = extractDateOnly(item.startTime);
        if (hhmm && currentDatePart !== targetDate) {
          await tripsService.updateCardInTrip(tripId, item.cardId, {
            tripId,
            cardId: item.cardId,
            cardDay: item.cardDay,
            startTime: toLocalDateTime(targetDate, hhmm),
            duration: item.duration
          });
        }
      }
    }

    this.state.trips = this.state.trips.map(t => (t.id === tripId ? updated : t));
    this.state.tripCardCounts = {
      ...this.state.tripCardCounts,
      [tripId]: remainingCards.length
    };

    if (this.state.activeTrip && this.state.activeTrip.id === tripId) {
      this.state.activeTrip = updated;
      await this.loadActiveTripCards();
      this.notify('activeTrip');
    }

    this.notify('trips');
    return updated;
  }

  async deleteTrip(tripId) {
    if (!this.state.user) {
      throw new Error('Bejelentkezés szükséges.');
    }

    const trip = this.state.trips.find(t => t.id === tripId);
    if (trip && String(trip.permissionLevel).toUpperCase() === 'OWNER') {
      await tripsService.deleteTrip(tripId);
    } else {
      await tripsService.removeUserFromTrip(this.state.user.id, tripId);
    }

    const remaining = this.state.trips.filter(t => t.id !== tripId);
    const updatedCounts = { ...this.state.tripCardCounts };
    delete updatedCounts[tripId];
    this.state.trips = remaining;
    this.state.tripCardCounts = updatedCounts;

    if (this.state.activeTrip && this.state.activeTrip.id === tripId) {
      const nextActive = remaining.length > 0 ? remaining[0] : null;
      this.state.activeTrip = nextActive;
      if (nextActive) {
        await this.loadActiveTripCards();
      } else {
        this.state.tripItems = [];
        this.state.activeView = 'trips';
        this.notify('tripItems');
        this.notify('activeView');
      }
      this.notify('activeTrip');
    }

    this.notify('trips');
  }

  async setActiveTrip(tripOrId, targetView = null) {
    let trip = tripOrId;
    if (typeof tripOrId === 'number' || typeof tripOrId === 'string') {
      trip = this.state.trips.find(t => t.id === Number(tripOrId)) || null;
    }

    if (!trip) return;

    this.state.activeTrip = trip;
    this.notify('activeTrip');

    await this.loadActiveTripCards();

    if (targetView) {
      this.state.activeView = targetView;
      this.notify('activeView');
    }
  }

  async addTripDay() {
    if (!this.state.activeTrip) return null;
    if (!this.canEditTrip()) {
      throw new Error('Nincs jogosultságod az utazás módosításához.');
    }

    const trip = this.state.activeTrip;
    const nextEndDate = addDaysToDate(trip.endDate, 1);

    await this.updateTrip(trip.id, {
      name: trip.name,
      startDate: trip.startDate,
      endDate: nextEndDate
    });

    return nextEndDate;
  }

  async deleteLastTripDay() {
    if (!this.state.activeTrip || this.state.activeTrip.dates.length <= 1) {
      return null;
    }
    if (!this.canEditTrip()) {
      throw new Error('Nincs jogosultságod az utazás módosításához.');
    }

    const trip = this.state.activeTrip;
    const removedDate = trip.dates[trip.dates.length - 1];
    const newEndDate = trip.dates[trip.dates.length - 2];

    await this.updateTrip(trip.id, {
      name: trip.name,
      startDate: trip.startDate,
      endDate: newEndDate
    });

    return removedDate;
  }

  computeNextDefaultStartTime(cardDay) {
    const dayItems = this.state.tripItems.filter(it => it.cardDay === cardDay && it.startTime);
    if (dayItems.length === 0) {
      return '09:00';
    }
    let latestEnd = 9 * 60;
    dayItems.forEach(it => {
      const hhmm = extractTimeHHMM(it.startTime);
      if (hhmm) {
        const startMins = timeToMinutes(hhmm);
        const dur = it.duration || CONFIG.DEFAULT_DURATION_MINUTES;
        const endMins = startMins + dur;
        if (endMins > latestEnd) {
          latestEnd = endMins;
        }
      }
    });
    const snapped = Math.ceil(latestEnd / 15) * 15;
    const clamped = Math.min(22 * 60, Math.max(8 * 60, snapped));
    return minutesToTime(clamped);
  }

  async addCardToTrip(card, cardDay, startTimeHHMM = null, durationMinutes = null) {
    if (!this.state.user) {
      throw new Error('Program hozzáadásához jelentkezz be.');
    }
    if (!this.state.activeTrip) {
      throw new Error('Nincs kiválasztott aktív utazás.');
    }
    if (!this.canEditTrip()) {
      throw new Error('Nincs jogosultságod programot hozzáadni ehhez az utazáshoz.');
    }

    const trip = this.state.activeTrip;
    const dayNum = Math.max(1, Math.min(trip.dates.length, Number(cardDay) || 1));
    const dayDate = trip.dates[dayNum - 1];
    const chosenTime = startTimeHHMM || this.computeNextDefaultStartTime(dayNum);
    const chosenDuration = durationMinutes !== null && durationMinutes !== undefined
      ? Math.max(15, Math.round(Number(durationMinutes)))
      : parseDurationToMinutes(card.duration);

    const isExistingDbCard = typeof card.id === 'number' && card.id > 0;

    const requestBody = {
      cardId: isExistingDbCard ? card.id : null,
      newCard: isExistingDbCard ? null : {
        name: (card.name || 'Új program').slice(0, 255),
        description: card.description || '',
        category: this.resolveValidDatabaseCategory(card.category),
        location: (card.location || card.destination || 'Ismeretlen hely').slice(0, 255),
        destination: (card.destination || this.state.filters.destination || CONFIG.DEFAULT_DESTINATION).slice(0, 255),
        webpage: card.webpage ? card.webpage.slice(0, 255) : null,
        duration: card.duration ? String(card.duration).slice(0, 255) : `${chosenDuration} perc`,
        picture: card.picture ? String(card.picture).slice(0, 255) : null
      },
      cardDay: dayNum,
      startTime: toLocalDateTime(dayDate, chosenTime),
      duration: chosenDuration
    };

    const createdTripCard = await tripsService.addCardToTrip(trip.id, requestBody);

    let fullCard;
    try {
      fullCard = await placesService.getCardById(createdTripCard.cardId, this.state.categoryPhotoMap);
    } catch {
      fullCard = {
        ...card,
        id: createdTripCard.cardId
      };
    }

    const hydratedItem = {
      tripId: createdTripCard.tripId,
      cardId: createdTripCard.cardId,
      cardDay: createdTripCard.cardDay,
      date: trip.dates[createdTripCard.cardDay - 1] || dayDate,
      startTime: createdTripCard.startTime,
      duration: createdTripCard.duration,
      card: fullCard
    };

    this.state.tripItems = [...this.state.tripItems, hydratedItem];
    this.state.tripCardCounts = {
      ...this.state.tripCardCounts,
      [trip.id]: this.state.tripItems.length
    };

    this.notify('tripItems');
    this.notify('trips');
    return hydratedItem;
  }

  async updateTripCard(cardId, { cardDay, startTimeHHMM, duration }) {
    if (!this.state.user || !this.state.activeTrip) {
      throw new Error('Nincs aktív utazás.');
    }
    if (!this.canEditTrip()) {
      throw new Error('Nincs jogosultságod a program módosításához.');
    }

    const trip = this.state.activeTrip;
    const existing = this.state.tripItems.find(it => it.cardId === cardId);
    if (!existing) {
      throw new Error('A kiválasztott program nem található.');
    }

    const nextDay = cardDay !== undefined ? Math.max(1, Math.min(trip.dates.length, Number(cardDay))) : existing.cardDay;
    const targetDate = trip.dates[nextDay - 1] || trip.startDate;

    let nextStartTime = null;
    if (startTimeHHMM === null) {
      nextStartTime = null;
    } else if (startTimeHHMM !== undefined) {
      nextStartTime = toLocalDateTime(targetDate, startTimeHHMM);
    } else if (existing.startTime) {
      const existingHHMM = extractTimeHHMM(existing.startTime) || '09:00';
      nextStartTime = toLocalDateTime(targetDate, existingHHMM);
    } else {
      nextStartTime = toLocalDateTime(targetDate, '09:00');
    }

    const nextDuration = duration !== undefined
      ? Math.max(15, Math.min(1440, Math.round(Number(duration))))
      : (existing.duration || CONFIG.DEFAULT_DURATION_MINUTES);

    const dto = {
      tripId: trip.id,
      cardId,
      cardDay: nextDay,
      startTime: nextStartTime,
      duration: nextDuration
    };

    const updatedDto = await tripsService.updateCardInTrip(trip.id, cardId, dto);

    this.state.tripItems = this.state.tripItems.map(it => {
      if (it.cardId !== cardId) return it;
      return {
        ...it,
        cardDay: updatedDto.cardDay,
        date: trip.dates[updatedDto.cardDay - 1] || targetDate,
        startTime: updatedDto.startTime,
        duration: updatedDto.duration
      };
    });

    this.notify('tripItems');
    return updatedDto;
  }

  async removeTripCard(cardId) {
    if (!this.state.user || !this.state.activeTrip) {
      throw new Error('Nincs aktív utazás.');
    }
    if (!this.canEditTrip()) {
      throw new Error('Nincs jogosultságod a program törléséhez.');
    }

    const tripId = this.state.activeTrip.id;
    await tripsService.removeCardFromTrip(tripId, cardId);

    this.state.tripItems = this.state.tripItems.filter(it => it.cardId !== cardId);
    this.state.tripCardCounts = {
      ...this.state.tripCardCounts,
      [tripId]: this.state.tripItems.length
    };

    this.notify('tripItems');
    this.notify('trips');
  }

  async updateUserProfile(profileData) {
    const updated = await authService.updateProfile(profileData);
    this.state.user = updated;
    this.notify('user');
    return updated;
  }

  async handleLogin(user) {
    this.state.user = user;
    this.notify('user');

    await this.loadCategories();
    await this.loadTrips();

    if (this.state.trips.length === 0) {
      this.state.activeView = 'trips';
      this.notify('activeView');
    }

    const dest = this.inferInitialDestination();
    await this.searchCards(dest, this.state.filters.category);
  }

  handleLogout() {
    authService.logout();
    this.state.user = null;
    this.state.categories = [];
    this.state.categoryPhotoMap = {};
    this.state.trips = [];
    this.state.tripCardCounts = {};
    this.state.activeTrip = null;
    this.state.tripItems = [];
    this.notify('user');
    this.notify('categories');
    this.notify('trips');
    this.notify('activeTrip');
    this.notify('tripItems');
  }
}

export const store = new Store();
