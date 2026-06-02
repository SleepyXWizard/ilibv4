import './styles.scss';
import {
  loadLibrary, loadReadingLog, initStreak, initTheme,
  initPersistentStorage, initAutoLock, hasPassword, verifyPassword,
  showToast, resetAutoLock, runMigration
} from './lib';
import { store } from './store';
import { initFiltersAndCards } from './cards';
import { initAddEditModal, initDetailModal } from './modals';
import { initReader } from './reader';
import { initExternalSearch, openExternalSearch } from './external';
import { initSettings } from './settings';
import { initStats, openStats, closeStats } from './stats';
import { initWorkshop, openWorkshop, closeWorkshop } from './enhancements';
import { initGuild, openGuild, closeGuild } from './extensions';
import { initFamiliar, openCharacterModal, closeCharacterModal } from './familiar';
import { openStore, closeStore } from './bazaar';
import { openQuests, closeQuests, initQuestListeners, updateQuestNotificationDot } from './quests';
import { initUpdates, showUpdatesView, hideUpdatesView } from './updates';
import { initConfirmation } from './confirmation';

// ═══════════════════════════════════════════
// MAIN INITIALIZATION
// ═══════════════════════════════════════════
async function init() {
  runMigration();
  loadLibrary();
  loadReadingLog();
  initStreak();
  initTheme();
  initPersistentStorage();
  store.applyTheme();

  initFiltersAndCards();
  initAddEditModal();
  initDetailModal();
  initReader();
  initExternalSearch();
  initSettings();
  initStats();
  initWorkshop();
  initGuild();
  initFamiliar();
  initConfirmation();
  initLockScreen();
  initDragDrop();
  initKeyboardShortcuts();
  initMobileNav();
  initMoreDrawer();
  initUpdatesView();
  initCurrencyBar();
  initAutoLock();
  initOverlayClosers();
  initFamiliarOverlays();
  initQuestListeners();

  // Initial quest notification check
  updateQuestNotificationDot();

  console.log('🔮 The Arcane Archive v5 — ready');
}

init();

// ═══════════════════════════════════════════
// CURRENCY BAR — Header display
// ═══════════════════════════════════════════
function initCurrencyBar() {
  updateCurrencyBar();
  // Update on companion change
  store.addEventListener('companionchange', updateCurrencyBar);
}

function updateCurrencyBar() {
  const c = store.companion;
  const dustEl = document.getElementById('header-dust');
  const shardsEl = document.getElementById('header-shards');
  if (dustEl) dustEl.textContent = String(c.dust);
  if (shardsEl) shardsEl.textContent = String(c.shards);
}

// ═══════════════════════════════════════════
// UPDATES VIEW INIT
// ═══════════════════════════════════════════
function initUpdatesView() {
  initUpdates();
}

// ═══════════════════════════════════════════
// MORE DRAWER — Bottom sheet
// ═══════════════════════════════════════════
let moreDrawerOpen = false;

function initMoreDrawer() {
  const drawer = document.getElementById('more-drawer');
  if (!drawer) return;

  // Close on click outside
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) closeMoreDrawer();
  });

  // More items
  drawer.querySelectorAll('[data-more-action]').forEach(el => {
    el.addEventListener('click', () => {
      const action = (el as HTMLElement).dataset.moreAction;
      closeMoreDrawer();
      switch (action) {
        case 'stats': openStats(); break;
        case 'workshop': openWorkshop(); break;
        case 'guild': openGuild(); break;
        case 'store': openStore(); break;
        case 'quests': openQuests(); break;
        case 'settings':
          document.getElementById('settings-btn')?.click();
          break;
      }
    });
  });
}

function openMoreDrawer() {
  const drawer = document.getElementById('more-drawer');
  if (!drawer) return;
  drawer.classList.add('open');
  moreDrawerOpen = true;
}

function closeMoreDrawer() {
  const drawer = document.getElementById('more-drawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  moreDrawerOpen = false;
}

function toggleMoreDrawer() {
  if (moreDrawerOpen) closeMoreDrawer();
  else openMoreDrawer();
}

// ═══════════════════════════════════════════
// MOBILE NAV — 5-item bottom bar
// ═══════════════════════════════════════════
function initMobileNav() {
  const bottomNav = document.getElementById('bottom-nav');
  if (!bottomNav) return;

  bottomNav.querySelectorAll('button[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = (btn as HTMLElement).dataset.view;

      bottomNav.querySelectorAll('button[data-view]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Close any open modals/drawers
      closeMoreDrawer();

      switch (view) {
        case 'library':
          hideUpdatesView();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          break;
        case 'updates':
          showUpdatesView();
          break;
        case 'history':
          openStats();
          break;
        case 'more':
          toggleMoreDrawer();
          // Remove active from this button if drawer closed via other means
          setTimeout(() => {
            if (!moreDrawerOpen) btn.classList.remove('active');
          }, 350);
          break;
      }
    });
  });

  // FAB Add button
  const fabBtn = bottomNav.querySelector('button[data-action="add"]');
  fabBtn?.addEventListener('click', async () => {
    const m = await import('./modals');
    m.openAddModal();
  });

  // Browse button
  const browseBtn = bottomNav.querySelector('button[data-action="browse"]');
  browseBtn?.addEventListener('click', async () => {
    const m = await import('./external');
    m.openExternalSearch();
  });
}

