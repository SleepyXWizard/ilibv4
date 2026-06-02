import {
  genId, escHtml, showToast, saveFileBlob, library, saveLibrary, ILibItem,
  getExternalSearchConsent, setExternalSearchConsent, emitSourceUsed
} from './lib';
import { applyFiltersAndRender } from './cards';
import { store } from './store';

// Fetch with timeout and aborts after the configured duration
function getTimeoutMs(): number {
  try {
    return parseInt(localStorage.getItem('ilib_network_timeout') || '30') * 1000;
  } catch { return 30000; }
}

async function fetchWithTimeout(url: string, timeoutMs: number = getTimeoutMs()): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

export function initExternalSearch() {
  const btn = document.getElementById('external-search-btn');
  if (btn) btn.addEventListener('click', openExternalSearch);

  document.querySelectorAll('.close-unified').forEach(el => {
    el.addEventListener('click', closeExternalSearch);
  });

  document.getElementById('enable-external-search')?.addEventListener('click', () => {
    setExternalSearchConsent(true);
    document.getElementById('unified-privacy-notice')?.classList.add('hidden');
    document.getElementById('unified-search-form')?.classList.remove('hidden');
  });

  const searchBtn = document.getElementById('unified-search-btn');
  const searchInput = document.getElementById('unified-search-input') as HTMLInputElement;
  if (searchBtn) {
    searchBtn.addEventListener('click', () => {
      if (searchInput) searchAllSources(searchInput.value.trim());
    });
  }
  if (searchInput) {
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') searchAllSources(searchInput.value.trim());
    });
  }
}

export function openExternalSearch() {
  const overlay = document.getElementById('unified-search-overlay');
  if (!overlay) return;

  const hasConsent = getExternalSearchConsent();
  document.getElementById('unified-privacy-notice')?.classList.toggle('hidden', hasConsent);
  document.getElementById('unified-search-form')?.classList.toggle('hidden', !hasConsent);

  overlay.classList.remove('hidden');
  setTimeout(() => {
    const input = document.getElementById('unified-search-input') as HTMLInputElement;
    if (input) input.focus();
  }, 100);
}

function closeExternalSearch() {
  document.getElementById('unified-search-overlay')?.classList.add('hidden');
}

