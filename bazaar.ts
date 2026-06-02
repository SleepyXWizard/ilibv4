import { store, ThemeConfig, EquipmentItem, Rarity, EquipmentSlot, StatKey } from './store';
import { genId, showToast, emitStorePurchase } from './lib';
import { showPrompt } from './confirmation';

// ═══════════════════════════════════════════
// THE ARCANE BAZAAR — Store System
// ═══════════════════════════════════════════

interface StoreRotation {
  lastRefresh: string | null;
  equipment: EquipmentItem[];
  cosmetics: StoreCosmetic[];
  themes: StoreTheme[];
  consumables: StoreConsumable[];
}

interface StoreCosmetic {
  id: string;
  name: string;
  icon: string;
  description: string;
  priceDust: number;
  priceShards: number;
}

interface StoreTheme {
  id: string;
  name: string;
  presetId: string;
  description: string;
  priceShards: number;
}

interface StoreConsumable {
  id: string;
  name: string;
  icon: string;
  description: string;
  effect: 'xp_boost' | 'rename';
  value: number;
  priceDust: number;
}

const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 40, uncommon: 25, rare: 15, epic: 12, legendary: 6, mythic: 2,
};

const RARITY_PRICES: Record<Rarity, number> = {
  common: 50, uncommon: 100, rare: 250, epic: 500, legendary: 1000, mythic: 2000,
};

const EQUIPMENT_NAMES: Record<EquipmentSlot, string[]> = {
  weapon: ['Iron Wand', 'Crystal Staff', 'Void Dagger', 'Flame Rod', 'Thunder Scepter', 'Shadow Blade'],
  tome: ['Beginner\'s Grimoire', 'Encyclopedia Arcana', 'Codex of Shadows', 'Book of Light', 'Forbidden Volume', 'Star Chart'],
  robe: ['Apprentice Cloak', 'Mystic Vestments', 'Shadow Mantle', 'Starweave Robe', 'Dragonscale Coat', 'Ethereal Garb'],
  amulet: ['Copper Pendant', 'Silver Locket', 'Crystal Prism', 'Dragon Eye', 'Phoenix Feather', 'Void Stone'],
  ring: ['Simple Band', 'Ruby Signet', 'Sapphire Loop', 'Emerald Circle', 'Gold Crown Ring', 'Obsidian Seal'],
  pet: ['Dust Moth', 'Crystal Moth', 'Star Owl', 'Void Cat', 'Phoenix Chick', 'Dragon Whelp'],
};

const EQUIPMENT_ICONS: Record<EquipmentSlot, string[]> = {
  weapon: ['🪄', '🔮', '🗡', '🔥', '⚡', '🌑'],
  tome: ['📖', '📚', '📓', '✨', '⛔', '🌟'],
  robe: ['🧥', '👘', '🖤', '✨', '🐉', '👻'],
  amulet: ['📿', '💎', '💠', '🐲', '🪶', '🌑'],
  ring: ['💍', '♦', '🔷', '🔹', '👑', '⬛'],
  pet: ['🦋', '💎', '🦉', '🐈‍⬛', '🐦', '🐉'],
};

const STAT_NAMES: StatKey[] = ['wisdom', 'luck', 'memory', 'speed', 'charisma'];

function pickWeightedRarity(): Rarity {
  const total = Object.values(RARITY_WEIGHTS).reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (const [rarity, weight] of Object.entries(RARITY_WEIGHTS) as [Rarity, number][]) {
    roll -= weight;
    if (roll <= 0) return rarity;
  }
  return 'common';
}

function generateRandomStats(rarity: Rarity): Record<StatKey, number> {
  const multiplier: Record<Rarity, number> = {
    common: 1, uncommon: 2, rare: 4, epic: 7, legendary: 12, mythic: 20,
  };
  const m = multiplier[rarity];
  const stats: Record<StatKey, number> = { wisdom: 0, luck: 0, memory: 0, speed: 0, charisma: 0 };
  // Pick 1-3 stats to boost
  const count = 1 + Math.floor(Math.random() * 3);
  const shuffled = [...STAT_NAMES].sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) {
    stats[shuffled[i]] = Math.floor(m * (0.5 + Math.random()));
  }
  return stats;
}

