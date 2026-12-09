import { CONFIG } from '../config.js';

function localizeErrorMessage(status, errorCode, rawMessage) {
  const msg = rawMessage ? String(rawMessage).trim() : '';

  if (errorCode === 'INCORRECT_PASSWORD' || msg === 'Invalid username or password.') {
    return 'Hibás felhasználónév, e-mail cím vagy jelszó.';
  }
  if (errorCode === 'INVALID_REQUEST' || msg === 'Invalid request data.') {
    return 'Érvénytelen kérésadatok.';
  }
  if (errorCode === 'DATA_CONFLICT' || msg === 'The operation conflicts with existing data.') {
    return 'A művelet ütközik meglévő adatokkal az adatbázisban.';
  }
  if (errorCode === 'INVALID_JSON' || msg.includes('contains invalid JSON')) {
    return 'Hibás formátumú kérés érkezett a szerverhez.';
  }
  if (errorCode === 'INTERNAL_ERROR' || msg === 'Unexpected error occurred') {
    return 'Váratlan szerverhiba történt. Kérjük, próbáld meg később.';
  }
  if (errorCode === 'VALIDATION_ERROR') {
    return 'Kérjük, ellenőrizd a megadott mezőket. Valamelyik adat érvénytelen.';
  }

  if (msg && !/^HTTP \d+$/.test(msg) && msg !== 'Bad Request' && msg !== 'Unauthorized' && msg !== 'Forbidden' && msg !== 'Not Found' && msg !== 'Conflict' && msg !== 'Internal Server Error') {
    return msg;
  }

  if (status === 400) return 'Hibás kérés. Ellenőrizd a megadott adatokat.';
  if (status === 401) return 'A művelethez bejelentkezés szükséges, vagy lejárt a munkameneted.';
  if (status === 403) return 'Nincs jogosultságod ehhez a művelethez.';
  if (status === 404) return 'A kért erőforrás nem található.';
  if (status === 409) return 'Az adat már létezik vagy ütközik egy meglévő bejegyzéssel.';
  if (status >= 500) return 'Szerverhiba történt. Kérjük, próbáld újra később.';
  return 'Hiba történt a szerverrel való kommunikáció során.';
}

class ApiClient {
  constructor() {
    this.baseUrl = CONFIG.API_BASE_URL;
  }

  getToken() {
    return localStorage.getItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN);
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const token = this.getToken();

    const headers = {
      'Accept-Language': 'hu',
      ...(options.body !== undefined && !options.isPlainText ? { 'Content-Type': 'application/json' } : {}),
      ...(options.isPlainText ? { 'Content-Type': 'text/plain; charset=UTF-8' } : {}),
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeout || CONFIG.REQUEST_TIMEOUT);

    try {
      const fetchOptions = {
        method: options.method || 'GET',
        headers,
        signal: controller.signal
      };

      if (options.body !== undefined) {
        fetchOptions.body = options.body;
      }

      const response = await fetch(url, fetchOptions);
      clearTimeout(timeoutId);

      if (!response.ok) {
        let rawMessage = '';
        let errorCode = null;
        try {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const errorJson = await response.json();
            rawMessage = errorJson.message || errorJson.error || '';
            errorCode = errorJson.code || null;
          } else {
            const errorText = await response.text();
            if (errorText) {
              rawMessage = errorText;
            }
          }
        } catch {
        }
        const err = new Error(localizeErrorMessage(response.status, errorCode, rawMessage));
        err.status = response.status;
        err.code = errorCode;
        throw err;
      }

      if (response.status === 204) {
        return null;
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return await response.json();
      }

      const text = await response.text();
      if (!text) return null;
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        const timeoutErr = new Error('A szerver nem válaszolt időben.');
        timeoutErr.status = 408;
        throw timeoutErr;
      }
      if (error instanceof TypeError) {
        const netErr = new Error('Nem sikerült csatlakozni a szerverhez. Ellenőrizd a kapcsolatot.');
        netErr.status = 0;
        throw netErr;
      }
      throw error;
    }
  }

  get(endpoint, params = {}, options = {}) {
    const cleanParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        cleanParams.append(key, String(value));
      }
    }
    const query = cleanParams.toString();
    const url = query ? `${endpoint}?${query}` : endpoint;
    return this.request(url, { ...options, method: 'GET' });
  }

  post(endpoint, data, options = {}) {
    const hasBody = data !== undefined;
    const isPlainText = Boolean(options.isPlainText);
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      isPlainText,
      body: hasBody ? (isPlainText || typeof data === 'string' ? data : JSON.stringify(data)) : undefined
    });
  }

  put(endpoint, data, options = {}) {
    const hasBody = data !== undefined;
    return this.request(endpoint, {
      ...options,
      method: 'PUT',
      body: hasBody ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined
    });
  }

  patch(endpoint, data, options = {}) {
    const hasBody = data !== undefined;
    return this.request(endpoint, {
      ...options,
      method: 'PATCH',
      body: hasBody ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined
    });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
