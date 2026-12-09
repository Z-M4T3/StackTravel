import { store } from '../state/store.js';
import { setupDragAndDrop } from '../utils/dragAndDrop.js';
import {
  escapeHtml,
  extractTimeHHMM,
  formatDateHungarian,
  formatDurationHungarian,
  formatPermissionHungarian,
  showToast,
  timeToMinutes
} from '../utils/domHelpers.js';
import { openTripModal } from './tripsView.js';
import { openAuthModal } from './navMenu.js';
import { openEventScheduleModal } from './calendarView.js';

export function renderTripPanel(container) {
  const state = store.getState();
  const user = state.user;
  const trip = state.activeTrip;
  const trips = state.trips;
  const items = state.tripItems;

  if (!user) {
    container.innerHTML = `
      <div class="logo-container">
        <img src="assets/images/logo.svg" alt="StackTravel logó" width="250" height="32" />
      </div>
      <div class="trip-empty-panel">
        <div class="trip-empty-title">Jelentkezz be a tervezéshez</div>
        <p class="trip-empty-text">Az utazásaid, napjaid és kártyáid az adatbázisban mentődnek el. A saját tervek kezeléséhez lépj be a fiókodba.</p>
        <button id="btn-panel-login" class="btn-primary" type="button" style="width: 100%; justify-content: center; margin-bottom: 8px;">
          <span>Belépés</span>
        </button>
        <button id="btn-panel-register" class="btn-secondary" type="button" style="width: 100%; justify-content: center;">
          <span>Regisztráció</span>
        </button>
      </div>
    `;

    const loginBtn = container.querySelector('#btn-panel-login');
    if (loginBtn) loginBtn.addEventListener('click', () => openAuthModal('login'));
    const regBtn = container.querySelector('#btn-panel-register');
    if (regBtn) regBtn.addEventListener('click', () => openAuthModal('register'));
    return;
  }

  if (!trip) {
    container.innerHTML = `
      <div class="logo-container">
        <img src="assets/images/logo.svg" alt="StackTravel logó" width="250" height="32" />
      </div>
      <div class="trip-empty-panel">
        <div class="trip-empty-title">Nincs aktív utazás</div>
        <p class="trip-empty-text">A tervezés megkezdéséhez hozz létre egy utazást!</p>
        <button id="btn-create-first-trip" class="btn-primary" type="button" style="width: 100%; justify-content: center;">
          <img src="assets/icons/plus.svg" alt="" width="16" height="16" style="filter: brightness(0) invert(1);" />
          <span>Új utazás létrehozása</span>
        </button>
      </div>
    `;

    const createBtn = container.querySelector('#btn-create-first-trip');
    if (createBtn) {
      createBtn.addEventListener('click', () => openTripModal());
    }
    return;
  }

  const canEdit = store.canEditTrip(trip);
  const tripTitle = store.getTripDisplayTitle(trip);

  const tripOptionsHtml = trips.map(t => `
    <option value="${t.id}" ${t.id === trip.id ? 'selected' : ''}>
      ${escapeHtml(store.getTripDisplayTitle(t))} (${t.startDate || ''})
    </option>
  `).join('');

  const tripDates = Array.isArray(trip.dates) && trip.dates.length > 0 ? trip.dates : [trip.startDate];

  container.innerHTML = `
    <div class="logo-container">
      <img src="assets/images/logo.svg" alt="StackTravel logó" width="250" height="32" />
    </div>

    <div class="trip-header">
      <div class="trip-switcher-wrapper">
        <label for="trip-switcher-select" class="trip-switcher-label">Kiválasztott utazás:</label>
        <div style="display: flex; gap: 6px; align-items: center;">
          <select id="trip-switcher-select" class="trip-picker-dropdown">
            ${tripOptionsHtml}
          </select>
          <button id="btn-new-trip-shortcut" class="btn-icon-shortcut" type="button" title="Új utazás létrehozása">
            <img src="assets/icons/plus.svg" alt="" width="14" height="14" />
          </button>
        </div>
      </div>

      <div class="trip-selector-row">
        <div>
          <h2 class="trip-title">${escapeHtml(tripTitle)}</h2>
          <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
            <span class="trip-badge">${trip.startDate} - ${trip.endDate}</span>
            <span class="permission-badge permission-${String(trip.permissionLevel || 'OWNER').toLowerCase()}">${formatPermissionHungarian(trip.permissionLevel)}</span>
          </div>
        </div>
      </div>

      <div class="trip-actions">
        ${canEdit ? `
          <button id="btn-add-date" class="btn-sm" type="button">
            <img src="assets/icons/plus.svg" alt="" width="14" height="14" />
            <span>Új nap</span>
          </button>
        ` : ''}
        <button id="btn-open-calendar-shortcut" class="btn-sm" type="button">
          <img src="assets/icons/calendar.svg" alt="" width="14" height="14" />
          <span>Naptár</span>
        </button>
      </div>
    </div>

    <div class="itinerary-scroll" id="itinerary-scroll-container">
      ${tripDates.map((dateStr, idx) => {
        const dayNum = idx + 1;
        const dateItems = items
          .filter(it => it.cardDay === dayNum)
          .sort((a, b) => {
            const ta = extractTimeHHMM(a.startTime);
            const tb = extractTimeHHMM(b.startTime);
            if (ta && tb) return timeToMinutes(ta) - timeToMinutes(tb);
            if (ta) return -1;
            if (tb) return 1;
            return a.cardId - b.cardId;
          });

        const isLastDate = idx === tripDates.length - 1 && tripDates.length > 1;

        return `
          <div class="date-group" data-card-day="${dayNum}" data-date="${dateStr}">
            <div class="date-group-header">
              <span class="date-group-title">
                <img src="assets/icons/calendar.svg" alt="" width="14" height="14" />
                ${formatDateHungarian(dateStr, idx)}
              </span>
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="date-group-count">${dateItems.length} program</span>
                ${canEdit && isLastDate ? `
                  <button class="btn-icon-remove" data-action="delete-last-day" title="Utolsó nap törlése">
                    <img src="assets/icons/trash.svg" alt="" width="12" height="12" />
                  </button>
                ` : ''}
              </div>
            </div>
            <div class="date-card-list" data-card-day="${dayNum}" data-date="${dateStr}">
              ${dateItems.length === 0 ? `
                <div class="empty-date-msg">${canEdit ? 'Húzz ide kártyákat vagy adj hozzá programot!' : 'Nincs program erre a napra.'}</div>
              ` : dateItems.map(item => {
                const startHHMM = extractTimeHHMM(item.startTime);
                const durLabel = item.duration ? formatDurationHungarian(item.duration) : '';
                return `
                  <div class="itinerary-card" data-card-id="${item.cardId}" ${canEdit ? 'draggable="true"' : ''}>
                    ${canEdit ? `
                      <span class="drag-handle" title="Húzás másik napra">
                        <img src="assets/icons/drag-handle.svg" alt="" width="14" height="14" />
                      </span>
                    ` : ''}
                    <img src="${escapeHtml((item.card && item.card.picture) ? item.card.picture : 'assets/icons/map-pin.svg')}" class="itinerary-thumb" alt="${escapeHtml(item.card ? item.card.name : '')}" />
                    <div class="itinerary-info">
                      <div class="itinerary-title">${escapeHtml(item.card ? item.card.name : `Program #${item.cardId}`)}</div>
                      <div class="itinerary-meta">
                        ${startHHMM ? `<span class="time-tag-sm" data-action="edit-schedule" data-card-id="${item.cardId}" title="Időzítés módosítása">${startHHMM}</span>` : ''}
                        ${durLabel ? `<span class="duration-tag-sm" data-action="edit-schedule" data-card-id="${item.cardId}" title="Időtartam módosítása">${durLabel}</span>` : ''}
                        ${(item.card && item.card.category) ? `<span class="category-tag-sm">${escapeHtml(item.card.category)}</span>` : ''}
                        ${(item.card && item.card.webpage) ? `
                          <a href="${escapeHtml(item.card.webpage)}" target="_blank" rel="noopener noreferrer" class="itinerary-link" title="Weboldal megnyitása" onclick="event.stopPropagation()">
                            weboldal
                          </a>
                        ` : ''}
                      </div>
                    </div>
                    ${canEdit ? `
                      <button class="btn-icon-remove" data-action="remove" data-card-id="${item.cardId}" title="Eltávolítás">
                        <img src="assets/icons/trash.svg" alt="" width="14" height="14" />
                      </button>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  const switcher = container.querySelector('#trip-switcher-select');
  if (switcher) {
    switcher.addEventListener('change', async e => {
      const selectedId = Number(e.target.value);
      try {
        await store.setActiveTrip(selectedId);
        showToast('Utazás sikeresen kiválasztva.');
      } catch (err) {
        showToast(err.message || 'Nem sikerült betölteni az utazást.');
      }
    });
  }

  const shortcutBtn = container.querySelector('#btn-new-trip-shortcut');
  if (shortcutBtn) {
    shortcutBtn.addEventListener('click', () => openTripModal());
  }

  const calShortcutBtn = container.querySelector('#btn-open-calendar-shortcut');
  if (calShortcutBtn) {
    calShortcutBtn.addEventListener('click', () => store.setActiveView('calendar'));
  }

  const addDateBtn = container.querySelector('#btn-add-date');
  if (addDateBtn) {
    addDateBtn.addEventListener('click', async () => {
      addDateBtn.disabled = true;
      try {
        const added = await store.addTripDay();
        if (added) {
          showToast(`Új nap hozzáadva a tervhez: ${added}`);
        }
      } catch (err) {
        showToast(err.message || 'Nem sikerült új napot hozzáadni.');
      } finally {
        addDateBtn.disabled = false;
      }
    });
  }

  container.querySelectorAll('[data-action="delete-last-day"]').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      btn.disabled = true;
      try {
        const removed = await store.deleteLastTripDay();
        if (removed) {
          showToast(`Nap sikeresen törölve a tervből: ${removed}`);
        }
      } catch (err) {
        showToast(err.message || 'Nem sikerült törölni a napot.');
        btn.disabled = false;
      }
    });
  });

  container.querySelectorAll('[data-action="remove"]').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const cardId = Number(btn.dataset.cardId);
      try {
        await store.removeTripCard(cardId);
        showToast('Program eltávolítva a tervből.');
      } catch (err) {
        showToast(err.message || 'Nem sikerült eltávolítani a programot.');
      }
    });
  });

  if (canEdit) {
    container.querySelectorAll('[data-action="edit-schedule"]').forEach(tag => {
      tag.addEventListener('click', e => {
        e.stopPropagation();
        const cardId = Number(tag.dataset.cardId);
        const item = store.getState().tripItems.find(it => it.cardId === cardId);
        if (item) {
          openEventScheduleModal(item);
        }
      });
    });

    setupDragAndDrop('#itinerary-scroll-container', async (cardId, targetDay) => {
      try {
        await store.updateTripCard(cardId, { cardDay: targetDay });
        showToast(`Program áthelyezve a(z) ${targetDay}. napra.`);
      } catch (err) {
        showToast(err.message || 'Nem sikerült áthelyezni a programot.');
        renderTripPanel(container);
      }
    });
  }
}
