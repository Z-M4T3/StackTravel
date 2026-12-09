export function qs(selector, parent = document) {
  return parent.querySelector(selector);
}

export function qsa(selector, parent = document) {
  return Array.from(parent.querySelectorAll(selector));
}

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createElement(tag, attributes = {}, children = []) {
  const el = document.createElement(tag);

  for (const [key, val] of Object.entries(attributes)) {
    if (key === 'className') {
      el.className = val;
    } else if (key === 'innerHTML') {
      el.innerHTML = val;
    } else if (key === 'textContent') {
      el.textContent = val;
    } else if (key.startsWith('on') && typeof val === 'function') {
      el.addEventListener(key.substring(2).toLowerCase(), val);
    } else {
      el.setAttribute(key, val);
    }
  }

  for (const child of children) {
    if (typeof child === 'string') {
      el.appendChild(document.createTextNode(child));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  }

  return el;
}

export function showToast(message, duration = 3200) {
  let toast = qs('#toast-notice');
  if (!toast) {
    toast = createElement('div', { id: 'toast-notice', className: 'toast-notice' });
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add('show');

  if (window._toastTimeout) {
    clearTimeout(window._toastTimeout);
  }

  window._toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

export function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractDateOnly(value) {
  if (!value) return getTodayDateStr();
  if (Array.isArray(value) && value.length >= 3) {
    const y = String(value[0]).padStart(4, '0');
    const m = String(value[1]).padStart(2, '0');
    const d = String(value[2]).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(value);
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  return getTodayDateStr();
}

export function toLocalDateTime(dateStr, timeStr = '00:00:00') {
  const datePart = extractDateOnly(dateStr);
  const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  return `${datePart}T${cleanTime}`;
}

export function addDaysToDate(dateStr, deltaDays) {
  const parts = extractDateOnly(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateDateRange(startDateStr, endDateStr) {
  const start = extractDateOnly(startDateStr);
  const end = extractDateOnly(endDateStr || startDateStr);
  const sp = start.split('-').map(Number);
  const ep = end.split('-').map(Number);
  let cur = new Date(Date.UTC(sp[0], sp[1] - 1, sp[2]));
  const endUtc = new Date(Date.UTC(ep[0], ep[1] - 1, ep[2]));

  if (endUtc < cur) {
    return [start];
  }

  const dates = [];
  const maxDays = 365;
  while (cur <= endUtc && dates.length < maxDays) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cur.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate() + 1));
  }
  return dates.length > 0 ? dates : [start];
}

export function extractTimeHHMM(value) {
  if (!value) return null;
  if (Array.isArray(value) && value.length >= 5) {
    const hh = String(value[3]).padStart(2, '0');
    const mm = String(value[4]).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const str = String(value);
  const match = str.match(/T(\d{2}):(\d{2})/);
  if (match) {
    return `${match[1]}:${match[2]}`;
  }
  const simpleMatch = str.match(/^(\d{2}):(\d{2})/);
  if (simpleMatch) {
    return `${simpleMatch[1]}:${simpleMatch[2]}`;
  }
  return null;
}

export function timeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const parts = hhmm.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return 0;
  return Math.max(0, Math.min(1439, parts[0] * 60 + parts[1]));
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(1439, Math.round(totalMinutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function computeEndTimeHHMM(startHHMM, durationMinutes) {
  const start = timeToMinutes(startHHMM);
  const end = start + Math.max(15, Number(durationMinutes) || 60);
  const hh = String(Math.floor((end % 1440) / 60)).padStart(2, '0');
  const mm = String(end % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDurationHungarian(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  if (mins === 0) return 'Nincs megadva';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h} óra ${m} perc`;
  if (h > 0) return `${h} óra`;
  return `${m} perc`;
}

export function formatDateHungarian(dateStr, index = 0) {
  const parts = extractDateOnly(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  const monthNames = [
    'január', 'február', 'március', 'április', 'május', 'június',
    'július', 'augusztus', 'szeptember', 'október', 'november', 'december'
  ];

  const mName = monthNames[month - 1] || `${month}.`;
  return `${year}. ${mName} ${day}. (${index + 1}. nap)`;
}

export function formatShortDateHungarian(dateStr) {
  const parts = extractDateOnly(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  const shortMonths = [
    'jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.',
    'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'
  ];
  return `${shortMonths[month - 1] || `${month}.`} ${day}.`;
}

export function formatWeekdayHungarian(dateStr) {
  const parts = extractDateOnly(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const weekdays = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
  return weekdays[dt.getUTCDay()] || '';
}

export function formatPermissionHungarian(level) {
  const upper = String(level || '').toUpperCase();
  if (upper === 'OWNER') return 'Tulajdonos';
  if (upper === 'EDITOR') return 'Szerkesztő';
  if (upper === 'VIEWER') return 'Megtekintő';
  return upper || 'Tag';
}

export function getMaxBirthDateForAge(minAge = 13) {
  const now = new Date();
  const target = new Date(now.getFullYear() - minAge, now.getMonth(), now.getDate());
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateExactAge(birthDateStr) {
  if (!birthDateStr || typeof birthDateStr !== 'string') return -1;
  const parts = birthDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return -1;
  const [year, month, day] = parts;
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = (today.getMonth() + 1) - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age;
}
