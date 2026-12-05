/* JPEG 페이지들을 A4 PDF 로 묶는 최소 PDF 작성기 (외부 라이브러리 없음) */
(function (root) {
  'use strict';
  const W = 595.28, H = 841.89; // A4 (pt)

  /* pages: [{ jpeg: Uint8Array, width, height }] → Uint8Array */
  function build(pages) {
    const enc = new TextEncoder();
    const parts = [], offsets = [];
    let size = 0;
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
    const obj = (id, body, stream) => {
      offsets[id] = size;
      push(`${id} 0 obj\n${body}\n`);
      if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
      push('endobj\n');
    };

    push('%PDF-1.4\n');
    push(new Uint8Array([37, 226, 227, 207, 211, 10])); // 바이너리 파일 표시
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((p, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    pages.forEach((p, i) => {
      const page = 3 + i * 3, content = page + 1, image = page + 2;
      const draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
      obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${content} 0 R >>`);
      obj(content, `<< /Length ${draw.length} >>`, draw);
      obj(image, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`, p.jpeg);
    });

    const count = 3 + pages.length * 3, xref = size;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let id = 1; id < count; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    const out = new Uint8Array(size);
    let at = 0;
    parts.forEach((b) => { out.set(b, at); at += b.length; });
    return out;
  }

  const api = { build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MiniPDF = api;
})(this);
