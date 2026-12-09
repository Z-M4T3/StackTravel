import { store } from '../state/store.js';
import { CONFIG } from '../config.js';
import {
  computeEndTimeHHMM,
  escapeHtml,
  extractTimeHHMM,
  formatDateHungarian,
  formatDurationHungarian,
  formatPermissionHungarian,
  formatShortDateHungarian,
  formatWeekdayHungarian,
  minutesToTime,
  showToast,
  timeToMinutes
} from '../utils/domHelpers.js';
import { openTripModal } from './tripsView.js';
import { openAuthModal } from './navMenu.js';

const HOUR_HEIGHT = 56;
const MINUTES_PER_HOUR = 60;
const DAY_COLUMN_MIN_WIDTH = 240;
const TIME_AXIS_WIDTH = 64;
const SNAP_MINUTES = 15;

let savedScrollTop = null;
let savedScrollLeft = 0;
let lastRenderedTripId = null;
let activeResizeObserver = null;

function computeOverlapLayout(scheduledItems) {
  const sorted = [...scheduledItems].sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
    return b.durationMinutes - a.durationMinutes;
  });

  const clusters = [];
  let currentCluster = [];
  let clusterEnd = -1;

  for (const item of sorted) {
    const end = item.startMinutes + item.durationMinutes;
    if (currentCluster.length === 0 || item.startMinutes < clusterEnd) {
      currentCluster.push(item);
      if (end > clusterEnd) clusterEnd = end;
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = end;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const laidOut = [];
  for (const cluster of clusters) {
    const colEnds = [];
    const placed = cluster.map(item => {
      let col = colEnds.findIndex(endTime => endTime <= item.startMinutes);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(item.startMinutes + item.durationMinutes);
      } else {
        colEnds[col] = item.startMinutes + item.durationMinutes;
      }
      return { item, col };
    });

    const totalCols = Math.max(1, colEnds.length);
    for (const p of placed) {
      laidOut.push({
        ...p.item,
        colIndex: p.col,
        totalCols
      });
    }
  }

  return laidOut;
}

function getCategoryAccentColor(category) {
  if (!category) return '#1D1D58';
  const lower = category.toLowerCase();
  if (lower.includes('múzeum') || lower.includes('museum') || lower.includes('kultúra')) return '#1D1D58';
  if (lower.includes('étterem') || lower.includes('restaurant') || lower.includes('gasztro')) return '#F79900';
  if (lower.includes('szórakozó') || lower.includes('nightlife') || lower.includes('bár')) return '#7C3AED';
  if (lower.includes('park') || lower.includes('természet')) return '#16A34A';
  if (lower.includes('strand') || lower.includes('fürdő')) return '#0284C7';
  return '#1D1D58';
}

