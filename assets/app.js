/* 포트폴리오 화면 그리기 — 데이터는 data/ 폴더의 JSON 파일에서 읽습니다. */
const PLATFORM = {
  meta: { label: 'Meta', color: '#257de0' },
  naver: { label: '네이버', color: '#008a17' },
  google: { label: 'Google', color: '#f2a600' },
};
const MINT = { 700: '#0f7f66', 500: '#1fbf9a', 300: '#6fdcc0', 100: '#cdf3e8' };

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const loadJSON = (path) => fetch(path, { cache: 'no-cache' }).then((r) => {
  if (!r.ok) throw new Error(path + ' 를 불러오지 못했습니다');
  return r.json();
});
const pct = (v, d = 1) => (v == null ? '—' : (v * 100).toFixed(d) + '%');
const roasText = (v) => (v == null ? '—' : Math.round(v * 100).toLocaleString('ko-KR') + '%');

function kpiValue(k, side) {
  const v = k[side];
  if (v == null) return '—';
  if (k.kind === 'pct') return k.key === 'roas' ? roasText(v) : pct(v, 2);
  return String(v);
}

function deltaClass(k) {
  if (k.change == null || k.invert == null) return 'flat';
  const up = k.change > 0;
  return (k.invert ? !up : up) ? 'good' : 'bad';
}
const VOLUME_KEYS = ['cost', 'conversion_value', 'impressions', 'clicks', 'conversions'];
function deltaText(k, perDay) {
  if (k.change == null) return '';
  const arrow = k.change > 0 ? '▲' : k.change < 0 ? '▼' : '';
  const tail = perDay && VOLUME_KEYS.includes(k.key) ? ' (하루 평균)' : '';
  return `${arrow} ${Math.abs(k.change * 100).toFixed(1)}%${tail}`;
}

async function renderNav(active) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const idx = await loadJSON('data/cases/index.json');
  const links = [['index.html', '개요', 'home']];
  for (const id of idx.cases) links.push([`case.html?id=${encodeURIComponent(id)}`, `${id}사 케이스`, id]);
  links.push(['index.html#career', '경력', 'career']);
  for (const [href, label, key] of links) {
    const a = el('a', key === active ? 'active' : '', label);
    a.href = href;
    nav.append(a);
  }
}

/* ---------- 개요(홈) ---------- */
async function renderHome() {
  await renderNav('home');
  const [site, idx] = await Promise.all([loadJSON('data/site.json'), loadJSON('data/cases/index.json')]);
  document.getElementById('p-headline').textContent = site.headline;
  document.getElementById('p-intro').textContent = site.intro;
  const chips = document.getElementById('p-chips');
  [site.company, `${site.period.from.replace('-', '.')} – ${site.period.to.replace('-', '.')}`, ...site.certs].forEach((t) => chips.append(el('span', 'chip', t)));

  const kg = document.getElementById('highlights');
  site.highlights.forEach((h) => {
    const c = el('div', 'kpi');
    c.append(el('div', 'label', h.label), el('div', 'value', h.value), el('div', 'prev', h.note));
    kg.append(c);
  });

  const list = document.getElementById('cases');
  const cases = await Promise.all(idx.cases.map((id) => loadJSON(`data/cases/${id}.json`)));
  cases.forEach((c) => list.append(caseCard(c)));

  renderTimeline(document.getElementById('timeline'), site);
  const st = document.getElementById('strengths');
  site.strengths.forEach(([t, d]) => { const li = el('li'); li.append(el('b', '', t + ' — '), document.createTextNode(d)); st.append(li); });
  const du = document.getElementById('duties');
  site.duties.forEach((d) => du.append(el('li', '', d)));
  const tg = document.getElementById('tools');
  site.tools.forEach((t) => tg.append(el('span', 'tag', t)));
  const ed = document.getElementById('edu');
  [...site.certs, ...site.education].forEach((t) => ed.append(el('li', '', t)));
}

