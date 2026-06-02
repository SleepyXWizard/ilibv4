import yaml from 'js-yaml';
import { store, Extension, ExtensionManifest } from './store';
import { genId, showToast, emitSourceUsed } from './lib';
import { showConfirm } from './confirmation';

// ═══════════════════════════════════════════
// EXPLORER'S GUILD — Extension Manager
// ═══════════════════════════════════════════

export function initGuild() {
  const btn = document.getElementById('guild-btn');
  if (btn) btn.addEventListener('click', openGuild);
}

export function openGuild() {
  const overlay = document.getElementById('guild-overlay');
  if (!overlay) return;
  renderGuildBody();
  overlay.classList.remove('hidden');
}

export function closeGuild() {
  document.getElementById('guild-overlay')?.classList.add('hidden');
}

function renderGuildBody() {
  const container = document.getElementById('guild-body');
  if (!container) return;

  const exts = store.extensions.extensions;

  container.innerHTML = `
    <div class="guild-header">
      <h3>Recruit a Scout</h3>
    </div>
    <div class="recruit-form">
      <input type="url" id="recruit-url" placeholder="Enter manifest URL (JSON or YAML)...">
      <button class="btn-primary" id="recruit-btn">🕊 Recruit</button>
    </div>
    <div class="settings-section">
      <div class="settings-section-title">Active Scouts (${exts.filter(e => e.active && !e.blacklisted).length})</div>
      <div class="source-list" id="guild-source-list">
        ${exts.length === 0 ? '<p style="color:var(--ink-faint);font-size:0.85rem;padding:20px 0">No scouts recruited yet. Add your first source above.</p>' : ''}
        ${exts.map(ext => renderSourceItem(ext)).join('')}
      </div>
    </div>
  `;

  container.closest('.modal-overlay')?.querySelector('.close-guild')?.addEventListener('click', closeGuild);

  document.getElementById('recruit-btn')?.addEventListener('click', () => {
    const input = document.getElementById('recruit-url') as HTMLInputElement;
    const url = input.value.trim();
    if (!url) { showToast('Enter a manifest URL', 'error'); return; }
    recruitScout(url);
    input.value = '';
  });

  document.querySelectorAll('.source-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.id!;
      store.toggleExtension(id);
      renderGuildBody();
    });
  });

  document.querySelectorAll('.source-blacklist').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = (btn as HTMLElement).dataset.id!;
      const ext = store.extensions.extensions.find(e => e.id === id);
      const isBlacklist = !ext?.blacklisted;
      const confirmed = await showConfirm(
        isBlacklist ? 'Blacklist this scout? It will no longer be available for searches.' : 'Remove blacklist from this scout?',
        isBlacklist ? '☠️ Blacklist Scout' : '🕊 Reinstate Scout'
      );
      if (!confirmed) return;
      if (isBlacklist) {
        store.blacklistExtension(id);
      } else {
        store.toggleExtension(id);
      }
      renderGuildBody();
    });
  });
}

function renderSourceItem(ext: Extension): string {
  const rClass = ext.reliability >= 70 ? 'high' : ext.reliability >= 40 ? 'medium' : 'low';
  return `
    <div class="source-item ${ext.blacklisted ? 'blacklisted' : ''}">
      <div class="source-icon">${ext.blacklisted ? '☠️' : ext.active ? '🔮' : '💤'}</div>
      <div class="source-info">
        <div class="source-name">${ext.manifest.name} <span class="source-badge">${ext.manifest.language}</span></div>
        <div class="source-meta">
          v${ext.manifest.version} • ${ext.manifest.categorySupport?.join(', ') || 'General'}
          ${ext.manifest.loginRequired ? '🔒 Login Required' : ''}
        </div>
        <div class="source-reliability">
          <span style="font-size:0.65rem;color:var(--ink-faint)">Reliability</span>
          <div class="reliability-bar"><div class="reliability-fill ${rClass}" style="width:${ext.reliability}%"></div></div>
          <span style="font-size:0.65rem;color:var(--ink-faint)">${ext.reliability}%</span>
        </div>
        <div class="source-meta">Last sync: ${ext.lastSync || 'Never'}</div>
      </div>
      <div class="source-actions">
        ${!ext.blacklisted ? `
          <button class="source-btn source-toggle" data-id="${ext.id}">${ext.active ? 'Rest' : 'Activate'}</button>
        ` : ''}
        <button class="source-btn source-blacklist" data-id="${ext.id}">${ext.blacklisted ? 'Unban' : 'Blacklist'}</button>
      </div>
    </div>
  `;
}

async function recruitScout(url: string) {
  showToast('Scout departing...', 'info', 2000);

  try {
    let manifest: ExtensionManifest | null = null;

    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      try {
        manifest = JSON.parse(text) as ExtensionManifest;
      } catch {
        manifest = yaml.load(text) as ExtensionManifest;
      }
    } catch (e) {
      showToast('Scout lost in the void. Check the URL.', 'error');
      return;
    }

    if (!manifest || !validateManifest(manifest)) {
      showToast('Invalid manifest. Missing required fields.', 'error');
      return;
    }

    const existing = store.extensions.extensions.find(e => e.manifest.name === manifest!.name);
    if (existing) {
      showToast(`Scout "${manifest.name}" already recruited.`, 'error');
      return;
    }

    const ext: Extension = {
      id: genId(),
      manifest,
      active: true,
      installedAt: new Date().toISOString(),
      lastSync: null,
      reliability: 80,
      blacklisted: false,
      url,
    };

    store.addExtension(ext);
    emitSourceUsed();
    showToast(`Scout "${manifest.name}" recruited!`, 'success');
    renderGuildBody();

  } catch {
    showToast('Scout failed to return. Try again later.', 'error');
  }
}

function validateManifest(m: Partial<ExtensionManifest>): m is ExtensionManifest {
  const required = ['name', 'baseUrl', 'searchEndpoint', 'chapterListParser', 'version', 'language', 'categorySupport', 'loginRequired'];
  for (const field of required) {
    if (m[field as keyof ExtensionManifest] === undefined) {
      console.warn(`Missing manifest field: ${field}`);
    }
  }
  return !!(m.name && m.baseUrl && m.searchEndpoint);
}
