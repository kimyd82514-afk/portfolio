/* 포트폴리오 화면 그리기 — 데이터는 data/ 폴더의 JSON 파일에서 읽습니다.
   케이스를 추가하면(data/cases/index.json 목록 + 케이스 JSON) 같은 형식의 섹션이 자동으로 생깁니다. */
const NS = 'http://www.w3.org/2000/svg';
const ACCENT = '#f0441b';
const VOLUME_KEYS = ['cost', 'conversion_value', 'impressions', 'clicks', 'conversions'];

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const svg = (tag, attrs = {}, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
};
const loadJSON = (p) => fetch(p, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(p); return r.json(); });
const signed = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(d) + '%';
const roasText = (v) => Math.round(v * 100).toLocaleString('ko-KR') + '%';
const ym = (s) => s.replace('-', '.');
const good = (k) => (k.invert == null ? null : k.invert ? k.change < 0 : k.change > 0);

async function main() {
  const [site, idx] = await Promise.all([loadJSON('data/site.json'), loadJSON('data/cases/index.json')]);
  const cases = await Promise.all(idx.cases.map((id) => loadJSON(`data/cases/${id}.json`)));
  renderNav(cases);
  renderHero(site);
  renderIntro(site);
  const box = document.getElementById('case-list');
  cases.forEach((c, i) => box.append(renderCase(c, i)));
  renderBio(site);
}

function renderNav(cases) {
  const left = document.getElementById('nav-left');
  [['#intro', 'INTRODUCTION'], ['#cases', 'CASES'], ['#career', 'CAREER']].forEach(([h, t]) => { const a = el('a', '', t); a.href = h; left.append(a); });
  const right = document.getElementById('nav-right');
  right.append(el('span', 'nav-label', 'CASE'));
  cases.forEach((c, i) => {
    const a = el('a', 'case-link');
    a.href = `#case-${c.id}`;
    a.append(el('sup', '', String(i + 1).padStart(2, '0')), document.createTextNode(c.code));
    right.append(a);
  });
  // 지금 보고 있는 케이스를 위쪽 메뉴에 표시
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      right.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    setTimeout(() => document.querySelectorAll('section.case').forEach((s) => io.observe(s)), 0);
  }
}

function renderHero(site) {
  document.getElementById('h-ko').textContent = site.name;
  document.getElementById('h-en').textContent = site.name_en;
  document.getElementById('h-role').textContent = site.role_en;
}

function renderIntro(site) {
  document.getElementById('i-meta').textContent = `${site.name_en}  |  ${site.role}  |  경력 ${site.career_total}`;
  const cols = document.getElementById('i-cols');
  site.intro_paragraphs.forEach((p) => cols.append(el('p', '', p)));
  const fig = document.getElementById('i-figures');
  site.figures.forEach((f) => { const d = el('div'); d.append(el('div', 'n', f.n), el('div', 'l', f.l)); fig.append(d); });
}

/* ---------- 케이스 한 건 = 인포그래픽 보드 한 장 ---------- */
function renderCase(c, i) {
  const sec = el('section', 'case');
  sec.id = `case-${c.id}`;
  const head = el('div', 'case-head');
  head.append(el('div', 'case-label', `Case ${String(i + 1).padStart(2, '0')} · ${c.channel}`));
  const h3 = el('h3');
  h3.append(el('span', '', `${c.code} · ${c.title}`));
  head.append(h3);
  sec.append(head);

  const src = sourceLine(c);
  const board = el('div', 'wrap board');

  const left = el('div', 'col');
  left.append(el('div', 'pill', '결과를 수치로 확인했습니다'));
  left.append(heroPanel(c, src));
  const changes = c.kpis.filter((k) => k.change != null);
  if (changes.length) left.append(barsPanel(c, changes));

  const mid = el('div', 'col');
  mid.append(el('div', 'pill on', '기간별 흐름을 살펴봤습니다'));
  mid.append(curvePanel(c, src));

  const right = el('div', 'col');
  right.append(el('div', 'pill', '이렇게 실행했습니다'));
  const p1 = el('div', 'panel');
  p1.append(el('div', 'label-sm', '문제'), el('p', 'body', c.problem), el('div', 'label-sm', '실행'));
  const ol = el('ol', 'steps');
  c.actions.forEach((a) => ol.append(el('li', '', a)));
  p1.append(ol);
  const p2 = el('div', 'panel');
  p2.append(el('div', 'label-sm', '결과'), el('p', 'body', c.result));
  right.append(p1, p2);

  board.append(left, mid, right);
  sec.append(board);
  return sec;
}