function caseCard(c) {
  const a = el('a', 'card case-card');
  a.href = `case.html?id=${encodeURIComponent(c.id)}`;
  const top = el('div', 'top');
  const p = PLATFORM[c.platform] || { label: c.channel, color: MINT[500] };
  const chip = el('span', 'chip');
  const dot = el('span', 'dot'); dot.style.background = p.color;
  chip.append(dot, document.createTextNode(c.channel));
  top.append(chip, verifiedBadge(c.verified));
  a.append(top, el('h3', '', `${c.code} · ${c.title}`));
  const period = c.before.from ? `${c.before.label} → ${c.after.label}` : '기간 비공개';
  a.append(el('div', 'meta', `${c.industry} · ${period}`));
  const pick = ['roas', 'conversion_value'];
  const mini = el('div', 'mini');
  const shown = c.kpis.filter((k) => pick.includes(k.key)).slice(0, 2);
  (shown.length ? shown : c.kpis.slice(0, 2)).forEach((k) => {
    const d = el('div');
    d.append(el('div', 'l', k.label + (c.compare_per_day && VOLUME_KEYS.includes(k.key) ? ' (하루 평균)' : '')));
    const v = k.kind === 'pct' || k.kind === 'text'
      ? `${kpiValue(k, 'before')} → ${kpiValue(k, 'after')}`
      : (deltaText(k).replace('▲ ', '+').replace('▼ ', '−') || kpiValue(k, 'after'));
    const vv = el('div', 'v ' + (k.kind === 'text' ? '' : deltaClass(k)), v.replace(/^— → /, ''));
    d.append(vv);
    mini.append(d);
  });
  a.append(mini, el('p', 'summary', c.summary));
  const foot = el('div', 'meta');
  foot.append(el('span', 'stars', '★'.repeat(c.contribution.stars) + '☆'.repeat(5 - c.contribution.stars)), document.createTextNode(' ' + c.contribution.note));
  a.append(foot, el('span', 'more', '자세히 보기 →'));
  return a;
}

function verifiedBadge(v) {
  return v === 'verified' ? el('span', 'badge ok', '원본 데이터 검증') : el('span', 'badge pending', '운영 기록 기준');
}

function renderTimeline(box, site) {
  const toM = (s) => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; };
  const start = toM(site.period.from), end = toM(site.period.to) + 1, span = end - start;
  const pos = (m) => ((m - start) / span) * 100;
  const axis = el('div', 't-axis');
  const ticks = el('div', 'ticks');
  for (let m = start; m < end; m += 6) {
    const s = el('span', '', `${Math.floor(m / 12)}.${String((m % 12) + 1).padStart(2, '0')}`);
    s.style.left = pos(m) + '%';
    ticks.append(s);
  }
  axis.append(el('div'), ticks);
  box.append(axis);
  site.career.forEach(([name, s, e]) => {
    const row = el('div', 't-row');
    const track = el('div', 't-track');
    const bar = el('div', 't-bar' + (s ? '' : ' unknown'));
    const a = s ? toM(s) : start, z = e ? toM(e) + 1 : end;
    bar.style.left = pos(a) + '%';
    bar.style.width = pos(z) - pos(a) + '%';
    bar.title = s ? `${name} · ${s.replace('-', '.')} – ${e.replace('-', '.')}` : `${name} · 기간 정리 중`;
    track.append(bar);
    row.append(el('div', 't-name', name), track);
    box.append(row);
  });
}

/* ---------- 케이스 상세 ---------- */
async function renderCase() {
  const id = new URLSearchParams(location.search).get('id');
  await renderNav(id);
  const box = document.getElementById('case');
  let c;
  try { c = await loadJSON(`data/cases/${encodeURIComponent(id)}.json`); }
  catch (e) { box.append(el('p', 'empty', '케이스를 찾을 수 없습니다.')); return; }
  document.title = `${c.code} · ${c.title} | 김도현 포트폴리오`;
  document.getElementById('c-title').textContent = `${c.code} · ${c.title}`;
  document.getElementById('c-desc').textContent = `${c.channel} · ${c.industry}`;

  const fb = document.getElementById('c-filter');
  const p = PLATFORM[c.platform] || { label: c.channel, color: MINT[500] };
  const chip = el('span', 'chip'); const dot = el('span', 'dot'); dot.style.background = p.color;
  chip.append(dot, document.createTextNode(p.label));
  fb.append(chip);
  if (c.before.from) {
    const days = c.days || {};
    fb.append(el('span', 'chip', `비교 전 · ${c.before.label}${days.before ? ` (${days.before}일)` : ''}`), el('span', 'arrow', '→'),
      el('span', 'chip mint', `비교 후 · ${c.after.label}${days.after ? ` (${days.after}일)` : ''}`));
    fb.append(el('span', 'chip', c.compare_per_day ? '하루 평균으로 비교' : '월 합계로 비교'));
  }
  fb.append(el('span', 'spacer'), verifiedBadge(c.verified));

  const kg = document.getElementById('c-kpis');
  if (c.kpis.length >= 10) kg.classList.add('five');
  c.kpis.forEach((k) => {
    const card = el('div', 'kpi');
    card.append(el('div', 'label', k.label), el('div', 'value', kpiValue(k, 'after')));
    if (k.before != null) card.append(el('div', 'prev', `이전 ${kpiValue(k, 'before')}`));
    if (k.change != null) card.append(el('div', 'delta ' + deltaClass(k), deltaText(k, c.compare_per_day)));
    kg.append(card);
  });

  if (c.series && c.series.length) {
    lineChart('chart-roas', c.series, [{ key: 'roas', label: 'ROAS', color: MINT[700], scale: 100 }], (v) => v + '%');
    lineChart('chart-index', c.series, [
      { key: 'revenue_idx', label: '전환매출 지수', color: MINT[500] },
      { key: 'cost_idx', label: '광고비 지수', color: '#9aa9ad', dash: [4, 4] },
    ], (v) => v);
  } else {
    ['chart-roas', 'chart-index'].forEach((id) => { document.getElementById(id).closest('section').hidden = true; });
  }
  const changes = c.kpis.filter((k) => k.change != null);
  if (changes.length) changeChart('chart-change', changes);
  else document.getElementById('chart-change').closest('section').hidden = true;
  if (!(c.series && c.series.length) && !changes.length) {
    const kg2 = document.getElementById('c-kpis');
    kg2.after(el('p', 'footnote', '원본 리포트가 없어 일자별 추이 차트는 표시하지 않습니다.'));
  }

  const tb = document.getElementById('c-table');
  c.kpis.forEach((k) => {
    const tr = el('tr');
    const d = el('td', deltaClass(k), deltaText(k, c.compare_per_day) || '—');
    tr.append(el('td', '', k.label), el('td', '', kpiValue(k, 'before')), el('td', '', kpiValue(k, 'after')), d);
    tb.append(tr);
  });

  document.getElementById('s-problem').textContent = c.problem;
  const ul = document.getElementById('s-actions');
  c.actions.forEach((a) => ul.append(el('li', '', a)));
  document.getElementById('s-result').textContent = c.result;
  const st = document.getElementById('s-contrib');
  st.append(el('span', 'stars', '★'.repeat(c.contribution.stars) + '☆'.repeat(5 - c.contribution.stars)), document.createTextNode(' ' + c.contribution.note));
  const fn = document.getElementById('c-notes');
  fn.textContent = [...(c.notes || []), '금액·건수는 고객사 보호를 위해 구간으로 표기했습니다.'].join(' · ');
}

