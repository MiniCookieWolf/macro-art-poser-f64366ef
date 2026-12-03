import { clonePose } from '../rig/unifiedRig.js';

/**
 * Custom Pose Library Builder & Persistence Manager
 * Lets users create, categorize, thumbnail, search, favorite, edit,
 * import, and export their own reusable Pose & Hand Pose Libraries.
 */

const STORAGE_KEY = 'macroartposer_custom_pose_library_v1';

export function loadCustomPoses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPoses(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Could not save custom pose library to localStorage:', err);
  }
}

export function addCustomPose({
  name,
  category = 'Custom',
  tags = [],
  notes = '',
  pose,
  thumbnail = null,
  source = 'Manual',
}) {
  const list = loadCustomPoses();
  const entry = {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: (name || 'Untitled Pose').trim(),
    category: (category || 'Custom').trim(),
    tags: Array.isArray(tags)
      ? tags
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
    notes: String(notes || '').trim(),
    source,
    favorite: false,
    createdAt: new Date().toISOString(),
    thumbnail,
    pose: clonePose(pose),
  };
  list.unshift(entry);
  saveCustomPoses(list);
  return entry;
}

export function updateCustomPose(id, patch) {
  const list = loadCustomPoses();
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  saveCustomPoses(list);
  return list[idx];
}

export function deleteCustomPose(id) {
  const list = loadCustomPoses().filter((p) => p.id !== id);
  saveCustomPoses(list);
  return list;
}

export function exportCustomLibraryJson() {
  const list = loadCustomPoses();
  return JSON.stringify(
    {
      format: 'macroartposer-pose-library',
      version: 1,
      exportedAt: new Date().toISOString(),
      count: list.length,
      poses: list,
    },
    null,
    2
  );
}

export function importCustomLibraryJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  const incoming = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.poses)
      ? parsed.poses
      : parsed?.pose?.bones
        ? [parsed]
        : [];

  if (incoming.length === 0) {
    throw new Error('No valid poses found in the JSON file.');
  }

  const existing = loadCustomPoses();
  const existingIds = new Set(existing.map((p) => p.id));
  let added = 0;

  for (const item of incoming) {
    if (!item?.pose?.bones) continue;
    const id = item.id && !existingIds.has(item.id)
      ? item.id
      : `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    existingIds.add(id);
    existing.unshift({
      id,
      name: item.name || 'Imported Pose',
      category: item.category || 'Imported',
      tags: Array.isArray(item.tags) ? item.tags : [],
      notes: item.notes || '',
      source: item.source || 'Imported',
      favorite: Boolean(item.favorite),
      createdAt: item.createdAt || new Date().toISOString(),
      thumbnail: item.thumbnail || null,
      pose: clonePose(item.pose),
    });
    added++;
  }

  saveCustomPoses(existing);
  return { added, total: existing.length };
}
