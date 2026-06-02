import { library, getFileBlob, saveLibrary, markReadToday, showToast, escHtml, emitReadingTimeMinutes, emitChapterRead, emitPagesRead } from './lib';
import JSZip from 'jszip';

// ═══════════════════════════════════════════
// READER STATE
// ═══════════════════════════════════════════
let currentReaderId: string | null = null;
let quoteMode = false;
let readingStartTime: number | null = null;
let chapterCount = 0;
let scrollSnapEnabled = true;
let osdVisible = true;
let osdTimer: number | null = null;
let wakeLockRef: WakeLockSentinel | null = null;
let autoscrollTimer: number | null = null;

function loadReaderPrefs(): Record<string, any> {
  try {
    return JSON.parse(localStorage.getItem('ilib_reader_prefs') || '{}');
  } catch { return {}; }
}

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && navigator.wakeLock) {
      wakeLockRef = await navigator.wakeLock.request('screen');
      wakeLockRef.addEventListener('release', () => {
        wakeLockRef = null;
      });
    }
  } catch (err) {
    console.warn('Wake Lock request failed:', err);
  }
}

function releaseWakeLock() {
  if (wakeLockRef) {
    wakeLockRef.release().catch(() => {});
    wakeLockRef = null;
  }
}

function applyReaderPrefs() {
  const prefs = loadReaderPrefs();
  const readerOverlay = document.getElementById('reader-overlay');

  // Direction
  if (readerOverlay) {
    readerOverlay.dir = prefs.direction || 'ltr';
  }

  // Transition effect via CSS class
  const transitionClass = prefs.transition || 'fade';
  document.querySelectorAll('.reader-modal, .reader-body-wrapper').forEach(el => {
    el.classList.remove('reader-transition-fade', 'reader-transition-slide', 'reader-transition-none');
    el.classList.add(`reader-transition-${transitionClass}`);
  });

  // Webtoon mode - continuous scroll with no snap
  if (prefs.webtoon) {
    document.querySelectorAll('.epub-scroll-area, .reader-text-scroll').forEach(el => {
      (el as HTMLElement).style.scrollSnapType = '';
    });
    document.querySelectorAll('.epub-chapter, .snap-block').forEach(el => {
      (el as HTMLElement).style.scrollSnapAlign = '';
    });
  }

  // Auto-scroll
  if (autoscrollTimer) {
    clearInterval(autoscrollTimer);
    autoscrollTimer = null;
  }
  if (prefs.autoscroll && currentReaderId) {
    const scrollArea = document.getElementById('epub-scroll') || document.querySelector('.reader-text-scroll');
    if (scrollArea) {
      autoscrollTimer = window.setInterval(() => {
        scrollArea.scrollBy({ top: 2, behavior: 'auto' });
      }, 50);
    }
  }

  // Wake lock
  if (prefs.wake) {
    requestWakeLock();
  } else {
    releaseWakeLock();
  }
}

// ═══════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════
export function initReader() {
  document.getElementById('close-reader')?.addEventListener('click', closeReader);
  document.getElementById('reader-quote-btn')?.addEventListener('click', toggleQuoteMode);
  document.getElementById('reader-toc-btn')?.addEventListener('click', toggleTocPanel);
  document.getElementById('reader-settings-btn')?.addEventListener('click', toggleReaderSettings);
  document.getElementById('reader-snap-toggle')?.addEventListener('change', (e) => {
    scrollSnapEnabled = (e.target as HTMLInputElement).checked;
    updateSnapMode();
  });
  document.getElementById('quote-save-btn')?.addEventListener('click', () => {
    const bubble = document.getElementById('quote-save-bubble')!;
    const text = bubble.dataset.text || '';
    saveQuote(text);
    bubble.classList.add('hidden');
  });

  document.addEventListener('mouseup', onReaderMouseUp);

  // Tap zones
  initTapZones();

  document.addEventListener('keydown', (e) => {
    if (!currentReaderId) return;
    if (e.key === 'Escape' && !e.metaKey && !e.ctrlKey) {
      closeReader();
    }
    if (e.key === 'ArrowLeft') {
      navigateReader(-1);
    }
    if (e.key === 'ArrowRight') {
      navigateReader(1);
    }
  });
}

