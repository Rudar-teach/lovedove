import { readFileSync } from 'fs';

// Extract the game-object blocks (between consecutive slug markers) and
// run JSON-ish validation on each game's content by transpiling the two
// data files with esbuild if available, otherwise eval the object literals.
import { transformSync } from 'esbuild';

function gamesFrom(file) {
  const src = readFileSync(file, 'utf8');
  const js = transformSync(src, { loader: 'ts', format: 'cjs' }).code;
  const mod = { exports: {} };
  new Function('exports', 'module', js)(mod.exports, mod);
  const g = mod.exports;
  return g.ALL_BOLLYWOOD_GAMES || g.CATCHALL_GAME_DEFS || [];
}

function auditList(list, label) {
  const issues = [];
  for (const g of Array.isArray(list) ? list : Object.values(list)) {
    const c = g.content || {};
    if (g.type === 'quiz') {
      for (const [qi, q] of (c.questions || []).entries()) {
        if (!q.options || q.options.length < 2) issues.push(`${g.slug}: q${qi} has <2 options`);
        if (q.correct == null || q.correct >= (q.options || []).length) issues.push(`${g.slug}: q${qi} correct out of range`);
      }
    }
    if (g.type === 'wouldRather') {
      for (const [wi, w] of (c.wouldRathers || []).entries()) {
        if (!w.a || !w.b || !w.aWin || !w.bWin) issues.push(`${g.slug}: wr${wi} missing fields`);
      }
    }
    if (g.type === 'memory') {
      for (const [pi, p] of (c.pairs || []).entries()) if (!p.front || !p.match) issues.push(`${g.slug}: pair${pi} bad`);
    }
    if (g.type === 'spotTheDiff') {
      for (const [di, d] of (c.diffPairs || []).entries()) {
        const a = d.items[0].split(' '), b = d.items[1].split(' ');
        const len = Math.min(a.length, b.length);
        const realDiffs = [];
        for (let i = 0; i < len; i++) if (a[i] !== b[i]) realDiffs.push(i);
        const expected = [...(d.diffs || [])].sort((x, y) => x - y);
        const got = realDiffs.sort((x, y) => x - y);
        const mismatch = JSON.stringify(expected) !== JSON.stringify(got);
        // also flags: any declared diff index where words actually match
        const declaredWrong = (d.diffs || []).filter(i => i < len && a[i] === b[i]);
        const outOfBounds = (d.diffs || []).filter(i => i >= len);
        if (mismatch || declaredWrong.length || outOfBounds.length) {
          issues.push(`${g.slug}: diff${di} declared=[${expected}] actual=[${got}] len=${len} sameAtDeclared=[${declaredWrong}] oob=[${outOfBounds}]`);
        }
      }
    }
    if (g.type === 'wordSearch') {
      for (const w of c.words || []) if (w.length < 3) issues.push(`${g.slug}: word "${w}" <3 chars (unfindable)`);
      const maxW = Math.max(...(c.words || []).map(w => w.length), 0);
      if (maxW && maxW > 8 + 2) issues.push(`${g.slug}: grid too small for word`);
    }
    if (g.type === 'riddle') {
      for (const [ri, r] of (c.riddles || []).entries()) if (!r.answer) issues.push(`${g.slug}: riddle${ri} no answer`);
    }
    if (g.type === 'story') {
      for (const [si, s] of (c.story || []).entries()) if (!s.options || !s.options.length) issues.push(`${g.slug}: story${si} no options`);
    }
    if (g.type === 'charades') {
      for (const [ci, x] of (c.charades || []).entries()) if (!x.prompt || !x.answer) issues.push(`${g.slug}: charade${ci} incomplete`);
    }
    if (g.type === 'rhythm') {
      if (!c.rhythm || !c.rhythm.notes || !c.rhythm.notes.length) issues.push(`${g.slug}: no rhythm notes`);
    }
  }
  console.log(`=== ${label} (${Array.isArray(list) ? list.length : Object.keys(list).length} games) — ${issues.length ? 'ISSUES:' : 'clean'}`);
  for (const i of issues) console.log('  ' + i);
}

const bolly = gamesFrom('src/lib/bollywoodGames.ts');
auditList(bolly, 'bollywoodGames');

// load catch-all defs — separate module, no collisions
import { CATCHALL_GAME_DEFS } from './catchall.mjs';
auditList(Object.values(CATCHALL_GAME_DEFS), 'catch-all gameDefs');
