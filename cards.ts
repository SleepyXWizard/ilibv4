import { library, ILibItem, saveLibrary, markReadToday, escHtml, formatDate, formatBytes } from './lib';
import { openDetail } from './modals';
import { emitBookAdded, emitBookCompleted } from './lib';

let currentFilter = 'all';
let searchQuery = '';
let currentSort = 'date-desc';
let ratingFilter = 'all';
let quickActionId: string | null = null;
let longPressTimer: number | null = null;

const typeLabels: Record<string, string> = {
  book: 'Book', article: 'Article', pdf: 'PDF',
  video: 'Video', other: 'Other'
};

const typeIcons: Record<string, string> = {
  book: '📜', article: '📄', pdf: '📕', video: '🎬', other: '📦'
};

const typeShadows: Record<string, string> = {
  book: '0 4px 12px rgba(139,90,43,0.15)',
  article: '0 4px 12px rgba(74,103,65,0.15)',
  pdf: '0 4px 12px rgba(139,58,58,0.15)',
  video: '0 4px 12px rgba(74,74,139,0.15)',
  other: '0 4px 12px rgba(107,107,107,0.15)',
};

export function applyFiltersAndRender() {
  const items = [...library];
  let filtered = items.filter(i => {
    if (currentFilter === 'favorites') return i.favorite;
    if (currentFilter !== 'all') return i.type === currentFilter;
    return true;
  });

  if (ratingFilter !== 'all') {
    filtered = filtered.filter(i => (i.rating || 0) >= parseInt(ratingFilter));
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(i =>
      i.title.toLowerCase().includes(q) ||
      i.author.toLowerCase().includes(q) ||
      i.tags.some(t => t.toLowerCase().includes(q))
    );
  }

  filtered.sort((a, b) => {
    switch (currentSort) {
      case 'date-desc': return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      case 'date-asc': return new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime();
      case 'title-asc': return a.title.localeCompare(b.title);
      case 'rating-desc': return (b.rating || 0) - (a.rating || 0);
      case 'progress-desc': return (b.progress || 0) - (a.progress || 0);
      default: return 0;
    }
  });

  const grid = document.getElementById('library-grid')!;
  const empty = document.getElementById('empty-state')!;

  updateReadingShelf();
  updateStats();

  if (!filtered.length) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  const frag = document.createDocumentFragment();
  for (const item of filtered) {
    frag.appendChild(createCard(item));
  }
  grid.replaceChildren(frag);
}

function createCard(item: ILibItem): HTMLElement {
  const card = document.createElement('article');
  card.className = `card ${item.favorite ? 'is-fav' : ''}`;
  card.dataset.id = item.id;
  card.dataset.type = item.type;
  card.style.setProperty('--card-shadow', typeShadows[item.type] || typeShadows.other);
  card.style.animation = 'cardIn 0.3s ease both';

  const pct = item.progress || 0;
  const progressText = pct === 100 ? '✓' : `${pct}%`;

  let coverHtml: string;
  if (item.coverUrl) {
    coverHtml = `<img src="${item.coverUrl}" alt="" loading="lazy">`;
  } else {
    coverHtml = `<div class="card-cover-placeholder"><span class="cover-initials">${getInitials(item.title)}</span></div>`;
  }

  card.innerHTML = `
    <div class="card-cover-main" style="box-shadow: var(--card-shadow);">
      ${coverHtml}
      ${item.favorite ? '<span class="cover-badge cover-fav">★</span>' : ''}
      <span class="cover-badge cover-type">${typeIcons[item.type] || '📦'}</span>
      <span class="cover-badge cover-progress">${progressText}</span>
      ${item.hasFile ? '<span class="cover-badge cover-downloaded"></span>' : ''}
    </div>
    <div class="card-info-strip">
      <div class="card-info-title" title="${escHtml(item.title)}">${escHtml(item.title)}</div>
      ${item.author ? `<div class="card-info-author">${escHtml(item.author)}</div>` : ''}
    </div>
  `;

  // Click → open detail
  card.addEventListener('click', (e) => {
    if (quickActionId) {
      hideQuickAction();
      return;
    }
    openDetail(item.id);
  });

  // Right-click → quick action
  card.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showQuickAction(card, item);
  });

  // Long press → quick action (mobile)
  card.addEventListener('touchstart', (e) => {
    longPressTimer = window.setTimeout(() => {
      showQuickAction(card, item);
      // Prevent click after long press
      card.dataset.longPressed = 'true';
    }, 500);
  }, { passive: true });

  card.addEventListener('touchend', () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    if (card.dataset.longPressed) {
      setTimeout(() => delete card.dataset.longPressed, 100);
    }
  }, { passive: true });

  card.addEventListener('touchmove', () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }, { passive: true });

  // Desktop hover quick action
  let hoverTimer: number;
  card.addEventListener('mouseenter', () => {
    hoverTimer = window.setTimeout(() => {
      if (!quickActionId) showQuickAction(card, item);
    }, 800);
  });
  card.addEventListener('mouseleave', () => {
    clearTimeout(hoverTimer);
  });

  return card;
}

