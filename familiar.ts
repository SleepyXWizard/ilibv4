import { library, showToast } from './lib';
import { store, CompanionData, EquipmentItem, EquipmentSlot, StatKey } from './store';
import { showConfirm } from './confirmation';

// ═══════════════════════════════════════════
// THE FAMILIAR — Companion & Character System
// ═══════════════════════════════════════════

const STAGE_SPRITES: Record<string, string> = {
  novice: '🧙',
  adept: '🧙‍♂️',
  scholar: '🧙‍♀️',
  sage: '👑',
  archon: '🐉',
};

const STAGE_TITLES: Record<string, string> = {
  novice: 'Novice',
  adept: 'Adept',
  scholar: 'Scholar',
  sage: 'Sage',
  archon: 'Archon',
};

const SLOT_NAMES: Record<EquipmentSlot, string> = {
  weapon: 'Weapon',
  tome: 'Tome',
  robe: 'Robe',
  amulet: 'Amulet',
  ring: 'Ring',
  pet: 'Pet',
};

const SLOT_ICONS: Record<EquipmentSlot, string> = {
  weapon: '⚔',
  tome: '📖',
  robe: '🧥',
  amulet: '📿',
  ring: '💍',
  pet: '🦉',
};

const COSMETICS = [
  { id: 'glasses', name: 'Scholar Glasses', icon: '👓', unlock: () => totalPagesRead() >= 1000, desc: 'Read 1,000 pages' },
  { id: 'cloak', name: 'Hooded Cloak', icon: '🧥', unlock: () => currentStreak() >= 7, desc: '7-day streak' },
  { id: 'shapeshifter', name: 'Shapeshifter', icon: '🎭', unlock: () => uniqueGenres() >= 10, desc: '10 genres explored' },
  { id: 'throne', name: 'Bookshelf Throne', icon: '🪑', unlock: () => library.length >= 50, desc: '50 tomes collected' },
  { id: 'pet', name: 'Floating Pet', icon: '🦉', unlock: () => totalHoursRead() >= 100, desc: '100 hours read' },
  { id: 'compass', name: 'Explorer Compass', icon: '🧭', unlock: () => sourcesUsed() >= 5, desc: '5 sources used' },
  { id: 'sash', name: 'Marathon Sash', icon: '🎀', unlock: () => maxChapters() >= 500, desc: '500 chapter series' },
  { id: 'starlight', name: 'Starlight Aura', icon: '✨', unlock: () => lateNightReads() >= 10, desc: '10 midnight reads' },
];

// Helpers
function totalPagesRead(): number {
  return library.reduce((sum, i) => sum + (i.readingPosition || 0), 0);
}

function currentStreak(): number {
  try {
    const d = JSON.parse(localStorage.getItem('ilib_streak') || '{}');
    return d.current || 0;
  } catch { return 0; }
}

function uniqueGenres(): number {
  return new Set(library.flatMap(i => i.tags || [])).size;
}

function totalHoursRead(): number {
  const totalMinutes = store.companion.totalXp;
  return Math.floor(totalMinutes / 60);
}

function sourcesUsed(): number {
  return new Set(library.map(i => i.sourceId).filter(Boolean)).size +
    library.filter(i => i.tags?.includes('gutenberg')).length +
    library.filter(i => i.tags?.includes('standardebooks')).length;
}

function maxChapters(): number {
  return library.reduce((max, i) => Math.max(max, i.chapterProgress?.length || 0), 0);
}

function lateNightReads(): number {
  return library.filter(i => {
    const d = new Date(i.dateAdded);
    return d.getHours() >= 22;
  }).length;
}

// ═══════════════════════════════════════════
// FAMILIAR UI — Corner Widget
// ═══════════════════════════════════════════
export function initFamiliar() {
  const corner = document.getElementById('familiar-corner');
  if (!corner) return;

  // Opt-in check
  if (!store.companion.enabled && !localStorage.getItem('ilib_familiar_prompted')) {
    localStorage.setItem('ilib_familiar_prompted', 'true');
    showOptIn();
    return;
  }

  if (!store.companion.enabled) {
    corner.classList.add('hidden');
    return;
  }

  corner.classList.remove('hidden');
  renderFamiliarCorner();

  corner.addEventListener('click', openCharacterModal);

  // Listen for level up
  store.addEventListener('levelup', (e: Event) => {
    const detail = (e as CustomEvent).detail;
    showLevelUp(detail.level, detail.stage);
  });
}

