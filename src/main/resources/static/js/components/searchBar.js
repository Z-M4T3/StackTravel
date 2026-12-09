import { store } from '../state/store.js';
import { escapeHtml, formatDateHungarian, showToast } from '../utils/domHelpers.js';

export function renderSearchBar(container, onActionCallback) {
  const state = store.getState();
  const currentFilters = state.filters;
  const isGenerating = currentFilters.isGenerating;
  const categories = store.getAvailableCategoryNames();
  const isLoggedIn = !!state.user;

  container.innerHTML = `
    <div class="search-form-row">
      <div class="search-input-wrapper">
        <img src="assets/icons/search.svg" class="search-icon" alt="" width="18" height="18" />
        <input
          type="text"
          id="destination-search-input"
          class="search-input"
          placeholder="Írd be a hely nevét (város, ország, pl. Róma, Párizs, Tokió, Budapest)..."
          value="${escapeHtml(currentFilters.destination || '')}"
          ${isGenerating ? 'disabled' : ''}
        />
        ${currentFilters.destination ? `
          <button id="search-clear-btn" class="search-clear-btn" type="button" title="Törlés">
            <img src="assets/icons/close.svg" alt="" width="14" height="14" />
          </button>
        ` : ''}
      </div>
      <button id="btn-search-cards" class="btn-primary btn-generate" type="button" ${isGenerating ? 'disabled' : ''}>
        <img src="assets/icons/search.svg" alt="" width="15" height="15" style="filter: brightness(0) invert(1);" />
        <span>${isGenerating ? 'Betöltés...' : 'Keresés'}</span>
      </button>
      <button id="btn-ai-generate-cards" class="btn-secondary btn-ai-generate" type="button" ${isGenerating ? 'disabled' : ''}>
        <span>MI generálás</span>
      </button>
      ${isLoggedIn ? `
        <button id="btn-create-custom-card" class="btn-secondary btn-ai-generate" type="button" ${isGenerating ? 'disabled' : ''}>
          <img src="assets/icons/plus.svg" alt="" width="14" height="14" />
          <span>Saját program</span>
        </button>
      ` : ''}
    </div>

    <div class="filter-row" id="category-filter-row">
      ${categories.map(cat => `
        <button
          type="button"
          class="filter-pill ${currentFilters.category === cat ? 'active' : ''}"
          data-category="${escapeHtml(cat)}"
          ${isGenerating ? 'disabled' : ''}>
          ${getCategoryIconHtml(cat)}
          <span>${escapeHtml(cat)}</span>
        </button>
      `).join('')}
    </div>
  `;

  const input = container.querySelector('#destination-search-input');
  const searchBtn = container.querySelector('#btn-search-cards');
  const aiBtn = container.querySelector('#btn-ai-generate-cards');
  const clearBtn = container.querySelector('#search-clear-btn');
  const customCardBtn = container.querySelector('#btn-create-custom-card');

  function triggerSearch(destOverride, catOverride) {
    const dest = destOverride !== undefined ? destOverride : (input ? input.value : '');
    const cat = catOverride !== undefined ? catOverride : store.getState().filters.category;
    store.searchCards(dest, cat);
    if (typeof onActionCallback === 'function') onActionCallback();
  }

  function triggerAIGenerate(destOverride, catOverride) {
    const dest = destOverride !== undefined ? destOverride : (input ? input.value : '');
    const cat = catOverride !== undefined ? catOverride : store.getState().filters.category;
    store.generateAICards(dest, cat);
    if (typeof onActionCallback === 'function') onActionCallback();
  }

  if (input) {
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        triggerSearch();
      }
    });

    input.addEventListener('input', e => {
      store.setFilters({ destination: e.target.value });
    });
  }

  if (searchBtn) {
    searchBtn.addEventListener('click', () => triggerSearch());
  }

  if (aiBtn) {
    aiBtn.addEventListener('click', () => triggerAIGenerate());
  }

  if (customCardBtn) {
    customCardBtn.addEventListener('click', () => openCustomCardModal());
  }

  if (clearBtn && input) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      store.setFilters({ destination: '' });
      input.focus();
    });
  }

  container.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const selectedCategory = pill.dataset.category;
      const currentCategory = store.getState().filters.category;
      const newCategory = (currentCategory === selectedCategory && selectedCategory !== 'Összes') ? 'Összes' : selectedCategory;

      container.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
      const activePill = Array.from(container.querySelectorAll('.filter-pill')).find(p => p.dataset.category === newCategory);
      if (activePill) activePill.classList.add('active');

      store.setFilters({ category: newCategory });
      triggerSearch(undefined, newCategory);
    });
  });
}

