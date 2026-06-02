import { library, getReadingLog, getStreakData, ILibItem } from './lib';
import { store } from './store';

export function initStats() {
  const btn = document.getElementById('stats-btn');
  if (btn) btn.addEventListener('click', openStats);

  document.querySelectorAll('.close-stats').forEach(el => {
    el.addEventListener('click', closeStats);
  });
  document.getElementById('stats-overlay')?.addEventListener('click', (e) => {
    if (e.target === document.getElementById('stats-overlay')) closeStats();
  });
}

export function openStats() {
  renderStatsBody();
  document.getElementById('stats-overlay')?.classList.remove('hidden');
}

export function closeStats() {
  document.getElementById('stats-overlay')?.classList.add('hidden');
}

function renderStatsBody() {
  const container = document.getElementById('stats-body');
  if (!container) return;

  const total = library.length;
  const completed = library.filter(i => i.progress === 100).length;
  const inProgress = library.filter(i => (i.progress || 0) > 0 && i.progress < 100).length;
  const favs = library.filter(i => i.favorite).length;
  const withNotes = library.filter(i => i.notes?.length > 10).length;
  const quotes = library.reduce((sum, i) => sum + (i.quotes?.length || 0), 0);
  const totalPages = library.reduce((sum, i) => sum + (i.readingPosition || 0), 0);
  const totalChapters = library.reduce((sum, i) => sum + (i.chapterProgress?.length || 0), 0);
  const uniqueGenres = new Set(library.flatMap(i => i.tags || [])).size;

  const streak = getStreakData();
  const streakCurrent = streak.current || 0;

  const c = store.companion;
  const wisdomScore = c.totalXp;
  const rank = c.stage;
  const rankLabel = rank.charAt(0).toUpperCase() + rank.slice(1);

  // Type breakdown
  const typeCounts: Record<string, number> = {};
  library.forEach(i => { typeCounts[i.type] = (typeCounts[i.type] || 0) + 1; });

  // Rating distribution
  const ratingDist = [0, 0, 0, 0, 0, 0];
  library.forEach(i => { if (i.rating >= 0 && i.rating <= 5) ratingDist[i.rating]++; });

  // Reading activity (last 90 days)
  const today = new Date();
  const activityData: { date: string; count: number }[] = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    activityData.push({ date: ds, count: getReadingLog()[ds] || 0 });
  }

  container.innerHTML = `
    ${c.enabled ? `
    <div class="stats-section">
      <div class="stats-heading">Familiar — ${c.name}</div>
      <div class="stats-kpi-row">
        <div class="stats-kpi">
          <div class="kpi-val">${c.level}</div>
          <div class="kpi-label">Rank (Level)</div>
        </div>
        <div class="stats-kpi">
          <div class="kpi-val">${wisdomScore}</div>
          <div class="kpi-label">Wisdom Score (XP)</div>
        </div>
        <div class="stats-kpi">
          <div class="kpi-val">${rankLabel}</div>
          <div class="kpi-label">Evolution Stage</div>
        </div>
        <div class="stats-kpi">
          <div class="kpi-val">${store.levelProgress()}%</div>
          <div class="kpi-label">To Next Rank</div>
        </div>
      </div>
    </div>
    ` : ''}

    <div class="stats-kpi-row">
      <div class="stats-kpi">
        <div class="kpi-val">${total}</div>
        <div class="kpi-label">Tomes</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${completed}</div>
        <div class="kpi-label">Quests Complete</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${inProgress}</div>
        <div class="kpi-label">Active Quests</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${streakCurrent}</div>
        <div class="kpi-label">Discipline Chain</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${totalPages}</div>
        <div class="kpi-label">Archive Depth (Pages)</div>
      </div>
    </div>

    <div class="stats-kpi-row">
      <div class="stats-kpi">
        <div class="kpi-val">${totalChapters}</div>
        <div class="kpi-label">Chapters Read</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${uniqueGenres}</div>
        <div class="kpi-label">Schools of Knowledge</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${quotes}</div>
        <div class="kpi-label">Inscribed Quotes</div>
      </div>
      <div class="stats-kpi">
        <div class="kpi-val">${withNotes}</div>
        <div class="kpi-label">Annotated</div>
      </div>
    </div>

    <div class="stats-section">
      <div class="stats-heading">Reading Activity</div>
      <div class="heatmap-outer" id="heatmap-container"></div>
      <div class="heatmap-legend">
        <span>Less</span>
        <span class="hm-cell" style="background:var(--paper-sunk)"></span>
        <span class="hm-cell" style="background:rgba(212,175,55,0.3)"></span>
        <span class="hm-cell" style="background:rgba(212,175,55,0.5)"></span>
        <span class="hm-cell" style="background:rgba(212,175,55,0.7)"></span>
        <span class="hm-cell" style="background:var(--accent)"></span>
        <span>More</span>
      </div>
    </div>

    <div class="stats-charts-row">
      <div class="stats-section stats-half">
        <div class="stats-heading">By Type</div>
        <div class="donut-wrap" id="type-donut"></div>
      </div>
      <div class="stats-section stats-half">
        <div class="stats-heading">By Rating</div>
        <div class="bar-chart" id="rating-bars"></div>
      </div>
    </div>

    <div class="stats-section">
      <div class="stats-heading">Top Authors</div>
      <div id="top-authors"></div>
    </div>
  `;

  renderHeatmap(activityData);
  renderTypeDonut(typeCounts, total);
  renderRatingBars(ratingDist);
  renderTopAuthors();
}

