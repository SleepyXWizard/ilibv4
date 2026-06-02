import {
  toggleTheme, checkStorageEstimate, exportLibrary, importLibrary,
  hasPassword, setPassword, verifyPassword, removePassword, getPasswordHint,
  getAutoLockMinutes, setAutoLockMinutes, showToast
} from './lib';
import { store } from './store';
import { showPromptSecret } from './confirmation';

let currentChapter = 0;
const CHAPTERS = [
  { id: 'reader', rune: '📖', label: "Reader's Sanctum" },
  { id: 'network', rune: '🌐', label: 'Network of Realms' },
  { id: 'archivist', rune: '🔐', label: "Archivist's Seal" },
];

export function initSettings() {
  const btn = document.getElementById('settings-btn');
  if (btn) btn.addEventListener('click', openSettings);

  document.querySelectorAll('.close-settings').forEach(el => {
    el.addEventListener('click', closeSettings);
  });
  document.getElementById('settings-overlay')?.addEventListener('click', (e) => {
    if (e.target === document.getElementById('settings-overlay')) closeSettings();
  });
}

function openSettings() {
  currentChapter = 0;
  renderSettingsBody();
  document.getElementById('settings-overlay')?.classList.remove('hidden');
}

function closeSettings() {
  document.getElementById('settings-overlay')?.classList.add('hidden');
}

async function renderSettingsBody() {
  const container = document.getElementById('settings-body');
  if (!container) return;

  let tabsHtml = '<div class="tome-bookmark-tabs">';
  CHAPTERS.forEach((ch, i) => {
    tabsHtml += `
      <button class="tome-tab ${i === currentChapter ? 'active' : ''}" data-chapter="${i}">
        <span class="tab-rune">${ch.rune}</span>
        <span>${ch.label}</span>
      </button>
    `;
  });
  tabsHtml += '</div>';

  let chaptersHtml = '<div class="tome-chapters">';
  for (let i = 0; i < CHAPTERS.length; i++) {
    const ch = CHAPTERS[i];
    chaptersHtml += `<div class="tome-chapter ${i === currentChapter ? 'active' : ''}" data-chapter-content="${i}">`;
    chaptersHtml += await renderChapter(ch.id);
    chaptersHtml += '</div>';
  }
  chaptersHtml += '</div>';

  container.innerHTML = tabsHtml + chaptersHtml;

  container.querySelectorAll('.tome-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const idx = parseInt((tab as HTMLElement).dataset.chapter || '0');
      currentChapter = idx;
      container.querySelectorAll('.tome-tab').forEach((t, i) => t.classList.toggle('active', i === idx));
      container.querySelectorAll('.tome-chapter').forEach((c, i) => c.classList.toggle('active', i === idx));
    });
  });

  attachChapterHandlers();
}

async function renderChapter(id: string): Promise<string> {
  switch (id) {
    case 'reader': return renderReaderChapter();
    case 'network': return renderNetworkChapter();
    case 'archivist': return renderArchivistChapter();
    default: return '';
  }
}

function loadReaderPrefs(): Record<string, any> {
  try {
    return JSON.parse(localStorage.getItem('ilib_reader_prefs') || '{}');
  } catch { return {}; }
}

function saveReaderPrefs(prefs: Record<string, any>) {
  const current = loadReaderPrefs();
  localStorage.setItem('ilib_reader_prefs', JSON.stringify({ ...current, ...prefs }));
}