function initTapZones() {
  const leftZone = document.getElementById('tap-zone-left');
  const centerZone = document.getElementById('tap-zone-center');
  const rightZone = document.getElementById('tap-zone-right');

  leftZone?.addEventListener('click', () => navigateReader(-1));
  rightZone?.addEventListener('click', () => navigateReader(1));
  centerZone?.addEventListener('click', () => toggleOsd());

  // Prevent tap zones from interfering with interactive elements
  [leftZone, centerZone, rightZone].forEach(zone => {
    zone?.addEventListener('touchstart', (e) => {
      if ((e.target as HTMLElement).closest('button, input, a, .epub-toc-panel')) {
        e.stopPropagation();
      }
    }, { passive: true });
  });
}

function navigateReader(direction: -1 | 1) {
  if (!currentReaderId) return;

  const item = library.find(i => i.id === currentReaderId);
  if (!item) return;

  const ext = item.fileName?.split('.').pop()?.toLowerCase() || '';

  if (ext === 'epub') {
    const scrollArea = document.getElementById('epub-scroll');
    if (scrollArea) {
      const viewH = scrollArea.clientHeight;
      scrollArea.scrollBy({ top: direction * viewH * 0.9, behavior: 'smooth' });
    }
  } else if (['txt', 'md'].includes(ext) || item.fileType?.startsWith('text/')) {
    const scrollDiv = document.querySelector('.reader-text-scroll') as HTMLElement;
    if (scrollDiv) {
      const viewH = scrollDiv.clientHeight;
      scrollDiv.scrollBy({ top: direction * viewH * 0.9, behavior: 'smooth' });
    }
  }
  // PDF/Video/Audio: tap zones do nothing (or PDF could send keys)
}

function toggleOsd() {
  osdVisible = !osdVisible;
  document.getElementById('reader-header')?.classList.toggle('osd-hidden', !osdVisible);
  document.getElementById('reader-osd')?.classList.toggle('osd-hidden', !osdVisible);
}

function autoHideOsd() {
  if (osdTimer) clearTimeout(osdTimer);
  osdTimer = window.setTimeout(() => {
    if (osdVisible) toggleOsd();
  }, 3000);
}

function toggleReaderSettings() {
  const panel = document.getElementById('reader-settings-panel');
  panel?.classList.toggle('open');
}

function updateSnapMode() {
  const scrollArea = document.getElementById('epub-scroll');
  const textScroll = document.querySelector('.reader-text-scroll') as HTMLElement;

  if (scrollArea) {
    scrollArea.style.scrollSnapType = scrollSnapEnabled ? 'y mandatory' : '';
  }
  if (textScroll) {
    textScroll.style.scrollSnapType = scrollSnapEnabled ? 'y mandatory' : '';
  }

  // Add/remove snap align on children
  document.querySelectorAll('.snap-block, .epub-chapter').forEach(el => {
    (el as HTMLElement).style.scrollSnapAlign = scrollSnapEnabled ? 'start' : '';
  });
}

function updatePageCounter() {
  const scrollArea = document.getElementById('epub-scroll') || document.querySelector('.reader-text-scroll') as HTMLElement;
  if (!scrollArea) return;

  const maxScroll = scrollArea.scrollHeight - scrollArea.clientHeight;
  const current = scrollArea.scrollTop;
  const total = Math.max(1, Math.ceil(scrollArea.scrollHeight / scrollArea.clientHeight));
  const currentPage = Math.min(total, Math.max(1, Math.floor(current / scrollArea.clientHeight) + 1));

  const pageEl = document.getElementById('reader-page-counter');
  if (pageEl) pageEl.textContent = `Page ${currentPage} / ${total}`;

  const progressEl = document.getElementById('reader-osd-progress');
  const pct = maxScroll > 0 ? Math.round((current / maxScroll) * 100) : 0;
  if (progressEl) progressEl.textContent = `${pct}%`;
}