function generateEquipmentItem(): EquipmentItem {
  const slots = Object.keys(EQUIPMENT_NAMES) as EquipmentSlot[];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const rarity = pickWeightedRarity();
  const names = EQUIPMENT_NAMES[slot];
  const icons = EQUIPMENT_ICONS[slot];
  const idx = Math.floor(Math.random() * names.length);
  const name = names[idx];
  const icon = icons[idx];

  return {
    id: genId(),
    name,
    slot,
    rarity,
    icon,
    description: `A ${rarity} ${slot} that radiates ${STAT_NAMES[Math.floor(Math.random() * STAT_NAMES.length)]}.`,
    stats: generateRandomStats(rarity),
    equipped: false,
  };
}

function loadRotation(): StoreRotation {
  try {
    const raw = localStorage.getItem('ilib_store_rotation');
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { lastRefresh: null, equipment: [], cosmetics: [], themes: [], consumables: [] };
}

function saveRotation(rot: StoreRotation) {
  localStorage.setItem('ilib_store_rotation', JSON.stringify(rot));
}

function shouldRefresh(rot: StoreRotation): boolean {
  if (!rot.lastRefresh) return true;
  const last = new Date(rot.lastRefresh);
  const now = new Date();
  return last.toDateString() !== now.toDateString();
}

function generateRotation(): StoreRotation {
  const equipment: EquipmentItem[] = [];
  for (let i = 0; i < 6; i++) {
    equipment.push(generateEquipmentItem());
  }

  const cosmetics: StoreCosmetic[] = [
    { id: genId(), name: 'Fox Spirit', icon: '🦊', description: 'A cunning fox spirit form', priceDust: 500, priceShards: 5 },
    { id: genId(), name: 'Dragon Form', icon: '🐉', description: 'Mighty dragon appearance', priceDust: 800, priceShards: 8 },
    { id: genId(), name: 'Ghost Cloak', icon: '👻', description: 'Ethereal ghostly visage', priceDust: 400, priceShards: 4 },
  ];

  const themes: StoreTheme[] = [
    { id: genId(), name: 'Deep Ocean', presetId: 'neon', description: 'Abyssal blue depths theme', priceShards: 10 },
    { id: genId(), name: 'Autumn Court', presetId: 'royal', description: 'Golden autumn royalty', priceShards: 10 },
    { id: genId(), name: 'Wilderness', presetId: 'forest', description: 'Deep forest pathways', priceShards: 10 },
  ];

  const consumables: StoreConsumable[] = [
    { id: genId(), name: 'XP Scroll', icon: '📜', description: 'Grants +100 XP instantly', effect: 'xp_boost', value: 100, priceDust: 200 },
    { id: genId(), name: 'Rename Token', icon: '🏷', description: 'Rename your familiar', effect: 'rename', value: 1, priceDust: 100 },
    { id: genId(), name: 'XP Scroll (Large)', icon: '📜', description: 'Grants +500 XP instantly', effect: 'xp_boost', value: 500, priceDust: 800 },
  ];

  return {
    lastRefresh: new Date().toISOString(),
    equipment,
    cosmetics,
    themes,
    consumables,
  };
}

export function ensureFreshRotation() {
  const rot = loadRotation();
  if (shouldRefresh(rot)) {
    const fresh = generateRotation();
    saveRotation(fresh);
  }
}

// ═══════════════════════════════════════════
// UI RENDERING
// ═══════════════════════════════════════════
export function openStore() {
  ensureFreshRotation();
  const overlay = document.getElementById('store-overlay');
  if (!overlay) return;
  renderStoreBody();
  overlay.classList.remove('hidden');
}

export function closeStore() {
  document.getElementById('store-overlay')?.classList.add('hidden');
}

let storeTab: 'equipment' | 'cosmetics' | 'themes' | 'consumables' = 'equipment';

function renderStoreBody() {
  const container = document.getElementById('store-body');
  if (!container) return;
  const rot = loadRotation();
  const c = store.companion;

  container.innerHTML = `
    <div class="currency-bar" style="margin-bottom:16px">
      <div class="currency-pill">⚡ ${c.dust} Dust</div>
      <div class="currency-pill">💎 ${c.shards} Shards</div>
    </div>
    <div class="store-tabs">
      <button class="store-tab ${storeTab === 'equipment' ? 'active' : ''}" data-tab="equipment">⚔ Equipment</button>
      <button class="store-tab ${storeTab === 'cosmetics' ? 'active' : ''}" data-tab="cosmetics">👤 Cosmetics</button>
      <button class="store-tab ${storeTab === 'themes' ? 'active' : ''}" data-tab="themes">🎨 Themes</button>
      <button class="store-tab ${storeTab === 'consumables' ? 'active' : ''}" data-tab="consumables">🧪 Consumables</button>
    </div>
    <div class="store-content" id="store-content">
      ${renderStoreTab()}
    </div>
  `;

  // Tab handlers
  container.querySelectorAll('.store-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      storeTab = (btn as HTMLElement).dataset.tab as typeof storeTab;
      renderStoreBody();
    });
  });

  // Buy handlers
  attachBuyHandlers(rot);
}

