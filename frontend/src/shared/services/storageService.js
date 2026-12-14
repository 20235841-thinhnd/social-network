import { mockData } from '../data/mockData';
const DATA_KEY = 'circlo_admin_data';
const SESSION_KEY = 'circlo_session';
export const storageService = {
  loadData() {
    try {
      const stored = JSON.parse(localStorage.getItem(DATA_KEY));
      if (!stored) return structuredClone(mockData);
      if ((stored.posts?.length || 0) < 15) {
        const existingIds = new Set((stored.posts || []).map(item => item.id));
        stored.posts = [
          ...(stored.posts || []),
          ...mockData.posts.filter(item => !existingIds.has(item.id)),
        ];
      }
      const minimumRecords = { comments: 18, reports: 35, notifications: 16 };
      ['comments', 'reports', 'notifications'].forEach(collection => {
        if ((stored[collection]?.length || 0) < minimumRecords[collection]) {
          const existingIds = new Set((stored[collection] || []).map(item => item.id));
          stored[collection] = [
            ...(stored[collection] || []),
            ...mockData[collection].filter(item => !existingIds.has(item.id)),
          ];
        }
      });
      return stored;
    } catch {
      return structuredClone(mockData);
    }
  },
  saveData(data) {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  },
  resetData() {
    const data = structuredClone(mockData);
    this.saveData(data);
    return data;
  },
  hasSession() {
    return Boolean(localStorage.getItem(SESSION_KEY));
  },
  createSession(account) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...account, createdAt: Date.now() }));
  },
  getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  },
  clearSession() {
    localStorage.removeItem(SESSION_KEY);
  },
};