function showQuickAction(card: HTMLElement, item: ILibItem) {
  hideQuickAction();
  quickActionId = item.id;

  const overlay = document.createElement('div');
  overlay.className = 'card-quick-overlay';
  overlay.innerHTML = `
    <button class="quick-btn quick-read" data-action="read">📖 Read</button>
    <button class="quick-btn quick-fav" data-action="fav">${item.favorite ? '☆ Unfav' : '★ Fav'}</button>
    <button class="quick-btn quick-edit" data-action="edit">✏ Edit</button>
    <button class="quick-btn quick-delete" data-action="delete">🗑 Delete</button>
  `;

  overlay.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = (btn as HTMLElement).dataset.action;
      hideQuickAction();
      switch (action) {
        case 'read':
          import('./modals').then(m => m.openReader(item.id));
          break;
        case 'fav':
          toggleFavorite(item.id);
          break;
        case 'edit':
          import('./modals').then(m => m.openEditModal(item.id));
          break;
        case 'delete':
          if (confirm(`Delete "${item.title}"?`)) {
            deleteItem(item.id);
          }
          break;
      }
    });
  });

  card.appendChild(overlay);

  // Auto-hide on click outside
  setTimeout(() => {
    document.addEventListener('click', hideQuickActionOnClickOutside, { once: true });
  }, 50);
}

function hideQuickActionOnClickOutside(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (!target.closest('.card-quick-overlay')) {
    hideQuickAction();
  }
}

function hideQuickAction() {
  quickActionId = null;
  document.querySelectorAll('.card-quick-overlay').forEach(el => el.remove());
}

function toggleFavorite(id: string) {
  const item = library.find(i => i.id === id);
  if (item) {
    item.favorite = !item.favorite;
    saveLibrary();
    applyFiltersAndRender();
  }
}

function deleteItem(id: string) {
  const idx = library.findIndex(i => i.id === id);
  if (idx !== -1) {
    library.splice(idx, 1);
    saveLibrary();
    applyFiltersAndRender();
  }
}

function getInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function updateStats() {
  const total = library.length;
  const completed = library.filter(i => i.progress === 100).length;
  const favs = library.filter(i => i.favorite).length;
  const today = new Date().toISOString().slice(0, 10);

  const elTotal = document.getElementById('stat-total');
  const elRead = document.getElementById('stat-read');
  const elFav = document.getElementById('stat-fav');
  const elToday = document.getElementById('stat-today');

  if (elTotal) elTotal.textContent = total.toString();
  if (elRead) elRead.textContent = completed.toString();
  if (elFav) elFav.textContent = favs.toString();
  if (elToday) elToday.textContent = `${library.filter(i => i.lastRead === today).length} today`;

  const counts: Record<string, number> = {
    all: total, book: 0, article: 0, pdf: 0, video: 0, favorites: favs
  };
  library.forEach(i => { if (counts[i.type] !== undefined) counts[i.type]++; });

  document.querySelectorAll('.pill').forEach(pill => {
    const filter = (pill as HTMLElement).dataset.filter;
    if (!filter) return;
    const count = counts[filter];
    if (count !== undefined) {
      let badge = pill.querySelector('.pill-count') as HTMLElement;
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'pill-count mono';
        pill.appendChild(badge);
      }
      badge.textContent = ` ${count}`;
    }
  });
}

function updateReadingShelf() {
  const shelf = document.getElementById('reading-shelf');
  const shelfGrid = document.getElementById('shelf-grid');
  const shelfCount = document.getElementById('shelf-count');
  if (!shelf || !shelfGrid || !shelfCount) return;

  const reading = library.filter(i => i.progress > 0 && i.progress < 100).slice(0, 10);
  shelfCount.textContent = String(reading.length);

  if (reading.length === 0) {
    shelf.classList.add('hidden');
    return;
  }

  shelf.classList.remove('hidden');
  const frag = document.createDocumentFragment();

  for (const item of reading) {
    const mini = document.createElement('div');
    mini.className = 'mini-card';
    mini.dataset.id = item.id;

    let coverHtml: string;
    if (item.coverUrl) {
      coverHtml = `<img src="${item.coverUrl}" alt="">`;
    } else {
      coverHtml = `<div class="mini-cover-placeholder">${getInitials(item.title)}</div>`;
    }

    mini.innerHTML = `
      <div class="mini-cover">
        ${coverHtml}
        <div class="mini-progress-overlay">
          <div class="mini-progress-fill" style="width:${item.progress || 0}%"></div>
        </div>
      </div>
      <div class="mini-info">
        <div class="mini-title">${escHtml(item.title)}</div>
        <div class="mini-pct">${item.progress || 0}%</div>
      </div>
    `;

    mini.addEventListener('click', () => openDetail(item.id));
    frag.appendChild(mini);
  }

  shelfGrid.replaceChildren(frag);
}

export function initFiltersAndCards() {
  const sortSelect = document.getElementById('sort-select') as HTMLSelectElement;
  const ratingSelect = document.getElementById('rating-filter') as HTMLSelectElement;
  const searchInput = document.getElementById('search-input') as HTMLInputElement;

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      currentSort = sortSelect.value;
      applyFiltersAndRender();
    });
  }

  if (ratingSelect) {
    ratingSelect.addEventListener('change', () => {
      ratingFilter = ratingSelect.value;
      applyFiltersAndRender();
    });
  }

  if (searchInput) {
    let timer: number;
    searchInput.addEventListener('input', () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        searchQuery = searchInput.value.trim();
        applyFiltersAndRender();
      }, 220);
    });
  }

  document.querySelectorAll('.pill').forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = (btn as HTMLElement).dataset.filter || 'all';
      document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      applyFiltersAndRender();
    });
  });

  applyFiltersAndRender();
}
