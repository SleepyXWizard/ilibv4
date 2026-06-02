import { store } from './store';
import { genId, showToast, emitQuestCompleted } from './lib';

// ═══════════════════════════════════════════
// GRIMOIRE OF TASKS — Quest System
// ═══════════════════════════════════════════

export type QuestMetric = 'pages_read' | 'books_added' | 'books_completed' | 'streak_days' | 'quests_completed' | 'sources_used' | 'time_read' | 'store_purchases';

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: 'daily' | 'weekly' | 'achievement';
  requirement: {
    metric: QuestMetric;
    target: number;
  };
  reward: {
    dust?: number;
    xp?: number;
    shards?: number;
  };
  progress: number;
  completed: boolean;
  claimed: boolean;
  expiresAt?: string;
}

interface QuestState {
  daily: Quest[];
  weekly: Quest[];
  achievements: Quest[];
}

const ACHIEVEMENT_DEFINITIONS: Omit<Quest, 'progress' | 'completed' | 'claimed'>[] = [
  { id: 'ach_1', title: 'First Steps', description: 'Add your first tome', type: 'achievement', requirement: { metric: 'books_added', target: 1 }, reward: { dust: 50, xp: 25 } },
  { id: 'ach_2', title: 'Growing Collection', description: 'Inscribe 10 tomes', type: 'achievement', requirement: { metric: 'books_added', target: 10 }, reward: { dust: 200, xp: 100 } },
  { id: 'ach_3', title: 'Master Librarian', description: 'Inscribe 50 tomes', type: 'achievement', requirement: { metric: 'books_added', target: 50 }, reward: { dust: 1000, xp: 500, shards: 5 } },
  { id: 'ach_4', title: 'Page Turner', description: 'Read 1000 pages', type: 'achievement', requirement: { metric: 'pages_read', target: 1000 }, reward: { dust: 300, xp: 200 } },
  { id: 'ach_5', title: 'Dedicated Scholar', description: 'Read 10000 pages', type: 'achievement', requirement: { metric: 'pages_read', target: 10000 }, reward: { dust: 2000, xp: 1000, shards: 10 } },
  { id: 'ach_6', title: 'Unbroken Chain', description: 'Maintain a 7-day reading streak', type: 'achievement', requirement: { metric: 'streak_days', target: 7 }, reward: { dust: 500, xp: 300, shards: 3 } },
  { id: 'ach_7', title: 'Iron Discipline', description: 'Maintain a 30-day reading streak', type: 'achievement', requirement: { metric: 'streak_days', target: 30 }, reward: { dust: 2000, xp: 1000, shards: 10 } },
  { id: 'ach_8', title: 'Guild Recruiter', description: 'Recruit 3 scouts in the Guild', type: 'achievement', requirement: { metric: 'sources_used', target: 3 }, reward: { dust: 400, xp: 200 } },
  { id: 'ach_9', title: 'First Purchase', description: 'Buy something from the Bazaar', type: 'achievement', requirement: { metric: 'store_purchases', target: 1 }, reward: { dust: 100, xp: 50 } },
  { id: 'ach_10', title: 'Quest Master', description: 'Complete 20 quests', type: 'achievement', requirement: { metric: 'quests_completed', target: 20 }, reward: { dust: 1000, xp: 500, shards: 5 } },
];

function loadQuestState(): QuestState {
  try {
    const raw = localStorage.getItem('ilib_quests');
    if (raw) {
      const parsed = JSON.parse(raw);
      // Ensure achievements are initialized
      if (!parsed.achievements || parsed.achievements.length === 0) {
        parsed.achievements = initAchievements();
      }
      return parsed;
    }
  } catch { /* ignore */ }
  return { daily: [], weekly: [], achievements: initAchievements() };
}

function saveQuestState(state: QuestState) {
  localStorage.setItem('ilib_quests', JSON.stringify(state));
}

function initAchievements(): Quest[] {
  return ACHIEVEMENT_DEFINITIONS.map(def => ({
    ...def,
    progress: 0,
    completed: false,
    claimed: false,
  }));
}

function isNewDay(lastDate: string | undefined): boolean {
  if (!lastDate) return true;
  return new Date(lastDate).toDateString() !== new Date().toDateString();
}

