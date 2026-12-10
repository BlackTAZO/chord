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

  /* ---------- 표시 기호 ---------- */
  /* 칸에 붙는 표시: 토큰 뒤에 !코드 (예: C!d!ac). [코드, 버튼 이름] */
  const MARK_GROUPS = [
    ['스트로크', [['d', '↓ 다운'], ['u', '↑ 업'], ['x', '✕ 뮤트'], ['pm', 'P.M.'], ['ar', '아르페지오']]],
    ['주법', [['h', 'H 해머링'], ['po', 'P 풀링'], ['sl', 'S 슬라이드'], ['tie', '타이'], ['b', '벤딩'], ['vib', '비브라토'], ['harm', '하모닉스'], ['trem', '트레몰로']]],
    ['강조', [['ac', '> 악센트'], ['st', '· 스타카토'], ['fer', '페르마타']]],
    ['손가락', [['T', 'T 엄지'], ['I', 'I 검지'], ['M', 'M 중지'], ['A', 'A 약지']]],
  ];
  const MARKS = MARK_GROUPS.flatMap((g) => g[1].map((m) => m[0]));
  const EXCLUSIVE = [['d', 'u'], ['h', 'po', 'sl', 'tie']]; // 함께 쓸 수 없는 표시
  const TECH = ['pm', 'h', 'po', 'sl', 'tie', 'b', 'vib', 'harm', 'trem', 'ac', 'st', 'fer']; // 타브 위에 그리는 표시
  const UNDER = ['d', 'u', 'x', 'T', 'I', 'M', 'A']; // 타브 아래에 그리는 표시
  const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];
  const NAVS = ['Segno', 'To Coda', 'Coda', 'D.C.', 'D.S.', 'D.C. al Fine', 'D.S. al Coda', 'Fine'];
  /* 4/4 한 마디를 8분음표 8칸으로: d 다운, u 업, x 뮤트, . 앞 칸 늘이기 */
  const PATTERNS = [['4비트 다운 ↓ ↓ ↓ ↓', 'd.d.d.d.'], ['8비트 ↓↑↓↑↓↑↓↑', 'dudududu'], ['아일랜드 ↓ ↓↑ ↑↓↑', 'd.du.udu'], ['촙 ↓ ✕ ↓ ✕', 'd.x.d.x.']];

  /* ---------- 데이터 ---------- */
  const measure = (text, extra) => Object.assign({ text: text || '', section: '', volta: '', repeatStart: false, repeatEnd: false, pageBreak: false, dyn: '', hairpin: '', nav: '', memo: '' }, extra);
  const blank = () => ({ v: 2, title: '새 악보', tuning: 'high', bpm: 90, startNo: 1, diagrams: true, rhythm: true, measures: Array.from({ length: 8 }, () => measure()) });
  /* 샘플: ROLLING JOURNEY (오선 악보 원본의 29~45마디를 우쿨렐레 타브로 옮기고 1마디부터 번호를 매김) */
  function sample() {
    const four = ['F', 'Bb C', 'F', 'Bb C'];
    const m = [
      ...four.map((t) => measure(t)),
      ...four.map((t, i) => measure(t, i ? {} : { section: 'D', volta: '1.' })),
      measure('Dm F'), measure('Bb G7'), measure('F C Dm F'), measure('Bb C7 F .', { repeatEnd: true }),
      ...four.map((t, i) => measure(t, i ? {} : { volta: '2.' })),
      measure('F - F .'),
    ];
    return { v: 2, title: 'ROLLING JOURNEY', tuning: 'high', bpm: 90, startNo: 1, diagrams: true, rhythm: true, measures: m };
  }

  const clampBpm = (v) => Math.max(40, Math.min(240, parseInt(v, 10) || 90));

  /* 저장 파일/저장소에서 읽은 값 정리 */
  function clean(d) {
    if (!d || !Array.isArray(d.measures)) return null;
    // 예전 샘플(29마디 시작)이 저장돼 있으면 1마디부터로 바꾼다
    const oldSample = !d.v && d.title === 'ROLLING JOURNEY' && +d.startNo === 29;
    return {
      v: 2,
      title: String(d.title || '').slice(0, 80),
      tuning: Object.prototype.hasOwnProperty.call(TUNINGS, d.tuning) ? d.tuning : 'high',
      startNo: oldSample ? 1 : Math.max(1, Math.min(9999, parseInt(d.startNo, 10) || 1)),
      bpm: clampBpm(d.bpm),
      diagrams: d.diagrams !== false,
      rhythm: d.rhythm !== false,
      measures: d.measures.slice(0, 400).map((m) => measure(String((m && m.text) || '').slice(0, 400), {
        section: String((m && m.section) || '').slice(0, 8), volta: String((m && m.volta) || '').slice(0, 8),
        repeatStart: !!(m && m.repeatStart), repeatEnd: !!(m && m.repeatEnd), pageBreak: !!(m && m.pageBreak),
        dyn: DYNAMICS.includes(m && m.dyn) ? m.dyn : '', hairpin: ['<', '>'].includes(m && m.hairpin) ? m.hairpin : '',
        nav: NAVS.includes(m && m.nav) ? m.nav : '', memo: String((m && m.memo) || '').slice(0, 40),
      })),
    };
  }

  /* ---------- 마디 해석 ----------
     한 칸 = 토큰 하나. 코드 이름(Am, Bb@3211) / "@x0x3" 숫자만(코드 이름 없음, x는 빈 줄) / "_@0003" 이름 없는 다이어그램 / "/" 같은 코드 한 번 더 / "-" 쉼표 / "." 앞 칸 늘이기 */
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

  const tokens = (text) => String(text).trim().split(/[\s,|]+/).filter(Boolean);
  function parseMeasure(text, tuning) {
    const slots = tokens(text);
    const items = [], bad = [];
    let last = null;
    slots.forEach((raw, at) => {
      const [tok, ...extra] = raw.split('!');
      const marks = extra.filter((x) => MARKS.includes(x));
      if (tok === '.') { if (items.length) items[items.length - 1].len++; return; }
      if (tok === '-') { items.push({ type: 'rest', len: 1, at, marks }); return; }
      if (tok === '/') { items.push({ type: 'again', name: last ? last.name : '', frets: last ? last.frets : null, len: 1, at, marks }); return; }
      const [name, form] = tok.split('@');
      if (!name && form && strToFrets(form)) {
        last = { type: 'num', name: '', frets: strToFrets(form), len: 1, at, marks };
        items.push(last);
        return;
      }
      if (name === '_' && form && strToFrets(form)) {
        last = { type: 'chord', name: '', frets: strToFrets(form), len: 1, at, marks };
        items.push(last);
        return;
      }
      const chord = T.parseChord(name);
      if (!chord) { bad.push(raw); return; }
      last = { type: 'chord', name: chord.name, frets: (form && strToFrets(form)) || defaultFrets(chord, tuning), len: 1, at, marks };
      items.push(last);
    });
    return { items, bad, total: items.reduce((s, i) => s + i.len, 0) };
  }

  /* 마디의 at번째 칸 숫자를 바꾼 글자열. 코드 칸은 이름을 유지한다 */
  function setFrets(text, at, frets) {
    const list = tokens(text);
    if (list[at] === undefined) return text;
    const [tok, ...marks] = list[at].split('!');
    const name = tok === '/' || tok === '-' || tok === '.' ? '' : tok.split('@')[0];
    list[at] = [name + '@' + fretsToStr(frets), ...marks].join('!');
    return list.join(' ');
  }

  /* 마디의 at번째 칸 표시를 켜고 끈다 */
  function toggleMark(text, at, mark) {
    const list = tokens(text);
    if (list[at] === undefined) return text;
    const [tok, ...marks] = list[at].split('!');
    let next = marks.filter((x) => x !== mark);
    if (next.length === marks.length) {
      const rivals = EXCLUSIVE.find((g) => g.includes(mark)) || [];
      next = next.filter((x) => !rivals.includes(x)).concat(mark);
    }
    list[at] = [tok, ...next].join('!');
    return list.join(' ');
  }

  /* 마디의 코드는 유지하고 8칸 스트로크 패턴을 채운다 */
  function applyPattern(text, pattern, tuning) {
    const { items, total } = parseMeasure(text, tuning);
    const list = tokens(text);
    const chords = [];
    let t = 0;
    items.forEach((it) => {
      if (it.type === 'chord' || it.type === 'num') chords.push({ from: (t / total) * 8, tok: list[it.at].split('!')[0] });
      t += it.len;
    });
    if (!chords.length || chords.length > 4) return null;
    const starts = chords.map((c) => Math.round(c.from));
    return pattern.split('').map((p, i) => {
      const n = starts.indexOf(i);
      if (n >= 0) return chords[n].tok + '!' + (p === 'u' ? 'u' : p === 'x' ? 'd!x' : 'd');
      if (p === '.') return '.';
      return '/!' + (p === 'x' ? 'd!x' : p);
    }).join(' ');
  }

  /* ---------- 재생 순서와 소리 ---------- */
  /* 도돌이표와 1.·2. 괄호를 따라간 마디 번호 목록 (D.C./D.S./Coda 는 따라가지 않는다) */
  function playOrder(measures, from) {
    const order = [], repeated = new Set();
    let i = from || 0, back = 0, pass = (measures[i] && parseInt(measures[i].volta, 10)) || 1;
    while (i < measures.length && order.length < 2000) {
      const m = measures[i];
      if (m.repeatStart && back !== i) { back = i; pass = 1; }
      const volta = parseInt(m.volta, 10);
      if (volta && volta !== pass) {
        const j = measures.findIndex((x, k) => k > i && parseInt(x.volta, 10) === pass);
        if (j > i) { i = j; continue; }
      }
      order.push(i);
      if (m.repeatEnd && !repeated.has(i)) { repeated.add(i); pass++; i = back; continue; }
      i++;
    }
    return order;
  }

  const LOUD = { pp: 0.35, p: 0.5, mp: 0.7, mf: 0.9, f: 1.15, ff: 1.35 };
  /* 연주할 일정: [{ t, m, s, midis, opts }] (t: 초). s 가 -1 이면 빈 마디 */
  function timeline(score, from) {
    const bar = 240 / clampBpm(score.bpm); // 4/4 한 마디 길이
    const open = TUNINGS[score.tuning].midi;
    const order = playOrder(score.measures, from);
    // 시작 마디 앞에서 정한 셈여림을 이어받는다
    let loud = 1;
    score.measures.slice(0, from || 0).forEach((m) => { if (m.dyn) loud = LOUD[m.dyn]; });
    const events = [];
    let t = 0, tied = false;
    order.forEach((i) => {
      const m = score.measures[i];
      if (m.dyn) loud = LOUD[m.dyn];
      const { items, total } = parseMeasure(m.text, score.tuning);
      if (!items.length) { events.push({ t, m: i, s: -1, midis: [] }); t += bar; return; }
      items.forEach((it, s) => {
        const secs = (it.len / total) * bar;
        const has = (k) => it.marks.includes(k);
        let midis = [];
        if (it.type !== 'rest' && it.frets && !tied) {
          it.frets.forEach((f, n) => { if (f >= 0) midis.push(open[n] + f + (has('harm') ? 12 : 0)); });
          if (has('u')) midis.reverse();
        }
        const opts = { dur: Math.max(0.35, Math.min(secs * 1.2, 2)), gap: 0.025, vel: loud * (has('ac') ? 1.4 : 1) };
        if (has('ar')) opts.gap = Math.min(0.11, secs / 5);
        if (has('pm')) opts.dur = 0.3;
        if (has('st')) opts.dur = 0.15;
        if (has('x')) { opts.dur = 0.07; opts.gap = 0.006; }
        events.push({ t, m: i, s, midis, opts });
        tied = has('tie');
        t += secs;
      });
    });
    return { events, length: t };
  }

  /* ---------- 그리기 ---------- */
  const PW = 794, PH = 1123, MX = 36, CLEF = 30, PER_LINE = 4, SP = 13;
  const INK = '#111827';
  const FONT = "-apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', Helvetica, Arial, sans-serif";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const line = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="${w || 1}"/>`;
  const text = (x, y, s, size, extra) => `<text x="${x}" y="${y}" font-size="${size}" fill="${INK}" ${extra || ''}>${esc(s)}</text>`;

  /* 가로형 코드 다이어그램 (위가 A줄 — 타브와 같은 방향). cx: 가운데, y: 첫 줄 */
  function diagram(cx, y, frets, name, width, noMuted) {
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
    const empty = frets.every((f) => f < 0); // 아직 숫자를 넣지 않은 빈 다이어그램
    frets.forEach((f, i) => {
      if (empty || (noMuted && f < 0)) return; // 숫자 칸의 빈 줄은 × 없이 비워 둔다
      const cy = (3 - i) * sp;
      if (f === 0) s += `<circle cx="${left - 6}" cy="${cy}" r="2.6" fill="none" stroke="${INK}" stroke-width="0.9"/>`;
      else if (f < 0) s += text(left - 6, cy + 3, '×', 10, 'text-anchor="middle"');
      else s += `<circle cx="${left + (f - start + 0.5) * fw}" cy="${cy}" r="3.8" fill="${INK}"/>`;
    });
    s += text(left + w / 2, 3 * sp + 19, name, 17, 'text-anchor="middle" font-weight="700"');
    return s + '</g>';
  }

  const restMark = (x, y) => `<path d="M${x - 3} ${y} L${x + 4} ${y + 8} L${x - 1} ${y + 14} L${x + 4} ${y + 20} C${x - 4} ${y + 17} ${x - 5} ${y + 22} ${x} ${y + 26}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;

  const path = (d, w, extra) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w || 1.2}" ${extra || ''}/>`;
  const small = (x, y, s, size) => text(x, y, s, size || 9, 'text-anchor="middle" font-weight="700"');

  /* 타브 위 표시. cx: 칸 위치, next: 다음 칸 위치(이음줄 끝), top: 타브 첫 줄 */
  function techMarks(marks, cx, next, top, incoming) {
    const has = (k) => marks.includes(k);
    const mid = (cx + next) / 2;
    let s = '';
    let y = top - (incoming ? 18 : 8); // 아래에서 위로 쌓는다 (앞 칸 이음줄이 있으면 그 위에서)
    const link = has('h') ? 'H' : has('po') ? 'P' : has('sl') ? 'S' : has('tie') ? '' : null;
    if (link !== null) {
      s += has('sl') ? path(`M${cx + 7} ${y + 2} L${next - 7} ${y - 5}`) : path(`M${cx + 3} ${y + 2} Q${mid} ${y - 8} ${next - 3} ${y + 2}`);
      if (link) s += small(mid, y - 6, link, 8);
      y -= 14;
    }
    if (has('st')) { s += `<circle cx="${cx}" cy="${y}" r="1.8" fill="${INK}"/>`; y -= 7; }
    if (has('ac')) { s += path(`M${cx - 5} ${y - 6} L${cx + 5} ${y - 3} L${cx - 5} ${y}`, 1.4); y -= 10; }
    if (has('trem')) { s += path(`M${cx - 6} ${y - 4} l12 -3 M${cx - 6} ${y} l12 -3 M${cx - 6} ${y + 4} l12 -3`, 1.5); y -= 13; }
    if (has('vib')) { s += path(`M${cx - 8} ${y - 2} q2 -5 4 0 t4 0 t4 0 t4 0`); y -= 9; }
    if (has('b')) { s += path(`M${cx - 4} ${y} q8 0 8 -9 M${cx + 1} ${y - 6} l3 -4 l3 4`); y -= 13; }
    if (has('harm')) { s += small(cx, y, 'Harm.', 8); y -= 10; }
    if (has('pm')) { s += small(cx, y, 'P.M.', 8); y -= 10; }
    if (has('fer')) s += path(`M${cx - 8} ${y} q8 -14 16 0`, 1.4) + `<circle cx="${cx}" cy="${y - 2}" r="1.6" fill="${INK}"/>`;
    return s;
  }
  /* 타브 아래 표시: 스트로크 화살표, 뮤트, 손가락 */
  function underMarks(marks, cx, y) {
    const has = (k) => marks.includes(k);
    let s = '';
    if (has('d')) s += path(`M${cx} ${y} v12 M${cx - 3.5} ${y + 8} L${cx} ${y + 13} L${cx + 3.5} ${y + 8}`, 1.6);
    if (has('u')) s += path(`M${cx} ${y + 13} v-12 M${cx - 3.5} ${y + 5} L${cx} ${y} L${cx + 3.5} ${y + 5}`, 1.6);
    if (has('d') || has('u')) y += 17;
    if (has('x')) { s += path(`M${cx - 4} ${y} l8 8 M${cx + 4} ${y} l-8 8`, 1.8); y += 11; }
    const fingers = ['T', 'I', 'M', 'A'].filter(has).join('');
    if (fingers) s += small(cx, y + 8, fingers, 9);
    return s;
  }
  const underHeight = (marks) => (marks.includes('d') || marks.includes('u') ? 17 : 0) + (marks.includes('x') ? 11 : 0) + (/[TIMA]/.test(marks.join('')) ? 11 : 0);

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
      if (!cur || cur.length >= PER_LINE || m.pageBreak) out.push([{ m, i }]); else cur.push({ m, i });
    });
    return out;
  }

  /* 마디 폭은 내용과 상관없이 한 줄의 1/4 로 고정. 다이어그램 폭도 악보 전체에서 하나로,
     한 마디에 4개까지는 DIAG, 그보다 촘촘한 마디가 있을 때만 함께 줄인다 */
  const MW = (PW - MX * 2 - CLEF) / PER_LINE, DIAG = 36;
  function layout(score) {
    let size = DIAG;
    const rows = lines(score).map((ln) => ln.map(({ m, i }, col) => {
      const { items, total } = parseMeasure(m.text, score.tuning);
      const pad = { left: m.repeatStart ? 16 : 4, right: m.repeatEnd || i === score.measures.length - 1 ? 14 : 4 };
      const spans = []; // 다이어그램 하나가 다음 다이어그램 전까지 차지하는 칸 수
      items.forEach((it) => {
        if (it.type === 'chord' || it.type === 'num') spans.push(it.len); else if (spans.length) spans[spans.length - 1] += it.len;
      });
      if (spans.length && total > 4) size = Math.min(size, ((MW - pad.left - pad.right) / total) * Math.min(...spans) - 2);
      return { m, i, x: MX + CLEF + col * MW, w: MW, pad };
    }));
    return { rows, size: Math.max(18, size) };
  }

  /* → 페이지별 SVG 문자열 배열. sel, slot: 선택한 마디와 칸(미리보기 전용) */
  function render(score, sel, slot) {
    const tun = TUNINGS[score.tuning];
    const head = 28, diag = score.diagrams ? 66 : 24, staff = SP * 3, below = score.rhythm ? 38 : 16;
    const firstTop = 96, otherTop = 46, bottom = PH - 40;
    const pages = [];
    let body = '', y = firstTop;
    const { rows, size } = layout(score);
    rows.forEach((ln) => {
      // 줄마다 표시가 있는 만큼만 높이를 늘린다
      const all = ln.map(({ m }) => parseMeasure(m.text, score.tuning).items);
      const marked = all.flat();
      let tech = 0;
      marked.forEach((it) => {
        const n = it.marks.filter((k) => TECH.includes(k)).length;
        if (n) tech = Math.max(tech, 16 + n * 12);
      });
      const under = Math.max(0, ...marked.map((it) => underHeight(it.marks)));
      const dyn = ln.some(({ m }) => m.dyn || m.hairpin) ? 18 : 0;
      const lineH = head + diag + tech + staff + below + under + dyn + 14;
      if ((y + lineH > bottom || ln[0].m.pageBreak) && body) { pages.push(body); body = ''; y = otherTop; }
      const top = y + head + diag + tech; // 타브 첫 줄
      const right = ln[ln.length - 1].x + MW;
      for (let r = 0; r < 4; r++) body += line(MX, top + r * SP, right, top + r * SP, 0.8);
      body += line(MX, top, MX, top + staff, 1);
      ['T', 'A', 'B'].forEach((c, k) => { body += text(MX + 17, top + 9 + k * 14, c, 13, 'text-anchor="middle" font-weight="700"'); });
      tun.strings.slice().reverse().forEach((n, r) => { body += text(MX - 6, top + r * SP + 3, n, 8, 'text-anchor="end"'); });
      body += text(MX, top - 7, score.startNo + ln[0].i, 10, 'font-style="italic"');

      ln.forEach(({ m, i, x, w: mw, pad }) => {
        const end = x + mw;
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
        // 지시어(D.C., Coda 등)와 메모
        const note = [m.memo, m.nav].filter(Boolean).join('  ');
        if (note) body += text(end - 6, y + (m.volta ? 38 : 18), note, 11, 'text-anchor="end" font-style="italic" font-weight="700"');
        // 셈여림과 크레셴도
        const dy = top + staff + below + under + 4;
        if (m.dyn) body += text(x + 8, dy + 8, m.dyn, 13, 'font-style="italic" font-weight="800" font-family="Georgia, serif"');
        if (m.hairpin) {
          const a = x + (m.dyn ? 32 : 8), b = end - 8;
          body += m.hairpin === '<' ? path(`M${b} ${dy - 1} L${a} ${dy + 4} L${b} ${dy + 9}`) : path(`M${a} ${dy - 1} L${b} ${dy + 4} L${a} ${dy + 9}`);
        }
        // 마디선과 도돌이표
        const dots = (dx) => `<circle cx="${dx}" cy="${top + SP}" r="2.4" fill="${INK}"/><circle cx="${dx}" cy="${top + SP * 2}" r="2.4" fill="${INK}"/>`;
        if (m.repeatStart) body += line(x + 1.5, top, x + 1.5, top + staff, 3.5) + line(x + 6, top, x + 6, top + staff, 1) + dots(x + 11);
        const final = i === score.measures.length - 1;
        if (m.repeatEnd) body += dots(end - 11) + line(end - 6, top, end - 6, top + staff, 1) + line(end - 1.5, top, end - 1.5, top + staff, 3.5);
        else if (final) body += line(end - 6, top, end - 6, top + staff, 1) + line(end - 1.5, top, end - 1.5, top + staff, 3.5);
        else body += line(end, top, end, top + staff, 1);

        // 내용
        const { items, total } = parseMeasure(m.text, score.tuning);
        const inner = x + pad.left, iw = mw - pad.left - pad.right;
        // 한 마디에 코드 하나면 두 칸 폭을 써서 앞쪽에 놓는다
        const unit = iw / Math.max(total, 2);
        let at = 0;
        let hits = '';
        items.forEach((it, n) => {
          const cx = inner + unit * at + Math.min(unit, 60) / 2;
          const beats = (it.len / total) * 4;
          const left = inner + unit * at, wide = unit * it.len;
          at += it.len;
          hits += `<rect data-m="${i}" data-s="${n}" x="${left}" y="${y + head}" width="${wide}" height="${lineH - head - 8}" fill="transparent"/>`;
          if (i === sel && n === slot) body += `<rect x="${cx - 11}" y="${top - 8}" width="22" height="${staff + 16}" rx="4" fill="none" stroke="#2563eb" stroke-width="1.5"/>`;
          const nextX = n < items.length - 1 ? inner + unit * at + Math.min(unit, 60) / 2 : end;
          const incoming = n > 0 && items[n - 1].marks.some((k) => EXCLUSIVE[1].includes(k));
          body += techMarks(it.marks, cx, nextX, top, incoming) + underMarks(it.marks, cx, top + staff + below - 2);
          if (it.type === 'rest') { body += restMark(cx, top + 8); return; }
          if (it.type === 'chord' || it.type === 'num') {
            if (score.diagrams && it.frets) body += diagram(Math.max(cx, left + size / 2), y + head + 12, it.frets, it.name, size, it.type === 'num');
            else body += text(cx, y + head + diag - 10, it.name, 14, 'text-anchor="middle" font-weight="700"');
          }
          if (it.marks.includes('ar')) body += path(`M${cx - 11} ${top - 4} q-4 4 0 8 t0 8 t0 8 t0 8 t0 8 t0 7`);
          // 스트로크만 반복하는 "/" 칸은 숫자를 다시 쓰지 않는다
          const strumOnly = it.type === 'again' && it.marks.some((k) => k === 'd' || k === 'u' || k === 'x');
          if (it.frets && !strumOnly) it.frets.forEach((f, s) => {
            if (f < 0 && !it.name) return; // 이름 없는 칸의 빈 줄
            const ty = top + (3 - s) * SP, label = f < 0 ? 'x' : String(f);
            body += `<rect x="${cx - label.length * 3.5 - 1}" y="${ty - 6}" width="${label.length * 7 + 2}" height="12" fill="${i === sel ? '#e3edfd' : '#fff'}"/>` +
              text(cx, ty + 4, label, 11.5, 'text-anchor="middle" font-weight="600"');
          });
          if (score.rhythm) body += rhythmMark(cx, top + staff + 11, beats);
        });
        body += `<rect data-m="${i}" x="${x}" y="${y}" width="${mw}" height="${lineH - 8}" fill="transparent"/>` + hits;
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

  const api = { TUNINGS, sample, blank, clean, parseMeasure, setFrets, toggleMark, applyPattern, playOrder, timeline, render, fretsToStr };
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
  let sel = 0, slot = 0, rootName = 'C', quality = '';
  const history = [];

  const toast = (msg) => root.AppAPI && root.AppAPI.toast(msg);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(score)); } catch (e) { /* 저장 불가 환경 */ } };
  const remember = () => { history.push(JSON.stringify(score)); if (history.length > 50) history.shift(); };
  const change = (fn) => { stop(); remember(); fn(); save(); refresh(); };
  const current = () => score.measures[sel];

  function drawPages() {
    const pages = render(score, sel, slot);
    // 다시 그려도 보고 있던 위치가 움직이지 않게 높이와 스크롤을 붙잡아 둔다
    const box = $('scorePages'), x = root.scrollX, y = root.scrollY, left = box.scrollLeft;
    box.style.minHeight = box.offsetHeight + 'px';
    box.innerHTML = pages.map((s) => `<div class="score-page">${s}</div>`).join('');
    box.style.minHeight = '';
    box.scrollLeft = left;
    if (root.scrollX !== x || root.scrollY !== y) root.scrollTo(x, y);
    $('scDelPage').hidden = pages.length < 2;
  }
  let formsKey = '';
  function drawForms() {
    const key = [rootName, quality, score.tuning, $('scNoName').checked].join('|');
    if (key === formsKey) return; // 같은 목록이면 다시 만들지 않는다 (밀어 둔 위치 유지)
    formsKey = key;
    const chord = T.parseChord(rootName + quality);
    const noName = $('scNoName').checked;
    const list = chord ? T.findVoicings(chord, TUNINGS[score.tuning].key, 8) : [];
    $('scForms').innerHTML = list.length ? list.map((v, i) =>
      `<button type="button" class="sc-form" data-form="${i ? fretsToStr(v.frets) : ''}" data-frets="${fretsToStr(v.frets)}" aria-label="${esc(chord.name)} 운지 ${i + 1} 넣기"><svg viewBox="-36 -18 72 66" font-family="sans-serif">${diagram(0, 0, v.frets, noName ? '' : chord.name, 62)}</svg></button>`).join('')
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
    $('scDyn').value = m.dyn; $('scHairpin').value = m.hairpin; $('scNav').value = m.nav;
    if (document.activeElement !== $('scMemo')) $('scMemo').value = m.memo;
    drawSlots();
  }
  /* 칸 목록과 줄별 숫자 입력 (위에서부터 타브와 같은 순서) */
  function drawSlots() {
    const { items } = parseMeasure(current().text, score.tuning);
    const label = { rest: '쉼표', again: '/', num: '숫자' };
    $('scSlots').innerHTML = items.map((it, n) =>
      `<button type="button" data-slot="${n}" class="${n === slot ? 'active' : ''}">${esc(it.type === 'chord' ? it.name || '다이어그램' : label[it.type])}</button>`).join('');
    const it = items[slot];
    document.querySelectorAll('#scMarks [data-mark]').forEach((b) => {
      b.disabled = !it;
      b.classList.toggle('active', !!it && it.marks.includes(b.dataset.mark));
    });
    const editable = !!it && it.type !== 'rest';
    $('scFrets').style.visibility = editable ? '' : 'hidden'; // 자리는 남겨 편집창 높이를 유지
    document.querySelector('.sc-hint').textContent = editable ? '줄마다 프렛 번호를 넣으세요. 비운 줄은 치지 않습니다.' : '위에서 칸을 고르거나 ＋▦ 를 누르세요.';
    document.querySelectorAll('#scFrets input').forEach((el) => {
      const s = +el.dataset.string;
      el.previousElementSibling.textContent = TUNINGS[score.tuning].strings[s];
      const f = editable && it.frets ? it.frets[s] : -1;
      if (document.activeElement !== el) el.value = f < 0 ? '' : f;
    });
  }
  function drawSettings() {
    if (document.activeElement !== $('scTitle')) $('scTitle').value = score.title;
    $('scTuning').value = score.tuning; $('scStartNo').value = score.startNo;
    if (document.activeElement !== $('scBpm')) $('scBpm').value = score.bpm;
    $('scDiagrams').checked = score.diagrams; $('scRhythm').checked = score.rhythm;
  }
  function refresh() {
    sel = Math.max(0, Math.min(sel, score.measures.length - 1));
    slot = Math.max(0, Math.min(slot, parseMeasure(current().text, score.tuning).items.length - 1));
    drawSettings(); drawPages(); drawEditor(); drawForms();
  }
  function select(i, s) { sel = i; slot = s || 0; drawPages(); drawEditor(); }
  const append = (tok) => change(() => {
    const m = current();
    m.text = (m.text + ' ' + tok).trim();
    if (tok !== '.') slot = parseMeasure(m.text, score.tuning).items.length - 1;
  });
  function replaceScore(next) { change(() => { score = next; sel = 0; slot = 0; }); }

  /* ---------- 재생 ---------- */
  let timer = null;
  const mark = (ev) => {
    document.querySelectorAll('#scorePages .playing').forEach((r) => { r.classList.remove('playing'); });
    if (!ev) return;
    const r = document.querySelector(ev.s < 0 ? `#scorePages [data-m="${ev.m}"]` : `#scorePages [data-m="${ev.m}"][data-s="${ev.s}"]`);
    if (!r) return;
    r.classList.add('playing');
    // 아래 편집창에 가려지지 않게 화면을 옮긴다
    const box = r.getBoundingClientRect();
    const limit = Math.min(root.innerHeight, document.querySelector('.sc-editor').getBoundingClientRect().top);
    if (box.top < 0 || box.bottom > limit) root.scrollBy({ top: box.top - Math.max(8, (limit - box.height) / 2), behavior: 'smooth' });
  };
  function stop() {
    if (timer === null) return;
    clearTimeout(timer); timer = null; mark(null);
    $('scPlay').textContent = '▶'; $('scPlayHere').disabled = false;
  }
  function play(from) {
    const { events, length } = timeline(score, from);
    if (!events.some((e) => e.midis.length)) { toast('재생할 코드가 없습니다'); return; }
    root.ChordAudio.init(); // 버튼을 누른 순간에 소리를 켜야 모바일에서 들린다
    $('scPlay').textContent = '■'; $('scPlayHere').disabled = true;
    const began = performance.now() + 60;
    let n = 0;
    const step = () => {
      if (n >= events.length) { stop(); return; }
      const e = events[n++];
      if (e.midis.length) root.ChordAudio.playChord(e.midis, 'ukulele', 'strum', e.opts);
      mark(e);
      const next = n < events.length ? events[n].t : length;
      timer = setTimeout(step, Math.max(0, began + next * 1000 - performance.now()));
    };
    timer = setTimeout(step, 60);
  }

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
    append($('scNoName').checked ? '_@' + b.dataset.frets : rootName + quality + (b.dataset.form ? '@' + b.dataset.form : ''));
  });
  $('scNoName').addEventListener('change', drawForms);
  $('scorePages').addEventListener('click', (e) => { const r = e.target.closest('[data-m]'); if (r) select(+r.dataset.m, +r.dataset.s || 0); });

  $('scPrev').addEventListener('click', () => select(Math.max(0, sel - 1)));
  $('scNext').addEventListener('click', () => {
    if (sel === score.measures.length - 1) change(() => { score.measures.push(measure()); sel++; slot = 0; });
    else select(sel + 1);
  });
  $('scRest').addEventListener('click', () => append('-'));
  $('scAgain').addEventListener('click', () => append('/'));
  $('scHold').addEventListener('click', () => append('.'));
  /* 마지막 칸부터 지운다. 빈 마디에서 더 지우면 앞 마디로 옮겨 간다 */
  function erase() {
    if (!current().text.trim()) {
      if (sel > 0) select(sel - 1, Math.max(0, parseMeasure(score.measures[sel - 1].text, score.tuning).items.length - 1));
      return;
    }
    change(() => {
      const m = current();
      m.text = m.text.trim().split(/\s+/).slice(0, -1).join(' ');
      slot = Math.max(0, parseMeasure(m.text, score.tuning).items.length - 1);
    });
  }
  $('scBack').addEventListener('click', erase);
  /* Backspace 단축키: 타브 악보 화면에서, 글자를 입력 중이 아닐 때만 */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Backspace' || e.metaKey || e.ctrlKey || e.altKey) return;
    const body = document.body.classList;
    if (!body.contains('score-mode') || body.contains('locked') || document.querySelector('.modal-overlay:not([hidden])')) return;
    if (e.target.closest && e.target.closest('input:not([type=checkbox]), textarea, select, [contenteditable]')) return;
    e.preventDefault();
    erase();
  });
  $('scUndo').addEventListener('click', () => { if (!history.length) return; stop(); score = JSON.parse(history.pop()); save(); refresh(); });

  /* 글자 입력: 한 번의 편집(포커스)당 되돌리기 한 단계 */
  const typing = (id, apply) => {
    let fresh = true;
    $(id).addEventListener('focus', () => { fresh = true; });
    $(id).addEventListener('input', (e) => { stop(); if (fresh) { remember(); fresh = false; } apply(e.target.value); save(); drawPages(); drawEditor(); });
  };
  typing('scText', (v) => { current().text = v; });
  typing('scTitle', (v) => { score.title = v; });

  $('scSection').addEventListener('change', (e) => change(() => { current().section = e.target.value.trim(); }));
  $('scVolta').addEventListener('change', (e) => change(() => { current().volta = e.target.value; }));
  $('scRepeatStart').addEventListener('change', (e) => change(() => { current().repeatStart = e.target.checked; }));
  $('scRepeatEnd').addEventListener('change', (e) => change(() => { current().repeatEnd = e.target.checked; }));
  $('scAddMeasure').addEventListener('click', () => change(() => { score.measures.splice(sel + 1, 0, measure()); sel++; slot = 0; }));
  $('scDelMeasure').addEventListener('click', () => {
    if (score.measures.length === 1) { toast('마디가 하나는 있어야 합니다'); return; }
    change(() => {
      const [gone] = score.measures.splice(sel, 1);
      if (gone.pageBreak && score.measures[sel]) score.measures[sel].pageBreak = true;
    });
  });

  $('scTuning').addEventListener('change', (e) => change(() => {
    const wasBari = score.tuning === 'bari';
    score.tuning = e.target.value;
    // 줄 구성이 다른 튜닝으로 바꾸면 직접 고른 운지는 기본 운지로 되돌린다
    if (wasBari !== (score.tuning === 'bari')) score.measures.forEach((m) => { m.text = m.text.replace(/([^\s,|!_])@[^\s,|!]+/g, '$1'); });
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
  $('scPlay').addEventListener('click', () => (timer === null ? play(0) : stop()));
  $('scPlayHere').addEventListener('click', () => play(sel));
  $('scBpm').addEventListener('change', (e) => { change(() => { score.bpm = clampBpm(e.target.value); }); e.target.value = score.bpm; });
  ['navViewer', 'navStrum'].forEach((id) => $(id).addEventListener('click', stop));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  /* 숫자 직접 수정: 선택한 칸의 타브 숫자와 다이어그램이 함께 바뀐다 */
  $('scSlots').addEventListener('click', (e) => { const b = e.target.closest('[data-slot]'); if (b) select(sel, +b.dataset.slot); });
  const showTab = (name) => {
    document.querySelectorAll('.sc-tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.sc-editor [data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== name; });
  };
  document.querySelector('.sc-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  $('scNum').addEventListener('click', () => {
    append('@xxxx');
    showTab('num');
    document.querySelector('#scFrets input').focus({ preventScroll: true });
  });
  document.querySelectorAll('#scFrets input').forEach((el) => {
    let fresh = true;
    el.addEventListener('focus', () => { fresh = true; el.select(); });
    el.addEventListener('input', () => {
      const digits = el.value.replace(/\D/g, '').slice(0, 2);
      el.value = digits === '' ? '' : String(Math.min(24, +digits));
      const it = parseMeasure(current().text, score.tuning).items[slot];
      if (!it) return;
      stop();
      const frets = (it.frets || [-1, -1, -1, -1]).slice();
      frets[+el.dataset.string] = el.value === '' ? -1 : +el.value;
      if (fresh) { remember(); fresh = false; }
      current().text = setFrets(current().text, it.at, frets);
      save(); drawPages(); drawEditor();
    });
  });

  /* 칸 표시, 스트로크 패턴, 마디 지시 */
  const options = (list, none) => `<option value="">${none}</option>` + list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  // 자주 쓰는 스트로크만 바로 보이고, 나머지는 "더보기"에 둔다
  const chips = (list) => list.map(([k, l]) => `<button type="button" data-mark="${k}">${esc(l)}</button>`).join('');
  $('scMarks').innerHTML = `<div class="sc-slots">${chips(MARK_GROUPS[0][1])}<button type="button" id="scMore" aria-expanded="false">더보기 ▾</button></div>` +
    `<div id="scMoreMarks" class="sc-marks" hidden>${MARK_GROUPS.slice(1).map(([title, list]) => `<div class="sc-slots"><span class="row-label">${title}</span>${chips(list)}</div>`).join('')}</div>`;
  $('scMore').addEventListener('click', () => {
    const open = $('scMoreMarks').hidden;
    $('scMoreMarks').hidden = !open;
    $('scMore').textContent = open ? '접기 ▴' : '더보기 ▾';
    $('scMore').setAttribute('aria-expanded', open);
  });
  $('scPattern').innerHTML = options(PATTERNS.map(([l, v]) => [v, l]), '선택…');
  $('scDyn').innerHTML = options(DYNAMICS.map((d) => [d, d]), '없음');
  $('scNav').innerHTML = options(NAVS.map((d) => [d, d]), '없음');
  $('scMarks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mark]'); if (!b) return;
    const it = parseMeasure(current().text, score.tuning).items[slot]; if (!it) return;
    change(() => { current().text = toggleMark(current().text, it.at, b.dataset.mark); });
  });
  $('scPattern').addEventListener('change', (e) => {
    const pattern = e.target.value; e.target.value = ''; if (!pattern) return;
    const next = applyPattern(current().text, pattern, score.tuning);
    if (!next) { toast('코드가 1~4개 있는 마디에 넣을 수 있습니다'); return; }
    change(() => { current().text = next; slot = 0; });
  });
  [['scDyn', 'dyn'], ['scHairpin', 'hairpin'], ['scNav', 'nav']].forEach(([id, key]) => {
    $(id).addEventListener('change', (e) => change(() => { current()[key] = e.target.value; }));
  });
  typing('scMemo', (v) => { current().memo = v; });

  /* 페이지 추가: 빈 마디로 한 쪽을 채운다 */
  $('scAddPage').addEventListener('click', () => {
    change(() => {
      const count = render(score, -1).length;
      sel = score.measures.length; slot = 0;
      score.measures.push(measure('', { pageBreak: true }));
      while (score.measures.length < 400) {
        score.measures.push(measure());
        if (render(score, -1).length > count + 1) { score.measures.pop(); break; }
      }
    });
    $('scorePages').lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('scDelPage').addEventListener('click', () => {
    const pages = render(score, -1);
    const first = /data-m="(\d+)"/.exec(pages[pages.length - 1]);
    if (pages.length < 2 || !first) return;
    if (score.measures.slice(+first[1]).some((m) => m.text.trim()) && !confirm('마지막 페이지에 입력한 내용이 있습니다. 삭제할까요?')) return;
    change(() => { score.measures.length = +first[1]; });
  });
  $('scUnlock').addEventListener('click', () => $('lockBtn').click()); // 잠금 확인은 lock.js 가 담당

  markPicker();
  refresh();
})(this);
