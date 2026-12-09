import { store } from '../state/store.js';
import { tripsService } from '../api/tripsService.js';
import {
  escapeHtml,
  formatPermissionHungarian,
  getTodayDateStr,
  showToast
} from '../utils/domHelpers.js';
import { openAuthModal } from './navMenu.js';

export function renderTripsView(container) {
  const state = store.getState();
  const user = state.user;
  const trips = state.trips;
  const activeTrip = state.activeTrip;
  const cardCounts = state.tripCardCounts;

  if (!user) {
    container.innerHTML = `
      <div class="trips-view-container">
        <div class="trips-view-header">
          <div>
            <h2 class="trips-view-title">Saját Utazások</h2>
            <p class="trips-view-subtitle">Az utazások kezeléséhez bejelentkezés szükséges.</p>
          </div>
        </div>
        <div class="trips-empty-card">
          <img src="assets/icons/user.svg" alt="" width="48" height="48" style="opacity: 0.4; margin-bottom: 16px;" />
          <h3 style="font-size: 18px; font-weight: 700; color: var(--color-primary); margin-bottom: 8px;">Jelentkezz be a fiókodba</h3>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-bottom: 20px;">Minden utazás közvetlenül az adatbázisban tárolódik.</p>
          <div style="display: flex; gap: 10px;">
            <button id="trips-btn-login" class="btn-primary" type="button">Belépés</button>
            <button id="trips-btn-register" class="btn-secondary" type="button">Regisztráció</button>
          </div>
        </div>
      </div>
    `;

    const loginBtn = container.querySelector('#trips-btn-login');
    if (loginBtn) loginBtn.addEventListener('click', () => openAuthModal('login'));
    const regBtn = container.querySelector('#trips-btn-register');
    if (regBtn) regBtn.addEventListener('click', () => openAuthModal('register'));
    return;
  }

  container.innerHTML = `
    <div class="trips-view-container">
      <div class="trips-view-header">
        <div>
          <h2 class="trips-view-title">Saját Utazások</h2>
          <p class="trips-view-subtitle">Felhasználó azonosító: #${user.id} | ${trips.length} utazás az adatbázisban</p>
        </div>
        <button id="btn-create-trip" class="btn-primary" type="button">
          <img src="assets/icons/plus.svg" alt="" width="16" height="16" style="filter: brightness(0) invert(1);" />
          <span>Új utazás létrehozása</span>
        </button>
      </div>

      ${state.isLoadingTrips ? `
        <div class="trips-empty-card">
          <div style="font-size: 15px; font-weight: 700; color: var(--color-primary);">Utazások betöltése az adatbázisból...</div>
        </div>
      ` : trips.length === 0 ? `
        <div class="trips-empty-card">
          <img src="assets/icons/calendar.svg" alt="" width="48" height="48" style="opacity: 0.4; margin-bottom: 16px;" />
          <h3 style="font-size: 18px; font-weight: 700; color: var(--color-primary); margin-bottom: 8px;">Még nincs létrehozott utazásod</h3>
          <button id="btn-create-trip-empty" class="btn-primary" type="button">
            <img src="assets/icons/plus.svg" alt="" width="16" height="16" style="filter: brightness(0) invert(1);" />
            <span>Első utazás létrehozása</span>
          </button>
        </div>
      ` : `
        <div class="trips-cards-grid">
          ${trips.map(trip => {
            const isActive = activeTrip && activeTrip.id === trip.id;
            const dayCount = Array.isArray(trip.dates) ? trip.dates.length : 1;
            const itemCount = cardCounts[trip.id] !== undefined ? cardCounts[trip.id] : 0;
            const tripTitle = store.getTripDisplayTitle(trip);
            const permUpper = String(trip.permissionLevel || 'OWNER').toUpperCase();
            const isOwner = permUpper === 'OWNER';
            const canEdit = permUpper !== 'VIEWER';

            return `
              <div class="trip-manage-card ${isActive ? 'active-trip-card' : ''}" data-trip-id="${trip.id}">
                <div class="trip-manage-card-header">
                  <div>
                    <h3 class="trip-manage-card-title">${escapeHtml(tripTitle)}</h3>
                    <span class="trip-manage-destination">Azonosító: #${trip.id}</span>
                  </div>
                  <span class="permission-badge permission-${permUpper.toLowerCase()}">${formatPermissionHungarian(permUpper)}</span>
                </div>

                <div class="trip-manage-card-body">
                  <div class="trip-meta-row">
                    <img src="assets/icons/calendar.svg" alt="" width="14" height="14" />
                    <span>${trip.startDate}${trip.endDate && trip.endDate !== trip.startDate ? ` - ${trip.endDate}` : ''} (${dayCount} nap)</span>
                  </div>
                  <div class="trip-meta-row">
                    <img src="assets/icons/map-pin.svg" alt="" width="14" height="14" />
                    <span>${itemCount} hozzáadott program</span>
                  </div>
                  ${trip.publicKey ? `
                    <div class="trip-meta-row">
                      <img src="assets/icons/check.svg" alt="" width="14" height="14" />
                      <span>Kulcs: ${escapeHtml(trip.publicKey)}</span>
                    </div>
                  ` : ''}
                </div>

                <div class="trip-manage-card-actions trip-manage-card-actions-wrap" id="actions-trip-${trip.id}">
                  <button class="btn-primary btn-open-trip" data-action="open" data-trip-id="${trip.id}" type="button">
                    <span>Tervező</span>
                  </button>
                  <button class="btn-secondary" data-action="open-calendar" data-trip-id="${trip.id}" type="button">
                    <span>Naptár</span>
                  </button>
                  ${canEdit ? `
                    <button class="btn-secondary btn-edit-trip" data-action="edit" data-trip-id="${trip.id}" type="button">
                      <span>Szerkesztés</span>
                    </button>
                  ` : ''}
                  ${isOwner ? `
                    <button class="btn-secondary" data-action="share" data-trip-id="${trip.id}" type="button">
                      <span>Megosztás</span>
                    </button>
                  ` : ''}
                  <button class="btn-secondary btn-delete-trip" data-action="delete-step-1" data-trip-id="${trip.id}" type="button" style="color: var(--color-danger);">
                    <span>${isOwner ? 'Törlés' : 'Kilépés'}</span>
                  </button>
                </div>

                <div class="trip-delete-confirm-box" id="confirm-trip-${trip.id}" style="display: none;">
                  <div class="delete-confirm-text">
                    ${isOwner ? 'Biztosan törölni szeretnéd ezt az utazást?' : 'Biztosan kilépsz ebből a megosztott utazásból?'}
                  </div>
                  <div class="delete-confirm-actions">
                    <button class="btn-secondary btn-cancel-delete" data-trip-id="${trip.id}" type="button">Mégse</button>
                    <button class="btn-primary btn-confirm-delete" data-trip-id="${trip.id}" type="button" style="background-color: var(--color-danger);">
                      ${isOwner ? 'Végleges törlés' : 'Kilépés'}
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  const createBtn = container.querySelector('#btn-create-trip');
  if (createBtn) createBtn.addEventListener('click', () => openTripModal());

  const createEmptyBtn = container.querySelector('#btn-create-trip-empty');
  if (createEmptyBtn) createEmptyBtn.addEventListener('click', () => openTripModal());

  container.querySelectorAll('[data-action="open"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tripId = Number(btn.dataset.tripId);
      try {
        await store.setActiveTrip(tripId, 'planner');
        showToast('Utazás megnyitva a tervezőben.');
      } catch (err) {
        showToast(err.message || 'Nem sikerült megnyitni az utazást.');
      }
    });
  });

  container.querySelectorAll('[data-action="open-calendar"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tripId = Number(btn.dataset.tripId);
      try {
        await store.setActiveTrip(tripId, 'calendar');
        showToast('Utazás megnyitva a naptárban.');
      } catch (err) {
        showToast(err.message || 'Nem sikerült megnyitni a naptárat.');
      }
    });
  });

  container.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tripId = Number(btn.dataset.tripId);
      const tripToEdit = trips.find(t => t.id === tripId);
      if (tripToEdit) openTripModal(tripToEdit);
    });
  });

  container.querySelectorAll('[data-action="share"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tripId = Number(btn.dataset.tripId);
      const tripToShare = trips.find(t => t.id === tripId);
      if (tripToShare) openTripShareModal(tripToShare);
    });
  });

  container.querySelectorAll('[data-action="delete-step-1"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tripId = btn.dataset.tripId;
      const actionsEl = container.querySelector(`#actions-trip-${tripId}`);
      const confirmEl = container.querySelector(`#confirm-trip-${tripId}`);
      if (actionsEl && confirmEl) {
        actionsEl.style.display = 'none';
        confirmEl.style.display = 'block';
      }
    });
  });

  container.querySelectorAll('.btn-cancel-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const tripId = btn.dataset.tripId;
      const actionsEl = container.querySelector(`#actions-trip-${tripId}`);
      const confirmEl = container.querySelector(`#confirm-trip-${tripId}`);
      if (actionsEl && confirmEl) {
        confirmEl.style.display = 'none';
        actionsEl.style.display = 'flex';
      }
    });
  });

  container.querySelectorAll('.btn-confirm-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tripId = Number(btn.dataset.tripId);
      const tripObj = trips.find(t => t.id === tripId);
      btn.disabled = true;
      try {
        await store.deleteTrip(tripId);
        showToast(`"${store.getTripDisplayTitle(tripObj)}" eltávolítva.`);
      } catch (err) {
        showToast(err.message || 'Nem sikerült törölni az utazást.');
        btn.disabled = false;
      }
    });
  });
}

