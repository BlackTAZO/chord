/* 우쿨렐레 타브 악보: 마디를 누르고 코드를 도장 찍듯 넣는다. A4 SVG 미리보기 → PDF */
(function (root) {
  'use strict';
  const T = root.Theory || (typeof require === 'function' ? require('./theory.js') : null);

  const TUNINGS = {
    high: { label: 'High-G (GCEA)', key: 'ukulele', strings: ['G', 'C', 'E', 'A'], midi: [67, 60, 64, 69] },
    low: { label: 'Low-G (GCEA)', key: 'uke-low', strings: ['G', 'C', 'E', 'A'], midi: [55, 60, 64, 69] },
    bari: { label: '바리톤 (DGBE)', key: 'uke-bari', strings: ['D', 'G', 'B', 'E'], midi: [50, 55, 59, 64] },
  };
  Object.values(TUNINGS).forEach((t) => { T.TUNINGS[t.key] = t.midi; });

  /* ---------- 데이터 ---------- */
  const measure = (text, extra) => Object.assign({ text: text || '', section: '', volta: '', repeatStart: false, repeatEnd: false }, extra);
  const blank = () => ({ title: '새 악보', tuning: 'high', startNo: 1, diagrams: true, rhythm: true, measures: Array.from({ length: 8 }, () => measure()) });
  /* 샘플: ROLLING JOURNEY 29~45마디 (오선 악보 → 우쿨렐레 타브) */
  function sample() {
    const four = ['F', 'Bb C', 'F', 'Bb C'];
    const m = [
      ...four.map((t) => measure(t)),
      ...four.map((t, i) => measure(t, i ? {} : { section: 'D', volta: '1.' })),
      measure('Dm F'), measure('Bb G7'), measure('F C Dm F'), measure('Bb C7 F .', { repeatEnd: true }),
      ...four.map((t, i) => measure(t, i ? {} : { volta: '2.' })),
      measure('F - F .'),
    ];
    return { title: 'ROLLING JOURNEY', tuning: 'high', startNo: 29, diagrams: true, rhythm: true, measures: m };
  }

  /* 저장 파일/저장소에서 읽은 값 정리 */
  function clean(d) {
    if (!d || !Array.isArray(d.measures)) return null;
    return {
      title: String(d.title || '').slice(0, 80),
      tuning: Object.prototype.hasOwnProperty.call(TUNINGS, d.tuning) ? d.tuning : 'high',
      startNo: Math.max(1, Math.min(9999, parseInt(d.startNo, 10) || 1)),
      diagrams: d.diagrams !== false,
      rhythm: d.rhythm !== false,
      measures: d.measures.slice(0, 400).map((m) => measure(String((m && m.text) || '').slice(0, 120), {
        section: String((m && m.section) || '').slice(0, 8), volta: String((m && m.volta) || '').slice(0, 8),
        repeatStart: !!(m && m.repeatStart), repeatEnd: !!(m && m.repeatEnd),
      })),
    };
  }

  /* ---------- 마디 해석 ----------
     한 칸 = 토큰 하나. 코드 이름(Am, Bb@3211) / "/" 같은 코드 한 번 더 / "-" 쉼표 / "." 앞 칸 늘이기 */
  const cache = new Map();
  function defaultFrets(chord, tuning) {
    const k = tuning + ':' + chord.name;
    if (!cache.has(k)) {
      const v = T.findVoicings(chord, TUNINGS[tuning].key)[0];
      cache.set(k, v ? v.frets : null);
    }
    return cache.get(k);
  }
  const fretsToStr = (f) => f.map((n) => (n < 0 ? 'x' : n)).join(f.some((n) => n > 9) ? '-' : '');
  function strToFrets(s) {
    const a = s.includes('-') ? s.split('-') : s.split('');
    if (a.length !== 4 || !a.every((x) => /^(x|\d{1,2})$/i.test(x))) return null;
    return a.map((x) => (/x/i.test(x) ? -1 : +x));
  }

  function parseMeasure(text, tuning) {
    const slots = String(text).trim().split(/[\s,|]+/).filter(Boolean);
    const items = [], bad = [];
    let last = null;
    slots.forEach((tok) => {
      if (tok === '.') { if (items.length) items[items.length - 1].len++; return; }
      if (tok === '-') { items.push({ type: 'rest', len: 1 }); return; }
      if (tok === '/') { items.push(last ? { type: 'again', name: last.name, frets: last.frets, len: 1 } : { type: 'again', name: '', frets: null, len: 1 }); return; }
      const [name, form] = tok.split('@');
      const chord = T.parseChord(name);
      if (!chord) { bad.push(tok); return; }
      last = { type: 'chord', name: chord.name, frets: (form && strToFrets(form)) || defaultFrets(chord, tuning), len: 1 };
      items.push(last);
    });
    return { items, bad, total: items.reduce((s, i) => s + i.len, 0) };
  }

  /* ---------- 그리기 ---------- */
  const PW = 794, PH = 1123, MX = 36, CLEF = 30, PER_LINE = 4, SP = 13;
  const INK = '#111827';
  const FONT = "-apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', Helvetica, Arial, sans-serif";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const line = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="${w || 1}"/>`;
  const text = (x, y, s, size, extra) => `<text x="${x}" y="${y}" font-size="${size}" fill="${INK}" ${extra || ''}>${esc(s)}</text>`;

  /* 가로형 코드 다이어그램 (위가 A줄 — 타브와 같은 방향). cx: 가운데, y: 첫 줄 */
  function diagram(cx, y, frets, name, width) {
    const k = Math.min(1, width / 62);
    const used = frets.filter((f) => f > 0);
    const max = used.length ? Math.max(...used) : 0, min = used.length ? Math.min(...used) : 1;
    const start = max > 3 ? min : 1;
    const cols = Math.max(3, max - start + 1);
    const w = 48, fw = w / cols, sp = 9, left = -w / 2 + 3;
    let s = `<g transform="translate(${cx} ${y}) scale(${k})">`;
    for (let r = 0; r < 4; r++) s += line(left, r * sp, left + w, r * sp, 0.8);
    for (let c = 0; c <= cols; c++) s += line(left + c * fw, 0, left + c * fw, 3 * sp, c === 0 && start === 1 ? 2.6 : 0.8);
    if (start > 1) s += text(left + fw / 2, -6, start, 9, 'text-anchor="middle"');
    frets.forEach((f, i) => {
      const cy = (3 - i) * sp;
      if (f === 0) s += `<circle cx="${left - 6}" cy="${cy}" r="2.6" fill="none" stroke="${INK}" stroke-width="0.9"/>`;
      else if (f < 0) s += text(left - 6, cy + 3, '×', 10, 'text-anchor="middle"');
      else s += `<circle cx="${left + (f - start + 0.5) * fw}" cy="${cy}" r="3.8" fill="${INK}"/>`;
    });
    s += text(left + w / 2, 3 * sp + 16, name, 13, 'text-anchor="middle" font-weight="700"');
    return s + '</g>';
  }

  const restMark = (x, y) => `<path d="M${x - 3} ${y} L${x + 4} ${y + 8} L${x - 1} ${y + 14} L${x + 4} ${y + 20} C${x - 4} ${y + 17} ${x - 5} ${y + 22} ${x} ${y + 26}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;

  /* 리듬 표기 (슬래시 음표). beats: 4/4 기준 길이 */
  function rhythmMark(x, y, beats) {
    const open = beats >= 2;
    let s = `<path d="M${x - 5} ${y + 22} l7 -8 l3 0 l-7 8 z" fill="${open ? '#fff' : INK}" stroke="${INK}" stroke-width="1.2"/>`;
    if (beats < 4) s += line(x + 5, y + 14, x + 5, y - 2, 1.3);
    if (beats === 3 || beats === 1.5) s += `<circle cx="${x + 10}" cy="${y + 18}" r="1.8" fill="${INK}"/>`;
    if (beats <= 0.75) s += `<path d="M${x + 5} ${y - 2} q8 5 4 12" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
    return s;
  }

  function lines(score) {
    const out = [];
    score.measures.forEach((m, i) => {
      const cur = out[out.length - 1];
      // 새 구간·괄호 번호는 줄이 중간이어도 그대로 이어서 표시한다 (4마디씩 고정)
      if (!cur || cur.length >= PER_LINE) out.push([{ m, i }]); else cur.push({ m, i });
    });
    return out;
  }

  /* → 페이지별 SVG 문자열 배열. sel: 선택한 마디 번호(미리보기 전용) */
  function render(score, sel) {
    const tun = TUNINGS[score.tuning];
    const head = 28, diag = score.diagrams ? 66 : 24, staff = SP * 3, below = score.rhythm ? 38 : 16;
    const lineH = head + diag + staff + below + 14;
    const firstTop = 96, otherTop = 46, bottom = PH - 40;
    const pages = [];
    let body = '', y = firstTop;
    lines(score).forEach((ln) => {
      if (y + lineH > bottom && body) { pages.push(body); body = ''; y = otherTop; }
      const top = y + head + diag; // 타브 첫 줄
      const x0 = MX + CLEF, mw = (PW - MX * 2 - CLEF) / ln.length;
      for (let r = 0; r < 4; r++) body += line(MX, top + r * SP, PW - MX, top + r * SP, 0.8);
      body += line(MX, top, MX, top + staff, 1);
      ['T', 'A', 'B'].forEach((c, k) => { body += text(MX + 17, top + 9 + k * 14, c, 13, 'text-anchor="middle" font-weight="700"'); });
      tun.strings.slice().reverse().forEach((n, r) => { body += text(MX - 6, top + r * SP + 3, n, 8, 'text-anchor="end"'); });
      body += text(MX, top - 7, score.startNo + ln[0].i, 10, 'font-style="italic"');

      ln.forEach(({ m, i }, col) => {
        const x = x0 + col * mw, end = x + mw;
        if (i === sel) body += `<rect x="${x}" y="${y}" width="${mw}" height="${lineH - 8}" rx="6" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6"/>`;
        // 구간 표시와 괄호 번호
        let hx = x + 4;
        if (m.section) {
          const bw = Math.max(18, m.section.length * 10 + 8);
          body += `<rect x="${hx}" y="${y + 4}" width="${bw}" height="18" fill="none" stroke="${INK}" stroke-width="1.2"/>` +
            text(hx + bw / 2, y + 18, m.section, 13, 'text-anchor="middle" font-weight="700"');
          hx += bw + 8;
        }
        if (m.volta) body += `<path d="M${hx} ${y + 22} V${y + 4} H${end - 6}" fill="none" stroke="${INK}" stroke-width="1.1"/>` + text(hx + 5, y + 18, m.volta, 12, 'font-weight="700"');
        // 마디선과 도돌이표
        const dots = (dx) => `<circle cx="${dx}" cy="${top + SP}" r="2.4" fill="${INK}"/><circle cx="${dx}" cy="${top + SP * 2}" r="2.4" fill="${INK}"/>`;
        if (m.repeatStart) body += line(x + 1.5, top, x + 1.5, top + staff, 3.5) + line(x + 6, top, x + 6, top + staff, 1) + dots(x + 11);
        const final = i === score.measures.length - 1;
        if (m.repeatEnd) body += dots(end - 11) + line(end - 6, top, end - 6, top + staff, 1) + line(end - 1.5, top, end - 1.5, top + staff, 3.5);
        else if (final) body += line(end - 6, top, end - 6, top + staff, 1) + line(end - 1.5, top, end - 1.5, top + staff, 3.5);
        else body += line(end, top, end, top + staff, 1);

        // 내용
        const { items, total } = parseMeasure(m.text, score.tuning);
        const inner = x + (m.repeatStart ? 16 : 4), iw = end - inner - (m.repeatEnd || final ? 14 : 4);
        // 한 마디에 코드 하나면 두 칸 폭을 써서 앞쪽에 놓는다
        const unit = iw / Math.max(total, 2);
        let at = 0;
        items.forEach((it) => {
          const cx = inner + unit * at + Math.min(unit, 60) / 2;
          const beats = (it.len / total) * 4;
          at += it.len;
          if (it.type === 'rest') { body += restMark(cx, top + 8); return; }
          if (it.type === 'chord') {
            if (score.diagrams && it.frets) body += diagram(cx, y + head + 12, it.frets, it.name, unit - 2);
            else body += text(cx, top - 10, it.name, 14, 'text-anchor="middle" font-weight="700"');
          }
          if (it.frets) it.frets.forEach((f, s) => {
            const ty = top + (3 - s) * SP, label = f < 0 ? 'x' : String(f);
            body += `<rect x="${cx - label.length * 3.5 - 1}" y="${ty - 6}" width="${label.length * 7 + 2}" height="12" fill="${i === sel ? '#e3edfd' : '#fff'}"/>` +
              text(cx, ty + 4, label, 11.5, 'text-anchor="middle" font-weight="600"');
          });
          if (score.rhythm) body += rhythmMark(cx, top + staff + 11, beats);
        });
        body += `<rect data-m="${i}" x="${x}" y="${y}" width="${mw}" height="${lineH - 8}" fill="transparent"/>`;
      });
      y += lineH;
    });
    pages.push(body);

    return pages.map((p, n) => {
      let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="${PW}" height="${PH}" font-family="${FONT}"><rect width="${PW}" height="${PH}" fill="#fff"/>`;
      if (n === 0) {
        s += text(PW / 2, 52, score.title, 26, 'text-anchor="middle" font-weight="700"') +
          text(PW - MX, 76, 'Ukulele · ' + (score.tuning === 'bari' ? 'Baritone (DGBE)' : tun.label), 11, 'text-anchor="end"');
      }
      if (pages.length > 1) s += text(PW / 2, PH - 18, `${n + 1} / ${pages.length}`, 10, 'text-anchor="middle"');
      return s + p + '</svg>';
    });
  }

  const api = { TUNINGS, sample, blank, clean, parseMeasure, render, fretsToStr };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.Score = api;

  /* ---------- 편집 화면 ---------- */
  const $ = (id) => document.getElementById(id);
  if (!$('scoreMain')) return;
  const KEY = 'chordviewer.score.v1';
  const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const QUALS = ['', 'm', '7', 'm7', 'maj7', '6', 'sus4', 'sus2', 'add9', 'dim', 'aug', 'm7b5'];

  let score = null;
  try { score = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* 무시 */ }
  if (!score) score = sample();
  let sel = 0, rootName = 'C', quality = '';
  const history = [];

  const toast = (msg) => root.AppAPI && root.AppAPI.toast(msg);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(score)); } catch (e) { /* 저장 불가 환경 */ } };
  const remember = () => { history.push(JSON.stringify(score)); if (history.length > 50) history.shift(); };
  const change = (fn) => { remember(); fn(); save(); refresh(); };
  const current = () => score.measures[sel];

  function drawPages() {
    $('scorePages').innerHTML = render(score, sel).map((s) => `<div class="score-page">${s}</div>`).join('');
  }
  function drawForms() {
    const chord = T.parseChord(rootName + quality);
    $('scChordName').textContent = chord ? chord.name : '';
    const list = chord ? T.findVoicings(chord, TUNINGS[score.tuning].key, 8) : [];
    $('scForms').innerHTML = list.length ? list.map((v, i) =>
      `<button type="button" class="sc-form" data-form="${i ? fretsToStr(v.frets) : ''}" aria-label="${esc(chord.name)} 운지 ${i + 1} 넣기"><svg viewBox="-36 -18 72 66" font-family="sans-serif">${diagram(0, 0, v.frets, chord.name, 62)}</svg></button>`).join('')
      : '<span class="muted">운지법이 없습니다</span>';
  }
  function drawEditor() {
    const m = current();
    $('scMeasureNo').textContent = `${score.startNo + sel}마디`;
    if (document.activeElement !== $('scText')) $('scText').value = m.text;
    const { bad } = parseMeasure(m.text, score.tuning);
    $('scTextMsg').textContent = bad.length ? `알 수 없는 코드: ${bad.join(', ')}` : '';
    $('scSection').value = m.section; $('scVolta').value = m.volta;
    $('scRepeatStart').checked = m.repeatStart; $('scRepeatEnd').checked = m.repeatEnd;
    $('scUndo').disabled = !history.length;
  }
  function drawSettings() {
    if (document.activeElement !== $('scTitle')) $('scTitle').value = score.title;
    $('scTuning').value = score.tuning; $('scStartNo').value = score.startNo;
    $('scDiagrams').checked = score.diagrams; $('scRhythm').checked = score.rhythm;
  }
  function refresh() {
    sel = Math.max(0, Math.min(sel, score.measures.length - 1));
    drawSettings(); drawPages(); drawEditor(); drawForms();
  }
  function select(i) { sel = i; drawPages(); drawEditor(); }
  const append = (tok) => change(() => { const m = current(); m.text = (m.text + ' ' + tok).trim(); });
  function replaceScore(next) { change(() => { score = next; sel = 0; }); }

  /* ---------- PDF ---------- */
  function rasterize(svg, scale) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas');
        cv.width = Math.round(PW * scale); cv.height = Math.round(PH * scale);
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((blob) => {
          if (!blob) { reject(new Error('이미지 변환 실패')); return; }
          blob.arrayBuffer().then((ab) => resolve({ jpeg: new Uint8Array(ab), width: cv.width, height: cv.height }), reject);
        }, 'image/jpeg', 0.92);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('악보를 이미지로 바꾸지 못했습니다')); };
      img.src = url;
    });
  }
  const fileName = (ext) => (score.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'ukulele-tab') + ext;
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function exportPdf() {
    const btn = $('scPdf');
    btn.disabled = true; btn.textContent = 'PDF 만드는 중…';
    try {
      const pages = [];
      for (const svg of render(score, -1)) pages.push(await rasterize(svg, 2.5));
      download(new Blob([root.MiniPDF.build(pages)], { type: 'application/pdf' }), fileName('.pdf'));
      toast(`PDF ${pages.length}쪽을 내보냈습니다`);
    } catch (e) { console.error(e); toast('PDF를 만들지 못했습니다'); }
    btn.disabled = false; btn.textContent = '📄 PDF 내보내기';
  }

  /* ---------- 이벤트 ---------- */
  $('scTuning').innerHTML = Object.entries(TUNINGS).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('');
  $('scRoots').innerHTML = ROOTS.map((r) => `<button type="button" data-root="${r}">${r}</button>`).join('');
  $('scQuals').innerHTML = QUALS.map((q) => `<button type="button" data-qual="${q}">${q || 'M'}</button>`).join('');
  const markPicker = () => {
    document.querySelectorAll('#scRoots button').forEach((b) => b.classList.toggle('active', b.dataset.root === rootName));
    document.querySelectorAll('#scQuals button').forEach((b) => b.classList.toggle('active', b.dataset.qual === quality));
  };
  $('scRoots').addEventListener('click', (e) => { const b = e.target.closest('[data-root]'); if (b) { rootName = b.dataset.root; markPicker(); drawForms(); } });
  $('scQuals').addEventListener('click', (e) => { const b = e.target.closest('[data-qual]'); if (b) { quality = b.dataset.qual; markPicker(); drawForms(); } });
  $('scForms').addEventListener('click', (e) => {
    const b = e.target.closest('[data-form]'); if (!b) return;
    append(rootName + quality + (b.dataset.form ? '@' + b.dataset.form : ''));
  });
  $('scorePages').addEventListener('click', (e) => { const r = e.target.closest('[data-m]'); if (r) select(+r.dataset.m); });

  $('scPrev').addEventListener('click', () => select(Math.max(0, sel - 1)));
  $('scNext').addEventListener('click', () => {
    if (sel === score.measures.length - 1) change(() => { score.measures.push(measure()); sel++; });
    else select(sel + 1);
  });
  $('scRest').addEventListener('click', () => append('-'));
  $('scAgain').addEventListener('click', () => append('/'));
  $('scHold').addEventListener('click', () => append('.'));
  $('scBack').addEventListener('click', () => change(() => { const m = current(); m.text = m.text.trim().split(/\s+/).slice(0, -1).join(' '); }));
  $('scUndo').addEventListener('click', () => { if (!history.length) return; score = JSON.parse(history.pop()); save(); refresh(); });

  /* 글자 입력: 한 번의 편집(포커스)당 되돌리기 한 단계 */
  const typing = (id, apply) => {
    let fresh = true;
    $(id).addEventListener('focus', () => { fresh = true; });
    $(id).addEventListener('input', (e) => { if (fresh) { remember(); fresh = false; } apply(e.target.value); save(); drawPages(); drawEditor(); });
  };
  typing('scText', (v) => { current().text = v; });
  typing('scTitle', (v) => { score.title = v; });

  $('scSection').addEventListener('change', (e) => change(() => { current().section = e.target.value.trim(); }));
  $('scVolta').addEventListener('change', (e) => change(() => { current().volta = e.target.value; }));
  $('scRepeatStart').addEventListener('change', (e) => change(() => { current().repeatStart = e.target.checked; }));
  $('scRepeatEnd').addEventListener('change', (e) => change(() => { current().repeatEnd = e.target.checked; }));
  $('scAddMeasure').addEventListener('click', () => change(() => { score.measures.splice(sel + 1, 0, measure()); sel++; }));
  $('scDelMeasure').addEventListener('click', () => {
    if (score.measures.length === 1) { toast('마디가 하나는 있어야 합니다'); return; }
    change(() => { score.measures.splice(sel, 1); });
  });

  $('scTuning').addEventListener('change', (e) => change(() => {
    const wasBari = score.tuning === 'bari';
    score.tuning = e.target.value;
    // 줄 구성이 다른 튜닝으로 바꾸면 직접 고른 운지는 기본 운지로 되돌린다
    if (wasBari !== (score.tuning === 'bari')) score.measures.forEach((m) => { m.text = m.text.replace(/@[^\s,|]+/g, ''); });
  }));
  $('scStartNo').addEventListener('change', (e) => change(() => { score.startNo = Math.max(1, parseInt(e.target.value, 10) || 1); }));
  $('scDiagrams').addEventListener('change', (e) => change(() => { score.diagrams = e.target.checked; }));
  $('scRhythm').addEventListener('change', (e) => change(() => { score.rhythm = e.target.checked; }));

  $('scNew').addEventListener('click', () => { if (confirm('지금 악보를 지우고 새 악보를 만들까요?')) replaceScore(blank()); });
  $('scSample').addEventListener('click', () => { if (confirm('지금 악보를 지우고 샘플(ROLLING JOURNEY)을 불러올까요?')) replaceScore(sample()); });
  $('scSave').addEventListener('click', () => download(new Blob([JSON.stringify(score, null, 2)], { type: 'application/json' }), fileName('.json')));
  $('scOpen').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const next = clean(JSON.parse(await f.text()));
      if (!next) throw new Error('형식 오류');
      replaceScore(next);
    } catch (err) { toast('올바른 악보 파일이 아닙니다'); }
  });
  $('scZoom').addEventListener('click', () => {
    const big = $('scorePages').classList.toggle('big');
    $('scZoom').textContent = big ? '🔍 화면 맞춤' : '🔍 크게 보기';
  });
  $('scPdf').addEventListener('click', exportPdf);
  $('scUnlock').addEventListener('click', () => $('lockBtn').click()); // 잠금 확인은 lock.js 가 담당

  markPicker();
  refresh();
})(this);