export function renderCalendarView(container) {
  if (activeResizeObserver) {
    activeResizeObserver.disconnect();
    activeResizeObserver = null;
  }

  const existingScroll = container.querySelector('#calendar-scroll-shell');
  if (existingScroll) {
    savedScrollTop = existingScroll.scrollTop;
    savedScrollLeft = existingScroll.scrollLeft;
  }

  const state = store.getState();
  const user = state.user;
  const trip = state.activeTrip;
  const items = state.tripItems;

  if (!user) {
    container.innerHTML = `
      <div class="calendar-empty-state">
        <div class="trips-empty-card">
          <img src="assets/icons/calendar.svg" alt="" width="48" height="48" style="opacity: 0.45; margin-bottom: 16px;" />
          <h3 class="calendar-empty-title">A Naptár használatához jelentkezz be</h3>
          <p class="calendar-empty-text">Az utazásaid napjai és programjainak időbeosztása az adatbázisban tárolódik.</p>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button id="cal-btn-login" class="btn-primary" type="button">Belépés</button>
            <button id="cal-btn-register" class="btn-secondary" type="button">Regisztráció</button>
          </div>
        </div>
      </div>
    `;
    const loginBtn = container.querySelector('#cal-btn-login');
    if (loginBtn) loginBtn.addEventListener('click', () => openAuthModal('login'));
    const regBtn = container.querySelector('#cal-btn-register');
    if (regBtn) regBtn.addEventListener('click', () => openAuthModal('register'));
    return;
  }

  if (!trip) {
    container.innerHTML = `
      <div class="calendar-empty-state">
        <div class="trips-empty-card">
          <img src="assets/icons/calendar.svg" alt="" width="48" height="48" style="opacity: 0.45; margin-bottom: 16px;" />
          <h3 class="calendar-empty-title">Nincs kiválasztott utazás</h3>
          <p class="calendar-empty-text">Hozz létre egy új utazást, vagy válassz egy meglévőt az Utazások oldalon a naptár megtekintéséhez.</p>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button id="cal-btn-create-trip" class="btn-primary" type="button">Új utazás létrehozása</button>
            <button id="cal-btn-go-trips" class="btn-secondary" type="button">Utazások</button>
          </div>
        </div>
      </div>
    `;
    const createBtn = container.querySelector('#cal-btn-create-trip');
    if (createBtn) createBtn.addEventListener('click', () => openTripModal());
    const goTripsBtn = container.querySelector('#cal-btn-go-trips');
    if (goTripsBtn) goTripsBtn.addEventListener('click', () => store.setActiveView('trips'));
    return;
  }

  if (lastRenderedTripId !== trip.id) {
    lastRenderedTripId = trip.id;
    savedScrollTop = Math.round(7.5 * HOUR_HEIGHT);
    savedScrollLeft = 0;
  }

  const canEdit = store.canEditTrip(trip);
  const dates = Array.isArray(trip.dates) && trip.dates.length > 0 ? trip.dates : [trip.startDate];
  const tripTitle = store.getTripDisplayTitle(trip);
  const totalHoursHeight = 24 * HOUR_HEIGHT;

  const hoursArray = Array.from({ length: 24 }, (_, h) => h);

  const dayColumnsHtml = dates.map((dateStr, idx) => {
    const dayNum = idx + 1;
    const dayItems = items.filter(it => it.cardDay === dayNum);

    const unscheduled = [];
    const scheduledRaw = [];

    dayItems.forEach(item => {
      const hhmm = extractTimeHHMM(item.startTime);
      if (!hhmm) {
        unscheduled.push(item);
      } else {
        const startMinutes = timeToMinutes(hhmm);
        const durationMinutes = Math.max(15, Number(item.duration) || CONFIG.DEFAULT_DURATION_MINUTES);
        scheduledRaw.push({
          ...item,
          startHHMM: hhmm,
          startMinutes,
          durationMinutes
        });
      }
    });

    const positioned = computeOverlapLayout(scheduledRaw);

    const unscheduledHtml = unscheduled.length > 0 ? `
      <div class="calendar-unscheduled-tray" data-card-day="${dayNum}">
        <div class="calendar-unscheduled-label">Időpont nélküli (${unscheduled.length})</div>
        <div class="calendar-unscheduled-list">
          ${unscheduled.map(item => `
            <div class="calendar-unscheduled-chip"
                 data-card-id="${item.cardId}"
                 data-card-day="${dayNum}"
                 ${canEdit ? 'draggable="true"' : ''}>
              <span class="calendar-chip-name">${escapeHtml(item.card ? item.card.name : `Program #${item.cardId}`)}</span>
              ${canEdit ? `<button class="calendar-chip-edit" data-action="edit-event" data-card-id="${item.cardId}" type="button">Időpont</button>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    const eventsHtml = positioned.map(ev => {
      const topPx = (ev.startMinutes / MINUTES_PER_HOUR) * HOUR_HEIGHT;
      const maxRemainingMinutes = Math.max(15, 1440 - ev.startMinutes);
      const clampedVisualMinutes = Math.min(ev.durationMinutes, maxRemainingMinutes);
      const heightPx = Math.max(36, (clampedVisualMinutes / MINUTES_PER_HOUR) * HOUR_HEIGHT);
      const widthPct = 100 / ev.totalCols;
      const leftPct = ev.colIndex * widthPct;
      const endHHMM = computeEndTimeHHMM(ev.startHHMM, ev.durationMinutes);
      const accent = getCategoryAccentColor(ev.card ? ev.card.category : '');
      const cardName = ev.card ? ev.card.name : `Program #${ev.cardId}`;
      const cardCat = ev.card && ev.card.category ? ev.card.category : '';
      const isCompact = heightPx < 54;

      return `
        <div class="calendar-event-block ${isCompact ? 'compact' : ''}"
             data-card-id="${ev.cardId}"
             data-card-day="${dayNum}"
             data-start-minutes="${ev.startMinutes}"
             data-duration-minutes="${ev.durationMinutes}"
             ${canEdit ? 'draggable="true"' : ''}
             style="top: ${topPx}px; height: ${heightPx}px; left: calc(${leftPct}% + 3px); width: calc(${widthPct}% - 6px); border-left-color: ${accent};">
          <div class="calendar-event-content">
            <div class="calendar-event-top-row">
              <span class="calendar-event-time">${ev.startHHMM} - ${endHHMM}</span>
              <span class="calendar-event-duration-pill">${formatDurationHungarian(ev.durationMinutes)}</span>
            </div>
            <div class="calendar-event-title">${escapeHtml(cardName)}</div>
            ${!isCompact && cardCat ? `<div class="calendar-event-category">${escapeHtml(cardCat)}</div>` : ''}
          </div>
          ${canEdit ? `
            <div class="calendar-event-actions">
              <button class="calendar-event-action-btn" data-action="edit-event" data-card-id="${ev.cardId}" type="button" title="Időzítés szerkesztése">
                <img src="assets/icons/calendar.svg" alt="" width="12" height="12" />
              </button>
              <button class="calendar-event-action-btn danger" data-action="remove-event" data-card-id="${ev.cardId}" type="button" title="Eltávolítás">
                <img src="assets/icons/trash.svg" alt="" width="12" height="12" />
              </button>
            </div>
            <div class="calendar-event-resize-handle" data-card-id="${ev.cardId}" title="Húzd az időtartam módosításához"></div>
          ` : ''}
        </div>
      `;
    }).join('');

    const hourSlotsHtml = hoursArray.map(h => `
      <div class="calendar-hour-cell" data-hour="${h}" style="height: ${HOUR_HEIGHT}px;"></div>
    `).join('');

    return `
      <div class="calendar-day-column" data-card-day="${dayNum}" data-date="${dateStr}">
        <div class="calendar-day-header" data-card-day="${dayNum}" data-date="${dateStr}">
          <div class="calendar-day-header-top">
            <span class="calendar-day-number">${dayNum}. nap</span>
            <span class="calendar-day-count">${dayItems.length} program</span>
          </div>
          <div class="calendar-day-date">${formatShortDateHungarian(dateStr)} (${formatWeekdayHungarian(dateStr)})</div>
        </div>
        ${unscheduledHtml}
        <div class="calendar-day-body" data-card-day="${dayNum}" data-date="${dateStr}" style="height: ${totalHoursHeight}px;">
          ${hourSlotsHtml}
          <div class="calendar-drop-indicator" style="display: none;">
            <span class="calendar-drop-indicator-time">09:00</span>
          </div>
          ${eventsHtml}
        </div>
      </div>
    `;
  }).join('');

  const timeLabelsHtml = hoursArray.map(h => `
    <div class="calendar-time-slot-label" style="height: ${HOUR_HEIGHT}px;">
      <span>${String(h).padStart(2, '0')}:00</span>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="calendar-view-container">
      <header class="calendar-header">
        <div class="calendar-header-info">
          <div class="calendar-title-row">
            <h2 class="calendar-view-title">Naptár: ${escapeHtml(tripTitle)}</h2>
            <span class="permission-badge permission-${String(trip.permissionLevel || 'OWNER').toLowerCase()}">${formatPermissionHungarian(trip.permissionLevel)}</span>
          </div>
          <div class="calendar-subtitle-row">
            <span>${trip.startDate} - ${trip.endDate}</span>
            <span class="calendar-dot-sep">|</span>
            <span>${dates.length} nap</span>
            <span class="calendar-dot-sep">|</span>
            <span>${items.length} program</span>
            ${canEdit ? '<span class="calendar-dot-sep">|</span><span>Húzd a programokat napok között, vagy kattints rájuk az időzítéshez</span>' : ''}
          </div>
        </div>

        <div class="calendar-header-actions">
          ${canEdit ? `
            <button id="cal-btn-add-day" class="btn-sm" type="button">
              <img src="assets/icons/plus.svg" alt="" width="13" height="13" />
              <span>Új nap</span>
            </button>
            ${dates.length > 1 ? `
              <button id="cal-btn-remove-day" class="btn-sm btn-sm-danger" type="button">
                <img src="assets/icons/trash.svg" alt="" width="13" height="13" />
                <span>Utolsó nap törlése</span>
              </button>
            ` : ''}
          ` : ''}
          <button id="cal-btn-browse" class="btn-primary" type="button" style="height: 34px; padding: 0 14px; font-size: 12px;">
            <img src="assets/icons/search.svg" alt="" width="13" height="13" style="filter: brightness(0) invert(1);" />
            <span>Programok böngészése</span>
          </button>
        </div>
      </header>

      <div class="calendar-slider-bar" id="calendar-slider-bar" style="display: none;">
        <button id="cal-slider-prev" class="btn-sm calendar-slider-step-btn" type="button" title="Előző nap">
          <img src="assets/icons/chevron-down.svg" alt="" width="14" height="14" style="transform: rotate(90deg);" />
        </button>
        <div class="calendar-slider-track-wrap">
          <input
            type="range"
            id="calendar-day-slider"
            class="calendar-day-slider"
            min="0"
            max="0"
            value="0"
            step="1"
            aria-label="Napok közötti görgetés"
          />
        </div>
        <button id="cal-slider-next" class="btn-sm calendar-slider-step-btn" type="button" title="Következő nap">
          <img src="assets/icons/chevron-down.svg" alt="" width="14" height="14" style="transform: rotate(-90deg);" />
        </button>
        <span class="calendar-slider-range-label" id="calendar-slider-range-label">1 - ${dates.length}. nap / ${dates.length} nap</span>
      </div>

      <div class="calendar-scroll-shell" id="calendar-scroll-shell">
        <div class="calendar-grid-layout" style="min-width: ${TIME_AXIS_WIDTH + dates.length * DAY_COLUMN_MIN_WIDTH}px;">
          <div class="calendar-time-axis">
            <div class="calendar-time-axis-corner">Idő</div>
            <div class="calendar-time-axis-body" style="height: ${totalHoursHeight}px;">
              ${timeLabelsHtml}
            </div>
          </div>
          <div class="calendar-days-track" id="calendar-days-track">
            ${dayColumnsHtml}
          </div>
        </div>
      </div>
    </div>
  `;

  const scrollShell = container.querySelector('#calendar-scroll-shell');
  if (scrollShell) {
    if (savedScrollTop !== null) {
      scrollShell.scrollTop = savedScrollTop;
    }
    scrollShell.scrollLeft = savedScrollLeft;
  }

  setupCalendarHeaderActions(container);
  setupDaySlider(container, dates.length);
  setupEventInteractions(container, canEdit);
  if (canEdit) {
    setupCalendarDragAndDrop(container);
    setupEventDurationResize(container);
  }
}

