import { store, ThemeConfig } from './store';
import { showToast } from './lib';

// ═══════════════════════════════════════════
// THE WORKSHOP — Full UI Customization
// ═══════════════════════════════════════════

const PRESETS = [
  { id: 'arcane', name: 'Arcane', rune: '🔮' },
  { id: 'steam', name: 'Steam', rune: '⚙' },
  { id: 'forest', name: 'Forest', rune: '🌿' },
  { id: 'neon', name: 'Neon', rune: '⚡' },
  { id: 'royal', name: 'Royal', rune: '👑' },
  { id: 'void', name: 'Void', rune: '🌑' },
];

const PRIMARY_COLORS = [
  '#d4af37', '#b87333', '#5cb85c', '#00d4ff',
  '#ff6b6b', '#9b59b6', '#3498db', '#e67e22',
  '#1abc9c', '#e91e63',
];

const BG_TEXTURES = [
  { id: 'none', name: 'Clear Sky' },
  { id: 'parchment', name: 'Ancient Parchment' },
  { id: 'runes', name: 'Arcane Runes' },
  { id: 'stars', name: 'Starlight' },
];

const FONTS = [
  'Cinzel', 'Press Start 2P',
];

const DENSITIES = [
  { id: 'compact', name: 'Compact Shelves' },
  { id: 'comfortable', name: 'Bookends' },
  { id: 'cover-only', name: 'Floating Relics' },
];

const CARD_FRAMES = [
  { id: 'rounded', name: 'Rounded Relics' },
  { id: 'sharp', name: 'Sharp Tablets' },
  { id: 'parchment', name: 'Torn Parchment' },
  { id: 'holographic', name: 'Holographic' },
];

let loadouts: Record<string, ThemeConfig> = {};

export function initWorkshop() {
  loadLoadouts();
}

export function openWorkshop() {
  const overlay = document.getElementById('workshop-overlay');
  if (!overlay) return;
  renderWorkshopBody();
  overlay.classList.remove('hidden');
}

export function closeWorkshop() {
  document.getElementById('workshop-overlay')?.classList.add('hidden');
}

function loadLoadouts() {
  try {
    const raw = localStorage.getItem('ilib_workshop_loadouts');
    if (raw) loadouts = JSON.parse(raw);
  } catch { /* ignore */ }
}

function saveLoadouts() {
  localStorage.setItem('ilib_workshop_loadouts', JSON.stringify(loadouts));
}