function showOptIn() {
  const toast = document.createElement('div');
  toast.className = 'toast info';
  toast.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px">
      <span style="font-size:1.5rem">🧙</span>
      <div>
        <strong>A Familiar awaits you!</strong><br>
        <span style="font-size:0.8rem">A magical companion to track your journey.</span>
      </div>
      <button id="familiar-optin-yes" class="btn-primary" style="margin-left:auto;font-size:0.75rem">Accept</button>
      <button id="familiar-optin-no" class="btn-secondary" style="font-size:0.75rem">Decline</button>
    </div>
  `;
  document.getElementById('toast-container')?.appendChild(toast);

  document.getElementById('familiar-optin-yes')?.addEventListener('click', () => {
    store.setCompanion({ enabled: true });
    initFamiliar();
    toast.remove();
  });

  document.getElementById('familiar-optin-no')?.addEventListener('click', () => {
    store.setCompanion({ enabled: false });
    toast.remove();
  });
}

function renderFamiliarCorner() {
  const corner = document.getElementById('familiar-corner');
  if (!corner) return;

  const c = store.companion;
  const sprite = STAGE_SPRITES[c.stage] || STAGE_SPRITES.novice;

  corner.innerHTML = `
    <div class="familiar-sprite">
      <div class="sprite-body">${sprite}</div>
      <div class="sprite-level">Lv.${c.level}</div>
    </div>
  `;
}

// ═══════════════════════════════════════════
// CHARACTER MODAL — RPG Character Sheet
// ═══════════════════════════════════════════
let charTab: 'equipment' | 'inventory' | 'cosmetics' = 'equipment';

export function openCharacterModal() {
  const overlay = document.getElementById('character-overlay');
  if (!overlay) return;
  renderCharacterBody();
  overlay.classList.remove('hidden');
}

export function closeCharacterModal() {
  document.getElementById('character-overlay')?.classList.add('hidden');
}

function renderCharacterBody() {
  const body = document.getElementById('character-body');
  if (!body) return;

  const c = store.companion;
  const sprite = STAGE_SPRITES[c.stage] || STAGE_SPRITES.novice;
  const rank = STAGE_TITLES[c.stage] || 'Novice';
  const progress = store.levelProgress();
  const stats = store.getComputedStats();

  body.innerHTML = `
    <div class="character-layout">
      <!-- Left: Sprite + Equipment Slots -->
      <div class="character-sprite-area">
        <div class="character-sprite-large">${sprite}</div>
        <div class="character-name">${c.name}</div>
        <div class="character-rank">${rank} — Lv.${c.level}</div>

        <!-- Currency -->
        <div class="currency-bar" style="margin:8px 0">
          <div class="currency-pill">⚡ ${c.dust}</div>
          <div class="currency-pill">💎 ${c.shards}</div>
        </div>

        <!-- XP Bar -->
        <div class="xp-bar-wrap">
          <div class="xp-bar-labels">
            <span>XP: ${c.xp}</span>
            <span>Next: ${store.xpToNextLevel()}</span>
          </div>
          <div class="xp-bar-track">
            <div class="xp-bar-fill" style="width:${progress}%"></div>
          </div>
        </div>

        <!-- Equipment Slots -->
        <div class="character-slots">
          ${(Object.keys(SLOT_NAMES) as EquipmentSlot[]).map(slot => {
            const equippedId = c.equipped[slot];
            const equippedItem = equippedId ? c.inventory.find(i => i.id === equippedId) : null;
            return `
              <div class="character-slot ${equippedItem ? 'filled' : ''}" data-slot="${slot}" title="${SLOT_NAMES[slot]}">
                ${equippedItem ? equippedItem.icon : SLOT_ICONS[slot]}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Right: Stats + Tabs -->
      <div class="character-right">
        <!-- Stats Panel -->
        <div class="character-stats">
          ${(Object.keys(stats) as StatKey[]).map(key => `
            <div class="stat-row">
              <span class="stat-label">${key}</span>
              <div class="stat-bar">
                <div class="stat-fill" style="width:${Math.min(100, (stats[key] / 50) * 100)}%"></div>
              </div>
              <span class="stat-value">${stats[key]}</span>
            </div>
          `).join('')}
        </div>

        <!-- Tabs -->
        <div class="char-tabs">
          <button class="char-tab ${charTab === 'equipment' ? 'active' : ''}" data-tab="equipment">Equipped</button>
          <button class="char-tab ${charTab === 'inventory' ? 'active' : ''}" data-tab="inventory">Inventory (${c.inventory.length})</button>
          <button class="char-tab ${charTab === 'cosmetics' ? 'active' : ''}" data-tab="cosmetics">Cosmetics</button>
        </div>

        <div class="char-tab-content">
          ${renderCharTab()}
        </div>
      </div>
    </div>
  `;

  // Tab handlers
  body.querySelectorAll('.char-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      charTab = (btn as HTMLElement).dataset.tab as typeof charTab;
      renderCharacterBody();
    });
  });

  // Slot click handlers
  body.querySelectorAll('.character-slot').forEach(slot => {
    slot.addEventListener('click', () => {
      const slotName = (slot as HTMLElement).dataset.slot as EquipmentSlot;
      const equippedId = store.companion.equipped[slotName];
      if (equippedId) {
        // Unequip
        store.unequipItem(slotName);
        showToast(`Unequipped ${SLOT_NAMES[slotName]}`);
        renderCharacterBody();
      } else {
        // Switch to inventory tab filtered to this slot
        charTab = 'inventory';
        renderCharacterBody();
      }
    });
  });

  // Equip/unequip item handlers
  attachInventoryHandlers();
  attachCosmeticHandlers();
}

