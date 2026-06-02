import {
  library, ILibItem, saveLibrary, markReadToday, genId, escHtml,
  formatDate, formatBytes, showToast, getFileBlob, saveFileBlob, deleteFileBlob,
  emitBookAdded, emitBookCompleted
} from './lib';
import { applyFiltersAndRender } from './cards';
import { showConfirm } from './confirmation';

// ═══════════════════════════════════════════
// ADD / EDIT MODAL
// ═══════════════════════════════════════════
let editingId: string | null = null;
let pendingFile: File | null = null;
let pendingCover: File | null = null;

export function initAddEditModal() {
  const addBtn = document.getElementById('add-item-btn');
  const emptyAdd = document.getElementById('empty-add-btn');
  const bottomAdd = document.querySelector('[data-action="add"]');

  if (addBtn) addBtn.addEventListener('click', () => openAddModal());
  if (emptyAdd) emptyAdd.addEventListener('click', () => openAddModal());
  if (bottomAdd) bottomAdd.addEventListener('click', () => openAddModal());

  document.getElementById('modal-file-pick')?.addEventListener('click', () => {
    document.getElementById('modal-file-input')?.click();
  });
  document.getElementById('modal-file-input')?.addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) {
      pendingFile = f;
      document.getElementById('modal-file-name')!.textContent = f.name;
      (document.getElementById('modal-file-clear') as HTMLElement).style.display = '';
    }
  });
  document.getElementById('modal-file-clear')?.addEventListener('click', () => {
    pendingFile = null;
    (document.getElementById('modal-file-input') as HTMLInputElement).value = '';
    document.getElementById('modal-file-name')!.textContent = 'No file selected';
    (document.getElementById('modal-file-clear') as HTMLElement).style.display = 'none';
  });

  document.getElementById('modal-cover-btn')?.addEventListener('click', () => {
    document.getElementById('modal-cover-input')?.click();
  });
  document.getElementById('modal-cover-input')?.addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) {
      pendingCover = f;
      const preview = document.getElementById('modal-cover-preview') as HTMLImageElement;
      const wrap = document.getElementById('modal-cover-preview-wrap');
      preview.src = URL.createObjectURL(f);
      wrap?.classList.remove('hidden');
      (document.getElementById('modal-cover-clear') as HTMLElement).style.display = '';
    }
  });
  document.getElementById('modal-cover-clear')?.addEventListener('click', () => {
    pendingCover = null;
    (document.getElementById('modal-cover-input') as HTMLInputElement).value = '';
    document.getElementById('modal-cover-preview-wrap')?.classList.add('hidden');
    (document.getElementById('modal-cover-clear') as HTMLElement).style.display = 'none';
  });

  document.getElementById('save-item')?.addEventListener('click', saveItem);

  document.querySelectorAll('.close-modal').forEach(btn => {
    btn.addEventListener('click', closeModal);
  });
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal-overlay')) closeModal();
  });

  initStarRating();

  document.getElementById('item-progress')?.addEventListener('input', (e) => {
    document.getElementById('progress-label')!.textContent = (e.target as HTMLInputElement).value + '%';
  });

  document.querySelectorAll('.rte-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cmd = (btn as HTMLElement).dataset.cmd;
      const val = (btn as HTMLElement).dataset.val;
      if (cmd) {
        document.execCommand(cmd, false, val || undefined);
        const editor = (btn.closest('.rte-wrap')?.querySelector('.rte-editor') as HTMLElement);
        if (editor) editor.focus();
      }
    });
  });
}

function initStarRating() {
  const container = document.getElementById('star-rating');
  if (!container) return;
  const stars = container.querySelectorAll('span');
  stars.forEach((star, idx) => {
    star.addEventListener('click', () => {
      const val = idx + 1;
      updateStarUI(val);
      (document.getElementById('item-rating') as HTMLInputElement).value = String(val);
    });
    star.addEventListener('mouseenter', () => {
      stars.forEach((s, i) => {
        s.classList.toggle('lit', i < idx + 1);
      });
    });
  });
  container.addEventListener('mouseleave', () => {
    const val = parseInt((document.getElementById('item-rating') as HTMLInputElement).value || '0');
    updateStarUI(val);
  });
  container.addEventListener('keydown', (e) => {
    const current = parseInt((document.getElementById('item-rating') as HTMLInputElement).value || '0');
    let newVal = current;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') newVal = Math.min(5, current + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') newVal = Math.max(0, current - 1);
    else if (e.key >= '1' && e.key <= '5') newVal = parseInt(e.key);
    if (newVal !== current) {
      updateStarUI(newVal);
      (document.getElementById('item-rating') as HTMLInputElement).value = String(newVal);
      e.preventDefault();
    }
  });
}

