import { CONFIG } from '../config.js';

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
        let errorMessage = `HTTP ${response.status}`;
        let errorCode = null;
        try {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const errorJson = await response.json();
            errorMessage = errorJson.message || errorJson.error || errorMessage;
            errorCode = errorJson.code || null;
          } else {
            const errorText = await response.text();
            if (errorText) {
              errorMessage = errorText;
            }
          }
        } catch {
        }
        const err = new Error(errorMessage);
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
