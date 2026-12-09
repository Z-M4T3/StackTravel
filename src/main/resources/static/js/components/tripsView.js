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
                      <span>Megosztási kulcs: ${escapeHtml(trip.publicKey)}</span>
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
            <label class="form-label" for="trip-name">Utazás neve</label>
            <input class="form-input" id="trip-name" type="text" required maxlength="255" placeholder="pl. Nyári vakáció Rómában" value="${escapeHtml(tripToEdit && tripToEdit.name ? tripToEdit.name : '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="trip-start-date">Kezdő dátum</label>
            <input class="form-input" id="trip-start-date" type="date" required value="${tripToEdit ? tripToEdit.startDate : today}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="trip-end-date">Befejező dátum</label>
            <input class="form-input" id="trip-end-date" type="date" required value="${tripToEdit && tripToEdit.endDate ? tripToEdit.endDate : today}" />
            <div class="form-help">A kezdő és befejező dátum határozza meg az utazás és a naptár napjait. A megosztási kulcs automatikusan generálódik.</div>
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
    const name = form.querySelector('#trip-name').value.trim();
    const startDate = startInput.value;
    const endDate = endInput.value || startDate;

    if (!name) {
      showToast('Az utazás nevének megadása kötelező.');
      return;
    }

    if (endDate < startDate) {
      showToast('A befejező dátum nem lehet korábbi a kezdő dátumnál.');
      return;
    }

    submitBtn.disabled = true;
    try {
      if (isEditing) {
        await store.updateTrip(tripToEdit.id, { name, startDate, endDate });
        showToast('Utazás sikeresen frissítve.');
      } else {
        const created = await store.createTrip({ name, startDate, endDate });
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
  const currentUser = store.getState().user;

  modalOverlay.innerHTML = `
    <div class="modal-box modal-box-wide">
      <div class="modal-header">
        <h3 class="modal-title">Megosztás: ${escapeHtml(tripTitle)}</h3>
        <button class="modal-close-btn" id="share-modal-close" type="button">
          <img src="assets/icons/close.svg" alt="" width="16" height="16" />
        </button>
      </div>
      <div class="modal-body" style="max-height: 75vh; overflow-y: auto;">
        ${trip.publicKey ? `
          <div class="share-public-key-box">
            <span class="share-public-key-label">Megosztási kulcs:</span>
            <code class="share-public-key-value">${escapeHtml(trip.publicKey)}</code>
          </div>
        ` : ''}

        <form id="form-share-add" class="share-section-block">
          <div class="form-group">
            <label class="form-label" for="share-identifier">Felhasználónév vagy e-mail cím</label>
            <input class="form-input" id="share-identifier" type="text" required placeholder="pl. kovacs.anna vagy anna@pelda.hu" />
            <div class="form-help">Add meg annak a felhasználónak a felhasználónevét vagy e-mail címét, akivel meg szeretnéd osztani az utazást.</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="share-permission-level">Jogosultsági szint</label>
            <select class="form-input" id="share-permission-level">
              <option value="VIEWER">Megtekintő</option>
              <option value="EDITOR">Szerkesztő</option>
              <option value="OWNER">Tulajdonos</option>
            </select>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn-primary" type="submit" id="btn-share-add-user">Megosztás / Frissítés</button>
          </div>
        </form>

        <div id="share-status-box" class="schedule-preview-box" style="display: none; margin-top: 14px;"></div>

        <div class="share-members-section">
          <div class="share-members-heading">Résztvevők</div>
          <div id="share-members-list" class="share-members-list">
            <div class="share-members-empty">Betöltés...</div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" type="button" id="share-modal-done">Bezárás</button>
      </div>
    </div>
  `;

  const closeModal = () => modalOverlay.classList.remove('active');
  modalOverlay.querySelector('#share-modal-close').addEventListener('click', closeModal);
  modalOverlay.querySelector('#share-modal-done').addEventListener('click', closeModal);

  const identifierInput = modalOverlay.querySelector('#share-identifier');
  const permSelect = modalOverlay.querySelector('#share-permission-level');
  const statusBox = modalOverlay.querySelector('#share-status-box');
  const membersListEl = modalOverlay.querySelector('#share-members-list');

  function showStatus(msg) {
    statusBox.textContent = msg;
    statusBox.style.display = 'block';
  }

  async function refreshMembersList() {
    try {
      const members = await tripsService.getTripMembers(trip.id);
      if (members.length === 0) {
        membersListEl.innerHTML = '<div class="share-members-empty">Még nincs hozzárendelt résztvevő.</div>';
        return;
      }

      membersListEl.innerHTML = members.map(member => {
        const isSelf = currentUser && currentUser.id === member.userId;
        return `
          <div class="share-member-row" data-username="${escapeHtml(member.username)}">
            <div class="share-member-info">
              <div class="share-member-name">${escapeHtml(member.username)}${isSelf ? ' (Te)' : ''}</div>
              <div class="share-member-email">${escapeHtml(member.email)}</div>
            </div>
            <div class="share-member-controls">
              <select class="share-member-perm-select" data-member-username="${escapeHtml(member.username)}" ${isSelf ? 'disabled' : ''}>
                <option value="VIEWER" ${member.permissionLevel === 'VIEWER' ? 'selected' : ''}>Megtekintő</option>
                <option value="EDITOR" ${member.permissionLevel === 'EDITOR' ? 'selected' : ''}>Szerkesztő</option>
                <option value="OWNER" ${member.permissionLevel === 'OWNER' ? 'selected' : ''}>Tulajdonos</option>
              </select>
              ${!isSelf ? `
                <button type="button" class="btn-icon-remove" data-remove-member="${escapeHtml(member.username)}" title="Eltávolítás">
                  <img src="assets/icons/trash.svg" alt="" width="14" height="14" />
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      membersListEl.querySelectorAll('.share-member-perm-select').forEach(sel => {
        sel.addEventListener('change', async () => {
          const username = sel.dataset.memberUsername;
          const level = sel.value;
          sel.disabled = true;
          try {
            const updated = await tripsService.shareTripByIdentifier(trip.id, username, level);
            showStatus(`${updated.username} jogosultsága frissítve: ${formatPermissionHungarian(updated.permissionLevel)}.`);
            showToast('Jogosultság frissítve.');
          } catch (err) {
            showToast(err.message || 'Nem sikerült módosítani a jogosultságot.');
          } finally {
            await refreshMembersList();
          }
        });
      });

      membersListEl.querySelectorAll('[data-remove-member]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const username = btn.dataset.removeMember;
          btn.disabled = true;
          try {
            await tripsService.removeTripMemberByIdentifier(trip.id, username);
            showStatus(`${username} eltávolítva az utazásból.`);
            showToast('Résztvevő eltávolítva.');
            await refreshMembersList();
          } catch (err) {
            showToast(err.message || 'Nem sikerült eltávolítani a résztvevőt.');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      membersListEl.innerHTML = `<div class="share-members-empty">${escapeHtml(err.message || 'Nem sikerült betölteni a résztvevőket.')}</div>`;
    }
  }

  modalOverlay.querySelector('#form-share-add').addEventListener('submit', async e => {
    e.preventDefault();
    const identifier = identifierInput.value.trim();
    const level = permSelect.value;
    if (!identifier) return;

    const addBtn = modalOverlay.querySelector('#btn-share-add-user');
    addBtn.disabled = true;
    try {
      const member = await tripsService.shareTripByIdentifier(trip.id, identifier, level);
      identifierInput.value = '';
      showStatus(`${member.username} (${member.email}) jogosultsága mentve: ${formatPermissionHungarian(member.permissionLevel)}.`);
      showToast('Megosztás sikeresen mentve.');
      await refreshMembersList();
    } catch (err) {
      showStatus(err.message || 'Nem sikerült megosztani az utazást.');
    } finally {
      addBtn.disabled = false;
    }
  });

  modalOverlay.classList.add('active');
  refreshMembersList();
}
