import { apiClient } from './apiClient.js';

export const categoriesService = {
  async getAllCategories() {
    const res = await apiClient.get('/categories');
    return Array.isArray(res) ? res : [];
  },

  async addCategory(name, photo) {
    return await apiClient.post('/categories', { name, photo });
  },

  async getPhotoOfCategory(name) {
    return await apiClient.get(`/categories/${encodeURIComponent(name)}`);
  },

  async updatePhotoForCategory(name, path) {
    return await apiClient.put(`/categories/${encodeURIComponent(name)}/photo/${encodeURIComponent(path)}`);
  },

  async deleteCategory(name) {
    return await apiClient.delete(`/categories/${encodeURIComponent(name)}`);
  }
};
