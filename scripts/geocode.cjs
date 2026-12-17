// Read distinct IPs over a local pipe. Return a country and an optional AS label.
const maxmind = require('maxmind');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const [country, org] = await Promise.all(['Country', 'ASN'].map(db =>
    maxmind.open(path.join(process.argv[2], 'GeoLite2-' + db + '.mmdb'))));
  const names = Object.create(null);
  const codes = fs.readFileSync(0, 'utf8').trimEnd().split('\n').map(ip => {
    const row = org.get(ip);
    if (row?.autonomous_system_organization) names[row.autonomous_system_number] = row.autonomous_system_organization;
    return country.get(ip)?.country?.iso_code || 'ZZ';
  });
  const dates = [country, org].map(db => db.metadata.buildEpoch.toISOString().slice(0,10));
  process.stdout.write(JSON.stringify({codes, names, dates}));
})();