function renderReaderChapter(): string {
  const prefs = loadReaderPrefs();
  const dir = prefs.direction || 'ltr';
  const trans = prefs.transition || 'fade';
  const webtoon = prefs.webtoon ? 'checked' : '';
  const autoscroll = prefs.autoscroll ? 'checked' : '';
  const wake = prefs.wake ? 'checked' : '';
  return `
    <div class="settings-section">
      <div class="settings-section-title">Reading Direction</div>
      <div class="settings-row">
        <div>
          <label>Direction</label>
          <p class="settings-desc">Left-to-right or right-to-left</p>
        </div>
        <select id="reader-direction">
          <option value="ltr" ${dir === 'ltr' ? 'selected' : ''}>Left to Right</option>
          <option value="rtl" ${dir === 'rtl' ? 'selected' : ''}>Right to Left</option>
        </select>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Transition Spells</div>
      <div class="settings-row">
        <div>
          <label>Page Transition</label>
          <p class="settings-desc">The arcane animation between pages</p>
        </div>
        <select id="reader-transition">
          <option value="fade" ${trans === 'fade' ? 'selected' : ''}>Mist Veil (Fade)</option>
          <option value="slide" ${trans === 'slide' ? 'selected' : ''}>Wind Rush (Slide)</option>
          <option value="none" ${trans === 'none' ? 'selected' : ''}>Instant</option>
        </select>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Webtoon Mode</div>
      <div class="settings-row">
        <div>
          <label>Infinite Dungeon Descent</label>
          <p class="settings-desc">Continuous vertical scrolling mode</p>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="reader-webtoon" ${webtoon}>
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Auto-Scroll</div>
      <div class="settings-row">
        <div>
          <label>Wind Spirit</label>
          <p class="settings-desc">Automatically scroll the page</p>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="reader-autoscroll" ${autoscroll}>
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Screen Wake</div>
      <div class="settings-row">
        <div>
          <label>Keep Screen Awake</label>
          <p class="settings-desc">Prevent device sleep while reading</p>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="reader-wake" ${wake}>
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>
  `;
}

async function renderNetworkChapter(): Promise<string> {
  const estimate = await checkStorageEstimate();
  const storageText = estimate
    ? `${(estimate.used / 1024 / 1024).toFixed(1)} MB / ${(estimate.quota / 1024 / 1024).toFixed(0)} MB`
    : 'Unknown';

  return `
    <div class="settings-section">
      <div class="settings-section-title">Timeout</div>
      <div class="settings-row">
        <div>
          <label>Request Timeout</label>
          <p class="settings-desc">Seconds before a request fails</p>
        </div>
        <select id="network-timeout">
          <option value="10">10 seconds</option>
          <option value="30" selected>30 seconds</option>
          <option value="60">60 seconds</option>
        </select>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Caravan Size (Parallel Threads)</div>
      <div class="settings-row">
        <div>
          <label>Concurrent Requests</label>
          <p class="settings-desc">1-6 parallel connections</p>
        </div>
        <select id="network-threads">
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3" selected>3</option>
          <option value="4">4</option>
          <option value="5">5</option>
          <option value="6">6</option>
        </select>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Storage Treasury</div>
      <div class="settings-row">
        <div>
          <label>Storage Used</label>
          <p class="settings-desc" id="settings-storage">${storageText}</p>
        </div>
      </div>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Decay Curse (Auto-Cleanup)</div>
      <div class="settings-row">
        <div>
          <label>Remove finished downloads</label>
          <p class="settings-desc">Auto-delete files for completed books</p>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="scribe-cleanup">
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>
  `;
}

