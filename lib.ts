// ═══════════════════════════════════════════
// LIB — Core Utilities, Storage, Persistence
// ═══════════════════════════════════════════

export interface ILibItem {
  id: string;
  title: string;
  author: string;
  type: 'book' | 'article' | 'pdf' | 'video' | 'other';
  tags: string[];
  notes: string;
  progress: number;
  rating: number;
  favorite: boolean;
  dateAdded: string;
  lastRead: string | null;
  hasFile: boolean;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  quotes: IQuote[];
  readingPosition: number;
  coverUrl: string;
  sourceId: string;
  chapterProgress: string[];
}

export interface IQuote {
  text: string;
  date: string;
}

export const library: ILibItem[] = [];

export function loadLibrary() {
  try {
    const raw = localStorage.getItem('ilib_library');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        library.length = 0;
        library.push(...parsed);
      }
    }
  } catch (e) {
    console.error('Failed to load library:', e);
  }
}

export function saveLibrary() {
  try {
    localStorage.setItem('ilib_library', JSON.stringify(library));
  } catch (e) {
    console.error('Failed to save library:', e);
  }
}

export function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function escHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatBytes(n: number): string {
  if (n === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(n) / Math.log(k));
  return parseFloat((n / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// ═══════════════════════════════════════════
// STREAK
// ═══════════════════════════════════════════
export interface StreakData {
  current: number;
  best: number;
  lastRead: string | null;
}

export function getStreakData(): StreakData {
  try {
    const raw = localStorage.getItem('ilib_streak');
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { current: 0, best: 0, lastRead: null };
}

export function getStreakDataForStats(): StreakData {
  return getStreakData();
}

export function initStreak() {
  const data = getStreakData();
  const elCurrent = document.getElementById('streak-current');
  const elBest = document.getElementById('best-streak-val');
  if (elCurrent) elCurrent.textContent = String(data.current);
  if (elBest) elBest.textContent = String(data.best);
}

export function markReadToday() {
  const today = new Date().toISOString().slice(0, 10);
  const data = getStreakData();

  if (data.lastRead === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().slice(0, 10);

  if (data.lastRead === yStr) {
    data.current++;
  } else {
    data.current = 1;
  }

  if (data.current > data.best) data.best = data.current;
  data.lastRead = today;

  localStorage.setItem('ilib_streak', JSON.stringify(data));

  // Also log reading activity
  const log = getReadingLog();
  log[today] = (log[today] || 0) + 1;
  saveReadingLog(log);

  const elCurrent = document.getElementById('streak-current');
  if (elCurrent) elCurrent.textContent = String(data.current);
  const elBest = document.getElementById('best-streak-val');
  if (elBest) elBest.textContent = String(data.best);
}

// ═══════════════════════════════════════════
// READING LOG
// ═══════════════════════════════════════════
export function getReadingLog(): Record<string, number> {
  try {
    const raw = localStorage.getItem('ilib_reading_log');
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

export function saveReadingLog(log: Record<string, number>) {
  localStorage.setItem('ilib_reading_log', JSON.stringify(log));
}

export function loadReadingLog() {
  // Already handled by getReadingLog
}

// ═══════════════════════════════════════════
// THEME
// ═══════════════════════════════════════════
export function initTheme() {
  // Theme handled by store.applyTheme()
}

export function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('ilib_theme', next);
}

// ═══════════════════════════════════════════
// INDEXEDDB — File Storage
// ═══════════════════════════════════════════
const DB_NAME = 'ilib_files_v1';
const STORE_NAME = 'blobs';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

export async function saveFileBlob(id: string, blob: Blob | File) {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(blob, id);
    return new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.error('saveFileBlob failed:', e);
  }
}

export async function getFileBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    return new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteFileBlob(id: string) {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
  } catch (e) {
    console.error('deleteFileBlob failed:', e);
  }
}

// ═══════════════════════════════════════════
// PERSISTENT STORAGE
// ═══════════════════════════════════════════
export function initPersistentStorage() {
  if ('storage' in navigator && 'persist' in navigator.storage) {
    navigator.storage.persist().catch(() => {});
  }
}

export async function checkStorageEstimate(): Promise<{ used: number; quota: number } | null> {
  if ('storage' in navigator && 'estimate' in navigator.storage) {
    const est = await navigator.storage.estimate();
    if (est.usage !== undefined && est.quota !== undefined) {
      return { used: est.usage, quota: est.quota };
    }
  }
  return null;
}

// ═══════════════════════════════════════════
// PASSWORD / AUTO-LOCK
// ═══════════════════════════════════════════
export async function hashPassword(pwd: string): Promise<string> {
  const enc = new TextEncoder();
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(pwd));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function setPassword(pwd: string, hint: string) {
  const hash = await hashPassword(pwd);
  localStorage.setItem('ilib_password_hash', hash);
  if (hint) localStorage.setItem('ilib_password_hint', hint);
}

export async function verifyPassword(pwd: string): Promise<boolean> {
  const stored = localStorage.getItem('ilib_password_hash');
  if (!stored) return false;
  const hash = await hashPassword(pwd);
  return hash === stored;
}

export function hasPassword(): boolean {
  return !!localStorage.getItem('ilib_password_hash');
}

export function removePassword() {
  localStorage.removeItem('ilib_password_hash');
  localStorage.removeItem('ilib_password_hint');
}

export function getPasswordHint(): string {
  return localStorage.getItem('ilib_password_hint') || '';
}

export function getAutoLockMinutes(): number {
  try {
    return parseInt(localStorage.getItem('ilib_autolock') || '0');
  } catch { return 0; }
}

export function setAutoLockMinutes(mins: number) {
  localStorage.setItem('ilib_autolock', String(mins));
}

let autoLockTimer: number | null = null;

export function initAutoLock() {
  const mins = getAutoLockMinutes();
  if (!mins || !hasPassword()) return;

  function resetTimer() {
    if (autoLockTimer) clearTimeout(autoLockTimer);
    autoLockTimer = window.setTimeout(() => {
      const lockScreen = document.getElementById('lock-screen');
      if (lockScreen && lockScreen.classList.contains('hidden')) {
        lockScreen.classList.remove('hidden');
      }
    }, mins * 60 * 1000);
  }

  ['click', 'keydown', 'touchstart', 'scroll'].forEach(evt => {
    document.addEventListener(evt, resetTimer, { passive: true });
  });
  resetTimer();
}

export function resetAutoLock() {
  // Re-initializes the timer; called on unlock
  if (autoLockTimer) clearTimeout(autoLockTimer);
  autoLockTimer = null;
  initAutoLock();
}

// ═══════════════════════════════════════════
// EXTERNAL SEARCH CONSENT
// ═══════════════════════════════════════════
export function getExternalSearchConsent(): boolean {
  return localStorage.getItem('ilib_external_search_consent') === 'true';
}

export function setExternalSearchConsent(val: boolean) {
  localStorage.setItem('ilib_external_search_consent', val ? 'true' : 'false');
}

// ═══════════════════════════════════════════
// EXPORT / IMPORT
// ═══════════════════════════════════════════
export function exportLibrary(): string {
  return JSON.stringify({
    library,
    streak: getStreakData(),
    readingLog: getReadingLog(),
    version: 5,
  }, null, 2);
}

export async function importLibrary(json: string): Promise<boolean> {
  try {
    const data = JSON.parse(json);
    if (!data.library || !Array.isArray(data.library)) return false;

    library.length = 0;
    library.push(...data.library);
    saveLibrary();

    if (data.streak) localStorage.setItem('ilib_streak', JSON.stringify(data.streak));
    if (data.readingLog) localStorage.setItem('ilib_reading_log', JSON.stringify(data.readingLog));

    return true;
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════
export function showToast(message: string, type: 'success' | 'error' | 'info' = 'info', duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ═══════════════════════════════════════════
// XP / QUEST EMITTERS
// ═══════════════════════════════════════════
export function emitReadingTimeMinutes(minutes: number) {
  // Dispatch custom event for quest system
  document.dispatchEvent(new CustomEvent('arcane:reading-time', { detail: minutes }));
  // Award dust: 1 dust per 10 minutes
  document.dispatchEvent(new CustomEvent('arcane:award-dust', { detail: Math.floor(minutes / 10) }));
}

export function emitChapterRead(count: number) {
  document.dispatchEvent(new CustomEvent('arcane:chapter-read', { detail: count }));
}

export function emitPagesRead(count: number) {
  document.dispatchEvent(new CustomEvent('arcane:pages-read', { detail: count }));
}

export function emitBookAdded() {
  document.dispatchEvent(new CustomEvent('arcane:book-added'));
}

export function emitBookCompleted() {
  document.dispatchEvent(new CustomEvent('arcane:book-completed'));
}

export function emitSourceUsed() {
  document.dispatchEvent(new CustomEvent('arcane:source-used'));
}

export function emitStorePurchase() {
  document.dispatchEvent(new CustomEvent('arcane:store-purchase'));
}

export function emitQuestCompleted() {
  document.dispatchEvent(new CustomEvent('arcane:quest-completed'));
}

// ═══════════════════════════════════════════
// MIGRATION
// ═══════════════════════════════════════════
export function runMigration() {
  const currentVersion = parseInt(localStorage.getItem('ilib_version') || '0');

  if (currentVersion < 4) {
    // Legacy migration: ensure all items have required fields
    try {
      const raw = localStorage.getItem('ilib_library');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map((item: any) => ({
            ...item,
            quotes: item.quotes || [],
            readingPosition: item.readingPosition || 0,
            coverUrl: item.coverUrl || '',
            sourceId: item.sourceId || '',
            chapterProgress: item.chapterProgress || [],
          }));
          localStorage.setItem('ilib_library', JSON.stringify(migrated));
        }
      }
    } catch (e) {
      console.error('Migration v4 failed:', e);
    }
  }

  if (currentVersion < 5) {
    // v5 migration: add companion RPG fields
    try {
      const companionRaw = localStorage.getItem('ilib_companion');
      if (companionRaw) {
        const companion = JSON.parse(companionRaw);
        if (!companion.inventory) companion.inventory = [];
        if (!companion.equipped) companion.equipped = { weapon: null, tome: null, robe: null, amulet: null, ring: null, pet: null };
        if (!companion.baseStats) companion.baseStats = { wisdom: 10, luck: 10, memory: 10, speed: 10, charisma: 10 };
        if (typeof companion.dust !== 'number') companion.dust = 0;
        if (typeof companion.shards !== 'number') companion.shards = 0;
        localStorage.setItem('ilib_companion', JSON.stringify(companion));
      }

      // Initialize quests
      if (!localStorage.getItem('ilib_quests')) {
        localStorage.setItem('ilib_quests', JSON.stringify({ daily: [], weekly: [], achievements: [] }));
      }

      // Initialize store rotation
      if (!localStorage.getItem('ilib_store_rotation')) {
        localStorage.setItem('ilib_store_rotation', JSON.stringify({ lastRefresh: null, items: [] }));
      }
    } catch (e) {
      console.error('Migration v5 failed:', e);
    }
  }

  localStorage.setItem('ilib_version', '5');
}