function sourceLine(c) {
  if (!c.before.from) return '';
  const period = c.before.from ? `${ym(c.before.from.slice(0, 7))} – ${ym(c.after.to.slice(0, 7))}` : '기간 비공개';
  const label = c.source_label || (c.verified === 'verified' ? '운영 리포트 원본(RAW)' : '운영 기록');
  return `${period} | 출처: ${label}`;
}

/* 원형 게이지: 가장 의미 있는 개선 지표 하나 */
function heroPanel(c, src) {
  const p = el('div', 'panel');
  let num, cap, ratio = null;
  if (c.hero) { num = c.hero.text; cap = c.hero.label + (c.hero.before ? ` · 이전 ${c.hero.before}` : ''); ratio = c.hero.ratio ?? null; }
  else {
    const roas = c.kpis.find((k) => k.key === 'roas');
    const rev = c.kpis.find((k) => k.key === 'conversion_value');
    const pick = roas && roas.change > 0 ? roas : rev || roas;
    num = signed(pick.change);
    const perDay = c.compare_per_day && VOLUME_KEYS.includes(pick.key) ? ' (하루 평균)' : '';
    cap = pick.key === 'roas' ? `ROAS ${roasText(pick.before)} → ${roasText(pick.after)}` : `${pick.label}${perDay} 증가`;
    ratio = Math.min(Math.abs(pick.change), 1);
  }
  p.append(el('h4', '', 'Q. 가장 크게 달라진 지표는?'));
  const g = el('div', 'gauge');
  if (ratio != null) g.append(ring(ratio, c.code));
  const t = el('div');
  t.append(el('div', 'num', num), el('div', 'cap', cap));
  g.append(t);
  p.append(g);
  if (src) p.append(el('div', 'src', src));
  return p;
}

function ring(ratio, label) {
  const s = svg('svg', { width: 132, height: 132, viewBox: '0 0 132 132', role: 'img', 'aria-label': `${Math.round(ratio * 100)}% 게이지` });
  const r = 54, C = 2 * Math.PI * r;
  s.append(svg('circle', { cx: 66, cy: 66, r, fill: 'none', stroke: '#efefef', 'stroke-width': 14 }));
  s.append(svg('circle', { cx: 66, cy: 66, r, fill: 'none', stroke: ACCENT, 'stroke-width': 14, 'stroke-dasharray': `${C * ratio} ${C}`, transform: 'rotate(-90 66 66)' }));
  s.append(svg('text', { x: 66, y: 72, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: '#1b1b1b' }, label));
  return s;
}

/* 강조 막대: 증가율 순, 가장 크게 좋아진 지표만 강조색 */
function barsPanel(c, changes) {
  const p = el('div', 'panel');
  p.append(el('h4', '', 'Q. 지표별로 얼마나 달라졌나요?'));
  const order = ['conversion_value', 'conversions', 'roas', 'cvr', 'cpa', 'cost', 'ctr', 'clicks'];
  const rows = changes.filter((k) => order.includes(k.key)).sort((a, b) => b.change - a.change).slice(0, 6);
  const topKey = rows.filter((k) => good(k)).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0]?.key;
  const max = Math.max(...rows.map((k) => Math.abs(k.change)));
  const box = el('div', 'bars');
  rows.forEach((k) => {
    const g = good(k);
    const row = el('div', 'row' + (k.key === topKey ? ' top' : '') + (g === false ? ' neg' : ''));
    const perDay = c.compare_per_day && VOLUME_KEYS.includes(k.key) ? '*' : '';
    const track = el('div', 'track');
    const fill = el('div', 'fill');
    fill.style.width = (Math.abs(k.change) / max) * 100 + '%';
    track.append(fill);
    row.append(el('div', 'name', k.label + perDay), track, el('div', 'val', signed(k.change)));
    box.append(row);
  });
  p.append(box, el('div', 'src', '강조색 = 가장 크게 좋아진 지표 · 빗금 = 나빠진 지표' + (c.compare_per_day ? ' · * 하루 평균 기준' : '')));
  return p;
}

