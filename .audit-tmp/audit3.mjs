import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const bolly = require('./trans/src/lib/bollywoodGames.js').ALL_BOLLYWOOD_GAMES;
const catchall = require('./trans/.audit-tmp/catchall.js').CATCHALL_GAME_DEFS;

function audit(games, label) {
  const issues = [];
  for (const g of games) {
    const c = g.content || {};
    if (g.type === 'quiz') {
      (c.questions || []).forEach((q, qi) => {
        if (!q.options || q.options.length < 2) issues.push(`${g.slug}: q${qi} <2 options`);
        else if (q.correct == null || q.correct >= q.options.length) issues.push(`${g.slug}: q${qi} correct=${q.correct} out of range(${q.options.length})`);
      });
      if (!(c.questions || []).length) issues.push(`${g.slug}: zero questions`);
    }
    if (g.type === 'wouldRather') {
      if (!(c.wouldRathers || []).length) issues.push(`${g.slug}: zero wouldRathers`);
      else (c.wouldRathers).forEach((w, wi) => { if (!w.a || !w.b) issues.push(`${g.slug}: wr${wi} missing a/b`); });
    }
    if (g.type === 'memory') {
      const keys = (c.pairs || []).map(p => p.match);
      if (keys.length % 2 !== 0) issues.push(`${g.slug}: odd pair count ${keys.length}`);
      const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
      if (dup.length) issues.push(`${g.slug}: duplicate match keys ${[...new Set(dup)]}`);
      if (!keys.length) issues.push(`${g.slug}: zero pairs`);
    }
    if (g.type === 'spotTheDiff') {
      if (!(c.diffPairs || []).length) issues.push(`${g.slug}: zero diffPairs`);
      (c.diffPairs || []).forEach((d, di) => {
        const a = d.items[0].split(' '), b = d.items[1].split(' ');
        const len = Math.min(a.length, b.length);
        const actual = [];
        for (let i = 0; i < len; i++) if (a[i] !== b[i]) actual.push(i);
        const dec = [...(d.diffs || [])];
        const sameSet = JSON.stringify([...actual].sort((x,y)=>x-y)) === JSON.stringify([...dec].sort((x,y)=>x-y));
        const declaredSame = dec.filter(i => i < len && a[i] === b[i]);
        const oob = dec.filter(i => i >= len);
        if (!sameSet) issues.push(`${g.slug}: diff${di} declared=[${dec}] but actual=[${actual}] len=${len}`);
        if (oob.length) issues.push(`${g.slug}: diff${di} declared index ${oob} out of bounds(len ${len})`);
      });
    }
    if (g.type === 'wordSearch') {
      if (!(c.words || []).length) issues.push(`${g.slug}: zero words`);
      (c.words || []).forEach(w => { if (w.length < 3) issues.push(`${g.slug}: word "${w}" too short (<3, unfindable)`); });
      const maxW = Math.max(0, ...(c.words || []).map(w => w.length));
      const grid = Math.max(10, (c.words || []).length + 2);
      if (maxW > grid) issues.push(`${g.slug}: word len ${maxW} exceeds grid ${grid}`);
      if (maxW > 12) issues.push(`${g.slug}: word len ${maxW} > maxLength 12 in input`);
    }
    if (g.type === 'riddle') {
      if (!(c.riddles || []).length) issues.push(`${g.slug}: zero riddles`);
      (c.riddles || []).forEach((r, ri) => { if (!r.answer || !String(r.answer).trim()) issues.push(`${g.slug}: riddle${ri} empty answer`); });
    }
    if (g.type === 'story') {
      if (!(c.story || []).length) issues.push(`${g.slug}: zero steps`);
      (c.story || []).forEach((s, si) => {
        if (!s.options || !s.options.length) issues.push(`${g.slug}: step${si} no options`);
        const opts = s.options || [];
        if (new Set(opts).size !== opts.length) issues.push(`${g.slug}: step${si} duplicate option (React key clash)`);
      });
    }
    if (g.type === 'charades') {
      if (!(c.charades || []).length) issues.push(`${g.slug}: zero charades`);
      else (c.charades || []).forEach((x, ci) => { if (!x.prompt || !x.answer) issues.push(`${g.slug}: charade${ci} incomplete`); });
    }
    if (g.type === 'rhythm') {
      if (!c.rhythm || !c.rhythm.notes || !c.rhythm.notes.length) issues.push(`${g.slug}: no rhythm notes`);
    }
  }
  console.log(`=== ${label} (${games.length}) — ${issues.length ? issues.length + ' ISSUES' : 'clean'}`);
  issues.forEach(i => console.log('  ' + i));
}
audit(bolly, 'bollywood (hub)');
audit(Object.values(catchall), 'catch-all (gameDefs)');
