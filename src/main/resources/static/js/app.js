import { store } from './state/store.js';
import { renderTripPanel } from './components/tripPanel.js';
import { renderSearchBar } from './components/searchBar.js';
import { renderPlaceCard, updateAllPlaceCardDateDropdowns } from './components/placeCard.js';
import { renderNavMenu, openAuthModal } from './components/navMenu.js';
import { renderTripsView } from './components/tripsView.js';
import { renderCalendarView } from './components/calendarView.js';
import { escapeHtml, qs } from './utils/domHelpers.js';

function updatePlacesList() {
  const state = store.getState();
  const filters = state.filters;
  const placesGrid = qs('#places-grid');
  const resultsCount = qs('#results-count');

  if (!placesGrid) return;

  if (filters.isGenerating) {
    if (resultsCount) {
      resultsCount.textContent = `Keresés folyamatban: ${filters.destination}...`;
    }
    placesGrid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 48px 20px; text-align: center; color: var(--color-primary);">
        <div style="font-size: 15px; font-weight: 700; margin-bottom: 8px;">Kártyák lekérése...</div>
        <div style="font-size: 13px; color: var(--color-text-muted);">Helyszín: <strong>${escapeHtml(filters.destination)}</strong> | Kategória: <strong>${escapeHtml(filters.category)}</strong></div>
      </div>
    `;
    return;
  }

  if (state.generationError) {
    if (resultsCount) {
      resultsCount.textContent = 'Hiba történt a lekérés során';
    }
    placesGrid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 36px 20px; text-align: center; background: #fff5f5; border: 1px solid #fed7d7; border-radius: 12px;">
        <div style="font-size: 15px; font-weight: 700; color: var(--color-danger); margin-bottom: 8px;">Nem sikerült kártyákat lekérni</div>
        <div style="font-size: 13px; color: var(--color-text-main); margin-bottom: 12px;">${escapeHtml(state.generationError)}</div>
        <button id="btn-retry-generate" class="btn-primary" type="button" style="display: inline-flex; align-items: center; gap: 8px; margin: 0 auto;">
          <img src="assets/icons/search.svg" alt="" width="14" height="14" style="filter: brightness(0) invert(1);" />
          <span>Újrapróbálkozás</span>
        </button>
      </div>
    `;
    const retryBtn = placesGrid.querySelector('#btn-retry-generate');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        store.searchCards(filters.destination, filters.category);
      });
    }
    return;
  }

  const places = state.places;
  placesGrid.innerHTML = '';

  if (resultsCount) {
    if (places.length === 0) {
      resultsCount.textContent = `0 találat (${filters.destination})`;
    } else {
      const sourceText = state.placesSource === 'db' ? 'Adatbázis' : 'MI javaslat';
      resultsCount.textContent = `${places.length} program (${filters.destination} | ${sourceText})`;
    }
  }

  if (places.length === 0) {
    placesGrid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--color-text-muted);">
        Nem található kártya a megadott helyszínhez.
      </div>
    `;
    return;
  }

  const activeTrip = state.activeTrip;
  const availableDates = (activeTrip && Array.isArray(activeTrip.dates)) ? activeTrip.dates : [];

  places.forEach(place => {
    const cardEl = renderPlaceCard(place, availableDates);
    placesGrid.appendChild(cardEl);
  });
}

function syncViews() {
  const state = store.getState();
  const activeView = state.activeView;
  const plannerView = qs('#view-planner');
  const tripsView = qs('#view-trips');
  const calendarView = qs('#view-calendar');
  const colLeft = qs('#col-left');
  const colRight = qs('#col-right');

  if (plannerView) plannerView.style.display = activeView === 'planner' ? 'flex' : 'none';
  if (tripsView) tripsView.style.display = activeView === 'trips' ? 'flex' : 'none';
  if (calendarView) calendarView.style.display = activeView === 'calendar' ? 'flex' : 'none';

  if (activeView === 'trips' && tripsView) {
    renderTripsView(tripsView);
  } else if (activeView === 'calendar' && calendarView) {
    renderCalendarView(calendarView);
  } else {
    const dates = (state.activeTrip && state.activeTrip.dates) || [];
    updateAllPlaceCardDateDropdowns(dates);
  }

  if (colLeft) renderTripPanel(colLeft);
  if (colRight) renderNavMenu(colRight);
}

function renderAll() {
  const colLeft = qs('#col-left');
  const searchSec = qs('#search-section');
  const colRight = qs('#col-right');

  if (colLeft) renderTripPanel(colLeft);
  if (searchSec) renderSearchBar(searchSec);
  if (colRight) renderNavMenu(colRight);
}

function checkResetTokenInUrl() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (token) {
    openAuthModal('reset-confirm', { token });
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);
  }
}

async function initApp() {
  renderAll();

  store.subscribe((state, changeKey) => {
    const colLeft = qs('#col-left');
    const colRight = qs('#col-right');
    const searchSec = qs('#search-section');
    const tripsView = qs('#view-trips');
    const calendarView = qs('#view-calendar');

    if (changeKey === 'generating' || changeKey === 'places') {
      updatePlacesList();
      if (searchSec) renderSearchBar(searchSec);
    } else if (changeKey === 'categories') {
      if (searchSec) renderSearchBar(searchSec);
    } else if (changeKey === 'activeTrip') {
      if (colLeft) renderTripPanel(colLeft);
      if (colRight) renderNavMenu(colRight);
      const dates = (state.activeTrip && state.activeTrip.dates) || [];
      updateAllPlaceCardDateDropdowns(dates);
      if (state.activeView === 'calendar' && calendarView) {
        renderCalendarView(calendarView);
      }
      if (state.activeView === 'trips' && tripsView) {
        renderTripsView(tripsView);
      }
    } else if (changeKey === 'tripItems') {
      if (colLeft) renderTripPanel(colLeft);
      if (colRight) renderNavMenu(colRight);
      const dates = (state.activeTrip && state.activeTrip.dates) || [];
      updateAllPlaceCardDateDropdowns(dates);
      if (state.activeView === 'calendar' && calendarView) {
        renderCalendarView(calendarView);
      }
      if (state.activeView === 'trips' && tripsView) {
        renderTripsView(tripsView);
      }
    } else if (changeKey === 'trips') {
      if (colLeft) renderTripPanel(colLeft);
      if (colRight) renderNavMenu(colRight);
      if (state.activeView === 'trips' && tripsView) {
        renderTripsView(tripsView);
      }
    } else if (changeKey === 'activeView') {
      syncViews();
    } else if (changeKey === 'user') {
      if (colLeft) renderTripPanel(colLeft);
      if (colRight) renderNavMenu(colRight);
      if (searchSec) renderSearchBar(searchSec);
      const dates = (state.activeTrip && state.activeTrip.dates) || [];
      updateAllPlaceCardDateDropdowns(dates);
      if (state.activeView === 'trips' && tripsView) {
        renderTripsView(tripsView);
      }
      if (state.activeView === 'calendar' && calendarView) {
        renderCalendarView(calendarView);
      }
    } else if (changeKey === 'init') {
      renderAll();
      updatePlacesList();
      syncViews();
    }
  });

  await store.init();
  checkResetTokenInUrl();
}

document.addEventListener('DOMContentLoaded', initApp);