async function searchAllSources(query: string) {
  const resultsDiv = document.getElementById('unified-results');
  const statusDiv = document.getElementById('unified-status');
  if (!resultsDiv || !query) return;

  statusDiv!.textContent = 'Scrying realms...';
  resultsDiv.innerHTML = '<div class="unified-loading">Consulting the great archives...</div>';

  try {
    let gutenbergBooks: any[] = [];
    try {
      const gRes = await fetchWithTimeout(`https://gutendex.com/books?search=${encodeURIComponent(query)}`);
      if (gRes.ok) {
        const gData = await gRes.json();
        gutenbergBooks = (gData.results || []).slice(0, 15);
      }
    } catch {
      console.warn('Gutenberg search failed');
    }

    let seBooks: any[] = [];
    try {
      const seUrl = `https://standardebooks.org/ebooks/?query=${encodeURIComponent(query)}`;
      const seRes = await fetchWithTimeout(`https://api.allorigins.win/raw?url=${encodeURIComponent(seUrl)}`);
      if (seRes.ok) {
        const seHtml = await seRes.text();
        const parser = new DOMParser();
        const seDoc = parser.parseFromString(seHtml, 'text/html');
        seBooks = Array.from(seDoc.querySelectorAll('article.ebook')).map(article => {
          const titleEl = article.querySelector('h3 a, h2 a, p.title a');
          const authorEl = article.querySelector('p.author');
          return {
            title: titleEl?.textContent?.trim() || '',
            author: authorEl?.textContent?.trim() || 'Unknown',
            link: titleEl ? `https://standardebooks.org${titleEl.getAttribute('href')}` : '',
            subjects: ''
          };
        }).filter(b => b.title).slice(0, 10);
      }
    } catch {
      console.warn('Standard Ebooks search failed');
    }

    const extResults: { ext: any; results: any[] }[] = [];
    for (const ext of store.extensions.extensions.filter(e => e.active && !e.blacklisted)) {
      try {
        const searchUrl = ext.manifest.searchEndpoint
          .replace('{{baseUrl}}', ext.manifest.baseUrl)
          .replace('{{query}}', encodeURIComponent(query));
        const res = await fetchWithTimeout(searchUrl);
        if (res.ok) {
          const data = await res.json();
          extResults.push({ ext, results: (data.results || data.books || []).slice(0, 10) });
        }
      } catch {
        // Extension failed silently
      }
    }

    const total = gutenbergBooks.length + seBooks.length + extResults.reduce((s, e) => s + e.results.length, 0);

    if (total === 0) {
      resultsDiv.innerHTML = '<div class="unified-empty">No tomes found in any realm. Try different incantations.</div>';
      statusDiv!.textContent = 'No results';
      return;
    }

    let statusText = `${total} results`;
    if (gutenbergBooks.length) statusText += ` (${gutenbergBooks.length} Gutenberg`;
    if (seBooks.length) statusText += `${gutenbergBooks.length ? ', ' : ' ('}${seBooks.length} Standard Ebooks`;
    if (extResults.length) statusText += `${gutenbergBooks.length || seBooks.length ? ', ' : ' ('}${extResults.length} extension sources`;
    statusText += ')';
    statusDiv!.textContent = statusText;

    const frag = document.createDocumentFragment();

    for (const book of gutenbergBooks) {
      const cover = book.formats?.['image/jpeg'] || '';
      const epubUrl = book.formats?.['application/epub+zip'] || '';
      const title = book.title || 'Untitled';
      const author = book.authors?.[0]?.name || 'Unknown';
      const subjects = (book.subjects || []).slice(0, 3).join(', ');

      const el = document.createElement('div');
      el.className = 'unified-result source-gutenberg';
      el.innerHTML = `
        <div class="unified-result-cover">
          ${cover ? `<img src="${escHtml(cover)}" alt="" loading="lazy">` : '<div class="unified-no-cover">📜</div>'}
        </div>
        <div class="unified-result-info">
          <span class="source-badge">Gutenberg</span>
          <div class="unified-result-title">${escHtml(title)}</div>
          <div class="unified-result-author">${escHtml(author)}</div>
          ${subjects ? `<div class="unified-result-subjects">${escHtml(subjects)}</div>` : ''}
          <div class="unified-result-actions">
            ${epubUrl ? `<button class="btn-primary download-gutenberg" data-url="${escHtml(epubUrl)}" data-title="${escHtml(title)}" data-author="${escHtml(author)}">⬇ Download EPUB</button>` : '<span class="tag">No EPUB</span>'}
          </div>
        </div>
      `;
      frag.appendChild(el);
    }

    for (const book of seBooks) {
      const el = document.createElement('div');
      el.className = 'unified-result source-standardebooks';
      el.innerHTML = `
        <div class="unified-result-cover"><div class="unified-no-cover">✨</div></div>
        <div class="unified-result-info">
          <span class="source-badge">Standard Ebooks</span>
          <div class="unified-result-title">${escHtml(book.title)}</div>
          <div class="unified-result-author">${escHtml(book.author)}</div>
          <div class="unified-result-actions">
            <a href="${escHtml(book.link)}" target="_blank" rel="noopener" class="btn-secondary">🔗 View Site</a>
            <button class="btn-primary add-se-book" data-title="${escHtml(book.title)}" data-author="${escHtml(book.author)}" data-link="${escHtml(book.link)}">📚 Add to Archive</button>
          </div>
        </div>
      `;
      frag.appendChild(el);
    }

    for (const { ext, results } of extResults) {
      for (const book of results) {
        const title = book.title || 'Untitled';
        const author = book.author || 'Unknown';
        const el = document.createElement('div');
        el.className = 'unified-result source-extension';
        el.innerHTML = `
          <div class="unified-result-cover"><div class="unified-no-cover">🔮</div></div>
          <div class="unified-result-info">
            <span class="source-badge">${escHtml(ext.manifest.name)}</span>
            <div class="unified-result-title">${escHtml(title)}</div>
            <div class="unified-result-author">${escHtml(author)}</div>
            ${book.url ? `<div class="unified-result-actions"><a href="${escHtml(book.url)}" target="_blank" rel="noopener" class="btn-secondary">🔗 View</a></div>` : ''}
          </div>
        `;
        frag.appendChild(el);
      }
    }

    resultsDiv.innerHTML = '';
    resultsDiv.appendChild(frag);

    document.querySelectorAll('.download-gutenberg').forEach(btn => {
      btn.addEventListener('click', () => {
        const url = (btn as HTMLElement).dataset.url;
        const title = (btn as HTMLElement).dataset.title;
        const author = (btn as HTMLElement).dataset.author;
        if (url && title) downloadGutenbergBook(url, title, author || 'Unknown');
      });
    });

    document.querySelectorAll('.add-se-book').forEach(btn => {
      btn.addEventListener('click', () => {
        const title = (btn as HTMLElement).dataset.title;
        const author = (btn as HTMLElement).dataset.author;
        const link = (btn as HTMLElement).dataset.link;
        if (title) addSEBook(title, author || 'Unknown', link || '');
      });
    });

  } catch (err) {
    console.error(err);
    resultsDiv.innerHTML = '<div class="unified-empty">The scrying failed. Check your connection to the weave.</div>';
    statusDiv!.textContent = 'Error';
  }
}