/* 곡선 차트: 주 단위 ROAS 흐름 */
function weekly(c) {
  const roas = c.kpis.find((k) => k.key === 'roas' && k.kind === 'pct');
  if (!c.series || !c.series.length || !roas) return [];
  const start = new Date(c.series[0].date + 'T00:00:00Z');
  const weeks = new Map();
  c.series.forEach((s) => {
    const w = Math.floor((new Date(s.date + 'T00:00:00Z') - start) / 864e5 / 7);
    const cur = weeks.get(w) || { rev: 0, cost: 0, days: 0, first: s.date, period: s.period };
    cur.rev += s.revenue_idx || 0; cur.cost += s.cost_idx || 0; cur.days += 1;
    if (s.period === 'after') cur.period = 'after';
    weeks.set(w, cur);
  });
  return [...weeks.values()]
    .filter((w) => w.cost >= 20 * w.days && w.days >= 5)
    .map((w) => ({ date: w.first, period: w.period, roas: (w.rev / w.cost) * roas.before }));
}

function curvePanel(c, src) {
  const p = el('div', 'panel feature');
  const roas = c.kpis.find((k) => k.key === 'roas' && k.kind === 'pct');
  const pts = c.curve || weekly(c);
  p.append(el('div', 'kicker', pts.length ? (c.curve_title || `${c.channel} 주간 ROAS 흐름`) : `${c.channel} 운영 기록`));
  let big = '';
  if (roas) big = `ROAS ${roasText(roas.before)} → ${roasText(roas.after)}`;
  else if (c.hero) big = `ROAS ${c.hero.before ? c.hero.before + ' → ' : ''}${c.hero.text}`;
  if (c.curve_big) big = c.curve_big;
  p.append(el('div', 'big', big));
  if (pts.length >= 2) {
    p.append(el('div', 'sub', c.curve_note || '주 단위 평균 · 광고비가 아주 적은 주는 제외'));
    p.append(curve(pts));
  } else {
    p.append(el('div', 'sub', '원본 리포트가 없어 기간별 곡선은 그리지 않았습니다.'));
    const ol = el('ol', 'steps');
    c.kpis.forEach((k) => { const li = el('li', '', `${k.label} · ${k.before ? k.before + ' → ' : ''}${k.after}`); li.style.color = '#fff'; ol.append(li); });
    p.append(ol);
  }
  if (src) p.append(el('div', 'src', src));
  return p;
}