function updateStarUI(n: number) {
  document.querySelectorAll('#star-rating span').forEach((s, i) => {
    s.classList.toggle('lit', i < n);
  });
}

export function openAddModal() {
  editingId = null;
  const titleEl = document.getElementById('modal-title');
  if (titleEl) titleEl.textContent = 'Add to Archive';
  clearForm();
  document.getElementById('modal-overlay')!.classList.remove('hidden');
  document.getElementById('item-title')?.focus();
}

export function openEditModal(id: string) {
  const item = library.find(i => i.id === id);
  if (!item) return;
  editingId = id;
  const titleEl = document.getElementById('modal-title');
  if (titleEl) titleEl.textContent = 'Edit Tome';
  populateForm(item);
  document.getElementById('modal-overlay')!.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-overlay')!.classList.add('hidden');
  editingId = null;
  pendingFile = null;
  pendingCover = null;
}

function clearForm() {
  (document.getElementById('item-title') as HTMLInputElement).value = '';
  (document.getElementById('item-author') as HTMLInputElement).value = '';
  (document.getElementById('item-type') as HTMLSelectElement).value = 'book';
  (document.getElementById('item-tags') as HTMLInputElement).value = '';
  (document.getElementById('item-notes') as HTMLElement).innerHTML = '';
  (document.getElementById('item-progress') as HTMLInputElement).value = '0';
  document.getElementById('progress-label')!.textContent = '0%';
  (document.getElementById('item-rating') as HTMLInputElement).value = '0';
  updateStarUI(0);
  pendingFile = null;
  pendingCover = null;
  (document.getElementById('modal-file-input') as HTMLInputElement).value = '';
  document.getElementById('modal-file-name')!.textContent = 'No file selected';
  (document.getElementById('modal-file-clear') as HTMLElement).style.display = 'none';
  (document.getElementById('modal-cover-input') as HTMLInputElement).value = '';
  document.getElementById('modal-cover-preview-wrap')?.classList.add('hidden');
  (document.getElementById('modal-cover-clear') as HTMLElement).style.display = 'none';
}

function populateForm(item: ILibItem) {
  (document.getElementById('item-title') as HTMLInputElement).value = item.title;
  (document.getElementById('item-author') as HTMLInputElement).value = item.author;
  (document.getElementById('item-type') as HTMLSelectElement).value = item.type;
  (document.getElementById('item-tags') as HTMLInputElement).value = (item.tags || []).join(', ');
  (document.getElementById('item-notes') as HTMLElement).innerHTML = item.notes || '';
  (document.getElementById('item-progress') as HTMLInputElement).value = String(item.progress || 0);
  document.getElementById('progress-label')!.textContent = (item.progress || 0) + '%';
  (document.getElementById('item-rating') as HTMLInputElement).value = String(item.rating || 0);
  updateStarUI(item.rating || 0);
}

