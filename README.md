# EH Atlas

An interactive snapshot of IPv6 extension header (EH) reachability from [Lost in Transit6](https://anonymous.4open.science/r/Lost-in-Transit6-2027). The survey on **24 September 2026 UTC** covered 678,865 target addresses in 18,296 destination autonomous systems (ASes). Its ordinary reference paths traversed 4,091 intermediate ASes.

## Local preview

Use Node.js 24, npm and Python 3. Run the following commands at the project root and open [the local preview](http://127.0.0.1:8808/).

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

The site also works offline by opening `dist/index.html` with the rest of `dist/` in place. Rebuild after editing `src/` or updating the public inputs in `snapshots/`.

## GitHub Pages

1. Push this directory as the repository root, including `.github/workflows/pages.yml`. The default branch holds the source and aggregate snapshot inputs. Git ignores local builds.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. Allow the built-in Actions token to push to `gh-pages`.
3. If the first push preceded Pages setup, use **Actions → Build and publish EH Atlas → Run workflow** on the default branch.

The [workflow](.github/workflows/pages.yml) builds the site and checks the aggregate counts and browser interactions. Successful default-branch runs update a separate `gh-pages` branch with the tested static files at its root and deploy the same artifact. Unchanged builds skip the branch commit. Pull requests only run checks.

GitHub documents [why a token-generated push alone cannot trigger a Pages build](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). The workflow uses [GitHub's Pages deployment action](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) with the built-in token.

## Explore the snapshot

- **Overview** starts with 128-byte Destination Options (Dst), all three vantage points and all three protocols. Select any measured cell in the header matrix, a point on the length curve or a vantage point bar.
- **World map** groups results by the location of each target IPv6 address. Select a country or territory for its measurements and destination networks. The searchable table also lists small territories and unknown locations.
- **AS explorer** accepts an AS number or an organization name. Selecting a country restricts results to target addresses in that country. The default minimum of 10 applies to the current denominator. The filter can be changed to show small samples.
- **Export CSV** saves all filtered table rows across pages or all 47 variants for the current matrix. The CSV includes the measurement counts. The language switch changes between English and simplified Chinese.

## Reading the results

An EH variant specifies the header type, length and field values. For each variant, one measurement case is a target address tested from one vantage point with one upper-layer protocol. A reply from the destination AS counts as an arrival, including an error reply. A service may still reject a packet. Each variant has 1,270,202 cases across the nine vantage point and protocol combinations.

| Display | Numerator | Denominator |
| --- | --- | --- |
| Reachability | EH arrivals | All selected cases |
| Conditional reachability | Cases where both packets reached the destination AS | Cases where the control reached the destination AS |
| Without EH | Ordinary unpadded packet arrivals | All selected cases |
| Size-matched control | Padded ordinary packet arrivals | All selected cases |

Counts are pooled before division. Comparisons across sites or protocols can involve different target sets. A zero denominator is displayed as a dash. The isolated first fragment has no size-matched control and opens in reachability mode. ESP uses a nominal-size control, so the two packet lengths can differ.

Country and AS results describe **paths to destinations**. The survey selected targets for intermediate AS coverage. A low rate alone cannot identify where loss occurred or establish an operator's policy. A single AS may cover several countries. The worldwide totals include 918 addresses without a country mapping. The survey-wide counts in the overview stay fixed when the filters change.

## Reproduce and verify

The published snapshot contains only aggregate statistics and labels. The AS file encodes rows grouped by destination country, ASN, vantage point and protocol, including small samples. The display threshold is a view filter. Individual IP addresses, traces, packet captures and geolocation databases stay outside the site.

```sh
npm test
```

After building, the data test checks all 138,565 country/AS/VP/protocol rows, verifies the geographic and network totals and checks the published control counts. For the browser checks, install Chromium once.

```sh
npx playwright install --only-shell chromium
npm run test:browser
```

Set `CHROMIUM_PATH` to an existing Chromium executable to use a local installation. Set `SCREENSHOT_DIR` to save the tested views. Set `PREVIEW_URL` to additionally check the served version.

### Rebuild the September data

Only the data builder needs the original survey inputs. Use a trusted local copy of the final AS mapping with its `survey_cache/` and `aggregates/` directories. The geo directory should contain `GeoLite2-Country.mmdb`, `GeoLite2-ASN.mmdb` and `peeringdb_2026_09_05.json`.

```sh
python3 -m pip install -r requirements.txt
python3 scripts/build_snapshot.py --analysis /path/to/analysis --geo /path/to/geo
npm run build
npm test
```

The builder uses the survey's destination ASN for grouping. PeeringDB supplies network names, with GeoLite2 ASN labels matched by number as a fallback. GeoLite2 Country supplies the destination country. The builder checks arrivals and paired counts against `rq1_outcomes_z1.tsv` and `rq1_pairs_z1.tsv` before writing the two public files.

To add a compatible survey, place its public `summary.json` and `networks.json` in `snapshots/YYYY-MM-DD/` and verify its counts. The site build generates the snapshot catalog in reverse date order. The date selector appears when multiple snapshots are available. The included generator is pinned to this survey, including the input checks and the independently measured intermediate AS count.

## Sources

The [Lost in Transit6](https://anonymous.4open.science/r/Lost-in-Transit6-2027) study used [6Travel](https://github.com/ZedongJia/6Travel). Network labels use [PeeringDB](https://www.peeringdb.com/) (5 September 2026) and GeoLite2 ASN (31 August 2026). Destination geolocation uses GeoLite2 Country (28 August 2026). This product includes GeoLite2 data created by MaxMind, available from [MaxMind](https://www.maxmind.com/).

Map boundaries come from [World Atlas](https://github.com/topojson/world-atlas) using [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) at 1:50m scale. The build projects them with D3 Geo. The build bundles notices in `dist/assets/licenses/` for World Atlas, flag-icons, Inter and Manrope.
