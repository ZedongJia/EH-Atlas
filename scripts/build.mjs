// Only public snapshot inputs and explicitly listed front-end files go into dist.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const dates = fs.readdirSync('snapshots', {withFileTypes:true})
  .filter(entry => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name))
  .map(entry => entry.name).sort().reverse();
if (!dates.length) throw new Error('No public snapshots found');

fs.rmSync('dist', {recursive:true, force:true});
fs.mkdirSync('dist/assets', {recursive:true});
for (const file of ['index.html','app.js','style.css','store.js','assets/mark.svg']) {
  fs.copyFileSync('src/'+file, 'dist/'+file);
}
fs.writeFileSync('dist/.nojekyll','');
await import('./assets.mjs');

for (const date of dates) {
  const dest = 'dist/data/'+date;
  fs.mkdirSync(dest, {recursive:true});
  for (const [file,key] of [['summary','ATLAS'],['networks','ATLAS_AS']]) {
    const raw = fs.readFileSync('snapshots/'+date+'/'+file+'.json', 'utf8').trim();
    const values = JSON.parse(raw);
    if (file==='summary' && values.date!==date) throw new Error('Snapshot date mismatch in '+date);
    // A classic script also works when index.html is opened directly via file://.
    fs.writeFileSync(dest+'/'+file+'.js','window.'+key+'='+JSON.stringify(values)+';\n');
  }
}
fs.writeFileSync('dist/data/catalog.js','window.SNAPSHOTS='+JSON.stringify(dates)+';\n');
console.log('Built dist/ for '+dates.join(', '));