function setupCalendarHeaderActions(container) {
  const addDayBtn = container.querySelector('#cal-btn-add-day');
  if (addDayBtn) {
    addDayBtn.addEventListener('click', async () => {
      addDayBtn.disabled = true;
      try {
        const added = await store.addTripDay();
        if (added) {
          showToast(`Új nap hozzáadva: ${added}`);
        }
      } catch (err) {
        showToast(err.message || 'Nem sikerült új napot hozzáadni.');
      } finally {
        addDayBtn.disabled = false;
      }
    });
  }

  const removeDayBtn = container.querySelector('#cal-btn-remove-day');
  if (removeDayBtn) {
    removeDayBtn.addEventListener('click', async () => {
      removeDayBtn.disabled = true;
      try {
        const removed = await store.deleteLastTripDay();
        if (removed) {
          showToast(`Utolsó nap törölve: ${removed}`);
        }
      } catch (err) {
        showToast(err.message || 'Nem sikerült törölni az utolsó napot.');
      } finally {
        removeDayBtn.disabled = false;
      }
    });
  }

  const browseBtn = container.querySelector('#cal-btn-browse');
  if (browseBtn) {
    browseBtn.addEventListener('click', () => {
      store.setActiveView('planner');
    });
  }
}

function setupDaySlider(container, totalDays) {
  const sliderBar = container.querySelector('#calendar-slider-bar');
  const sliderInput = container.querySelector('#calendar-day-slider');
  const prevBtn = container.querySelector('#cal-slider-prev');
  const nextBtn = container.querySelector('#cal-slider-next');
  const rangeLabel = container.querySelector('#calendar-slider-range-label');
  const viewport = container.querySelector('#calendar-scroll-shell');

  if (!sliderBar || !sliderInput || !viewport) return;

  function syncSliderMetrics() {
    const maxScroll = Math.max(0, Math.round(viewport.scrollWidth - viewport.clientWidth));
    if (maxScroll > 2) {
      sliderBar.style.display = 'flex';
      sliderInput.max = String(maxScroll);
      const current = Math.min(maxScroll, Math.round(viewport.scrollLeft));
      sliderInput.value = String(current);
      savedScrollLeft = current;

      const daysTrackWidth = Math.max(1, viewport.scrollWidth - TIME_AXIS_WIDTH);
      const visibleDaysWidth = Math.max(1, viewport.clientWidth - TIME_AXIS_WIDTH);
      const colWidth = daysTrackWidth / Math.max(1, totalDays);
      const firstVisible = Math.min(totalDays, Math.floor(current / colWidth) + 1);
      const lastVisible = Math.min(totalDays, Math.max(firstVisible, Math.ceil((current + visibleDaysWidth - 2) / colWidth)));

      if (rangeLabel) {
        rangeLabel.textContent = `${firstVisible} - ${lastVisible}. nap / ${totalDays} nap`;
      }
      if (prevBtn) prevBtn.disabled = current <= 1;
      if (nextBtn) nextBtn.disabled = current >= maxScroll - 1;
    } else {
      sliderBar.style.display = 'none';
      savedScrollLeft = 0;
    }
  }

  sliderInput.addEventListener('input', () => {
    const val = Number(sliderInput.value);
    viewport.scrollLeft = val;
    savedScrollLeft = val;
    syncSliderMetrics();
  });

  viewport.addEventListener('scroll', () => {
    savedScrollTop = viewport.scrollTop;
    savedScrollLeft = viewport.scrollLeft;
    syncSliderMetrics();
  });

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const colWidth = Math.max(DAY_COLUMN_MIN_WIDTH, (viewport.scrollWidth - TIME_AXIS_WIDTH) / Math.max(1, totalDays));
      viewport.scrollTo({
        left: Math.max(0, viewport.scrollLeft - colWidth),
        behavior: 'smooth'
      });
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const colWidth = Math.max(DAY_COLUMN_MIN_WIDTH, (viewport.scrollWidth - TIME_AXIS_WIDTH) / Math.max(1, totalDays));
      viewport.scrollTo({
        left: viewport.scrollLeft + colWidth,
        behavior: 'smooth'
      });
    });
  }

  requestAnimationFrame(syncSliderMetrics);

  if (typeof ResizeObserver !== 'undefined') {
    activeResizeObserver = new ResizeObserver(() => {
      syncSliderMetrics();
    });
    activeResizeObserver.observe(viewport);
  }
}

