import { readFileSync } from 'fs';
const need = { quiz:'questions', memory:'pairs', riddle:'riddles', wouldRather:'wouldRathers', rhythm:'rhythm', charades:'charades', story:'story', spotTheDiff:'diffPairs', wordSearch:'words', reaction: null };
function audit(file){
  const t = readFileSync(file,'utf8');
  const markers = [...t.matchAll(/slug:\s*'([^']+)'/g)];
  const results = [];
  for (let i=0;i<markers.length;i++){
    const start = markers[i].index;
    const end = i+1<markers.length ? markers[i+1].index : t.length;
    const block = t.slice(start, end);
    const slug = markers[i][1];
    const typeM = block.match(/type:\s*'([a-zA-Z]+)'/);
    const type = typeM? typeM[1] : '?';
    const req = need[type];
    let status = 'ok';
    if (type==='reaction'){ status='ok'; }
    else if (req && !block.includes(req+':')){ status='MISSING '+req; }
    results.push({slug,type,status});
  }
  console.log('=== '+file+' ('+results.length+' games) ===');
  for (const r of results){
    if (r.status!=='ok') console.log('  '+r.status.padEnd(18), r.slug, '('+r.type+')');
    if (!(r.type in need)) console.log('  UNKNOWN TYPE'.padEnd(18), r.slug, '->', r.type);
  }
  // also check empty content blocks
  for (const r of results){
    const req = need[r.type];
    if (!req) continue;
    const re = new RegExp(req + '\\s*:\\s*\\[\\s*\\]');
    if (re.test(readFileSync(file,'utf8'))) {}
  }
  // check per-slug empty arrays: e.g. "questions: []"
  const markers2 = [...t.matchAll(/slug:\s*'([^']+)'/g)];
  for (let i=0;i<markers2.length;i++){
    const start = markers2[i].index;
    const end = i+1<markers2.length ? markers2[i+1].index : t.length;
    const block = t.slice(start, end);
    const req = need[markers2[i][1] ? block.match(/type:\s*'([a-zA-Z]+)'/)?.[1] : ''];
    if (req && block.includes(req+' : []') ) console.log('  EMPTY ARRAY      ', markers2[i][1]);
    if (req && new RegExp(req + ':\\s*\\[' ).test(block.replace(/\n/g,'')) === false){}
    if (new RegExp(req + ':\\s*\\[\\s*\\]').test(block)) console.log('  EMPTY ARRAY      ', markers2[i][1], req);
  }
}
audit('src/lib/bollywoodGames.ts');
audit('src/app/games/[slug]/gameDefs.ts');