// ═══════════════════════════════════════════
// LOCK SCREEN
// ═══════════════════════════════════════════
function initLockScreen() {
  const lockScreen = document.getElementById('lock-screen');
  if (!lockScreen) return;

  if (hasPassword()) {
    lockScreen.classList.remove('hidden');
  } else {
    lockScreen.classList.add('hidden');
  }

  document.getElementById('lock-unlock')?.addEventListener('click', async () => {
    const pwdInput = document.getElementById('lock-password') as HTMLInputElement;
    const hintEl = document.getElementById('lock-hint');
    const pwd = pwdInput.value;

    if (await verifyPassword(pwd)) {
      lockScreen!.classList.add('hidden');
      pwdInput.value = '';
      if (hintEl) hintEl.textContent = '';
      resetAutoLock();
    } else {
      if (hintEl) hintEl.textContent = 'The seal rejects your offering';
      pwdInput.style.borderColor = 'var(--danger)';
      setTimeout(() => {
        pwdInput.style.borderColor = '';
      }, 1000);
    }
  });

  document.getElementById('lock-password')?.addEventListener('keypress', async (e) => {
    if (e.key === 'Enter') {
      document.getElementById('lock-unlock')?.click();
    }
  });
}

// ═══════════════════════════════════════════
// DRAG & DROP
// ═══════════════════════════════════════════
function initDragDrop() {
  const dropZone = document.getElementById('drop-zone');
  const dropOverlay = document.getElementById('drop-overlay');
  if (!dropZone || !dropOverlay) return;

  let dragCounter = 0;

  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    if (e.dataTransfer?.types.includes('Files')) {
      dropOverlay.classList.remove('hidden');
    }
  });

  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter === 0) {
      dropOverlay.classList.add('hidden');
    }
  });

  document.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  document.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCounter = 0;
    dropOverlay.classList.add('hidden');

    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;

    if (files.length === 1) {
      showToast(`Dropped: ${files[0].name}. Use the Add button to inscribe it.`, 'info', 4000);
    } else {
      showToast(`${files.length} files dropped. Inscribe them one at a time.`, 'info', 4000);
    }
  });
}

// ═══════════════════════════════════════════
// KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════
function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      document.getElementById('search-input')?.focus();
    }

    if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const anyModalOpen = document.querySelectorAll('.modal-overlay:not(.hidden)').length > 0;
      const searchFocused = document.activeElement?.id === 'search-input';
      if (!anyModalOpen && !searchFocused) {
        e.preventDefault();
        (async () => {
          const m = await import('./modals');
          m.openAddModal();
        })();
      }
    }

    if (e.key === 'Escape') {
      const lockScreen = document.getElementById('lock-screen');
      if (lockScreen && !lockScreen.classList.contains('hidden')) return;

      // Close more drawer if open
      if (moreDrawerOpen) { closeMoreDrawer(); return; }

      const reader = document.getElementById('reader-overlay');
      if (reader && !reader.classList.contains('hidden')) {
        (async () => {
          const m = await import('./modals');
          m.closeReader();
        })();
        return;
      }

      document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(el => {
        el.classList.add('hidden');
      });
    }

    if ((e.metaKey || e.ctrlKey) && e.key === ',') {
      e.preventDefault();
      document.getElementById('settings-btn')?.click();
    }
  });
}

// ═══════════════════════════════════════════
// OVERLAY CLOSERS — Click outside to close
// ═══════════════════════════════════════════
function initOverlayClosers() {
  const overlays = [
    { id: 'workshop-overlay', close: closeWorkshop },
    { id: 'guild-overlay', close: closeGuild },
    { id: 'stats-overlay', close: closeStats },
    { id: 'store-overlay', close: closeStore },
    { id: 'quests-overlay', close: closeQuests },
    { id: 'character-overlay', close: closeCharacterModal },
  ];

  overlays.forEach(({ id, close }) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('click', (e) => {
        if (e.target === el) close();
      });
    }
  });
}

// ═══════════════════════════════════════════
// FAMILIAR OVERLAYS
// ═══════════════════════════════════════════
function initFamiliarOverlays() {
  const room = document.getElementById('character-overlay');
  if (!room) return;

  document.getElementById('close-character-overlay')?.addEventListener('click', () => {
    closeCharacterModal();
  });

  // Header avatar click
  document.getElementById('character-avatar-btn')?.addEventListener('click', () => {
    openCharacterModal();
  });

  // Notification bell
  document.getElementById('notification-bell')?.addEventListener('click', () => {
    openQuests();
  });

  // Workshop close button
  document.querySelector('.close-workshop')?.addEventListener('click', () => {
    closeWorkshop();
  });

  // Empty state browse button
  document.getElementById('empty-browse-btn')?.addEventListener('click', async () => {
    const m = await import('./external');
    m.openExternalSearch();
  });
}
