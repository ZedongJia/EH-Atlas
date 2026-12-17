// Check the public files independently of the private paper inputs.
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import fs from 'node:fs';
globalThis.window={};
await import('../dist/data/catalog.js');
await import('../dist/store.js');
await import('../dist/assets/world.js');
const {WORLD,SNAPSHOTS,AtlasStore}=window;
for(const date of SNAPSHOTS){
  assert.match(date,/^\d{4}-\d\d-\d\d$/);
  await import('../dist/data/'+date+'/summary.js');
  await import('../dist/data/'+date+'/networks.js');
  const {ATLAS:data, ATLAS_AS:net}=window;
  const store=new AtlasStore.Store(data);
  assert.equal(data.date,date);
  assert.equal(data.samples.length,data.sites.length*data.protocols.length);
  assert.equal(data.samples.length,net.chunks.length);
  assert.equal(new Set(data.variants.map(v=>v.id)).size,data.variants.length);
  assert.equal(Object.values(net.names).filter(n=>/[\w.+-]+@[\w.-]+\.[a-z]+|(?:[0-9a-f]{1,4}:){3}/i.test(n)).length,0);
  for(const cc of data.countries){
    assert.ok(WORLD.labels[cc],cc);
    if(WORLD.flags.includes(cc)) assert.ok(fs.existsSync('dist/assets/flags/'+cc.toLowerCase()+'.svg'));
  }
  store.networks=net.chunks.map(chunk=>{
    const raw=gunzipSync(Buffer.from(chunk,'base64'));
    return new Uint32Array(raw.buffer,raw.byteOffset,raw.length/4);
  });
  const sum=(values)=>{
    const total=store.empty();
    for(const row of values) {
      assert.equal(row.length,store.width);
      for(let j=0;j<store.width;j++)total[j]+=row[j];
    }
    return total;
  };
  let groups=0;
  store.networks.forEach((chunk,k)=>{
    const width=store.width+2;
    assert.equal(chunk.length%width,0);
    const byCountry={},keys=new Set();
    for(let i=0;i<chunk.length;i+=width){
      const cc=data.countries[chunk[i]],asn=chunk[i+1];
      assert.ok(cc && asn>0);
      assert.ok(!keys.has(cc+asn));
      keys.add(cc+asn);
      const row=chunk.subarray(i+2,i+width);
      (byCountry[cc]||=[]).push(row);
      const n=row[0];
      assert.ok(row[1]<=n && n>0);
      for(let k=2;k<row.length;k+=3){
        const eh=row[k],ctl=row[k+1],both=row[k+2];
        assert.ok(both<=eh && both<=ctl && eh+ctl-both<=n);
      }
    }
    groups+=keys.size;
    for(const [cc,values] of Object.entries(byCountry)){
      assert.deepEqual([...sum(values)],data.samples[k].rows[cc]);
    }
    assert.equal(Object.keys(byCountry).length+1,Object.keys(data.samples[k].rows).length);
  });
  for (const site of ['*',...data.sites]) {
    for(const proto of ['*',...data.protocols]){
      const rows=store.summary(site,proto),global=rows['*'];
      const regional=Object.keys(rows).filter(cc=>cc!=='*');
      const [targets,ases]=store.coverage(site,proto);
      assert.deepEqual(sum(regional.map(cc=>rows[cc])),global);
      assert.equal(regional.reduce((n,cc)=>n+store.coverage(site,proto,cc)[0],0),targets);
      const networks=store.byAS(site,proto);
      assert.equal(networks.size,ases);
      assert.deepEqual(sum(networks.values()),global);
    }
  }
  for(const cc of data.countries){
    const networks=store.byAS('*','*',cc);
    assert.deepEqual(sum(networks.values()),store.summary('*','*')[cc]);
    assert.equal(networks.size,store.coverage('*','*',cc)[1]);
  }
  if(date==='2026-09-24'){
    assert.equal(data.variants.length,47);
    assert.deepEqual(store.coverage('*','*'),[678865,18296]);
    assert.deepEqual(store.coverage('*','*','ZZ'),[918,77]);
    const m=store.measure(store.summary('*','*')['*'],data.variants.findIndex(v=>v.id==='dst128'),'paired');
    assert.deepEqual([m.n,m.eh,m.ctl,m.both],[1270202,768669,1207986,757516]);
    const f=store.measure(store.summary('FR','icmp')['*'],data.variants.findIndex(v=>v.id==='dst256'),'raw');
    assert.deepEqual([f.n,f.eh,f.ctl,f.both],[176374,40681,170721,40208]);
    const missing=store.measure(store.summary('*','*')['*'],data.variants.findIndex(v=>v.id==='frag_first'),'paired');
    assert.equal(missing.rate,null);
    assert.equal(missing.ctl,null);
  }
  console.log(date,groups,'country/AS/VP/protocol rows passed. Verified all regional sums, AS counts, control pairs and site/protocol combinations.');
}