function renderArchivistChapter(): string {
  const hasPwd = hasPassword();
  const hint = getPasswordHint() || '';
  const autoLock = getAutoLockMinutes();

  return `
    <div class="settings-section">
      <div class="settings-section-title">Soul Crystal (Backup)</div>
      <div class="settings-row">
        <div>
          <label>Export Archive</label>
          <p class="settings-desc">Download as JSON backup</p>
        </div>
        <button class="btn-secondary" id="export-library">↓ Export</button>
      </div>
      <div class="settings-row">
        <div>
          <label>Restore Archive</label>
          <p class="settings-desc">Import from JSON backup</p>
        </div>
        <button class="btn-secondary" id="import-library-btn">↑ Import</button>
        <input type="file" id="import-file-input" style="display:none" accept=".json">
      </div>
    </div>

    <div class="settings-section">
      <div class="settings-section-title">The Seal (Password)</div>
      ${!hasPwd ? `
        <div class="settings-row">
          <div>
            <label>Password Protection</label>
            <p class="settings-desc">Lock the archive with a seal</p>
          </div>
          <button class="btn-secondary" id="show-password-form">Set Seal</button>
        </div>
        <div id="password-form-container" style="display:none;margin-top:12px;">
          <div class="settings-password-form">
            <div class="form-group">
              <label>Password</label>
              <input type="password" id="settings-new-password" placeholder="Min 4 characters">
            </div>
            <div class="form-group">
              <label>Confirm</label>
              <input type="password" id="settings-confirm-password">
            </div>
            <div class="form-group">
              <label>Hint (optional)</label>
              <input type="text" id="settings-password-hint" placeholder="Something to remind you...">
            </div>
            <div class="settings-btn-row">
              <button class="btn-primary" id="save-password">Set Seal</button>
              <button class="btn-secondary" id="cancel-password">Cancel</button>
            </div>
          </div>
        </div>
      ` : `
        <div class="settings-row">
          <div>
            <label>Password Protection</label>
            <p class="settings-desc">Archive is sealed ${hint ? `— Hint: "${hint}"` : ''}</p>
          </div>
          <button class="btn-danger" id="remove-password">Break Seal</button>
        </div>
        <div class="settings-password-form" style="margin-top:12px;">
          <div class="form-group">
            <label>Current Password</label>
            <input type="password" id="settings-current-password">
          </div>
          <div class="form-group">
            <label>New Password</label>
            <input type="password" id="settings-new-password-change">
          </div>
          <div class="form-group">
            <label>Confirm</label>
            <input type="password" id="settings-confirm-password-change">
          </div>
          <div class="settings-btn-row">
            <button class="btn-primary" id="change-password">Change</button>
          </div>
        </div>
      `}
      <div class="settings-row" style="margin-top:12px;">
        <div>
          <label>Auto-Lock</label>
          <p class="settings-desc">Seal after inactivity</p>
        </div>
        <select id="settings-autolock">
          <option value="0" ${autoLock === 0 ? 'selected' : ''}>Never</option>
          <option value="5" ${autoLock === 5 ? 'selected' : ''}>5 min</option>
          <option value="15" ${autoLock === 15 ? 'selected' : ''}>15 min</option>
          <option value="30" ${autoLock === 30 ? 'selected' : ''}>30 min</option>
          <option value="60" ${autoLock === 60 ? 'selected' : ''}>1 hour</option>
        </select>
      </div>
    </div>

    <div class="settings-section">
      <div class="settings-section-title" style="color:var(--danger)">The Void (Danger Zone)</div>
      <div class="settings-danger-zone">
        <div class="settings-row" style="padding:0">
          <div>
            <label>Clear All Data</label>
            <p class="settings-desc">Erase everything — this cannot be undone</p>
          </div>
        </div>
        <div class="form-group" style="margin-top:12px">
          <input type="text" id="settings-clear-confirm" placeholder="Type DELETE to confirm">
        </div>
        <div class="settings-btn-row">
          <button class="btn-danger" id="clear-all-data">🗑 Erase Everything</button>
        </div>
      </div>
    </div>
  `;
}

