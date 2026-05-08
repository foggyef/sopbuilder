// localStorage-based data layer replacing base44 SDK
import { markDeleted } from '@/lib/seedData';

const generateId = () => Math.random().toString(36).substr(2, 9) + Date.now().toString(36);

const getStore = (entityName) => {
  const raw = localStorage.getItem(`sop_${entityName}`);
  return raw ? JSON.parse(raw) : [];
};

const setStore = (entityName, data) => {
  localStorage.setItem(`sop_${entityName}`, JSON.stringify(data));
};

const getCurrentCompanyId = () => {
  const session = localStorage.getItem('sop_session');
  return session ? JSON.parse(session).company_id : null;
};

const createEntityStore = (entityName) => ({
  filter: async (filters = {}, sort = null) => {
    const companyId = getCurrentCompanyId();
    let items = getStore(entityName);
    // Scope to current company
    if (companyId) {
      items = items.filter(item => item.company_id === companyId);
    }
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        items = items.filter(item => item[key] === value);
      }
    });
    if (sort) {
      const desc = sort.startsWith('-');
      const field = desc ? sort.slice(1) : sort;
      items = [...items].sort((a, b) => {
        const aVal = a[field] || '';
        const bVal = b[field] || '';
        return desc ? (aVal < bVal ? 1 : -1) : (aVal > bVal ? 1 : -1);
      });
    }
    return items;
  },

  create: async (data) => {
    const companyId = getCurrentCompanyId();
    const items = getStore(entityName);
    const newItem = {
      ...data,
      company_id: companyId,
      id: generateId(),
      created_date: new Date().toISOString(),
      updated_date: new Date().toISOString(),
    };
    items.push(newItem);
    setStore(entityName, items);
    return newItem;
  },

  update: async (id, data) => {
    const items = getStore(entityName);
    const index = items.findIndex(item => item.id === id);
    if (index === -1) throw new Error(`${entityName} not found`);
    items[index] = { ...items[index], ...data, updated_date: new Date().toISOString() };
    setStore(entityName, items);
    return items[index];
  },

  delete: async (id) => {
    const items = getStore(entityName);
    const filtered = items.filter(item => item.id !== id);
    setStore(entityName, filtered);
    markDeleted(id);
    return { success: true };
  },
});

// Image upload: convert file to base64 data URL stored locally
const uploadFile = async (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const base44 = {
  entities: {
    SOP: createEntityStore('SOP'),
    WorkOrder: createEntityStore('WorkOrder'),
    Department: createEntityStore('Department'),
    SOPPerformance: createEntityStore('SOPPerformance'),
  },
  auth: {
    me: async () => {
      const session = localStorage.getItem('sop_session');
      return session ? JSON.parse(session) : null;
    },
    logout: () => { localStorage.removeItem('sop_session'); },
    redirectToLogin: () => { window.location.href = '/login'; },
  },
  storage: {
    upload: uploadFile,
  },
  integrations: {
    Core: {
      UploadFile: async ({ file }) => {
        const url = await uploadFile(file);
        return { file_url: url };
      },
      InvokeLLM: async () => {
        return { content: 'AI generation is not available in local mode.' };
      },
    },
  },
};