function renderCharTab(): string {
  const c = store.companion;
  switch (charTab) {
    case 'equipment': return renderEquippedTab();
    case 'inventory': return renderInventoryTab();
    case 'cosmetics': return renderCosmeticsTab();
  }
}

function renderEquippedTab(): string {
  const c = store.companion;
  const equippedItems = (Object.entries(c.equipped) as [EquipmentSlot, string | null][])
    .filter(([, id]) => id)
    .map(([slot, id]) => ({
      slot,
      item: c.inventory.find(i => i.id === id!)!
    }));

  if (!equippedItems.length) return '<p class="chart-empty">No equipment. Visit the Bazaar or check your Inventory.</p>';

  return `<div class="equipped-list">${equippedItems.map(({ slot, item }) => `
    <div class="equipped-item-card rarity-${item.rarity}">
      <div class="equipped-item-icon">${item.icon}</div>
      <div class="equipped-item-info">
        <div class="equipped-item-name">${item.name}</div>
        <div class="equipped-item-slot">${SLOT_NAMES[slot]}</div>
        <div class="equipped-item-stats">${renderItemStats(item.stats)}</div>
      </div>
      <button class="btn-secondary unequip-btn" data-id="${item.id}" style="font-size:0.75rem;padding:4px 10px">Unequip</button>
    </div>
  `).join('')}</div>`;
}

function renderInventoryTab(): string {
  const c = store.companion;
  if (!c.inventory.length) return '<p class="chart-empty">Inventory is empty. Visit the Bazaar!</p>';

  return `<div class="inventory-grid">${c.inventory.map(item => `
    <div class="inventory-item-card rarity-${item.rarity} ${item.equipped ? 'equipped' : ''}" data-id="${item.id}">
      <div class="inventory-item-icon">${item.icon}</div>
      <div class="inventory-item-name">${item.name}</div>
      <div class="inventory-item-rarity rarity-text-${item.rarity}">${item.rarity}</div>
      <div class="inventory-item-stats">${renderItemStats(item.stats)}</div>
      <div class="inventory-actions">
        ${!item.equipped ? `<button class="btn-primary equip-btn" data-id="${item.id}" style="font-size:0.7rem;padding:4px 8px">Equip</button>` : ''}
        <button class="btn-danger discard-btn" data-id="${item.id}" style="font-size:0.7rem;padding:4px 8px">Discard</button>
      </div>
    </div>
  `).join('')}</div>`;
}

