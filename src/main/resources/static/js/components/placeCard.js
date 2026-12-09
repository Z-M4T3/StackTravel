import { store } from '../state/store.js';
import { escapeHtml, formatDateHungarian, showToast } from '../utils/domHelpers.js';

export function updateAllPlaceCardDateDropdowns(availableDates = []) {
  const state = store.getState();
  const canAdd = !!state.user && !!state.activeTrip && store.canEditTrip(state.activeTrip) && availableDates.length > 0;
  const addedCardIds = new Set(state.tripItems.map(it => it.cardId));

  const selects = document.querySelectorAll('.date-select-dropdown');
  selects.forEach(select => {
    const prevVal = select.value;
    const parentCard = select.closest('.place-card');
    const addBtn = parentCard ? parentCard.querySelector('.btn-add-trip') : null;
    const dbCardId = parentCard && parentCard.dataset.dbCardId ? Number(parentCard.dataset.dbCardId) : null;
    const alreadyAdded = dbCardId !== null && addedCardIds.has(dbCardId);

    if (!canAdd) {
      select.innerHTML = `<option value="">${!state.user ? 'Jelentkezz be' : 'Nincs szerkeszthető utazás'}</option>`;
      select.disabled = true;
      if (addBtn) addBtn.disabled = true;
      return;
    }

    const optionsHtml = availableDates.map((d, i) => `
      <option value="${i + 1}">${formatDateHungarian(d, i)}</option>
    `).join('');
    select.innerHTML = optionsHtml;

    if (prevVal && Number(prevVal) >= 1 && Number(prevVal) <= availableDates.length) {
      select.value = prevVal;
    } else {
      select.value = '1';
    }

    select.disabled = alreadyAdded;
    if (addBtn) {
      addBtn.disabled = alreadyAdded;
      addBtn.classList.toggle('added', alreadyAdded);
      addBtn.innerHTML = alreadyAdded
        ? '<img src="assets/icons/check.svg" alt="" width="14" height="14" />'
        : '<img src="assets/icons/plus.svg" alt="" width="14" height="14" />';
      addBtn.title = alreadyAdded ? 'Már hozzáadva az utazáshoz' : 'Hozzáadás az utazáshoz';
    }
  });
}

export function renderPlaceCard(place, availableDates = []) {
  const state = store.getState();
  const cardElement = document.createElement('div');
  cardElement.className = 'place-card';
  cardElement.dataset.cardKey = place.tempId || String(place.id || '');
  if (typeof place.id === 'number' && place.id > 0) {
    cardElement.dataset.dbCardId = String(place.id);
  }

  const canAdd = !!state.user && !!state.activeTrip && store.canEditTrip(state.activeTrip) && availableDates.length > 0;
  const alreadyAdded = typeof place.id === 'number' && state.tripItems.some(it => it.cardId === place.id);

  const dateOptionsHtml = canAdd
    ? availableDates.map((d, i) => `<option value="${i + 1}">${formatDateHungarian(d, i)}</option>`).join('')
    : `<option value="">${!state.user ? 'Jelentkezz be' : 'Nincs szerkeszthető utazás'}</option>`;

  const webpageHtml = place.webpage ? `
    <div class="place-card-link-row">
      <a href="${escapeHtml(place.webpage)}" target="_blank" rel="noopener noreferrer" class="place-link-btn" title="Hivatalos weboldal megnyitása">
        <span>Weboldal</span>
        <img src="assets/icons/chevron-down.svg" alt="" width="12" height="12" style="transform: rotate(-90deg);" />
      </a>
    </div>
  ` : '';

  const durationHtml = place.duration ? `
    <div class="place-card-duration">
      <img src="assets/icons/calendar.svg" alt="" width="13" height="13" />
      <span>Javasolt időtartam: <strong>${escapeHtml(place.duration)}</strong></span>
    </div>
  ` : '';

  const sourceLabel = place.source === 'db' ? 'Adatbázis' : 'MI javaslat';

  cardElement.innerHTML = `
    <div class="place-card-image-wrap">
      <img src="${escapeHtml(place.picture)}" alt="${escapeHtml(place.name)}" class="place-card-image" loading="lazy" />
      ${place.category ? `<span class="place-badge-category">${escapeHtml(place.category)}</span>` : ''}
      <span class="place-badge-city">${escapeHtml(place.destination)}</span>
      <span class="place-badge-source ${place.source === 'db' ? 'source-db' : 'source-ai'}">${sourceLabel}</span>
    </div>
    <div class="place-card-body">
      <h3 class="place-card-title">${escapeHtml(place.name)}</h3>
      <div class="place-card-location">
        <img src="assets/icons/map-pin.svg" alt="" width="14" height="14" />
        <span>${escapeHtml(place.location)}</span>
      </div>
      ${durationHtml}
      <p class="place-card-desc">${escapeHtml(place.description)}</p>
      ${webpageHtml}
      <div class="place-card-actions">
        <select class="date-select-dropdown" aria-label="Nap kiválasztása" ${canAdd && !alreadyAdded ? '' : 'disabled'}>
          ${dateOptionsHtml}
        </select>
        <button class="btn-add-trip ${alreadyAdded ? 'added' : ''}" type="button" ${canAdd && !alreadyAdded ? '' : 'disabled'} title="${alreadyAdded ? 'Már hozzáadva az utazáshoz' : 'Hozzáadás az utazáshoz'}">
          <img src="assets/icons/${alreadyAdded ? 'check.svg' : 'plus.svg'}" alt="" width="14" height="14" />
        </button>
      </div>
    </div>
  `;

  const addBtn = cardElement.querySelector('.btn-add-trip');
  const dateSelect = cardElement.querySelector('.date-select-dropdown');

  addBtn.addEventListener('click', async () => {
    const selectedDay = Number(dateSelect.value);
    if (!selectedDay) {
      showToast('Kérjük, válassz ki egy érvényes napot a hozzáadáshoz!');
      return;
    }

    addBtn.disabled = true;
    try {
      const added = await store.addCardToTrip(place, selectedDay);
      if (added && added.cardId && !place.id) {
        place.id = added.cardId;
        place.source = 'db';
        cardElement.dataset.dbCardId = String(added.cardId);
      }
      addBtn.classList.add('added');
      addBtn.innerHTML = '<img src="assets/icons/check.svg" alt="" width="14" height="14" />';
      dateSelect.disabled = true;
      showToast(`"${place.name}" hozzáadva a(z) ${selectedDay}. naphoz!`);
    } catch (err) {
      addBtn.disabled = false;
      showToast(err.message || 'Nem sikerült hozzáadni a programot.');
    }
  });

  return cardElement;
}