function isNewWeek(lastDate: string | undefined): boolean {
  if (!lastDate) return true;
  const last = new Date(lastDate);
  const now = new Date();
  // Check if we're in a different week
  const lastWeekStart = new Date(last);
  lastWeekStart.setDate(last.getDate() - last.getDay());
  const nowWeekStart = new Date(now);
  nowWeekStart.setDate(now.getDate() - now.getDay());
  return lastWeekStart.toDateString() !== nowWeekStart.toDateString();
}

function generateDailyQuests(): Quest[] {
  const templates = [
    { title: 'Daily Reader', description: 'Read %n pages today', metric: 'pages_read' as QuestMetric, min: 20, max: 50, dust: 50, xp: 25 },
    { title: 'New Discovery', description: 'Add %n tome(s) to the archive', metric: 'books_added' as QuestMetric, min: 1, max: 1, dust: 30, xp: 20 },
    { title: 'Time Keeper', description: 'Read for %n minutes', metric: 'time_read' as QuestMetric, min: 10, max: 30, dust: 40, xp: 20 },
    { title: 'Deep Dive', description: 'Read %n pages today', metric: 'pages_read' as QuestMetric, min: 50, max: 100, dust: 100, xp: 50 },
    { title: 'Explorer', description: 'Use an external source', metric: 'sources_used' as QuestMetric, min: 1, max: 1, dust: 40, xp: 25 },
  ];

  // Pick 3 random templates
  const shuffled = templates.sort(() => Math.random() - 0.5).slice(0, 3);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  return shuffled.map(t => {
    const target = t.min + Math.floor(Math.random() * (t.max - t.min + 1));
    return {
      id: genId(),
      title: t.title,
      description: t.description.replace('%n', String(target)),
      type: 'daily' as const,
      requirement: { metric: t.metric, target },
      reward: { dust: t.dust, xp: t.xp },
      progress: 0,
      completed: false,
      claimed: false,
      expiresAt: tomorrow.toISOString(),
    };
  });
}

function generateWeeklyQuests(): Quest[] {
  const templates = [
    { title: 'Weekly Marathon', description: 'Complete %n tomes', metric: 'books_completed' as QuestMetric, min: 2, max: 3, dust: 200, xp: 100 },
    { title: 'Volume Reader', description: 'Read %n pages this week', metric: 'pages_read' as QuestMetric, min: 200, max: 500, dust: 300, xp: 150 },
    { title: 'Source Hunter', description: 'Use %n external source(s)', metric: 'sources_used' as QuestMetric, min: 1, max: 2, dust: 150, xp: 75 },
    { title: 'Spending Spree', description: 'Make %n purchase(s) at the Bazaar', metric: 'store_purchases' as QuestMetric, min: 1, max: 3, dust: 100, xp: 50 },
  ];

  const shuffled = templates.sort(() => Math.random() - 0.3).slice(0, 3);
  // Next Monday
  const nextMonday = new Date();
  nextMonday.setDate(nextMonday.getDate() + (8 - nextMonday.getDay()) % 7);
  nextMonday.setHours(0, 0, 0, 0);
  if (nextMonday <= new Date()) nextMonday.setDate(nextMonday.getDate() + 7);

  return shuffled.map(t => {
    const target = t.min + Math.floor(Math.random() * (t.max - t.min + 1));
    return {
      id: genId(),
      title: t.title,
      description: t.description.replace('%n', String(target)),
      type: 'weekly' as const,
      requirement: { metric: t.metric, target },
      reward: { dust: t.dust, xp: t.xp },
      progress: 0,
      completed: false,
      claimed: false,
      expiresAt: nextMonday.toISOString(),
    };
  });
}

export function ensureQuestsFresh() {
  const state = loadQuestState();
  let changed = false;

  // Check daily refresh
  const dailyExpires = state.daily[0]?.expiresAt;
  if (!state.daily.length || isNewDay(dailyExpires)) {
    state.daily = generateDailyQuests();
    changed = true;
  }

  // Check weekly refresh
  const weeklyExpires = state.weekly[0]?.expiresAt;
  if (!state.weekly.length || isNewWeek(weeklyExpires)) {
    state.weekly = generateWeeklyQuests();
    changed = true;
  }

  if (changed) saveQuestState(state);
}