async function saveItem() {
  const title = (document.getElementById('item-title') as HTMLInputElement).value.trim();
  if (!title) {
    showToast('Title is required', 'error');
    return;
  }

  const itemData = {
    title,
    author: (document.getElementById('item-author') as HTMLInputElement).value.trim(),
    type: (document.getElementById('item-type') as HTMLSelectElement).value as ILibItem['type'],
    tags: (document.getElementById('item-tags') as HTMLInputElement).value
      .split(',').map(s => s.trim()).filter(Boolean),
    notes: (document.getElementById('item-notes') as HTMLElement).innerHTML,
    progress: parseInt((document.getElementById('item-progress') as HTMLInputElement).value) || 0,
    rating: parseInt((document.getElementById('item-rating') as HTMLInputElement).value) || 0,
  };

  if (editingId) {
    const idx = library.findIndex(i => i.id === editingId);
    if (idx !== -1) {
      library[idx] = {
        ...library[idx],
        ...itemData,
        lastRead: new Date().toISOString().slice(0, 10)
      };
      if (pendingFile) {
        library[idx].hasFile = true;
        library[idx].fileName = pendingFile.name;
        library[idx].fileSize = pendingFile.size;
        library[idx].fileType = pendingFile.type;
        await saveFileBlob(library[idx].id, pendingFile);
      }
      if (pendingCover) {
        library[idx].coverUrl = URL.createObjectURL(pendingCover);
        await saveFileBlob(library[idx].id + '_cover', pendingCover);
      }
      showToast('Tome updated', 'success');
    }
  } else {
    const newItem: ILibItem = {
      id: genId(),
      ...itemData,
      favorite: false,
      dateAdded: new Date().toISOString(),
      lastRead: null,
      hasFile: !!pendingFile,
      fileName: pendingFile?.name,
      fileSize: pendingFile?.size,
      fileType: pendingFile?.type,
      quotes: [],
      readingPosition: 0,
      coverUrl: '',
      sourceId: '',
      chapterProgress: [],
    };
    if (pendingFile) await saveFileBlob(newItem.id, pendingFile);
    if (pendingCover) {
      newItem.coverUrl = URL.createObjectURL(pendingCover);
      await saveFileBlob(newItem.id + '_cover', pendingCover);
    }
    library.unshift(newItem);
    markReadToday();
    emitBookAdded();
    showToast('Tome added to archive', 'success');
  }

  saveLibrary();
  closeModal();
  applyFiltersAndRender();
}

// ═══════════════════════════════════════════
// DETAIL MODAL
// ═══════════════════════════════════════════
export function initDetailModal() {
  document.getElementById('detail-edit')?.addEventListener('click', () => {
    const id = (document.getElementById('detail-id') as HTMLInputElement).value;
    closeDetail();
    openEditModal(id);
  });

  document.getElementById('detail-delete')?.addEventListener('click', () => {
    deleteItemFromDetail();
  });

  document.getElementById('detail-read')?.addEventListener('click', () => {
    const id = (document.getElementById('detail-id') as HTMLInputElement).value;
    openReader(id);
  });

  document.getElementById('detail-fav')?.addEventListener('click', () => {
    const id = (document.getElementById('detail-id') as HTMLInputElement).value;
    const item = library.find(i => i.id === id);
    if (item) {
      item.favorite = !item.favorite;
      saveLibrary();
      const btn = document.getElementById('detail-fav')!;
      btn.textContent = item.favorite ? '★' : '☆';
      btn.classList.toggle('active', !!item.favorite);
      // Sync back to grid
      applyFiltersAndRender();
      // Refresh detail meta
      refreshDetailMeta(item);
    }
  });

  document.getElementById('detail-progress')?.addEventListener('input', (e) => {
    const val = (e.target as HTMLInputElement).value;
    document.getElementById('detail-progress-label')!.textContent = val + '%';
    const id = (document.getElementById('detail-id') as HTMLInputElement).value;
    const item = library.find(i => i.id === id);
    if (item) {
      item.progress = parseInt(val);
      item.lastRead = new Date().toISOString().slice(0, 10);
      saveLibrary();
      markReadToday();
      applyFiltersAndRender();
    }
  });

  document.querySelectorAll('.close-detail').forEach(btn => {
    btn.addEventListener('click', closeDetail);
  });
  document.getElementById('detail-overlay')?.addEventListener('click', (e) => {
    if (e.target === document.getElementById('detail-overlay')) closeDetail();
  });

  document.getElementById('export-notes-btn')?.addEventListener('click', () => {
    const id = (document.getElementById('detail-id') as HTMLInputElement).value;
    exportNotes(id);
  });
}

