// Runs on every app load. Fetches /seed.json and merges any SOPs/WorkOrders/Departments
// not already in localStorage. Existing records (by id) are never overwritten,
// so captured data (notes, measurements, photos) is always preserved.
// Deleted records are tracked in sop_deleted_ids so they are never re-seeded.

export function markDeleted(id) {
  const deleted = JSON.parse(localStorage.getItem('sop_deleted_ids') || '[]');
  if (!deleted.includes(id)) {
    deleted.push(id);
    localStorage.setItem('sop_deleted_ids', JSON.stringify(deleted));
  }
}

export async function seedLocalStorage() {
  try {
    const res = await fetch('/seed.json');
    if (!res.ok) return;
    const seed = await res.json();

    const deletedIds = new Set(JSON.parse(localStorage.getItem('sop_deleted_ids') || '[]'));

    const keys = {
      SOP: 'sop_SOP',
      WorkOrder: 'sop_WorkOrder',
      Department: 'sop_Department',
    };

    for (const [entity, storageKey] of Object.entries(keys)) {
      const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
      const existingIds = new Set(existing.map(r => r.id));
      const toAdd = (seed[entity] || []).filter(r => !existingIds.has(r.id) && !deletedIds.has(r.id));
      if (toAdd.length > 0) {
        localStorage.setItem(storageKey, JSON.stringify([...existing, ...toAdd]));
        console.log(`[seed] Added ${toAdd.length} new ${entity} records`);
      }
    }
  } catch (e) {
    console.warn('[seed] Could not load seed data:', e);
  }
}