function renderStoreTab(): string {
  const rot = loadRotation();
  switch (storeTab) {
    case 'equipment': return renderEquipmentTab(rot.equipment);
    case 'cosmetics': return renderCosmeticsTab(rot.cosmetics);
    case 'themes': return renderThemesTab(rot.themes);
    case 'consumables': return renderConsumablesTab(rot.consumables);
  }
}

function renderEquipmentTab(items: EquipmentItem[]): string {
  if (!items.length) return '<p class="chart-empty">No items available today.</p>';
  return `<div class="store-grid">${items.map(item => `
    <div class="store-item-card rarity-${item.rarity}" data-id="${item.id}" data-type="equipment">
      <div class="store-item-icon">${item.icon}</div>
      <div class="store-item-name">${item.name}</div>
      <div class="store-item-rarity rarity-text-${item.rarity}">${item.rarity}</div>
      <div class="store-item-desc">${item.description}</div>
      <div class="store-item-stats">${renderItemStats(item.stats)}</div>
      <div class="store-item-price">⚡ ${RARITY_PRICES[item.rarity]}</div>
      <button class="btn-primary store-buy-btn" data-id="${item.id}" data-type="equipment" data-price="${RARITY_PRICES[item.rarity]}">Buy</button>
    </div>
  `).join('')}</div>`;
}

function renderItemStats(stats: Record<StatKey, number>): string {
  const entries = Object.entries(stats).filter(([, v]) => v > 0) as [StatKey, number][];
  if (!entries.length) return '<span style="color:var(--ink-faint);font-size:0.7rem">No stat bonuses</span>';
  return entries.map(([k, v]) => `<span class="store-stat-tag">+${v} ${k}</span>`).join('');
}

function renderCosmeticsTab(items: StoreCosmetic[]): string {
  if (!items.length) return '<p class="chart-empty">No cosmetics available today.</p>';
  return `<div class="store-grid">${items.map(item => `
    <div class="store-item-card" data-id="${item.id}" data-type="cosmetic">
      <div class="store-item-icon" style="font-size:2.5rem">${item.icon}</div>
      <div class="store-item-name">${item.name}</div>
      <div class="store-item-desc">${item.description}</div>
      <div class="store-item-price">⚡ ${item.priceDust} / 💎 ${item.priceShards}</div>
      <button class="btn-primary store-buy-btn" data-id="${item.id}" data-type="cosmetic" data-pricedust="${item.priceDust}" data-priceshards="${item.priceShards}">Buy</button>
    </div>
  `).join('')}</div>`;
}

