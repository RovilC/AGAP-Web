/* Tiny PDF writer (no libraries, works offline). Draws text, lines and filled boxes on A4 pages
   using the built-in Helvetica fonts. Used to download reports as real .pdf files. */
(function () {
  'use strict';
  // Helvetica glyph widths (1/1000 em) for ASCII 32–126
  const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const WIN = { '–': 0x96, '—': 0x97, '·': 0xB7, '°': 0xB0, '×': 0xD7, '’': 0x92, '‘': 0x91, '“': 0x93, '”': 0x94, 'ñ': 0xF1, 'Ñ': 0xD1, '•': 0x95, '…': 0x85 };
  const enc = s => Array.from(String(s)).map(c => { const k = c.charCodeAt(0); if (k >= 32 && k < 127) return c; if (WIN[c]) return String.fromCharCode(WIN[c]); return '?'; }).join('');
  const width = (s, size, bold) => Array.from(String(s)).reduce((a, c) => { const k = c.charCodeAt(0); return a + (k >= 32 && k < 127 ? W[k - 32] : 556); }, 0) * size / 1000 * (bold ? 1.06 : 1);
  const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(v => v.toFixed(3)).join(' '); };
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  function Doc() { this.pages = []; this.W = 595.28; this.H = 841.89; this.addPage(); }
  Doc.prototype.addPage = function () { this.ops = []; this.pages.push(this.ops); };
  // y is measured from the TOP of the page to keep layout code simple
  Doc.prototype.text = function (x, y, s, o) {
    o = o || {}; const size = o.size || 10, font = o.bold ? 'F2' : 'F1';
    let str = String(s);
    if (o.maxW) while (str.length > 1 && width(str, size, o.bold) > o.maxW) str = str.slice(0, -2) + '…';
    let tx = x; if (o.align === 'right') tx = x - width(str, size, o.bold); else if (o.align === 'center') tx = x - width(str, size, o.bold) / 2;
    this.ops.push(`BT /${font} ${size} Tf ${hex(o.color || '#0f1f3d')} rg ${tx.toFixed(2)} ${(this.H - y).toFixed(2)} Td (${esc(enc(str))}) Tj ET`);
    return this;
  };
  Doc.prototype.rect = function (x, y, w, h, fill, stroke) {
    if (fill) this.ops.push(`${hex(fill)} rg ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    if (stroke) this.ops.push(`${hex(stroke)} RG 0.8 w ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    return this;
  };
  Doc.prototype.line = function (x1, y1, x2, y2, color, w) { this.ops.push(`${hex(color || '#cddef4')} RG ${w || 0.8} w ${x1.toFixed(2)} ${(this.H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(this.H - y2).toFixed(2)} l S`); return this; };
  Doc.prototype.width = width;
  Doc.prototype.output = function () {
    const objs = [];
    const add = s => { objs.push(s); return objs.length; };
    const catalog = add(null), pagesId = add(null);
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    this.pages.forEach(ops => {
      const body = ops.join('\n');
      const c = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
    });
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  };
  window.AgapPDF = Doc;
})();