// ═══════════════════════════════════════════
// OPEN / CLOSE
// ═══════════════════════════════════════════
export async function openReader(id: string) {
  const item = library.find(i => i.id === id);
  if (!item || !item.hasFile) return;

  currentReaderId = id;
  readingStartTime = Date.now();
  chapterCount = 0;

  const titleEl = document.getElementById('reader-title');
  if (titleEl) titleEl.textContent = item.title;
  const badgeEl = document.getElementById('reader-badge');
  if (badgeEl) badgeEl.textContent = item.fileName?.split('.').pop()?.toUpperCase() || item.type;

  const overlay = document.getElementById('reader-overlay')!;
  const body = document.getElementById('reader-body')!;
  overlay.classList.remove('hidden');
  body.innerHTML = '<div class="reader-loading"><span>Conjuring tome...</span></div>';
  markReadToday();
  applyReaderPrefs();

  try {
    const blob = await getFileBlob(id);
    if (!blob) {
      body.innerHTML = '<div class="reader-unsupported"><h3>File not found</h3><p>The tome may have been banished from the vault.</p></div>';
      return;
    }

    const ext = item.fileName?.split('.').pop()?.toLowerCase() || '';

    if (ext === 'epub') {
      await renderEpub(body, blob);
    } else if (ext === 'pdf') {
      renderPDF(body, URL.createObjectURL(blob));
    } else if (item.fileType?.startsWith('image/')) {
      renderImage(body, URL.createObjectURL(blob));
    } else if (item.fileType?.startsWith('video/') || ['mp4', 'webm'].includes(ext)) {
      renderVideo(body, URL.createObjectURL(blob));
    } else if (item.fileType?.startsWith('audio/') || ['mp3', 'ogg', 'wav', 'm4a'].includes(ext)) {
      renderAudio(body, URL.createObjectURL(blob), item.title);
    } else if (item.fileType?.startsWith('text/') || ['txt', 'md'].includes(ext)) {
      const text = await blob.text();
      renderText(body, text, ext);
    } else {
      body.innerHTML = '<div class="reader-unsupported"><h3>Cannot scry this tome</h3><p>This format is beyond our current arcane abilities.</p></div>';
    }

    // Show tap zones hint briefly
    autoHideOsd();

  } catch (err) {
    console.error('Reader error:', err);
    body.innerHTML = '<div class="reader-unsupported"><h3>Error opening tome</h3><p>The binding may be corrupted or sealed with ancient magic.</p></div>';
  }
}

export function closeReader() {
  // Award XP for reading time
  if (readingStartTime) {
    const minutes = Math.floor((Date.now() - readingStartTime) / 60000);
    if (minutes > 0) {
      emitReadingTimeMinutes(minutes);
    }
    // Estimate pages from reading time
    const estimatedPages = Math.floor(minutes * 2);
    if (estimatedPages > 0) {
      emitPagesRead(estimatedPages);
    }
  }

  // Award XP for chapters read (in EPUBs)
  if (chapterCount > 0) {
    emitChapterRead(chapterCount);
  }

  // Release screen wake lock
  releaseWakeLock();

  // Clear auto-scroll timer
  if (autoscrollTimer) {
    clearInterval(autoscrollTimer);
    autoscrollTimer = null;
  }

  document.getElementById('reader-overlay')!.classList.add('hidden');
  const body = document.getElementById('reader-body')!;
  body.innerHTML = '';
  currentReaderId = null;
  quoteMode = false;
  readingStartTime = null;
  document.getElementById('reader-quote-btn')?.classList.remove('active');
  document.getElementById('quote-save-bubble')?.classList.add('hidden');
  document.getElementById('epub-toc-panel')?.classList.remove('open');
  document.getElementById('reader-settings-panel')?.classList.remove('open');
  const tocBtn = document.getElementById('reader-toc-btn');
  if (tocBtn) tocBtn.style.display = 'none';
}

