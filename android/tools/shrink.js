// Takes the comments and the spare spaces out of the app's scripts, and nothing else (1.78, called by bundle.py): node shrink.js <src www> <out folder> <list.json>
// The text is cut into its words by acorn; every word stays exactly as it is written. Between two words there stays: nothing where they can stand side by
// side, one space where they would run into each other, and one line break where the source had one and it could matter ("a line end may end a statement").
// So no name changes and no code is rewritten. Also writes lines.json: which line of the source each line of the result comes from (for problem reports).
const fs = require('fs'), path = require('path'); let acorn; for (const p of [process.env.GYMDAY_ACORN, 'acorn', '/opt/npm-tools/node_modules/acorn']) { try { if (p) { acorn = require(p); break; } } catch (e) { /* the next one */ } } if (!acorn) { console.error('acorn is not here'); process.exit(3); }
const [src, out, list] = process.argv.slice(2), ID = /[\p{ID_Continue}$\u200c\u200d\\]/u;
// after these, or before those, a line break never ends a statement
const OPEN = new Set(['{', '(', '[', ',', ';', '=>', '=', '+=', '-=', '*=', '/=', '%=', '**=', '||=', '&&=', '??=', '&=', '|=', '^=', '<<=', '>>=', '>>>=', '?', ':', '||', '&&', '??', '|', '&', '^', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '<<', '>>', '>>>', '+', '-', '*', '/', '%', '**', '!', '~', '.', '?.', '...', '${', 'in', 'of', 'instanceof', 'typeof', 'new', 'delete', 'void', 'else', 'do', 'try', 'finally', 'case', 'const', 'let', 'var', 'function', 'class', 'extends']);
const CLOSE = new Set([')', ']', '}', ',', ';', ':', '.', '?.', '?', '=>', '=', '+=', '-=', '*=', '%=', '||=', '&&=', '??=', '||', '&&', '??', '|', '&', '^', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '<<', '>>', '>>>', '*', '%', '**', 'in', 'of', 'instanceof', 'else', 'catch', 'finally']);
function shrink(t) {
  const T = [], keep = []; acorn.parse(t, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, onToken: x => T.push([x.start, x.end, x.type.label]), onComment: (block, text, s, e) => { if (/^!|@license|@preserve|@cc_on/.test(text)) keep.push([s, e]); } });
  let r = '', at = 0, line = 1, k = 0; const from = [1], up = to => { for (; at < to; at++) if (t.charCodeAt(at) === 10) line++; };
  for (let i = 0; i < T.length; i++) {
    const [s, e, kind] = T[i]; if (kind === 'eof') break; const w = t.slice(s, e);
    if (i) {
      const [ps, pe, pk] = T[i - 1], gap = t.slice(pe, s), a = t.slice(ps, pe); let put = '';
      if (gap) {
        const nl = /[\n\r\u2028\u2029]/.test(gap), l = r[r.length - 1], f = w[0];
        const run = (ID.test(l) && ID.test(f)) || (l === '+' && f === '+') || (l === '-' && f === '-') || (l === '/' && (f === '/' || f === '*')) || (l === '<' && f === '!') || (/\d$/.test(a) && f === '.') || (l === '-' && f === '>') || (pk === 'regexp' && ID.test(f));
        put = nl && !(OPEN.has(a) && pk !== 'string' && pk !== 'template') && !(CLOSE.has(w) && kind !== 'string' && kind !== 'template') ? '\n' : run ? ' ' : '';
        // a "+" or "-" that starts a line goes on with the line before: it only needs its space
        if (put === '\n' && (w === '+' || w === '-') ) put = '\n';
      }
      while (k < keep.length && keep[k][1] <= s) { if (keep[k][0] >= pe) put = '\n' + t.slice(keep[k][0], keep[k][1]) + '\n'; k++; }
      r += put; if (put.includes('\n')) { up(s); for (const c of put) if (c === '\n') from.push(line); }
    } else { let h = ''; while (k < keep.length && keep[k][1] <= s) { h += t.slice(keep[k][0], keep[k][1]) + '\n'; k++; } r += h; up(s); from[0] = line; for (const c of h) if (c === '\n') from.push(line); }
    r += w; if (w.includes('\n')) { up(s); const l0 = line; let n = 0; for (const c of w) if (c === '\n') from.push(l0 + ++n); up(e); }
  }
  return [r, from];
}
if (require.main === module) { const names = JSON.parse(fs.readFileSync(list, 'utf8')), lines = {}; for (const n of names) { const [r, from] = shrink(fs.readFileSync(path.join(src, n), 'utf8')); const f = path.join(out, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, r); lines[n] = from; } fs.writeFileSync(path.join(out, 'lines.json'), JSON.stringify(lines)); }
module.exports = { shrink };