function curve(pts) {
  const W = 340, H = 300, m = { l: 24, r: 36, t: 46, b: 54 };
  const s = svg('svg', { class: 'curve', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '주간 ROAS 추이 곡선' });
  const ys = pts.map((p) => p.roas);
  const mn = Math.min(...ys), mx = Math.max(...ys);
  const lo = Math.max(0, mn - (mx - mn) * 0.35) - (mx - mn) * 0.08, hi = mx + (mx - mn) * 0.15;
  const dense = pts.length > 7, fmt = (v) => (dense ? Math.round(v * 100) + '%' : roasText(v));
  const x = (i) => m.l + (i / (pts.length - 1)) * (W - m.l - m.r);
  const y = (v) => H - m.b - ((v - lo) / (hi - lo)) * (H - m.t - m.b);
  const P = pts.map((p, i) => [x(i), y(p.roas)]);
  const ai = pts.findIndex((p) => p.period === 'after');
  if (ai > 0) {
    const ax = (P[ai - 1][0] + P[ai][0]) / 2;
    s.append(svg('rect', { x: ax, y: m.t - 18, width: W - m.r + 14 - ax, height: H - m.b - m.t + 18, fill: 'rgba(255,255,255,0.12)' }));
    s.append(svg('line', { x1: ax, x2: ax, y1: m.t - 18, y2: H - m.b, stroke: 'rgba(255,255,255,0.7)', 'stroke-dasharray': '3 3' }));
    s.append(svg('text', { x: W - m.r + 8, y: H - m.b - 7, 'text-anchor': 'end', fill: '#fff', 'font-size': 11, 'font-weight': 600 }, '비교 후'));
  }
  s.append(svg('line', { x1: m.l - 14, x2: W - m.r + 14, y1: H - m.b, y2: H - m.b, stroke: 'rgba(255,255,255,0.8)' }));
  let d = `M${P[0][0]},${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  s.append(svg('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 2.2 }));
  const top = ys.indexOf(Math.max(...ys));
  P.forEach(([px, py], i) => {
    const key = i === top;
    s.append(svg('circle', { cx: px, cy: py, r: key ? 5 : 3.5, fill: '#fff' }));
    if (key) s.append(svg('text', { x: px, y: py - 12, 'text-anchor': 'middle', fill: '#fff', 'font-size': 15, 'font-weight': 700 }, roasText(pts[i].roas)));
    s.append(svg('text', { x: px, y: H - m.b + 18, 'text-anchor': 'middle', fill: '#fff', 'font-size': dense ? 9.5 : 11, 'font-weight': 700, opacity: key ? 1 : 0.95 }, fmt(pts[i].roas)));
    s.append(svg('text', { x: px, y: H - m.b + 34, 'text-anchor': 'middle', fill: 'rgba(255,255,255,0.8)', 'font-size': dense ? 9 : 10 }, pts[i].label || pts[i].date.slice(5).replace('-', '/') + ' 주'));
  });
  return s;
}

/* ---------- 경력 (Biography 형식) ---------- */
function bioItem(period, title, detail) {
  const li = el('li', 'entry');
  li.append(el('span', 'when', period));
  const body = el('span', 'what');
  body.append(el('b', '', title));
  if (detail) body.append(el('small', '', detail));
  li.append(body);
  return li;
}

function renderBio(site) {
  const ex = document.getElementById('b-exp');
  site.experience.forEach((e) => ex.append(bioItem(e.period, `${e.company} · ${e.team}`, `${e.role} — ${e.duties}`)));
  const ed = document.getElementById('b-edu');
  site.education_list.forEach((e) => ed.append(bioItem(e.period, e.name, e.detail)));
  site.activities.forEach((e) => ed.append(bioItem(e.period, e.name, e.detail)));
  const ce = document.getElementById('b-cert');
  site.cert_list.forEach((e) => ce.append(bioItem(e.period, e.name, e.detail)));
  const sk = document.getElementById('b-skills');
  site.skills.forEach((t) => sk.append(el('span', 'skill', t)));

  document.getElementById('t-title').textContent = site.brand_period_note;
  if (site.career.every((r) => r[1])) document.querySelector('.t-note').remove();
  const box = document.getElementById('timeline');
  const toM = (v) => { const [y, m] = v.split('-').map(Number); return y * 12 + m - 1; };
  const start = toM(site.period.from), end = toM(site.period.to) + 1, span = end - start;
  const pos = (m) => ((m - start) / span) * 100;
  const axis = el('div', 't-axis'), ticks = el('div', 'ticks');
  for (let m = start; m < end; m += 6) {
    const t = el('span', '', `${Math.floor(m / 12)}.${String((m % 12) + 1).padStart(2, '0')}`);
    t.style.left = pos(m) + '%';
    ticks.append(t);
  }
  axis.append(el('div'), ticks);
  box.append(axis);
  site.career.forEach(([name, s0, e]) => {
    const row = el('div', 't-row'), track = el('div', 't-track'), bar = el('div', 't-bar' + (s0 ? '' : ' unknown'));
    const a = s0 ? toM(s0) : start, z = e ? toM(e) + 1 : end;
    bar.style.left = pos(a) + '%';
    bar.style.width = pos(z) - pos(a) + '%';
    bar.title = s0 ? `${name} · ${ym(s0)} – ${ym(e)}` : name;
    track.append(bar);
    row.append(el('div', 't-name', name), track);
    box.append(row);
  });
}

main().catch((e) => {
  document.getElementById('case-list').append(el('p', 'wrap', '데이터를 불러오지 못했습니다: ' + e.message));
});