function chartDefaults() {
  if (!window.Chart) return false;
  Chart.defaults.font.family = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  Chart.defaults.font.size = 11;
  Chart.defaults.color = '#6b7c80';
  return true;
}

function lineChart(id, series, lines, fmt) {
  if (!chartDefaults()) return;
  const ctx = document.getElementById(id);
  const labels = series.map((s) => s.date.slice(5).replace('-', '/'));
  const firstAfter = series.findIndex((s) => s.period === 'after');
  new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: lines.map((l) => ({
        label: l.label,
        data: series.map((s) => (s[l.key] == null ? null : Math.round(s[l.key] * (l.scale || 1) * 10) / 10)),
        borderColor: l.color, backgroundColor: l.color, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4,
        borderDash: l.dash || [], tension: 0, spanGaps: false,
      })),
    },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: lines.length > 1, position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10 } },
        tooltip: { callbacks: { label: (t) => `${t.dataset.label} ${fmt(t.parsed.y)}` } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
        y: { grid: { color: '#e2eeec' }, ticks: { callback: (v) => fmt(v) } },
      },
    },
    plugins: [{
      id: 'afterLine',
      beforeDatasetsDraw(chart) {
        if (firstAfter <= 0) return;
        const { ctx: g, chartArea: a, scales: { x } } = chart;
        const px = x.getPixelForValue(firstAfter) - (x.getPixelForValue(1) - x.getPixelForValue(0)) / 2;
        g.save();
        g.fillStyle = 'rgba(31,191,154,0.07)';
        g.fillRect(px, a.top, a.right - px, a.bottom - a.top);
        g.strokeStyle = '#6fdcc0'; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(px, a.top); g.lineTo(px, a.bottom); g.stroke();
        g.fillStyle = '#0f7f66'; g.font = '600 11px Pretendard, sans-serif';
        g.fillText('비교 후', px + 6, a.top + 12);
        g.restore();
      },
    }],
  });
}

function changeChart(id, kpis) {
  const canvas = document.getElementById(id);
  if (!kpis.length) { canvas.parentElement.replaceChildren(el('p', 'empty', '증감 데이터가 없습니다.')); return; }
  if (!chartDefaults()) return;
  canvas.parentElement.style.height = Math.max(200, kpis.length * 30 + 40) + 'px';
  const color = (k) => ({ good: '#14a382', bad: '#e5484d', flat: '#b5c3c6' }[deltaClass(k)]);
  new Chart(canvas, {
    type: 'bar',
    data: {
      labels: kpis.map((k) => k.label),
      datasets: [{ data: kpis.map((k) => Math.round(k.change * 1000) / 10), backgroundColor: kpis.map(color), borderRadius: 4, barThickness: 14 }],
    },
    options: {
      indexAxis: 'y', maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (t) => (t.parsed.x > 0 ? '+' : '') + t.parsed.x + '%' } } },
      scales: { x: { grid: { color: '#e2eeec' }, ticks: { callback: (v) => v + '%' } }, y: { grid: { display: false } } },
    },
  });
}