// ═══════════════════════════════════════════
// QUOTE MODE
// ═══════════════════════════════════════════
function toggleQuoteMode() {
  quoteMode = !quoteMode;
  document.getElementById('reader-quote-btn')?.classList.toggle('active', quoteMode);
  showToast(quoteMode ? 'Quote mode ON — select text to inscribe' : 'Quote mode OFF', 'info');
}

function onReaderMouseUp(e: MouseEvent) {
  if (!quoteMode || !currentReaderId) return;
  const sel = window.getSelection();
  const text = sel?.toString().trim();
  if (text && text.length > 2) {
    showQuoteBubble(e.clientX, e.clientY, text);
  }
}

function showQuoteBubble(x: number, y: number, text: string) {
  const bubble = document.getElementById('quote-save-bubble')!;
  bubble.style.left = `${Math.min(x - 60, window.innerWidth - 200)}px`;
  bubble.style.top = `${Math.max(y - 58, 8)}px`;
  bubble.dataset.text = text;
  bubble.classList.remove('hidden');
}

async function saveQuote(text: string) {
  if (!currentReaderId) return;
  const item = library.find(i => i.id === currentReaderId);
  if (item) {
    if (!item.quotes) item.quotes = [];
    item.quotes.unshift({ text, date: new Date().toISOString() });
    const m = await import('./lib');
    m.saveLibrary();
    showToast('Quote inscribed', 'success');
    window.getSelection()?.removeAllRanges();
  }
}

// ═══════════════════════════════════════════
// RENDERERS
// ═══════════════════════════════════════════
function renderPDF(body: HTMLElement, url: string) {
  body.innerHTML = `<iframe src="${url}#toolbar=1" class="reader-iframe"></iframe>`;
}

function renderImage(body: HTMLElement, url: string) {
  body.innerHTML = `<div class="reader-image-wrap"><img src="${url}" class="reader-image" alt=""></div>`;
}

function renderVideo(body: HTMLElement, url: string) {
  body.innerHTML = `<video controls src="${url}" class="reader-video"></video>`;
}