function setupEventInteractions(container, canEdit) {
  container.querySelectorAll('[data-action="edit-event"]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const cardId = Number(btn.dataset.cardId);
      const item = store.getState().tripItems.find(it => it.cardId === cardId);
      if (item) {
        openEventScheduleModal(item);
      }
    });
  });

  container.querySelectorAll('[data-action="remove-event"]').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const cardId = Number(btn.dataset.cardId);
      try {
        await store.removeTripCard(cardId);
        showToast('Program eltávolítva az utazásból.');
      } catch (err) {
        showToast(err.message || 'Nem sikerült eltávolítani a programot.');
      }
    });
  });

  container.querySelectorAll('.calendar-event-block, .calendar-unscheduled-chip').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('button') || e.target.closest('.calendar-event-resize-handle')) {
        return;
      }
      if (!canEdit) return;
      const cardId = Number(el.dataset.cardId);
      const item = store.getState().tripItems.find(it => it.cardId === cardId);
      if (item) {
        openEventScheduleModal(item);
      }
    });
  });
}

function setupCalendarDragAndDrop(container) {
  let draggedCardId = null;
  let dragOffsetMinutes = 0;
  let autoScrollTimer = null;

  const viewport = container.querySelector('#calendar-scroll-shell');

  function clearAllIndicators() {
    container.querySelectorAll('.calendar-day-column').forEach(col => {
      col.classList.remove('drag-over');
    });
    container.querySelectorAll('.calendar-drop-indicator').forEach(ind => {
      ind.style.display = 'none';
    });
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
  }

  function handleEdgeAutoScroll(clientX) {
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const edgeThreshold = 60;
    let delta = 0;
    if (clientX < rect.left + edgeThreshold) {
      delta = -18;
    } else if (clientX > rect.right - edgeThreshold) {
      delta = 18;
    }

    if (delta === 0) {
      if (autoScrollTimer) {
        clearInterval(autoScrollTimer);
        autoScrollTimer = null;
      }
      return;
    }

    if (!autoScrollTimer) {
      autoScrollTimer = setInterval(() => {
        viewport.scrollLeft += delta;
      }, 25);
    }
  }

  function computeSnappedMinutes(dayBody, clientY) {
    const rect = dayBody.getBoundingClientRect();
    const relY = clientY - rect.top;
    const rawMinutes = (relY / HOUR_HEIGHT) * MINUTES_PER_HOUR - dragOffsetMinutes;
    const snapped = Math.round(rawMinutes / SNAP_MINUTES) * SNAP_MINUTES;
    return Math.max(0, Math.min(23 * 60 + 45, snapped));
  }

  container.querySelectorAll('.calendar-event-block, .calendar-unscheduled-chip').forEach(el => {
    el.addEventListener('dragstart', e => {
      if (e.target.closest('.calendar-event-resize-handle')) {
        e.preventDefault();
        return;
      }
      draggedCardId = Number(el.dataset.cardId);
      if (el.classList.contains('calendar-event-block')) {
        const rect = el.getBoundingClientRect();
        const grabOffsetPx = Math.max(0, e.clientY - rect.top);
        dragOffsetMinutes = (grabOffsetPx / HOUR_HEIGHT) * MINUTES_PER_HOUR;
      } else {
        dragOffsetMinutes = 0;
      }

      el.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(draggedCardId));
    });

    el.addEventListener('dragend', () => {
      el.classList.remove('dragging');
      draggedCardId = null;
      dragOffsetMinutes = 0;
      clearAllIndicators();
    });
  });

  container.querySelectorAll('.calendar-day-body').forEach(dayBody => {
    dayBody.addEventListener('dragover', e => {
      if (!draggedCardId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      handleEdgeAutoScroll(e.clientX);

      const col = dayBody.closest('.calendar-day-column');
      container.querySelectorAll('.calendar-day-column').forEach(c => {
        if (c !== col) c.classList.remove('drag-over');
      });
      if (col) col.classList.add('drag-over');

      const snappedMins = computeSnappedMinutes(dayBody, e.clientY);
      const topPx = (snappedMins / MINUTES_PER_HOUR) * HOUR_HEIGHT;

      container.querySelectorAll('.calendar-drop-indicator').forEach(ind => {
        if (ind.parentElement !== dayBody) ind.style.display = 'none';
      });

      const indicator = dayBody.querySelector('.calendar-drop-indicator');
      if (indicator) {
        indicator.style.display = 'flex';
        indicator.style.top = `${topPx}px`;
        const label = indicator.querySelector('.calendar-drop-indicator-time');
        if (label) {
          label.textContent = minutesToTime(snappedMins);
        }
      }
    });

    dayBody.addEventListener('drop', async e => {
      e.preventDefault();
      const cardId = draggedCardId || Number(e.dataTransfer.getData('text/plain'));
      const targetDay = Number(dayBody.dataset.cardDay);
      const snappedMins = computeSnappedMinutes(dayBody, e.clientY);
      clearAllIndicators();

      if (!cardId || !targetDay) return;

      const existing = store.getState().tripItems.find(it => it.cardId === cardId);
      if (!existing) return;

      const newStartHHMM = minutesToTime(snappedMins);
      const duration = existing.duration || CONFIG.DEFAULT_DURATION_MINUTES;

      try {
        await store.updateTripCard(cardId, {
          cardDay: targetDay,
          startTimeHHMM: newStartHHMM,
          duration
        });
        showToast(`Áthelyezve: ${targetDay}. nap, ${newStartHHMM}`);
      } catch (err) {
        showToast(err.message || 'Nem sikerült áthelyezni a programot.');
      }
    });
  });

  container.querySelectorAll('.calendar-day-header').forEach(header => {
    header.addEventListener('dragover', e => {
      if (!draggedCardId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      handleEdgeAutoScroll(e.clientX);
      const col = header.closest('.calendar-day-column');
      if (col) col.classList.add('drag-over');
    });

    header.addEventListener('drop', async e => {
      e.preventDefault();
      const cardId = draggedCardId || Number(e.dataTransfer.getData('text/plain'));
      const targetDay = Number(header.dataset.cardDay);
      clearAllIndicators();

      if (!cardId || !targetDay) return;

      const existing = store.getState().tripItems.find(it => it.cardId === cardId);
      if (!existing) return;

      const keepTime = extractTimeHHMM(existing.startTime) || '09:00';
      const duration = existing.duration || CONFIG.DEFAULT_DURATION_MINUTES;

      try {
        await store.updateTripCard(cardId, {
          cardDay: targetDay,
          startTimeHHMM: keepTime,
          duration
        });
        showToast(`Áthelyezve a(z) ${targetDay}. napra (${keepTime}).`);
      } catch (err) {
        showToast(err.message || 'Nem sikerült áthelyezni a programot.');
      }
    });
  });
}

function setupEventDurationResize(container) {
  container.querySelectorAll('.calendar-event-resize-handle').forEach(handle => {
    handle.addEventListener('mousedown', e => {
      e.preventDefault();
      e.stopPropagation();

      const block = handle.closest('.calendar-event-block');
      if (!block) return;

      const cardId = Number(block.dataset.cardId);
      const startMinutes = Number(block.dataset.startMinutes) || 0;
      const initialDuration = Number(block.dataset.durationMinutes) || CONFIG.DEFAULT_DURATION_MINUTES;
      const startY = e.clientY;
      const maxDuration = Math.max(15, 1440 - startMinutes);

      let latestDuration = initialDuration;
      block.classList.add('resizing');

      const timeEl = block.querySelector('.calendar-event-time');
      const durEl = block.querySelector('.calendar-event-duration-pill');
      const startHHMM = minutesToTime(startMinutes);

      function onMouseMove(moveEvt) {
        const deltaY = moveEvt.clientY - startY;
        const deltaMinutes = (deltaY / HOUR_HEIGHT) * MINUTES_PER_HOUR;
        const snapped = Math.round((initialDuration + deltaMinutes) / SNAP_MINUTES) * SNAP_MINUTES;
        latestDuration = Math.max(15, Math.min(maxDuration, snapped));

        const newHeight = Math.max(36, (latestDuration / MINUTES_PER_HOUR) * HOUR_HEIGHT);
        block.style.height = `${newHeight}px`;

        if (timeEl) {
          timeEl.textContent = `${startHHMM} - ${computeEndTimeHHMM(startHHMM, latestDuration)}`;
        }
        if (durEl) {
          durEl.textContent = formatDurationHungarian(latestDuration);
        }
      }

      async function onMouseUp() {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        block.classList.remove('resizing');

        if (latestDuration === initialDuration) return;

        const existing = store.getState().tripItems.find(it => it.cardId === cardId);
        if (!existing) return;

        try {
          await store.updateTripCard(cardId, {
            cardDay: existing.cardDay,
            startTimeHHMM: startHHMM,
            duration: latestDuration
          });
          showToast(`Időtartam frissítve: ${formatDurationHungarian(latestDuration)}`);
        } catch (err) {
          showToast(err.message || 'Nem sikerült módosítani az időtartamot.');
          renderCalendarView(container);
        }
      }

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    });
  });
}

export function openEventScheduleModal(item) {
  const trip = store.getState().activeTrip;
  if (!trip || !item) return;

  let modalOverlay = document.querySelector('#event-schedule-modal-overlay');
  if (!modalOverlay) {
    modalOverlay = document.createElement('div');
    modalOverlay.id = 'event-schedule-modal-overlay';
    modalOverlay.className = 'modal-overlay';
    document.body.appendChild(modalOverlay);
  }

  const dates = Array.isArray(trip.dates) && trip.dates.length > 0 ? trip.dates : [trip.startDate];
  const currentHHMM = extractTimeHHMM(item.startTime) || '09:00';
  const currentDuration = Math.max(15, Number(item.duration) || CONFIG.DEFAULT_DURATION_MINUTES);
  const initialHours = Math.floor(currentDuration / 60);
  const initialMins = currentDuration % 60;
  const cardName = item.card ? item.card.name : `Program #${item.cardId}`;
  const cardLocation = item.card && item.card.location ? item.card.location : '';
  const suggestedDuration = item.card && item.card.duration ? item.card.duration : '';

  const presets = [
    { label: '30 perc', mins: 30 },
    { label: '1 óra', mins: 60 },
    { label: '1,5 óra', mins: 90 },
    { label: '2 óra', mins: 120 },
    { label: '3 óra', mins: 180 },
    { label: '4 óra', mins: 240 }
  ];

  modalOverlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3 class="modal-title">Program időzítése</h3>
        <button class="modal-close-btn" id="schedule-modal-close" type="button">
          <img src="assets/icons/close.svg" alt="" width="16" height="16" />
        </button>
      </div>
      <form id="form-event-schedule">
        <div class="modal-body">
          <div class="schedule-modal-event-summary">
            <div class="schedule-modal-event-name">${escapeHtml(cardName)}</div>
            ${cardLocation ? `<div class="schedule-modal-event-meta">${escapeHtml(cardLocation)}</div>` : ''}
            ${suggestedDuration ? `<div class="schedule-modal-event-meta">Javasolt időtartam: ${escapeHtml(suggestedDuration)}</div>` : ''}
          </div>

          <div class="form-group">
            <label class="form-label" for="schedule-day-select">Nap</label>
            <select class="form-input" id="schedule-day-select">
              ${dates.map((d, i) => `
                <option value="${i + 1}" ${item.cardDay === i + 1 ? 'selected' : ''}>
                  ${formatDateHungarian(d, i)}
                </option>
              `).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="schedule-start-time">Kezdés időpontja</label>
            <input class="form-input" id="schedule-start-time" type="time" required value="${currentHHMM}" />
          </div>

          <div class="form-group">
            <label class="form-label">Eltöltött idő (időtartam)</label>
            <div class="duration-inputs-row">
              <div class="duration-input-field">
                <input class="form-input" id="schedule-duration-hours" type="number" min="0" max="23" value="${initialHours}" />
                <span class="duration-unit-label">óra</span>
              </div>
              <div class="duration-input-field">
                <input class="form-input" id="schedule-duration-minutes" type="number" min="0" max="55" step="5" value="${initialMins}" />
                <span class="duration-unit-label">perc</span>
              </div>
            </div>
            <div class="duration-presets-row">
              ${presets.map(p => `
                <button type="button" class="duration-preset-btn ${currentDuration === p.mins ? 'active' : ''}" data-preset-mins="${p.mins}">
                  ${p.label}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="schedule-preview-box" id="schedule-preview-box"></div>
        </div>
        <div class="modal-footer" style="justify-content: space-between;">
          <button class="btn-secondary btn-sm-danger" type="button" id="schedule-modal-delete">Eltávolítás</button>
          <div style="display: flex; gap: 10px;">
            <button class="btn-secondary" type="button" id="schedule-modal-cancel">Mégse</button>
            <button class="btn-primary" type="submit" id="schedule-modal-save">Mentés</button>
          </div>
        </div>
      </form>
    </div>
  `;

  const timeInput = modalOverlay.querySelector('#schedule-start-time');
  const hoursInput = modalOverlay.querySelector('#schedule-duration-hours');
  const minsInput = modalOverlay.querySelector('#schedule-duration-minutes');
  const previewBox = modalOverlay.querySelector('#schedule-preview-box');
  const presetBtns = modalOverlay.querySelectorAll('.duration-preset-btn');

  function getTotalMinutes() {
    const h = Math.max(0, Math.min(23, parseInt(hoursInput.value, 10) || 0));
    const m = Math.max(0, Math.min(59, parseInt(minsInput.value, 10) || 0));
    return Math.max(15, h * 60 + m);
  }

  function refreshPreview() {
    const startVal = timeInput.value || '09:00';
    const totalMins = getTotalMinutes();
    const endVal = computeEndTimeHHMM(startVal, totalMins);
    previewBox.textContent = `Tervezett idősáv: ${startVal} - ${endVal} (${formatDurationHungarian(totalMins)})`;
    presetBtns.forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.presetMins) === totalMins);
    });
  }

  timeInput.addEventListener('input', refreshPreview);
  hoursInput.addEventListener('input', refreshPreview);
  minsInput.addEventListener('input', refreshPreview);

  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.presetMins);
      hoursInput.value = String(Math.floor(mins / 60));
      minsInput.value = String(mins % 60);
      refreshPreview();
    });
  });

  refreshPreview();

  const closeModal = () => modalOverlay.classList.remove('active');
  modalOverlay.querySelector('#schedule-modal-close').addEventListener('click', closeModal);
  modalOverlay.querySelector('#schedule-modal-cancel').addEventListener('click', closeModal);

  const deleteBtn = modalOverlay.querySelector('#schedule-modal-delete');
  deleteBtn.addEventListener('click', async () => {
    deleteBtn.disabled = true;
    try {
      await store.removeTripCard(item.cardId);
      closeModal();
      showToast('Program eltávolítva az utazásból.');
    } catch (err) {
      showToast(err.message || 'Nem sikerült eltávolítani a programot.');
      deleteBtn.disabled = false;
    }
  });

  const form = modalOverlay.querySelector('#form-event-schedule');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const saveBtn = modalOverlay.querySelector('#schedule-modal-save');
    saveBtn.disabled = true;

    const targetDay = Number(modalOverlay.querySelector('#schedule-day-select').value);
    const startTimeHHMM = timeInput.value || '09:00';
    const duration = getTotalMinutes();

    try {
      await store.updateTripCard(item.cardId, {
        cardDay: targetDay,
        startTimeHHMM,
        duration
      });
      closeModal();
      showToast(`Időzítés mentve: ${targetDay}. nap, ${startTimeHHMM} (${formatDurationHungarian(duration)})`);
    } catch (err) {
      showToast(err.message || 'Nem sikerült menteni az időzítést.');
      saveBtn.disabled = false;
    }
  });

  modalOverlay.classList.add('active');
}