async function downloadGutenbergBook(url: string, title: string, author: string) {
  try {
    showToast(`Summoning "${title}"...`, 'info', 3000);

    let res: Response;
    try {
      res = await fetchWithTimeout(url, 15000);
      if (!res.ok) throw new Error('Direct failed');
    } catch {
      res = await fetchWithTimeout(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`, 20000);
    }

    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();

    const item: ILibItem = {
      id: genId(),
      title: title || 'Untitled',
      author: author || 'Unknown',
      type: 'book',
      tags: ['gutenberg', 'public-domain'],
      notes: `Downloaded from Project Gutenberg`,
      progress: 0, rating: 0, favorite: false,
      dateAdded: new Date().toISOString(),
      lastRead: null,
      hasFile: true,
      fileName: `${title.replace(/[^a-z0-9]/gi, '_').substring(0, 50)}.epub`,
      fileSize: blob.size,
      fileType: 'application/epub+zip',
      quotes: [],
      readingPosition: 0, coverUrl: '', sourceId: '', chapterProgress: [],
    };

    await saveFileBlob(item.id, blob);
    library.unshift(item);
    saveLibrary();
    applyFiltersAndRender();
    store.addXp(25, 'new_source');
    emitSourceUsed();
    showToast(`"${title}" added to your archive`, 'success');
    closeExternalSearch();
  } catch (err) {
    console.error(err);
    showToast('Summoning failed. The realm is unreachable.', 'error');
  }
}

function addSEBook(title: string, author: string, link: string) {
  const item: ILibItem = {
    id: genId(),
    title, author,
    type: 'book',
    tags: ['standardebooks', 'public-domain'],
    notes: `Standard Ebooks edition: ${link}`,
    progress: 0, rating: 0, favorite: false,
    dateAdded: new Date().toISOString(),
    lastRead: null,
    hasFile: false,
    quotes: [],
    readingPosition: 0, coverUrl: '', sourceId: '', chapterProgress: [],
  };
  library.unshift(item);
  saveLibrary();
  applyFiltersAndRender();
  store.addXp(25, 'new_source');
  emitSourceUsed();
  showToast(`"${title}" added to archive`, 'success');
  closeExternalSearch();
}