export function checkQuestProgress(metric: QuestMetric, amount: number) {
  const state = loadQuestState();
  let changed = false;

  function updateQuestList(list: Quest[]) {
    for (const quest of list) {
      if (quest.completed || quest.claimed) continue;
      if (quest.requirement.metric !== metric) continue;
      quest.progress = Math.min(quest.progress + amount, quest.requirement.target);
      if (quest.progress >= quest.requirement.target) {
        quest.completed = true;
        showToast(`Quest Complete: ${quest.title}!`, 'success');
        emitQuestCompleted();
        updateQuestNotificationDot();
      }
      changed = true;
    }
  }

  updateQuestList(state.daily);
  updateQuestList(state.weekly);
  updateQuestList(state.achievements);

  if (changed) saveQuestState(state);
}

export function getUnclaimedCount(): number {
  const state = loadQuestState();
  let count = 0;
  for (const q of [...state.daily, ...state.weekly, ...state.achievements]) {
    if (q.completed && !q.claimed) count++;
  }
  return count;
}

export function updateQuestNotificationDot() {
  const count = getUnclaimedCount();
  const bell = document.getElementById('notification-bell');
  if (bell) {
    bell.classList.toggle('has-badge', count > 0);
    bell.dataset.count = String(count);
  }
  // Also update More drawer dot
  const moreBtn = document.querySelector('[data-view="more"]');
  if (moreBtn) {
    moreBtn.classList.toggle('has-badge', count > 0);
  }
}

// ═══════════════════════════════════════════
// UI RENDERING
// ═══════════════════════════════════════════
export function openQuests() {
  ensureQuestsFresh();
  const overlay = document.getElementById('quests-overlay');
  if (!overlay) return;
  renderQuestsBody();
  overlay.classList.remove('hidden');
}

export function closeQuests() {
  document.getElementById('quests-overlay')?.classList.add('hidden');
}

let questTab: 'active' | 'daily' | 'weekly' | 'achievements' = 'active';

function renderQuestsBody() {
  const container = document.getElementById('quests-body');
  if (!container) return;
  const state = loadQuestState();

  container.innerHTML = `
    <div class="quest-tabs">
      <button class="quest-tab ${questTab === 'active' ? 'active' : ''}" data-tab="active">⚔ Active</button>
      <button class="quest-tab ${questTab === 'daily' ? 'active' : ''}" data-tab="daily">📅 Daily</button>
      <button class="quest-tab ${questTab === 'weekly' ? 'active' : ''}" data-tab="weekly">📆 Weekly</button>
      <button class="quest-tab ${questTab === 'achievements' ? 'active' : ''}" data-tab="achievements">🏆 Achievements</button>
    </div>
    <div class="quest-content" id="quest-content">
      ${renderQuestTab(state)}
    </div>
  `;

  container.querySelectorAll('.quest-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      questTab = (btn as HTMLElement).dataset.tab as typeof questTab;
      renderQuestsBody();
    });
  });

  // Claim handlers
  container.querySelectorAll('.quest-claim-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.id!;
      claimQuest(id);
      renderQuestsBody();
    });
  });

  // Abandon handlers
  container.querySelectorAll('.quest-abandon-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.id!;
      if (confirm('Abandon this quest? It will be removed.')) {
        abandonQuest(id);
        renderQuestsBody();
      }
    });
  });
}

function renderQuestTab(state: QuestState): string {
  switch (questTab) {
    case 'active': return renderActiveTab(state);
    case 'daily': return renderQuestList(state.daily, true);
    case 'weekly': return renderQuestList(state.weekly, true);
    case 'achievements': return renderQuestList(state.achievements, false);
  }
}

function renderActiveTab(state: QuestState): string {
  const active = [
    ...state.daily.filter(q => !q.claimed),
    ...state.weekly.filter(q => !q.claimed),
  ];
  if (!active.length) return '<p class="chart-empty">No active quests. Check back tomorrow!</p>';
  return renderQuestList(active, true);
}