export function openCustomCardModal() {
  const state = store.getState();
  const activeTrip = state.activeTrip;
  const canEdit = store.canEditTrip(activeTrip);
  const categories = state.categories;
  const defaultDest = state.filters.destination || '';

  let modalOverlay = document.querySelector('#custom-card-modal-overlay');
  if (!modalOverlay) {
    modalOverlay = document.createElement('div');
    modalOverlay.id = 'custom-card-modal-overlay';
    modalOverlay.className = 'modal-overlay';
    document.body.appendChild(modalOverlay);
  }

  const tripDates = activeTrip && Array.isArray(activeTrip.dates) ? activeTrip.dates : [];

  modalOverlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3 class="modal-title">Saját program kártya létrehozása</h3>
        <button class="modal-close-btn" id="custom-card-close" type="button">
          <img src="assets/icons/close.svg" alt="" width="16" height="16" />
        </button>
      </div>
      <form id="form-custom-card">
        <div class="modal-body" style="max-height: 70vh; overflow-y: auto;">
          <div class="form-group">
            <label class="form-label" for="cc-name">Program neve</label>
            <input class="form-input" id="cc-name" type="text" required maxlength="255" placeholder="pl. Halászbástya" />
          </div>
          <div class="form-group">
            <label class="form-label" for="cc-destination">Úti cél (város)</label>
            <input class="form-input" id="cc-destination" type="text" required maxlength="255" value="${escapeHtml(defaultDest)}" placeholder="pl. Budapest" />
          </div>
          <div class="form-group">
            <label class="form-label" for="cc-location">Pontos helyszín / cím</label>
            <input class="form-input" id="cc-location" type="text" required maxlength="255" placeholder="pl. Szentháromság tér" />
          </div>
          ${categories.length > 0 ? `
            <div class="form-group">
              <label class="form-label" for="cc-category">Kategória</label>
              <select class="form-input" id="cc-category">
                <option value="">Nincs kategória</option>
                ${categories.map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <div class="form-group">
            <label class="form-label" for="cc-duration">Javasolt időtartam</label>
            <input class="form-input" id="cc-duration" type="text" maxlength="255" placeholder="pl. 1-2 óra" />
          </div>
          <div class="form-group">
            <label class="form-label" for="cc-description">Leírás</label>
            <textarea class="form-input form-textarea" id="cc-description" rows="3" placeholder="Rövid leírás a programról"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="cc-webpage">Weboldal (opcionális)</label>
            <input class="form-input" id="cc-webpage" type="url" maxlength="255" placeholder="https://..." />
          </div>
          <div class="form-group">
            <label class="form-label" for="cc-picture">Kép webcíme (opcionális)</label>
            <input class="form-input" id="cc-picture" type="url" maxlength="255" placeholder="https://..." />
          </div>
          ${activeTrip && canEdit && tripDates.length > 0 ? `
            <div class="form-group">
              <label class="form-label" for="cc-trip-day">Azonnali hozzáadás az aktív utazáshoz (opcionális)</label>
              <select class="form-input" id="cc-trip-day">
                <option value="">Csak mentés az adatbázisba</option>
                ${tripDates.map((d, i) => `<option value="${i + 1}">${formatDateHungarian(d, i)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" type="button" id="custom-card-cancel">Mégse</button>
          <button class="btn-primary" type="submit" id="custom-card-submit">Mentés</button>
        </div>
      </form>
    </div>
  `;

  const closeModal = () => modalOverlay.classList.remove('active');
  modalOverlay.querySelector('#custom-card-close').addEventListener('click', closeModal);
  modalOverlay.querySelector('#custom-card-cancel').addEventListener('click', closeModal);

  const form = modalOverlay.querySelector('#form-custom-card');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const submitBtn = modalOverlay.querySelector('#custom-card-submit');
    submitBtn.disabled = true;

    const catEl = form.querySelector('#cc-category');
    const dayEl = form.querySelector('#cc-trip-day');
    const targetDay = dayEl && dayEl.value ? Number(dayEl.value) : null;

    try {
      await store.createCustomCard({
        name: form.querySelector('#cc-name').value,
        destination: form.querySelector('#cc-destination').value,
        location: form.querySelector('#cc-location').value,
        category: catEl ? catEl.value : null,
        duration: form.querySelector('#cc-duration').value,
        description: form.querySelector('#cc-description').value,
        webpage: form.querySelector('#cc-webpage').value,
        picture: form.querySelector('#cc-picture').value
      }, targetDay);

      closeModal();
      showToast(targetDay ? 'Program létrehozva és hozzáadva az utazáshoz!' : 'Program elmentve az adatbázisba!');
    } catch (err) {
      showToast(err.message || 'Nem sikerült elmenteni a programot.');
      submitBtn.disabled = false;
    }
  });

  modalOverlay.classList.add('active');
}

function getCategoryIconHtml(category) {
  let iconName = 'map-pin.svg';
  const lower = String(category || '').toLowerCase();
  if (lower.includes('múzeum') || lower.includes('museum')) iconName = 'museum.svg';
  else if (lower.includes('szórakozó') || lower.includes('nightlife')) iconName = 'nightlife.svg';
  else if (lower.includes('étterem') || lower.includes('restaurant')) iconName = 'restaurant.svg';
  else if (lower.includes('park') || lower.includes('természet')) iconName = 'park.svg';
  else if (lower.includes('kultúra')) iconName = 'calendar.svg';
  return `<img src="assets/icons/${iconName}" alt="" width="14" height="14" />`;
}
