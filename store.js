/* Integer counts only. Rates are calculated after combining the selected observations. */
(() => {
  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = path;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Cannot open ' + path));
      document.head.append(s);
    });
  }

  async function unpack(base64) {
    const bytes = typeof Uint8Array.fromBase64 === 'function'
      ? Uint8Array.fromBase64(base64)
      : Uint8Array.from(atob(base64), x => x.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const buffer = await new Response(stream).arrayBuffer();
    if (new Uint8Array(new Uint32Array([1]).buffer)[0] !== 1) {
      const view = new DataView(buffer);
      for (let i=0; i<buffer.byteLength; i+=4) view.setUint32(i, view.getUint32(i, true), false);
    }
    return new Uint32Array(buffer);
  }

  class Store {
    constructor(snapshot) {
      this.data = snapshot;
      this.width = 2 + 3 * snapshot.variants.length;
      this.summaries = new Map();
      this.perAS = new Map();
    }
    matches(sample, site, proto) {
      return (site === '*' || site === sample.site) && (proto === '*' || proto === sample.proto);
    }
    empty() { return new Uint32Array(this.width); }
    summary(site, proto) {
      const key = site+'/'+proto;
      if (!this.summaries.has(key)) {
        const rows = {};
        for (const sample of this.data.samples) {
          if (!this.matches(sample, site, proto)) continue;
          for (const [cc, values] of Object.entries(sample.rows)) {
            const row = rows[cc] ||= this.empty();
            for (let i=0; i<this.width; ++i) row[i] += values[i];
          }
        }
        this.summaries.set(key, rows);
      }
      return this.summaries.get(key);
    }
    coverage(site, proto, cc='*') {
      return this.data.coverage[site+'/'+proto][cc] || [0,0];
    }
    measure(row, index, mode) {
      const i = 2 + 3*index;
      const n = row?.[0] || 0, plain = row?.[1] || 0, eh = row?.[i] || 0;
      const controlled = this.data.variants[index].control;
      const ctl = controlled ? row?.[i+1] || 0 : null;
      const both = controlled ? row?.[i+2] || 0 : null;
      const num = mode==='paired' ? both : eh;
      const den = mode==='paired' ? ctl : n;
      return {n, plain, eh, ctl, both, num, den, rate:den ? num/den : null};
    }
    async prepareAS() {
      if (!this.preparing) this.preparing = this.loadNetworks();
      await this.preparing;
    }
    async loadNetworks() {
      await loadScript('data/'+this.data.date+'/networks.js');
      this.names = window.ATLAS_AS.names;
      const chunks = window.ATLAS_AS.chunks;
      this.networks = await Promise.all(chunks.map(unpack));
      delete window.ATLAS_AS;
    }
    // Cache one selected slice. Each AS has one row even when it spans several countries.
    byAS(site, proto, cc='*') {
      const key = [site,proto,cc].join('/');
      if (this.perAS.has(key)) return this.perAS.get(key);
      const rows = new Map(), country = this.data.countries.indexOf(cc);
      this.networks.forEach((chunk,k) => {
        if (!this.matches(this.data.samples[k], site, proto)) return;
        for (let pos=0;pos<chunk.length;pos+=this.width+2) {
          if (cc !== '*' && chunk[pos] !== country) continue;
          const asn = chunk[pos+1];
          let row = rows.get(asn);
          if (!row) {
            row = this.empty();
            rows.set(asn,row);
          }
          for (let i=0;i<this.width;i++) row[i] += chunk[pos+2+i];
        }
      });
      if (this.perAS.size >= 4) this.perAS.delete(this.perAS.keys().next().value);
      this.perAS.set(key,rows);
      return rows;
    }
  }
  window.AtlasStore = {Store, loadScript};
})();
