// Build a pre-projected map. Browsers need no third-party JS, requests or API keys.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {geoNaturalEarth1, geoPath, geoGraticule, geoCentroid} from 'd3-geo';
import {feature} from 'topojson-client';
import iso from 'i18n-iso-countries';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const out = 'dist/assets/';
fs.mkdirSync(out + 'licenses', {recursive:true});
fs.mkdirSync(out + 'flags', {recursive:true});
for (const font of ['inter', 'manrope']) {
  const source = 'node_modules/@fontsource-variable/' + font;
  fs.copyFileSync(source + '/files/' + font + '-latin-wght-normal.woff2', out + font + '.woff2');
  fs.copyFileSync(source + '/LICENSE', out + 'licenses/' + font + '.txt');
}
for (const lib of ['world-atlas','flag-icons']) {
  fs.copyFileSync('node_modules/'+lib+'/LICENSE',out+'licenses/'+lib+'.txt');
}
const world = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json'));
const land = feature(world, world.objects.countries);
land.features = land.features.filter(f=>f.id !== '010' && f.properties.name!=='Antarctica');
const projection = geoNaturalEarth1().fitWidth(1100,land);
const path = geoPath(projection).digits(1);
const [[left,top],[right,bottom]] = path.bounds(land);
const map = {
  box:[left,top,right-left,bottom-top].map(Math.round),
  grid:path(geoGraticule().step([30,30])()), countries:{}, labels:{}, flags:[]
};
// Preserve small islands while simplifying the borders at the display resolution.
function simplify(str) {
  return str.replace(/M([^MZ]+)Z/g, (_,s)=>{
    const points=s.split('L').map(p=>p.split(',').map(Number));
    let out = [points[0]];
    for (let i=1;i<points.length-1;i++) {
      const [x,y]=points[i], [a,b]=out.at(-1), [c,d]=points[i+1];
      if ((x-a)**2+(y-b)**2 > .28**2 || points.length<5 ||
          Math.abs((x-a)*(d-b)-(y-b)*(c-a))>.16) out.push([x,y]);
    }
    out.push(points.at(-1));
    return 'M'+out.join('L')+'Z';
  });
}
for (const f of land.features) {
  const code = iso.numericToAlpha2(f.id || '') || (f.properties.name==='Kosovo'?'XK':'XX');
  // Natural Earth groups some separately geocoded overseas territories with mainland features.
  if (['FR','NL'].includes(code)) {
    for (const coordinates of f.geometry.coordinates) {
      const polygon={type:'Polygon',coordinates};
      const [x,y]=geoCentroid(polygon);
      let cc=code;
      if(code==='NL' && x<0) cc='BQ';
      if(code==='FR' && y<30) cc=x>0 ? (y<-15?'RE':'YT') : (y<10?'GF':y<15?'MQ':'GP');
      map.countries[cc]=(map.countries[cc]||'')+simplify(path(polygon));
    }
  } else map.countries[code]=(map.countries[code]||'')+simplify(path(f));
}
const names = ['en','zh-Hans'].map(lang=>new Intl.DisplayNames(lang,{type:'region'}));
for(const cc of [...Object.keys(iso.getAlpha2Codes()),'XK']) {
  const name=cc.toLowerCase()+'.svg';
  const src='node_modules/flag-icons/flags/4x3/'+name;
  if(fs.existsSync(src)){
    fs.copyFileSync(src,out+'flags/'+name);
    map.flags.push(cc);
  }
  map.labels[cc]=names.map(n=>n.of(cc));
}
map.labels.ZZ=['Unknown location','位置未知'];
fs.writeFileSync(out + 'world.js', 'window.WORLD='+JSON.stringify(map)+';\n');
console.log(map.box, Object.keys(map.countries).length,'geometries');