function renderCosmeticsTab(): string {
  const c = store.companion;

  return `<div class="cosmetics-equip-grid">${COSMETICS.map(cos => {
    const unlocked = cos.unlock();
    const equipped = c.equippedCosmetics[cos.id];
    return `
      <div class="cosmetic-equip-item ${equipped ? 'equipped' : ''} ${!unlocked ? 'locked' : ''}" data-cosmetic="${cos.id}">
        <div class="cosmetic-equip-icon">${unlocked ? cos.icon : '🔒'}</div>
        <div class="cosmetic-equip-name">${cos.name}</div>
        ${!unlocked ? `<div style="font-size:0.6rem;color:var(--ink-faint)">${cos.desc}</div>` : ''}
      </div>
    `;
  }).join('')}</div>`;
}

function renderItemStats(stats: Record<StatKey, number>): string {
  const entries = Object.entries(stats).filter(([, v]) => v > 0) as [StatKey, number][];
  if (!entries.length) return '<span style="color:var(--ink-faint);font-size:0.7rem">—</span>';
  return entries.map(([k, v]) => `<span class="inventory-stat-tag">+${v} ${k.slice(0, 3)}</span>`).join('');
}

function attachInventoryHandlers() {
  const body = document.getElementById('character-body');
  if (!body) return;

  body.querySelectorAll('.equip-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = (btn as HTMLElement).dataset.id!;
      store.equipItem(id);
      showToast('Item equipped');
      renderCharacterBody();
    });
  });

  body.querySelectorAll('.unequip-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = (btn as HTMLElement).dataset.id!;
      const item = store.companion.inventory.find(i => i.id === id);
      if (item) {
        store.unequipItem(item.slot);
        showToast('Item unequipped');
        renderCharacterBody();
      }
    });
  });

  body.querySelectorAll('.discard-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = (btn as HTMLElement).dataset.id!;
      const item = store.companion.inventory.find(i => i.id === id);
      if (!item) return;
      const confirmed = await showConfirm(`Discard ${item.name}? This item will be lost forever.`, '🗑 Discard Item');
      if (!confirmed) return;
      store.removeInventoryItem(id);
      showToast('Item discarded');
      renderCharacterBody();
    });
  });
}

function attachCosmeticHandlers() {
  const body = document.getElementById('character-body');
  if (!body) return;

  body.querySelectorAll('.cosmetic-equip-item:not(.locked)').forEach(el => {
    el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.cosmetic!;
      const current = store.companion.equippedCosmetics[id];
      const updated = { ...store.companion.equippedCosmetics };
      if (current) {
        delete updated[id];
      } else {
        updated[id] = id;
      }
      store.setCompanion({ equippedCosmetics: updated });
      renderCharacterBody();
    });
  });
}

// ═══════════════════════════════════════════
// LEVEL UP OVERLAY
// ═══════════════════════════════════════════
function showLevelUp(level: number, stage: string) {
  const overlay = document.createElement('div');
  overlay.className = 'levelup-overlay';
  overlay.innerHTML = `
    <div class="levelup-particles" id="levelup-particles"></div>
    <div class="levelup-content">
      <div class="levelup-title">LEVEL UP!</div>
      <div style="font-size:3rem;margin:16px 0">${STAGE_SPRITES[stage] || '🧙'}</div>
      <div class="levelup-sub">Reached Level ${level} — ${STAGE_TITLES[stage] || 'Novice'}</div>
      <div style="font-size:0.8rem;color:var(--ink-muted);margin-top:8px">💎 +1 Mana Shard</div>
    </div>
  `;
  document.body.appendChild(overlay);

  // Particles
  const container = overlay.querySelector('#levelup-particles') as HTMLElement;
  if (container) {
    for (let i = 0; i < 30; i++) {
      const p = document.createElement('div');
      p.className = 'levelup-particle';
      const angle = (Math.PI * 2 * i) / 30;
      const dist = 100 + Math.random() * 200;
      p.style.cssText = `
        left: 50%; top: 50%;
        --tx: ${Math.cos(angle) * dist}px;
        --ty: ${Math.sin(angle) * dist}px;
        animation-delay: ${Math.random() * 0.3}s;
      `;
      container.appendChild(p);
    }
  }

  overlay.addEventListener('click', () => overlay.remove());
  setTimeout(() => overlay.remove(), 4000);
}