export function openDetail(id: string) {
  const item = library.find(i => i.id === id);
  if (!item) return;

  (document.getElementById('detail-id') as HTMLInputElement).value = id;
  const titleEl = document.getElementById('detail-title');
  if (titleEl) titleEl.textContent = item.title;
  const authorEl = document.getElementById('detail-author');
  if (authorEl) authorEl.textContent = item.author || '—';
  (document.getElementById('detail-progress') as HTMLInputElement).value = String(item.progress || 0);
  document.getElementById('detail-progress-label')!.textContent = (item.progress || 0) + '%';

  const notesEl = document.getElementById('detail-notes') as HTMLElement;
  notesEl.innerHTML = item.notes || '';

  const favBtn = document.getElementById('detail-fav')!;
  favBtn.textContent = item.favorite ? '★' : '☆';
  favBtn.classList.toggle('active', !!item.favorite);

  const readBtn = document.getElementById('detail-read')!;
  readBtn.style.display = item.hasFile ? '' : 'none';

  refreshDetailMeta(item);

  const quotesDiv = document.getElementById('detail-quotes')!;
  if (item.quotes?.length) {
    quotesDiv.innerHTML = item.quotes.map((q, i) => `
      <div class="quote-item">
        <p class="quote-text">${escHtml(q.text)}</p>
        <div class="quote-meta">
          <span>${formatDate(q.date)}</span>
          <button class="icon-btn quote-del-btn" data-idx="${i}" aria-label="Delete quote">✕</button>
        </div>
      </div>
    `).join('');
    quotesDiv.querySelectorAll('.quote-del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt((btn as HTMLElement).dataset.idx || '0');
        item.quotes?.splice(idx, 1);
        saveLibrary();
        openDetail(id);
        showToast('Quote removed');
      });
    });
  } else {
    quotesDiv.innerHTML = '<p class="quotes-empty">No quotes yet. Open the reader, enable quote mode, select text to save quotes.</p>';
  }

  document.getElementById('detail-overlay')!.classList.remove('hidden');
}

function refreshDetailMeta(item: ILibItem) {
  const metaDiv = document.getElementById('detail-meta')!;
  metaDiv.innerHTML = `
    <span class="tag">${item.type}</span>
    ${item.rating ? `<span class="tag">${'★'.repeat(item.rating)}</span>` : ''}
    ${item.tags?.map(t => `<span class="tag">${escHtml(t)}</span>`).join('') || ''}
    <span class="tag mono">${formatDate(item.dateAdded)}</span>
    ${item.fileName ? `<span class="tag mono">${formatBytes(item.fileSize || 0)}</span>` : ''}
  `;
}

function closeDetail() {
  document.getElementById('detail-overlay')!.classList.add('hidden');
}

async function deleteItemFromDetail() {
  const confirmed = await showConfirm('Banish this tome? This cannot be undone.', '⚔️ Banish Tome');
  if (!confirmed) return;
  const id = (document.getElementById('detail-id') as HTMLInputElement).value;
  const idx = library.findIndex(i => i.id === id);
  if (idx !== -1) {
    if (library[idx].hasFile) {
      deleteFileBlob(id);
      deleteFileBlob(id + '_cover');
    }
    library.splice(idx, 1);
    saveLibrary();
    closeDetail();
    applyFiltersAndRender();
    showToast('Tome banished', 'success');
  }
}

function exportNotes(id: string) {
  const item = library.find(i => i.id === id);
  if (!item) return;
  const md = `# Notes: ${item.title}\n\n**Author:** ${item.author || 'Unknown'}\n**Date:** ${formatDate(item.dateAdded)}\n\n---\n\n${(item.notes || '').replace(/<\/h3>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<br\/?>/gi, '\n').replace(/<[^>]+>/g, '')}\n\n---\n\n${(item.quotes || []).map(q => `> ${q.text}\n> — *${formatDate(q.date)}*\n`).join('\n')}`;
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${item.title.replace(/[^a-z0-9]/gi, '_')}_notes.md`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Notes exported', 'success');
}

// ═══════════════════════════════════════════
// READER (forward declaration)
// ═══════════════════════════════════════════
export async function openReader(id: string) {
  const m = await import('./reader');
  m.openReader(id);
}

export async function closeReader() {
  const m = await import('./reader');
  m.closeReader();
}