function attachChapterHandlers() {
  // Password
  document.getElementById('show-password-form')?.addEventListener('click', () => {
    const el = document.getElementById('password-form-container');
    if (el) el.style.display = 'block';
  });

  document.getElementById('cancel-password')?.addEventListener('click', () => {
    const el = document.getElementById('password-form-container');
    if (el) el.style.display = 'none';
  });

  document.getElementById('save-password')?.addEventListener('click', async () => {
    const pwd = (document.getElementById('settings-new-password') as HTMLInputElement).value;
    const confirm = (document.getElementById('settings-confirm-password') as HTMLInputElement).value;
    const hint = (document.getElementById('settings-password-hint') as HTMLInputElement).value;
    if (pwd.length < 4) { showToast('Seal requires at least 4 runes', 'error'); return; }
    if (pwd !== confirm) { showToast('The runes do not match', 'error'); return; }
    await setPassword(pwd, hint);
    showToast('Seal inscribed', 'success');
    renderSettingsBody();
  });

  document.getElementById('remove-password')?.addEventListener('click', async () => {
    const pwd = await showPromptSecret('Speak the current seal to break it:', '🔓 Break Seal');
    if (!pwd) return;
    if (await verifyPassword(pwd)) {
      removePassword();
      showToast('Seal broken', 'success');
      renderSettingsBody();
    } else {
      showToast('Incorrect seal', 'error');
    }
  });

  document.getElementById('change-password')?.addEventListener('click', async () => {
    const current = (document.getElementById('settings-current-password') as HTMLInputElement).value;
    const newPwd = (document.getElementById('settings-new-password-change') as HTMLInputElement).value;
    const confirm = (document.getElementById('settings-confirm-password-change') as HTMLInputElement).value;
    if (!await verifyPassword(current)) { showToast('Current seal incorrect', 'error'); return; }
    if (newPwd.length < 4) { showToast('Seal too short', 'error'); return; }
    if (newPwd !== confirm) { showToast('Runes do not match', 'error'); return; }
    await setPassword(newPwd, '');
    showToast('Seal changed', 'success');
    renderSettingsBody();
  });

  document.getElementById('settings-autolock')?.addEventListener('change', (e) => {
    setAutoLockMinutes(parseInt((e.target as HTMLSelectElement).value));
    showToast('Auto-lock saved');
  });

  // Reader preference change handlers
  document.getElementById('reader-direction')?.addEventListener('change', (e) => {
    saveReaderPrefs({ direction: (e.target as HTMLSelectElement).value });
    showToast('Reading direction saved');
  });
  document.getElementById('reader-transition')?.addEventListener('change', (e) => {
    saveReaderPrefs({ transition: (e.target as HTMLSelectElement).value });
    showToast('Transition spell saved');
  });
  document.getElementById('reader-webtoon')?.addEventListener('change', (e) => {
    saveReaderPrefs({ webtoon: (e.target as HTMLInputElement).checked });
    showToast('Webtoon mode saved');
  });
  document.getElementById('reader-autoscroll')?.addEventListener('change', (e) => {
    saveReaderPrefs({ autoscroll: (e.target as HTMLInputElement).checked });
    showToast('Auto-scroll saved');
  });
  document.getElementById('reader-wake')?.addEventListener('change', (e) => {
    saveReaderPrefs({ wake: (e.target as HTMLInputElement).checked });
    showToast('Screen wake saved');
  });

  // Export/Import
  document.getElementById('export-library')?.addEventListener('click', () => {
    const json = exportLibrary();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arcane_archive_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Soul crystal exported', 'success');
  });

  document.getElementById('import-library-btn')?.addEventListener('click', () => {
    document.getElementById('import-file-input')?.click();
  });

  document.getElementById('import-file-input')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const success = await importLibrary(text);
      if (success) {
        showToast('Archive restored! Refreshing...', 'success');
        setTimeout(() => window.location.reload(), 800);
      } else {
        showToast('Corrupted soul crystal', 'error');
      }
    } catch {
      showToast('Failed to restore', 'error');
    }
  });

  // Clear all data
  document.getElementById('clear-all-data')?.addEventListener('click', () => {
    const confirm = (document.getElementById('settings-clear-confirm') as HTMLInputElement).value;
    if (confirm !== 'DELETE') {
      showToast('Type DELETE to confirm', 'error');
      return;
    }
    localStorage.clear();
    indexedDB.deleteDatabase('ilib_files_v1');
    showToast('All data cast into the void. Reloading...');
    setTimeout(() => window.location.reload(), 1000);
  });
}
