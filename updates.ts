import { library, ILibItem, getStreakData } from './lib';
import { store } from './store';
import { openDetail } from './modals';
import { getUnclaimedCount } from './quests';

// ═══════════════════════════════════════════
// UPDATES VIEW — Continue Reading + Recently Added
// ═══════════════════════════════════════════

let updatesVisible = false;

export function initUpdates() {
  // Updates view is rendered on demand when tab is active
}

export function showUpdatesView() {
  updatesVisible = true;
  const updatesView = document.getElementById('updates-view');
  if (!updatesView) return;
  updatesView.classList.remove('hidden');
  document.getElementById('library-grid')?.classList.add('hidden');
  document.getElementById('stats-bar')?.classList.add('hidden');
  document.getElementById('reading-shelf')?.classList.add('hidden');
  document.getElementById('empty-state')?.classList.add('hidden');
  renderUpdates();
}

export function hideUpdatesView() {
  updatesVisible = false;
  const updatesView = document.getElementById('updates-view');
  if (!updatesView) return;
  updatesView.classList.add('hidden');
  document.getElementById('library-grid')?.classList.remove('hidden');
  document.getElementById('stats-bar')?.classList.remove('hidden');
}

function renderUpdates() {
  const container = document.getElementById('updates-body');
  if (!container) return;

  const streak = getStreakData();
  const unclaimedQuests = getUnclaimedCount();

  // Section A: Continue Reading
  const inProgress = library
    .filter(i => (i.progress || 0) > 0 && i.progress < 100)
    .sort((a, b) => {
      const aDate = a.lastRead ? new Date(a.lastRead).getTime() : 0;
      const bDate = b.lastRead ? new Date(b.lastRead).getTime() : 0;
      return bDate - aDate;
    })
    .slice(0, 10);

  // Section B: Recently Added
  const recent = [...library]
    .sort((a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime())
    .slice(0, 5);

  container.innerHTML = `
    <!-- Streak Banner -->
    <div class="streak-banner">
      <div class="streak-banner-left">
        <span class="streak-flame-large">🔥</span>
        <div>
          <div class="streak-banner-title">${streak.current} Day Chain</div>
          <div class="streak-banner-sub">Keep reading to maintain your streak</div>
        </div>
      </div>
      <div class="streak-banner-best">🏆 Best: ${streak.best}</div>
    </div>

    ${unclaimedQuests > 0 ? `
    <div class="updates-notice" id="updates-quest-notice">
      <span>📜 You have ${unclaimedQuests} quest reward${unclaimedQuests > 1 ? 's' : ''} ready to claim!</span>
      <button class="btn-primary" id="updates-open-quests" style="font-size:0.8rem;padding:4px 12px">View Quests</button>
    </div>
    ` : ''}

    <!-- Continue Reading -->
    <div class="updates-section">
      <div class="updates-section-header">
        <span class="updates-section-title">⚔ Continue Reading</span>
        <span class="updates-section-count">${inProgress.length}</span>
      </div>
      ${inProgress.length ? `
        <div class="updates-continue-grid">
          ${inProgress.map(item => renderContinueCard(item)).join('')}
        </div>
      ` : '<p class="updates-empty">No active quests. Start reading!</p>'}
    </div>

    <!-- Recently Added -->
    <div class="updates-section">
      <div class="updates-section-header">
        <span class="updates-section-title">📚 Recently Added</span>
        <span class="updates-section-count">${recent.length}</span>
      </div>
      ${recent.length ? `
        <div class="updates-recent-grid">
          ${recent.map(item => renderRecentCard(item)).join('')}
        </div>
      ` : '<p class="updates-empty">Nothing added recently.</p>'}
    </div>

    <!-- Quick Stats -->
    <div class="updates-section">
      <div class="updates-section-header">
        <span class="updates-section-title">📊 At a Glance</span>
      </div>
      <div class="updates-quick-stats">
        <div class="quick-stat">
          <div class="quick-stat-val">${library.length}</div>
          <div class="quick-stat-label">Tomes</div>
        </div>
        <div class="quick-stat">
          <div class="quick-stat-val">${library.filter(i => i.progress === 100).length}</div>
          <div class="quick-stat-label">Completed</div>
        </div>
        <div class="quick-stat">
          <div class="quick-stat-val">${library.filter(i => i.favorite).length}</div>
          <div class="quick-stat-label">Favorites</div>
        </div>
        <div class="quick-stat">
          <div class="quick-stat-val">${store.companion.level}</div>
          <div class="quick-stat-label">Familiar Lv</div>
        </div>
        <div class="quick-stat">
          <div class="quick-stat-val">⚡${store.companion.dust}</div>
          <div class="quick-stat-label">Dust</div>
        </div>
        <div class="quick-stat">
          <div class="quick-stat-val">💎${store.companion.shards}</div>
          <div class="quick-stat-label">Shards</div>
        </div>
      </div>
    </div>
  `;

  // Click handlers
  container.querySelectorAll('[data-updates-id]').forEach(el => {
    el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.updatesId;
      if (id) openDetail(id);
    });
  });

  document.getElementById('updates-open-quests')?.addEventListener('click', () => {
    import('./quests').then(m => m.openQuests());
  });
}

function renderContinueCard(item: ILibItem): string {
  const pct = item.progress || 0;
  let coverHtml: string;
  if (item.coverUrl) {
    coverHtml = `<img src="${item.coverUrl}" alt="" loading="lazy">`;
  } else {
    coverHtml = `<div class="continue-cover-placeholder">${getInitials(item.title)}</div>`;
  }

  return `
    <div class="continue-card" data-updates-id="${item.id}">
      <div class="continue-cover">
        ${coverHtml}
        <div class="continue-progress-overlay">
          <div class="continue-progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="continue-progress-badge">${pct}%</div>
      </div>
      <div class="continue-info">
        <div class="continue-title">${item.title}</div>
        ${item.author ? `<div class="continue-author">${item.author}</div>` : ''}
      </div>
    </div>
  `;
}

function renderRecentCard(item: ILibItem): string {
  const typeIcons: Record<string, string> = { book: '📜', article: '📄', pdf: '📕', video: '🎬', other: '📦' };
  let coverHtml: string;
  if (item.coverUrl) {
    coverHtml = `<img src="${item.coverUrl}" alt="" loading="lazy">`;
  } else {
    coverHtml = `<div class="recent-cover-placeholder">${getInitials(item.title)}</div>`;
  }

  return `
    <div class="recent-card" data-updates-id="${item.id}">
      <div class="recent-cover">
        ${coverHtml}
        <span class="recent-type-badge">${typeIcons[item.type] || '📦'}</span>
        ${item.favorite ? '<span class="recent-fav-badge">★</span>' : ''}
      </div>
      <div class="recent-info">
        <div class="recent-title">${item.title}</div>
        ${item.author ? `<div class="recent-author">${item.author}</div>` : ''}
      </div>
    </div>
  `;
}

function getInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}
