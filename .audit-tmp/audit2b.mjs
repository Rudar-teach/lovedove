import { readFileSync } from 'fs';
import { transformSync } from 'esbuild';

function load(file, extra) {
  let src = readFileSync(file, 'utf8');
  if (extra) src = extra + src;
  const js = transformSync(src, { loader: 'ts', format: 'cjs' }).code;
  const mod = { exports: {} };
  new Function('exports', 'module', js)(mod.exports, mod);
  return mod.exports;
}
const bolly = load('src/lib/bollywoodGames.ts').ALL_BOLLYWOOD_GAMES;
// gameDefs imports BollywoodGameDef (type-only) from '@/lib/bollywoodGames' — strip the import line
const defs = load('src/app/games/[slug]/gameDefs.ts', '');
const catchall = defs.CATCHALL_GAME_DEFS;

function audit(list, label) {
  const issues = [];
  const games = Array.isArray(list) ? list : Object.values(list);
  for (const g of games) {
    const c = g.content || {};
    if (g.type === 'quiz') {
      (c.questions || []).forEach((q, qi) => {
        if (!q.options || q.options.length < 2) issues.push(`${g.slug}: q${qi} <2 options`);
        if (q.correct == null || q.correct >= (q.options || []).length) issues.push(`${g.slug}: q${qi} correct out of range`);
      });
    }
    if (g.type === 'wouldRather') {
      (c.wouldRathers || []).forEach((w, wi) => {
        if (!w.a || !w.b) issues.push(`${g.slug}: wr${wi} missing a/b`);
      });
    }
    if (g.type === 'memory') {
      const keys = (c.pairs || []).map(p => p.match);
      const uniq = new Set(keys);
      if (uniq.size !== keys.length / 2 && keys.length % 2 !== 0) issues.push(`${g.slug}: odd card count`);
    }
    if (g.type === 'spotTheDiff') {
      (c.diffPairs || []).forEach((d, di) => {
        const a = d.items[0].split(' '), b = d.items[1].split(' ');
        const len = Math.min(a.length, b.length);
        const actual = [];
        for (let i = 0; i < len; i++) if (a[i] !== b[i]) actual.push(i);
        const dec = [...(d.diffs || [])];
        const same = JSON.stringify([...actual].sort((x, y) => x - y)) === JSON.stringify([...dec].sort((x, y) => x - y));
        const declaredWrong = dec.filter(i => i < len && a[i] === b[i]);
        const oob = dec.filter(i => i >= len);
        if (!same || declaredWrong.length || oob.length) issues.push(`${g.slug}: diff${di} declared=[${dec}] actual=[${actual}] len=${len} declaredSame=[${declaredWrong}] oob=[${oob}]`);
      });
    }
    if (g.type === 'wordSearch') {
      (c.words || []).forEach(w => { if (w.length < 3) issues.push(`${g.slug}: word "${w}" <3`); });
      const maxW = Math.max(0, ...(c.words || []).map(w => w.length));
      if (maxW > c.words.length + 1) issues.push(`${g.slug}: grid size ${Math.max(10, c.words.length + 2)} may clip word len ${maxW}`);
    }
    if (g.type === 'riddle') {
      (c.riddles || []).forEach((r, ri) => { if (!r.answer) issues.push(`${g.slug}: riddle${ri} no answer`); });
      if (!(c.riddles || []).length) issues.push(`${g.slug}: zero riddles`);
    }
    if (g.type === 'story') {
      (c.story || []).forEach((s, si) => { if (!s.options || !s.options.length) issues.push(`${g.slug}: story${si} no options`); });
      if (!(c.story || []).length) issues.push(`${g.slug}: zero steps`);
    }
    if (g.type === 'charades') {
      if (!(c.charades || []).length) issues.push(`${g.slug}: zero charades`);
    }
    if (g.type === 'rhythm') {
      if (!c.rhythm || !c.rhythm.notes || !c.rhythm.notes.length) issues.push(`${g.slug}: no rhythm notes`);
    }
    if (g.type === 'reaction') { /* content optional */ }
  }
  console.log(`=== ${label} (${games.length}) — ${issues.length ? issues.length + ' ISSUES' : 'clean'}`);
  issues.forEach(i => console.log('  ' + i));
}
audit(bolly, 'bollywood');
audit(catchall, 'catch-all');