function renderQuestList(list: Quest[], showAbandon: boolean): string {
  if (!list.length) return '<p class="chart-empty">No quests here yet.</p>';

  return list.map(q => {
    const pct = Math.min(100, Math.round((q.progress / q.requirement.target) * 100));
    const isExpired = q.expiresAt ? new Date(q.expiresAt) < new Date() : false;
    const canClaim = q.completed && !q.claimed && !isExpired;
    const rewardText = [
      q.reward.dust ? `⚡${q.reward.dust}` : '',
      q.reward.xp ? `XP+${q.reward.xp}` : '',
      q.reward.shards ? `💎${q.reward.shards}` : '',
    ].filter(Boolean).join(' ');

    return `
      <div class="quest-card ${q.completed ? 'completed' : ''} ${q.claimed ? 'claimed' : ''} ${isExpired ? 'expired' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div style="flex:1">
            <div style="font-weight:600;color:var(--ink);font-size:0.9rem">${q.title}</div>
            <div style="font-size:0.8rem;color:var(--ink-muted);margin-top:2px">${q.description}</div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--accent)">${rewardText}</div>
            ${q.expiresAt ? `<div style="font-size:0.65rem;color:var(--ink-faint)">Until ${new Date(q.expiresAt).toLocaleDateString()}</div>` : ''}
          </div>
        </div>
        <div class="quest-progress">
          <div class="quest-progress-fill" style="width:${pct}%"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
          <span style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-faint)">${q.progress} / ${q.requirement.target}</span>
          <div style="display:flex;gap:6px">
            ${showAbandon && !q.completed && !isExpired ? `<button class="btn-secondary quest-abandon-btn" data-id="${q.id}" style="font-size:0.7rem;padding:4px 10px">Abandon</button>` : ''}
            ${canClaim ? `<button class="btn-primary quest-claim-btn" data-id="${q.id}" style="font-size:0.7rem;padding:4px 10px">Claim</button>` : ''}
            ${q.claimed ? '<span style="font-size:0.7rem;color:var(--success)">✓ Claimed</span>' : ''}
            ${isExpired && !q.claimed ? '<span style="font-size:0.7rem;color:var(--danger)">Expired</span>' : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function claimQuest(id: string) {
  const state = loadQuestState();
  let quest: Quest | undefined;

  for (const list of [state.daily, state.weekly, state.achievements]) {
    quest = list.find(q => q.id === id);
    if (quest) break;
  }

  if (!quest || !quest.completed || quest.claimed) return;

  quest.claimed = true;

  if (quest.reward.dust) store.addDust(quest.reward.dust);
  if (quest.reward.xp) store.addXp(quest.reward.xp, 'quest');
  if (quest.reward.shards) store.addShards(quest.reward.shards);

  saveQuestState(state);
  showToast(`Claimed: ${quest.title}!`, 'success');
  updateQuestNotificationDot();

  // Track quests_completed for achievements
  checkQuestProgress('quests_completed', 1);
}

function abandonQuest(id: string) {
  const state = loadQuestState();
  state.daily = state.daily.filter(q => q.id !== id);
  state.weekly = state.weekly.filter(q => q.id !== id);
  saveQuestState(state);
}

// ═══════════════════════════════════════════
// GLOBAL PROGRESS TRACKING
// ═══════════════════════════════════════════
export function initQuestListeners() {
  document.addEventListener('arcane:reading-time', (e: Event) => {
    const minutes = (e as CustomEvent).detail;
    checkQuestProgress('time_read', minutes);
  });

  document.addEventListener('arcane:chapter-read', (e: Event) => {
    const count = (e as CustomEvent).detail;
    checkQuestProgress('pages_read', count * 10); // rough estimate
  });

  document.addEventListener('arcane:pages-read', (e: Event) => {
    const count = (e as CustomEvent).detail;
    checkQuestProgress('pages_read', count);
  });

  document.addEventListener('arcane:book-added', () => {
    checkQuestProgress('books_added', 1);
  });

  document.addEventListener('arcane:book-completed', () => {
    checkQuestProgress('books_completed', 1);
  });

  document.addEventListener('arcane:source-used', () => {
    checkQuestProgress('sources_used', 1);
  });

  document.addEventListener('arcane:store-purchase', () => {
    checkQuestProgress('store_purchases', 1);
  });

  // Streak tracking from existing streak system
  const origMarkReadToday = (window as any)._origMarkReadToday;

  ensureQuestsFresh();
  updateQuestNotificationDot();
}