function renderWorkshopBody() {
  const container = document.getElementById('workshop-body');
  if (!container) return;

  const t = store.theme;

  container.innerHTML = `
    <div class="workshop-preview">
      <div class="workshop-preview-title">🔮 Live Preview</div>
      <div class="preview-cards">
        <div class="preview-card">
          <div class="preview-card-title">The Hobbit</div>
          <div class="preview-card-meta">📜 Fantasy</div>
          <div class="preview-mini-track"><div class="preview-mini-fill" style="width:65%"></div></div>
        </div>
        <div class="preview-card" style="border-left-color:var(--spine-article)">
          <div class="preview-card-title">Clean Code</div>
          <div class="preview-card-meta">📄 Tech</div>
          <div class="preview-mini-track"><div class="preview-mini-fill" style="width:30%"></div></div>
        </div>
        <div class="preview-card" style="border-left-color:var(--spine-pdf)">
          <div class="preview-card-title">Design Patterns</div>
          <div class="preview-card-meta">📕 CS</div>
          <div class="preview-mini-track"><div class="preview-mini-fill" style="width:90%"></div></div>
        </div>
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">🔮</span> Theme Presets</div>
      <div class="workshop-control-desc">Choose your arcane foundation</div>
      <div class="workshop-presets">
        ${PRESETS.map(p => `
          <button class="preset-btn ${t.preset === p.id ? 'active' : ''}" data-preset="${p.id}">
            ${p.rune} ${p.name}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">💎</span> Essence Crystal (Primary)</div>
      <div class="workshop-control-desc">The primary accent color</div>
      <div class="color-picker-row">
        ${PRIMARY_COLORS.map(c => `
          <div class="color-swatch ${t.primaryColor === c ? 'active' : ''}" data-color="${c}" style="background:${c}"></div>
        `).join('')}
        <input type="color" id="workshop-primary-custom" value="${t.primaryColor}" style="width:32px;height:32px;border:none;border-radius:50%;cursor:pointer;">
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">🌙</span> Ambient Light</div>
      <div class="workshop-control-desc">Light, dark, or void</div>
      <div class="workshop-presets">
        <button class="preset-btn ${t.mode === 'dark' ? 'active' : ''}" data-mode="dark">🌙 Dark</button>
        <button class="preset-btn ${t.mode === 'light' ? 'active' : ''}" data-mode="light">☀️ Light</button>
        <button class="preset-btn ${t.mode === 'amoled' ? 'active' : ''}" data-mode="amoled">🌑 AMOLED</button>
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">🌌</span> Ambient Atmosphere</div>
      <div class="workshop-control-desc">Background texture overlay</div>
      <div class="workshop-presets">
        ${BG_TEXTURES.map(tx => `
          <button class="preset-btn ${t.bgTexture === tx.id ? 'active' : ''}" data-texture="${tx.id}">${tx.name}</button>
        `).join('')}
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">📝</span> Script Style</div>
      <div class="workshop-control-desc">Header typeface</div>
      <div class="workshop-presets">
        ${FONTS.map(f => `
          <button class="preset-btn ${t.fontDisplay === f ? 'active' : ''}" data-font="${f}" style="font-family:${f === 'Press Start 2P' ? "'Press Start 2P',monospace" : "'Cinzel',serif"}">${f}</button>
        `).join('')}
      </div>
      <div class="workshop-control-desc" style="margin-top:8px">Body Scale: <span id="font-scale-val">${t.fontScale}x</span></div>
      <input type="range" id="workshop-font-scale" min="0.8" max="1.3" step="0.05" value="${t.fontScale}" style="width:100%">
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">📚</span> Shelf Spacing</div>
      <div class="workshop-control-desc">How tightly the tomes are packed</div>
      <div class="workshop-presets">
        ${DENSITIES.map(d => `
          <button class="preset-btn ${t.gridDensity === d.id ? 'active' : ''}" data-density="${d.id}">${d.name}</button>
        `).join('')}
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">🖼</span> Item Frame</div>
      <div class="workshop-control-desc">The shape of your tomes</div>
      <div class="workshop-presets">
        ${CARD_FRAMES.map(f => `
          <button class="preset-btn ${t.cardFrame === f.id ? 'active' : ''}" data-frame="${f.id}">${f.name}</button>
        `).join('')}
      </div>
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">⏳</span> Time Dilation</div>
      <div class="workshop-control-desc">Animation speed multiplier</div>
      <div class="workshop-control-desc">Speed: <span id="anim-speed-val">${t.animSpeed}x</span></div>
      <input type="range" id="workshop-anim-speed" min="0.25" max="2" step="0.25" value="${t.animSpeed}" style="width:100%">
    </div>

    <div class="workshop-control">
      <div class="workshop-control-label"><span class="rune">💾</span> Saved Loadouts</div>
      <div class="workshop-control-desc">Save and recall theme configurations</div>
      <div class="workshop-loadouts" id="workshop-loadouts-list">
        ${renderLoadoutChips()}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <input type="text" id="loadout-name-input" placeholder="Loadout name..." style="flex:1">
        <button class="btn-primary" id="save-loadout-btn">Save</button>
      </div>
    </div>
  `;

  attachWorkshopHandlers();
}

function renderLoadoutChips(): string {
  const entries = Object.entries(loadouts);
  if (entries.length === 0) return '<span style="color:var(--ink-faint);font-size:0.8rem">No saved loadouts</span>';

  return entries.map(([name, config]) => `
    <div class="loadout-chip" data-loadout="${name}">
      ${name}
      <span class="remove-loadout" data-remove="${name}">✕</span>
    </div>
  `).join('');
}

function attachWorkshopHandlers() {
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = (btn as HTMLElement).dataset.preset as ThemeConfig['preset'];
      store.setTheme({ preset });
      updateActiveButtons();
      refreshPreview();
    });
  });

  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setTheme({ mode: (btn as HTMLElement).dataset.mode as ThemeConfig['mode'] });
      updateActiveButtons();
      refreshPreview();
    });
  });

  document.querySelectorAll('[data-color]').forEach(swatch => {
    swatch.addEventListener('click', () => {
      const color = (swatch as HTMLElement).dataset.color!;
      store.setTheme({ primaryColor: color });
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      refreshPreview();
    });
  });

  const customColor = document.getElementById('workshop-primary-custom') as HTMLInputElement;
  if (customColor) {
    customColor.addEventListener('input', () => {
      store.setTheme({ primaryColor: customColor.value });
      refreshPreview();
    });
  }

  document.querySelectorAll('[data-texture]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setTheme({ bgTexture: (btn as HTMLElement).dataset.texture as ThemeConfig['bgTexture'] });
      updateActiveButtons();
    });
  });

  document.querySelectorAll('[data-font]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setTheme({ fontDisplay: (btn as HTMLElement).dataset.font! });
      updateActiveButtons();
    });
  });

  const fontScaleInput = document.getElementById('workshop-font-scale') as HTMLInputElement;
  if (fontScaleInput) {
    fontScaleInput.addEventListener('input', () => {
      const val = parseFloat(fontScaleInput.value);
      document.getElementById('font-scale-val')!.textContent = val + 'x';
      store.setTheme({ fontScale: val });
    });
  }

  document.querySelectorAll('[data-density]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setTheme({ gridDensity: (btn as HTMLElement).dataset.density as ThemeConfig['gridDensity'] });
      updateActiveButtons();
    });
  });

  document.querySelectorAll('[data-frame]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setTheme({ cardFrame: (btn as HTMLElement).dataset.frame as ThemeConfig['cardFrame'] });
      updateActiveButtons();
    });
  });

  const animInput = document.getElementById('workshop-anim-speed') as HTMLInputElement;
  if (animInput) {
    animInput.addEventListener('input', () => {
      const val = parseFloat(animInput.value);
      document.getElementById('anim-speed-val')!.textContent = val + 'x';
      store.setTheme({ animSpeed: val });
    });
  }

  document.getElementById('save-loadout-btn')?.addEventListener('click', () => {
    const input = document.getElementById('loadout-name-input') as HTMLInputElement;
    const name = input.value.trim();
    if (!name) { showToast('Name your loadout', 'error'); return; }
    loadouts[name] = { ...store.theme };
    saveLoadouts();
    const list = document.getElementById('workshop-loadouts-list');
    if (list) list.innerHTML = renderLoadoutChips();
    attachLoadoutChipHandlers();
    showToast(`Loadout "${name}" saved`, 'success');
    input.value = '';
  });

  attachLoadoutChipHandlers();
}

function attachLoadoutChipHandlers() {
  document.querySelectorAll('.loadout-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).classList.contains('remove-loadout')) return;
      const name = (chip as HTMLElement).dataset.loadout!;
      const config = loadouts[name];
      if (config) {
        store.setTheme({ ...config });
        renderWorkshopBody();
        showToast(`Loadout "${name}" loaded`, 'success');
      }
    });
  });

  document.querySelectorAll('.remove-loadout').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = (btn as HTMLElement).dataset.remove!;
      delete loadouts[name];
      saveLoadouts();
      const list = document.getElementById('workshop-loadouts-list');
      if (list) list.innerHTML = renderLoadoutChips();
      attachLoadoutChipHandlers();
      showToast(`Loadout "${name}" removed`);
    });
  });
}

function updateActiveButtons() {
  renderWorkshopBody();
}

function refreshPreview() {
  const preview = document.querySelector('.workshop-preview');
  if (preview) {
    (preview as HTMLElement).style.transition = 'none';
    (preview as HTMLElement).style.transform = 'scale(0.98)';
    setTimeout(() => {
      (preview as HTMLElement).style.transition = 'transform 0.2s ease';
      (preview as HTMLElement).style.transform = 'scale(1)';
    }, 50);
  }
}