function renderHeatmap(data: { date: string; count: number }[]) {
  const container = document.getElementById('heatmap-container');
  if (!container) return;

  const log = getReadingLog();
  const weeks: string[][] = [];
  let currentWeek: string[] = [];

  const firstDay = new Date(data[0].date).getDay();
  for (let i = 0; i < firstDay; i++) currentWeek.push('');

  for (const d of data) {
    currentWeek.push(d.date);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push('');
    weeks.push(currentWeek);
  }

  const dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  let html = '<div style="display:flex;gap:3px;">';

  for (let day = 0; day < 7; day++) {
    html += `<div style="display:flex;flex-direction:column;gap:3px;">`;
    html += `<span style="font-size:0.6rem;color:var(--ink-faint);width:11px;text-align:center;margin-bottom:2px;">${dayLabels[day]}</span>`;

    for (const week of weeks) {
      const date = week[day];
      if (!date) {
        html += `<span class="hm-cell" style="background:transparent;"></span>`;
        continue;
      }
      const count = log[date] || 0;
      let color: string;
      if (count === 0) color = 'var(--paper-sunk)';
      else if (count === 1) color = 'rgba(212,175,55,0.3)';
      else if (count === 2) color = 'rgba(212,175,55,0.5)';
      else if (count === 3) color = 'rgba(212,175,55,0.7)';
      else color = 'var(--accent)';

      html += `<span class="hm-cell" style="background:${color};cursor:help;" title="${date}: ${count} ${count === 1 ? 'item' : 'items'}"></span>`;
    }

    html += '</div>';
  }

  html += '</div>';
  container.innerHTML = html;
}

function renderTypeDonut(counts: Record<string, number>, total: number) {
  const container = document.getElementById('type-donut');
  if (!container) return;

  if (total === 0) {
    container.innerHTML = '<p class="chart-empty">No data yet. Begin your journey.</p>';
    return;
  }

  const colors: Record<string, string> = {
    book: '#8b5a2b', article: '#4a6741', pdf: '#8b3a3a',
    video: '#4a4a8b', other: '#6b6b6b'
  };
  const labels: Record<string, string> = {
    book: 'Books', article: 'Articles', pdf: 'PDFs',
    video: 'Videos', other: 'Other'
  };

  const size = 120;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  let svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;
  let legend = '<div class="chart-legend">';

  for (const [type, count] of Object.entries(counts)) {
    if (count === 0) continue;
    const pct = count / total;
    const dash = pct * circumference;
    const color = colors[type] || '#6b6b6b';

    svg += `<circle cx="${size/2}" cy="${size/2}" r="${radius}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${circumference}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${size/2} ${size/2})" />`;
    offset += dash;

    legend += `<div class="chart-legend-item"><span class="legend-dot" style="background:${color}"></span>${labels[type] || type} <strong>${count}</strong></div>`;
  }

  svg += `<text x="${size/2}" y="${size/2}" text-anchor="middle" dominant-baseline="middle" style="font-family:var(--font-display);font-size:1.4rem;font-weight:700;fill:var(--accent);">${total}</text>`;
  svg += '</svg>';
  legend += '</div>';

  container.innerHTML = `<div class="donut-wrap">${svg}${legend}</div>`;
}

function renderRatingBars(dist: number[]) {
  const container = document.getElementById('rating-bars');
  if (!container) return;

  const maxCount = Math.max(1, ...dist);
  let html = '';

  for (let i = 5; i >= 1; i--) {
    const count = dist[i];
    const pct = (count / maxCount) * 100;
    html += `
      <div class="bar-row">
        <span class="bar-label">${'★'.repeat(i)}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct}%"></div>
        </div>
        <span class="bar-value">${count}</span>
      </div>
    `;
  }

  html += `
    <div class="bar-row">
      <span class="bar-label">—</span>
      <div class="bar-track">
        <div class="bar-fill" style="width:${(dist[0] / maxCount) * 100}%;opacity:0.3"></div>
      </div>
      <span class="bar-value">${dist[0]}</span>
    </div>
  `;

  container.innerHTML = html;
}

function renderTopAuthors() {
  const container = document.getElementById('top-authors');
  if (!container) return;

  const authorCounts: Record<string, number> = {};
  library.forEach(i => {
    if (i.author) {
      authorCounts[i.author] = (authorCounts[i.author] || 0) + 1;
    }
  });

  const sorted = Object.entries(authorCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  if (sorted.length === 0) {
    container.innerHTML = '<p class="chart-empty">No scribe data yet</p>';
    return;
  }

  const maxCount = sorted[0][1];
  container.innerHTML = sorted.map(([author, count]) => `
    <div class="bar-row">
      <span class="bar-label" style="min-width:120px;text-align:left;">${author}</span>
      <div class="bar-track">
        <div class="bar-fill" style="width:${(count / maxCount) * 100}%"></div>
      </div>
      <span class="bar-value">${count}</span>
    </div>
  `).join('');
}