function renderAudio(body: HTMLElement, url: string, title: string) {
  body.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:20px;padding:40px;">
      <div style="font-size:4rem;opacity:0.3;">🎵</div>
      <h3 style="font-family:var(--font-display);font-size:1.4rem;">${escHtml(title)}</h3>
      <audio controls src="${url}" style="width:100%;max-width:480px;"></audio>
    </div>
  `;
}

function renderText(body: HTMLElement, text: string, ext: string) {
  const isMD = ext === 'md';
  body.innerHTML = `
    <div class="reader-text-scroll" style="scroll-snap-type: ${scrollSnapEnabled ? 'y mandatory' : ''};">
      <div class="reader-text ${isMD ? 'reader-markdown' : ''}">
        ${isMD ? simpleMarkdown(text) : `<pre style="font-family:var(--font-mono);font-size:0.95rem;line-height:1.7;margin:0;white-space:pre-wrap;word-break:break-word;">${escHtml(text)}</pre>`}
      </div>
    </div>
  `;

  // Wrap content in snap blocks for scroll-snap
  if (scrollSnapEnabled) {
    const textEl = body.querySelector('.reader-text') as HTMLElement;
    if (textEl) {
      const children = Array.from(textEl.children);
      children.forEach(child => {
        child.classList.add('snap-block');
        (child as HTMLElement).style.scrollSnapAlign = 'start';
      });
    }
  }

  const scrollDiv = body.querySelector('.reader-text-scroll') as HTMLElement;
  if (scrollDiv) {
    scrollDiv.addEventListener('scroll', () => {
      const pct = Math.min(100, Math.round(
        (scrollDiv.scrollTop / (scrollDiv.scrollHeight - scrollDiv.clientHeight)) * 100
      ));
      document.getElementById('reader-progress-fill')!.style.width = pct + '%';
      updatePageCounter();

      const item = library.find(i => i.id === currentReaderId);
      if (item) {
        item.readingPosition = pct;
        if (pct > (item.progress || 0)) {
          item.progress = pct;
          item.lastRead = new Date().toISOString().slice(0, 10);
          saveLibrary();
        }
      }
    }, { passive: true });
  }
}

function simpleMarkdown(raw: string): string {
  return raw
    .replace(/^### (.*$)/gim, '<h3 class="snap-block">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 class="snap-block">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 class="snap-block">$1</h1>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^> (.*$)/gim, '<blockquote class="snap-block">$1</blockquote>')
    .replace(/^- (.*$)/gim, '<li class="snap-block">$1</li>')
    .replace(/^\d+\. (.*$)/gim, '<li class="snap-block">$1</li>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/```[\s\S]*?```/g, '<pre class="snap-block"><code>$&</code></pre>')
    .replace(/\n/g, '<br>');
}

// ═══════════════════════════════════════════
// EPUB RENDERER (JSZip-based)
// ═══════════════════════════════════════════
interface EpubTocItem {
  label: string;
  href: string;
}

async function renderEpub(body: HTMLElement, blob: Blob) {
  const tocBtn = document.getElementById('reader-toc-btn');
  if (tocBtn) tocBtn.style.display = '';
  body.innerHTML = '<div class="reader-loading"><span>Deciphering tome...</span></div>';

  try {
    const zip = await JSZip.loadAsync(blob);

    const containerXml = await zip.file('META-INF/container.xml')?.async('text');
    if (!containerXml) throw new Error('Invalid EPUB: no container.xml');

    const opfPath = containerXml.match(/full-path="([^"]+)"/)?.[1];
    if (!opfPath) throw new Error('Invalid EPUB: no OPF path');

    const opfXml = await zip.file(opfPath)?.async('text');
    if (!opfXml) throw new Error('Invalid EPUB: no OPF file');

    const parser = new DOMParser();
    const opfDoc = parser.parseFromString(opfXml, 'application/xml');

    const manifest: Record<string, string> = {};
    opfDoc.querySelectorAll('manifest item').forEach(item => {
      const id = item.getAttribute('id');
      const href = item.getAttribute('href');
      if (id && href) manifest[id] = href;
    });

    const spineIds: string[] = [];
    opfDoc.querySelectorAll('spine itemref').forEach(item => {
      const idref = item.getAttribute('idref');
      if (idref && manifest[idref]) spineIds.push(idref);
    });

    let tocItems: EpubTocItem[] = [];
    const ncxId = opfDoc.querySelector('spine[toc]')?.getAttribute('toc');
    if (ncxId && manifest[ncxId]) {
      const ncxPath = resolvePath(opfPath, manifest[ncxId]);
      const ncxXml = await zip.file(ncxPath)?.async('text');
      if (ncxXml) {
        const ncxDoc = parser.parseFromString(ncxXml, 'application/xml');
        ncxDoc.querySelectorAll('navMap navPoint').forEach(np => {
          const label = np.querySelector('navLabel text')?.textContent || '';
          const href = np.querySelector('content')?.getAttribute('src') || '';
          if (label) tocItems.push({ label, href });
        });
      }
    }

    const tocList = document.getElementById('epub-toc-list')!;
    tocList.innerHTML = '';
    if (tocItems.length > 0) {
      tocItems.forEach(item => {
        const btn = document.createElement('button');
        btn.className = 'epub-toc-item';
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          const target = body.querySelector(`[id="${item.href.split('#')[1]}"]`);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
          }
        });
        tocList.appendChild(btn);
      });
    } else {
      spineIds.forEach((id, idx) => {
        const btn = document.createElement('button');
        btn.className = 'epub-toc-item';
        btn.textContent = `Chapter ${idx + 1}`;
        tocList.appendChild(btn);
      });
    }

    const opfDir = opfPath.includes('/') ? opfPath.substring(0, opfPath.lastIndexOf('/') + 1) : '';
    let allHtml = '';
    chapterCount = 0;

    for (const id of spineIds) {
      const href = manifest[id];
      if (!href) continue;
      const filePath = opfDir + href;
      const content = await zip.file(filePath)?.async('text');
      if (!content) continue;

      chapterCount++;

      const bodyMatch = content.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      let chapterHtml = bodyMatch ? bodyMatch[1] : content;

      chapterHtml = chapterHtml.replace(/(src|href)="([^"]+)"/g, (_match: string, attr: string, val: string) => {
        if (val.startsWith('http') || val.startsWith('#')) return _match;
        const resolved = resolvePath(filePath, val);
        const imgFile = zip.file(resolved);
        if (imgFile && attr === 'src') {
          return `${attr}="${val}" data-resolve="${resolved}"`;
        }
        return _match;
      });

      allHtml += `<div class="epub-chapter" data-chapter="${chapterCount}">${chapterHtml}</div>`;
    }

    if (chapterCount === 0) {
      body.innerHTML = '<div class="reader-unsupported"><h3>Empty Tome</h3><p>No readable chapters found within these bindings.</p></div>';
      return;
    }

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = allHtml;

    const imgPromises: Promise<void>[] = [];
    tempDiv.querySelectorAll('img[data-resolve]').forEach(img => {
      const resolvePath = img.getAttribute('data-resolve');
      if (resolvePath) {
        imgPromises.push(
          (async () => {
            try {
              const blob = await zip.file(resolvePath)?.async('blob');
              if (blob) {
                (img as HTMLImageElement).setAttribute('src', URL.createObjectURL(blob));
                img.removeAttribute('data-resolve');
              }
            } catch {
              (img as HTMLElement).style.display = 'none';
            }
          })()
        );
      }
    });

    await Promise.all(imgPromises);

    body.innerHTML = `
      <div class="epub-reader-wrap">
        <div class="epub-scroll-area" id="epub-scroll" style="scroll-snap-type: ${scrollSnapEnabled ? 'y mandatory' : ''};">
          <div class="epub-scroll-content" id="epub-content">
            ${tempDiv.innerHTML}
          </div>
        </div>
      </div>
    `;

    // Apply snap align to chapters
    if (scrollSnapEnabled) {
      document.querySelectorAll('.epub-chapter').forEach(el => {
        (el as HTMLElement).style.scrollSnapAlign = 'start';
      });
    }

    const scrollArea = document.getElementById('epub-scroll')!;
    scrollArea.addEventListener('scroll', () => {
      const pct = Math.min(100, Math.round(
        (scrollArea.scrollTop / (scrollArea.scrollHeight - scrollArea.clientHeight)) * 100
      ));
      document.getElementById('reader-progress-fill')!.style.width = pct + '%';
      updatePageCounter();

      const item = library.find(i => i.id === currentReaderId);
      if (item) {
        item.readingPosition = pct;
        if (pct > (item.progress || 0)) {
          item.progress = pct;
          item.lastRead = new Date().toISOString().slice(0, 10);
          saveLibrary();
        }
      }
    }, { passive: true });

  } catch (err) {
    console.error('EPUB error:', err);
    body.innerHTML = '<div class="reader-unsupported"><h3>Error deciphering tome</h3><p>This binding may be corrupted or protected by ancient wards.</p></div>';
  }
}

function resolvePath(base: string, relative: string): string {
  const baseParts = base.split('/');
  baseParts.pop();
  const relParts = relative.split('/');
  for (const part of relParts) {
    if (part === '..') baseParts.pop();
    else if (part !== '.') baseParts.push(part);
  }
  return baseParts.join('/');
}

function toggleTocPanel() {
  document.getElementById('epub-toc-panel')?.classList.toggle('open');
}