export function openTripModal(tripToEdit = null) {
  if (!store.getState().user) {
    openAuthModal('login');
    showToast('Utazás létrehozásához előbb jelentkezz be.');
    return;
  }

  let modalOverlay = document.querySelector('#trip-modal-overlay');
  if (!modalOverlay) {
    modalOverlay = document.createElement('div');
    modalOverlay.id = 'trip-modal-overlay';
    modalOverlay.className = 'modal-overlay';
    document.body.appendChild(modalOverlay);
  }

  const isEditing = !!tripToEdit;
  const today = getTodayDateStr();

  modalOverlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3 class="modal-title">${isEditing ? 'Utazás szerkesztése' : 'Új utazás létrehozása'}</h3>
        <button class="modal-close-btn" id="trip-modal-close" type="button">
          <img src="assets/icons/close.svg" alt="" width="16" height="16" />
        </button>
      </div>
      <form id="form-trip-modal">
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label" for="trip-public-key">Utazás neve / egyedi kulcs (opcionális)</label>
            <input class="form-input" id="trip-public-key" type="text" maxlength="255" placeholder="pl. roma-2026" value="${escapeHtml(tripToEdit && tripToEdit.publicKey ? tripToEdit.publicKey : '')}" />
            <div class="form-help">Egyedi azonosító kulcs az adatbázisban. Üresen is hagyható.</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="trip-start-date">Kezdő dátum</label>
            <input class="form-input" id="trip-start-date" type="date" required value="${tripToEdit ? tripToEdit.startDate : today}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="trip-end-date">Befejező dátum</label>
            <input class="form-input" id="trip-end-date" type="date" required value="${tripToEdit && tripToEdit.endDate ? tripToEdit.endDate : today}" />
            <div class="form-help">A kezdő és befejező dátum határozza meg az utazás és a naptár napjait.</div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" type="button" id="trip-modal-cancel">Mégse</button>
          <button class="btn-primary" type="submit" id="trip-modal-submit">${isEditing ? 'Módosítások mentése' : 'Utazás létrehozása'}</button>
        </div>
      </form>
    </div>
  `;

  const closeModal = () => modalOverlay.classList.remove('active');
  modalOverlay.querySelector('#trip-modal-close').addEventListener('click', closeModal);
  modalOverlay.querySelector('#trip-modal-cancel').addEventListener('click', closeModal);

  const startInput = modalOverlay.querySelector('#trip-start-date');
  const endInput = modalOverlay.querySelector('#trip-end-date');
  startInput.addEventListener('change', () => {
    if (endInput.value && endInput.value < startInput.value) {
      endInput.value = startInput.value;
    }
    endInput.min = startInput.value;
  });

  const form = modalOverlay.querySelector('#form-trip-modal');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const submitBtn = modalOverlay.querySelector('#trip-modal-submit');
    const publicKey = form.querySelector('#trip-public-key').value.trim();
    const startDate = startInput.value;
    const endDate = endInput.value || startDate;

    if (endDate < startDate) {
      showToast('A befejező dátum nem lehet korábbi a kezdő dátumnál.');
      return;
    }

    submitBtn.disabled = true;
    try {
      if (isEditing) {
        await store.updateTrip(tripToEdit.id, { publicKey, startDate, endDate });
        showToast('Utazás sikeresen frissítve.');
      } else {
        const created = await store.createTrip({ publicKey, startDate, endDate });
        showToast(`"${store.getTripDisplayTitle(created)}" sikeresen létrehozva!`);
      }
      closeModal();
    } catch (err) {
      showToast(err.message || 'Nem sikerült menteni az utazást.');
      submitBtn.disabled = false;
    }
  });

  modalOverlay.classList.add('active');
}

export function openTripShareModal(trip) {
  let modalOverlay = document.querySelector('#trip-share-modal-overlay');
  if (!modalOverlay) {
    modalOverlay = document.createElement('div');
    modalOverlay.id = 'trip-share-modal-overlay';
    modalOverlay.className = 'modal-overlay';
    document.body.appendChild(modalOverlay);
  }

  const tripTitle = store.getTripDisplayTitle(trip);

  modalOverlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3 class="modal-title">Megosztás: ${escapeHtml(tripTitle)}</h3>
        <button class="modal-close-btn" id="share-modal-close" type="button">
          <img src="assets/icons/close.svg" alt="" width="16" height="16" />
        </button>
      </div>
      <div class="modal-body">
        <form id="form-share-add" class="share-section-block">
          <div class="form-group">
            <label class="form-label" for="share-user-id">Felhasználó azonosító (User ID)</label>
            <input class="form-input" id="share-user-id" type="number" min="1" required placeholder="pl. 2" />
            <div class="form-help">Add meg annak a felhasználónak az ID-ját, akit hozzá szeretnél adni vagy akinek a jogosultságát módosítanád.</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="share-permission-level">Jogosultsági szint</label>
            <select class="form-input" id="share-permission-level">
              <option value="VIEWER">Megtekintő (VIEWER)</option>
              <option value="EDITOR">Szerkesztő (EDITOR)</option>
              <option value="OWNER">Tulajdonos (OWNER)</option>
            </select>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn-primary" type="submit" id="btn-share-add-user">Hozzáadás / Frissítés</button>
            <button class="btn-secondary" type="button" id="btn-share-check-user">Jogosultság lekérdezése</button>
            <button class="btn-secondary btn-sm-danger" type="button" id="btn-share-remove-user">Eltávolítás</button>
          </div>
        </form>
        <div id="share-status-box" class="schedule-preview-box" style="display: none; margin-top: 14px;"></div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" type="button" id="share-modal-done">Bezárás</button>
      </div>
    </div>
  `;

  const closeModal = () => modalOverlay.classList.remove('active');
  modalOverlay.querySelector('#share-modal-close').addEventListener('click', closeModal);
  modalOverlay.querySelector('#share-modal-done').addEventListener('click', closeModal);

  const userIdInput = modalOverlay.querySelector('#share-user-id');
  const permSelect = modalOverlay.querySelector('#share-permission-level');
  const statusBox = modalOverlay.querySelector('#share-status-box');

  function showStatus(msg) {
    statusBox.textContent = msg;
    statusBox.style.display = 'block';
  }

  modalOverlay.querySelector('#form-share-add').addEventListener('submit', async e => {
    e.preventDefault();
    const targetUserId = Number(userIdInput.value);
    const level = permSelect.value;
    if (!targetUserId) return;

    try {
      let exists = false;
      try {
        await tripsService.getUserTrip(targetUserId, trip.id);
        exists = true;
      } catch {
        exists = false;
      }

      if (!exists) {
        await tripsService.addUserToTrip(targetUserId, trip.id);
      }
      const updated = await tripsService.changeUserPermission(targetUserId, trip.id, level);
      showStatus(`Felhasználó #${targetUserId} jogosultsága mentve: ${formatPermissionHungarian(updated.permissionLevel)} (${updated.permissionLevel}).`);
      showToast('Megosztási jogosultság frissítve.');
    } catch (err) {
      showStatus(err.message || 'Nem sikerült módosítani a jogosultságot.');
    }
  });

  modalOverlay.querySelector('#btn-share-check-user').addEventListener('click', async () => {
    const targetUserId = Number(userIdInput.value);
    if (!targetUserId) {
      showToast('Adj meg egy felhasználó azonosítót.');
      return;
    }
    try {
      const info = await tripsService.getUserTrip(targetUserId, trip.id);
      permSelect.value = info.permissionLevel;
      showStatus(`Felhasználó #${targetUserId} jelenlegi jogosultsága: ${formatPermissionHungarian(info.permissionLevel)} (${info.permissionLevel}).`);
    } catch (err) {
      showStatus(err.message || 'A felhasználó nincs hozzárendelve ehhez az utazáshoz.');
    }
  });

  modalOverlay.querySelector('#btn-share-remove-user').addEventListener('click', async () => {
    const targetUserId = Number(userIdInput.value);
    if (!targetUserId) {
      showToast('Adj meg egy felhasználó azonosítót.');
      return;
    }
    try {
      await tripsService.removeUserFromTrip(targetUserId, trip.id);
      showStatus(`Felhasználó #${targetUserId} eltávolítva az utazásból.`);
      showToast('Felhasználó eltávolítva az utazásból.');
    } catch (err) {
      showStatus(err.message || 'Nem sikerült eltávolítani a felhasználót.');
    }
  });

  modalOverlay.classList.add('active');
}
