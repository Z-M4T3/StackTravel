import { apiClient } from './apiClient.js';
import { CONFIG } from '../config.js';

export const authService = {
  getToken() {
    return localStorage.getItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN);
  },

  setToken(token) {
    if (token) {
      localStorage.setItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN, token.trim());
    }
  },

  clearToken() {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN);
  },

  hasToken() {
    return !!this.getToken();
  },

  async login(credentials) {
    const payload = {
      usernameOrEmail: credentials.usernameOrEmail || credentials.username || credentials.email,
      password: credentials.password
    };

    const token = await apiClient.post('/users/login', payload);
    if (!token || typeof token !== 'string') {
      throw new Error('Sikertelen bejelentkezés.');
    }

    this.setToken(token);

    try {
      return await this.getProfile();
    } catch (err) {
      this.clearToken();
      throw err;
    }
  },

  async register(userData) {
    const body = {
      username: userData.username.trim(),
      email: userData.email.trim(),
      password: userData.password,
      birthDate: userData.birthDate || null,
      picture: userData.picture ? userData.picture.trim() : null
    };

    await apiClient.post('/users/register', body);

    return await this.login({
      usernameOrEmail: body.username,
      password: body.password
    });
  },

  async getProfile() {
    return await apiClient.get('/users/me');
  },

  async updateProfile(profileData) {
    const payload = {};
    if (profileData.username !== undefined && profileData.username !== '') {
      payload.username = profileData.username.trim();
    }
    if (profileData.email !== undefined && profileData.email !== '') {
      payload.email = profileData.email.trim();
    }
    if (profileData.birthDate !== undefined && profileData.birthDate !== '') {
      payload.birthDate = profileData.birthDate;
    }
    if (profileData.picture !== undefined) {
      payload.picture = profileData.picture.trim();
    }
    return await apiClient.patch('/users/me', payload);
  },

  async changePassword(password, newPassword) {
    return await apiClient.post('/users/change-password', { password, newPassword });
  },

  async requestPasswordReset(email) {
    return await apiClient.post('/users/password-reset', email.trim(), { isPlainText: true });
  },

  async confirmPasswordReset(token, newPassword) {
    const encodedToken = encodeURIComponent(token.trim());
    return await apiClient.post(`/users/password-reset/confirm?token=${encodedToken}`, newPassword, {
      isPlainText: true
    });
  },

  async deleteAccount() {
    await apiClient.delete('/users/me');
    this.clearToken();
  },

  logout() {
    this.clearToken();
  }
};