function renderThemesTab(items: StoreTheme[]): string {
  if (!items.length) return '<p class="chart-empty">No themes available today.</p>';
  return `<div class="store-grid">${items.map(item => `
    <div class="store-item-card" data-id="${item.id}" data-type="theme">
      <div class="store-item-icon" style="font-size:2.5rem">🎨</div>
      <div class="store-item-name">${item.name}</div>
      <div class="store-item-desc">${item.description}</div>
      <div class="store-item-price">💎 ${item.priceShards}</div>
      <button class="btn-primary store-buy-btn" data-id="${item.id}" data-type="theme" data-priceshards="${item.priceShards}">Buy</button>
    </div>
  `).join('')}</div>`;
}

function renderConsumablesTab(items: StoreConsumable[]): string {
  if (!items.length) return '<p class="chart-empty">No consumables available today.</p>';
  return `<div class="store-grid">${items.map(item => `
    <div class="store-item-card" data-id="${item.id}" data-type="consumable">
      <div class="store-item-icon" style="font-size:2.5rem">${item.icon}</div>
      <div class="store-item-name">${item.name}</div>
      <div class="store-item-desc">${item.description}</div>
      <div class="store-item-price">⚡ ${item.priceDust}</div>
      <button class="btn-primary store-buy-btn" data-id="${item.id}" data-type="consumable" data-pricedust="${item.priceDust}" data-effect="${item.effect}" data-value="${item.value}">Buy</button>
    </div>
  `).join('')}</div>`;
}

function attachBuyHandlers(rot: StoreRotation) {
  document.querySelectorAll('.store-buy-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const el = btn as HTMLElement;
      const type = el.dataset.type;
      const id = el.dataset.id!;

      if (type === 'equipment') {
        const price = parseInt(el.dataset.price || '0');
        if (!store.canSpendDust(price)) { showToast('Not enough Dust', 'error'); return; }
        const item = rot.equipment.find(i => i.id === id);
        if (!item) return;
        store.spendDust(price);
        store.addInventoryItem({ ...item, id: genId(), equipped: false });
        emitStorePurchase();
        showToast(`Acquired ${item.name}!`, 'success');
        renderStoreBody();
      } else if (type === 'cosmetic') {
        const priceDust = parseInt(el.dataset.pricedust || '0');
        const priceShards = parseInt(el.dataset.priceshards || '0');
        const cosmetic = rot.cosmetics.find(c => c.id === id);
        if (!cosmetic) return;
        // Prefer shards if available
        if (store.canSpendShards(priceShards)) {
          store.spendShards(priceShards);
        } else if (store.canSpendDust(priceDust)) {
          store.spendDust(priceDust);
        } else {
          showToast('Not enough currency', 'error'); return;
        }
        showToast(`Acquired ${cosmetic.name}! Check your Character.`, 'success');
        // Add as cosmetic unlock
        const currentCosmetics = store.companion.equippedCosmetics;
        store.setCompanion({ equippedCosmetics: { ...currentCosmetics, [cosmetic.icon]: cosmetic.icon } });
        emitStorePurchase();
      } else if (type === 'theme') {
        const priceShards = parseInt(el.dataset.priceshards || '0');
        if (!store.canSpendShards(priceShards)) { showToast('Not enough Shards', 'error'); return; }
        const theme = rot.themes.find(t => t.id === id);
        if (!theme) return;
        store.spendShards(priceShards);
        store.setTheme({ preset: theme.presetId as ThemeConfig['preset'] });
        showToast(`Theme "${theme.name}" unlocked!`, 'success');
        emitStorePurchase();
      } else if (type === 'consumable') {
        const priceDust = parseInt(el.dataset.pricedust || '0');
        if (!store.canSpendDust(priceDust)) { showToast('Not enough Dust', 'error'); return; }
        const effect = el.dataset.effect;
        const value = parseInt(el.dataset.value || '0');
        store.spendDust(priceDust);
        if (effect === 'xp_boost') {
          store.addXp(value, 'consumable');
          showToast(`+${value} XP gained!`, 'success');
        } else if (effect === 'rename') {
          const newName = await showPrompt('Enter a new name for your familiar:', '', '🏷 Rename Familiar');
          if (newName?.trim()) {
            store.setCompanion({ name: newName.trim() });
            showToast('Familiar renamed!', 'success');
          }
        }
        emitStorePurchase();
      }
    });
  });
}
