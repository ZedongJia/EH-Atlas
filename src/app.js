/* EH Atlas. Every view is addressable with a URL fragment, including on file://. */
(() => {
'use strict';
const $ = s=>document.querySelector(s);
const app = $('#app'), tip=$('#tip'), method=$('#method');
const world = window.WORLD;
const ICONS = {
  overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  world:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 9h18M3 15h18"/>',
  as:'<rect x="9" y="2" width="6" height="6" rx="1.5"/><rect x="2" y="16" width="6" height="6" rx="1.5"/><rect x="16" y="16" width="6" height="6" rx="1.5"/><path d="M12 8v4M5 16v-4h14v4"/>',
  book:'<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14z"/>',
  date:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7.5 2v6m9-6v6M3 11h18"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  up:'<path d="M6 18 18 6H7m11 0v11"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
  reset:'<path d="M4 11a8 8 0 1 1 1.8 6.2M3.5 4.5V11H10"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
  home:'<path d="M3 9V4h5M3 15v5h5m8-16h5v5m0 6v5h-5"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  download:'<path d="M3 15v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5"/>',
  sort:'<path d="m8 3-4 4m4-4 4 4M8 3v17m8 1 4-4m-4 4-4-4m4 4V4"/>',
  lang:'<path d="M2 5h12M8 2v3M5 8q2 5 7 8M12 5q-2 9-9 12m10 4 4.5-12L22 21m-7.5-4h6"/>',
  github:'<path fill="currentColor" stroke="none" d="M12 .8a11.5 11.5 0 0 0-3.63 22.4c.58.1.78-.25.78-.55v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.27-1.68-1.27-1.68-1.05-.72.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.56-.3-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.18-3.1-.11-.3-.51-1.47.12-3.05 0 0 .97-.31 3.16 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.7 5.4-5.26 5.69.42.36.79 1.06.79 2.14v3.18c0 .3.2.66.79.55A11.5 11.5 0 0 0 12 .8Z"/>'
};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
const families={
  DST:['Dst','Destination Options','目的选项'], HBH:['HBH','Hop-by-Hop Options','逐跳选项'],
  AFrag:['Atomic Frag.','Atomic fragment','原子分片'], First:['First Frag.','First fragment only','仅首分片'], Last:['Last Frag.','Last fragment only','仅末分片'],
  RH2:['RH Type 2','Routing Header Type 2','路由报头类型 2'],RH4:['RH Type 4','Routing Header Type 4','路由报头类型 4'],
  RH127:['RH Type 127','Routing Header Type 127','路由报头类型 127'],
  AH:['AH','Authentication Header','认证头'], ESP:['ESP','Encapsulating Security Payload','封装安全载荷'],
  MH:['MH','Mobility Header','移动头'],HIP:['HIP','Host Identity Protocol','主机标识协议'], Shim6:['Shim6','Shim6','Shim6']
};
const protoNames={icmp:'ICMPv6',tcp22:'TCP/22',udp161:'UDP/161'};
const anonymousArtifact='https://anonymous.4open.science/r/Lost-in-Transit6-2027';
const defaults={page:'overview',date:SNAPSHOTS[0],variant:'dst128',site:'*',proto:'*',mode:'paired',cc:'*',asn:'',lang:'en'};
let state, db, data, idx, variant, familyItems, zoom=1, panX=0,panY=0;
let version=0, loading, table, matrixFocus=false;
const t=(en,zh)=>state.lang==='zh'?zh:en;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = new Intl.NumberFormat('en-US');
const fmt=n=>n==null?'—':number.format(n);
function pct(r,digits=1){
  if(r==null)return '—';
  const rounded=(100*r).toFixed(digits);
  const step=Math.pow(10,-digits).toFixed(digits);
  if(r>0&&Number(rounded)===0)return '<'+step+'%';
  if(r<1&&Number(rounded)===100)return '>'+(100-Number(step)).toFixed(digits)+'%';
  return rounded+'%';
}
const ratio=(x,n)=>n?x/n:null;
const country=cc=>cc==='*'?t('Worldwide','全球'):world.labels[cc]?.[state.lang==='zh'?1:0]||cc;
const flag=cc=>world.flags.includes(cc)?`<img class="flag" alt="" src="assets/flags/${cc.toLowerCase()}.svg">`:icon('world',17);
const measure=(row,i=idx)=>db.measure(row,i,state.mode);
const label=f=>['AFrag','First','Last'].includes(f) ? t(families[f][0],families[f][2])
  : f.startsWith('RH') ? t(families[f][0],'RH 类型 '+f.slice(2)) : families[f][0];
const longName=f=>families[f][state.lang==='zh'?2:1];
const vName=(v=variant)=>label(v.family)+' · '+v.size+t(' B',' 字节');
const controlName=(v=variant)=>v.family==='ESP'?t('Nominal-size control','名义长度对照包'):t('Size-matched control','等长对照包');
const unitNote=()=>t('Each target counts once per vantage point and protocol used to test it.','同一目标地址按实际测量的观测点和协议组合分别计数。');
const variantNote=()=>t('An extension header (EH) variant specifies the header type, length and field values.','扩展报头（EH）的类型、长度和字段取值共同确定一种变体。');
const asNote=()=>t('An autonomous system (AS) is a network or group of networks under a common routing policy.','自治系统（AS）是采用统一路由策略的一个或多个网络。');
const asnNote=()=>t('Autonomous system number (ASN)','自治系统编号（ASN）');
function term(text,help){
  return `<button class="term" data-help="${esc(help)}" aria-label="${esc(text)}. ${esc(help)}">${esc(text)}</button>`;
}
const paired=()=>state.mode==='paired';
const metric=()=>paired()?t('Conditional reachability','条件可达率'):t('Reachability','可达率');
const info=()=>`<button class="info" data-action="method" aria-label="${t('Metric definition','指标定义')}">${icon('info',16)}</button>`;
const dateLabel=date=>new Date(date+'T12:00:00Z').toLocaleDateString(t('en-GB','zh-CN'), {day:'numeric', month:'short',year:'numeric',timeZone:'UTC'});
const options=(pairs,v)=>pairs.map(([value,name])=>`<option value="${esc(value)}" ${value===v?'selected':''}>${esc(name)}</option>`).join('');
function change(delta,scroll=false) {
  const next={...state,...delta};
  const query=new URLSearchParams();
  for (const [k,v] of Object.entries(defaults)) if(next[k]!==v) query.set(k,next[k]);
  const hash=query.toString();
  if (hash!==location.hash.slice(1)) history.pushState(null,'',location.pathname+location.search+(hash?'#'+hash:''));
  if(scroll) { window.scrollTo(0,0); zoom=1; panX=panY=0; }
  render();
}
function chooseVariant(v) {
  change({variant:v.id,mode:v.control?state.mode:'raw'});
}
function readState(){
  const qs=new URLSearchParams(location.hash.slice(1));
  state={...defaults};
  for(const key of Object.keys(state)) if(qs.has(key)) state[key]=qs.get(key);
  if(!SNAPSHOTS.includes(state.date)) state.date=defaults.date;
  if(!['overview','world','networks','country','network'].includes(state.page)) state.page='overview';
  if(state.lang!=='zh') state.lang='en';
  if(!['paired','raw'].includes(state.mode)) state.mode='paired';
}
function normalize(){
  idx=data.variants.findIndex(v=>v.id===state.variant);
  if(idx<0) idx=data.variants.findIndex(v=>v.id===defaults.variant);
  if(idx<0) idx=0;
  variant=data.variants[idx];
  state.variant=variant.id;
  if(!variant.control) state.mode='raw';
  familyItems=data.variants.filter(v=>v.family===variant.family);
  if(!data.sites.includes(state.site)) state.site='*';
  if(!data.protocols.includes(state.proto)) state.proto='*';
  if(!data.countries.includes(state.cc)||['overview','world'].includes(state.page)) state.cc='*';
  if(state.page==='country' && state.cc==='*') state.page='world';
  if(state.page!=='network' || !/^[1-9]\d{0,9}$/.test(state.asn)) state.asn='';
  if(state.page==='network'&&!state.asn)state.page='networks';
}
function header(){
  const page=state.page==='country'?'world':state.page==='network'?'networks':state.page;
  const tabs=[['overview','overview',t('Overview','概览')],['world','world',t('World map','世界地图')],['networks','as',t('AS explorer','AS 查询')]];
  $('#header').innerHTML=`<div class="wrap bar">
    <button class="brand" data-page="overview"><img src="assets/mark.svg" alt="">EH Atlas</button>
    <nav>${tabs.map(([name,ic,title])=>`<button data-page="${name}" ${name==='networks'?`title="${t('Explore destination autonomous systems','查询目的自治系统')}"`:''} ${name===page?'aria-current="page"':''}>${icon(ic,17)}${title}</button>`).join('')}</nav>
    <div class="tools"><button data-action="method" aria-label="${t('Methodology','测量方法')}">${icon('book',18)}<span>${t('Methodology','测量方法')}</span></button>
    <button data-action="lang" title="${t('切换中文','English')}">${icon('lang',17)}${t('中文','EN')}</button>
    <a target="_blank" rel="noopener noreferrer" href="${anonymousArtifact}" title="${t('Anonymous repository','匿名仓库')}" aria-label="${t('Lost in Transit6 anonymous repository','Lost in Transit6 匿名仓库')}">${icon('github',20)}</a></div>
  </div>`;
  $('#footer').innerHTML=`<div class="wrap"><div><b>EH Atlas</b> · <a target="_blank" rel="noopener noreferrer" href="${anonymousArtifact}" title="${t('Anonymous repository','匿名仓库')}">Lost in Transit6 ${icon('up',13)}</a> · ${dateLabel(data.date)} UTC</div>
  <div>${t('This product includes GeoLite2 data created by','本项目使用的 GeoLite2 数据来自')} <a href="https://www.maxmind.com/" target="_blank" rel="noopener">MaxMind</a>. ${t('Map data','地图数据')} <a target="_blank" rel="noopener" href="https://www.naturalearthdata.com/">Natural Earth</a>.</div></div>`;
}
function hero(){
  const {page,cc,asn}=state;
  const [ips,ases]=db.coverage('*','*');
  const title={
    overview:t('IPv6 Extension Header Reachability','IPv6 扩展报头可达性'),
    world:t('World map','世界地图'),
    networks:t('Destination AS explorer','目的 AS 查询'),
    country:flag(cc)+country(cc),
    network:'AS'+asn+' <span class="as-name">'+esc(db.names?.[asn]||'')+'</span>'
  }[page];
  const facts=[
    [ips,t('unique IPv6 targets','个不同的 IPv6 目标地址')],
    [ases,term(t('destination ASes','个目的 AS'),asNote()+' '+t('The destination AS contains the target address.','目的 AS 包含目标地址。'))],
    [data.transit,term(t('intermediate ASes','个中间 AS'),asNote()+' '+t('Intermediate ASes lie between the source and destination ASes on the reference paths.','中间 AS 位于参考路径的源 AS 与目的 AS 之间。'))],
    [data.variants.length,term(t('EH variants','种扩展报头变体'),variantNote())],
    [data.sites.length,t('vantage points','个观测点')]
  ];
  let sub={
    overview:facts.map(([n,s])=>`<span><b>${fmt(n)}</b> ${s}</span>`).join(''),
    world:t('Countries and territories are assigned by the location of each target IPv6 address.','按 IPv6 目标地址的地理位置汇总到国家或地区。'),
    networks:t('Find a destination autonomous system (AS) by its number (ASN) or organization name.','按自治系统编号（ASN）或机构名称查找目的自治系统（AS）。'),
    country:t('Observed paths to target addresses geolocated in ','测量目标地址的地理位置为')+country(cc)+t('.','。'),
    network:country(cc)+' · '+t('Measured paths to addresses in this autonomous system (AS).','到达此自治系统（AS）内地址的观测结果。')
  }[page];
  const back=page==='country'?`<button data-page="world" class="back">${icon('back',15)} ${t('All destinations','所有目的地')}</button>`:page==='network'?`<button class="back" data-action="return-as">${icon('back',15)} ${cc==='*'?t('All ASes','所有 AS'):country(cc)}</button>`:'';
  const date=SNAPSHOTS.length===1?`<span class="date">${icon('date',16)}${t('Snapshot','测量快照')} <b>${dateLabel(data.date)}</b></span>`:field('date',t('Snapshot','测量快照'),SNAPSHOTS.map(d=>[d,dateLabel(d)]),data.date);
  return `<section class="hero"><div>${back}<h1>${title}</h1><div class="facts">${sub}</div></div>${date}</section>`;
}
function field(key,title,pairs,value,disabled=false){
  return `<label class="field"><span>${title}</span><div><select id="${key}" data-field="${key}" ${disabled?'disabled':''}>${options(pairs,value)}</select>${disabled?'':icon('down',15)}</div></label>`;
}
function toolbar(){
  const familyChoices=Object.keys(families).map(f=>[f, ['AFrag','First','Last','Shim6'].includes(f)||f.startsWith('RH')?longName(f):label(f)+' · '+longName(f)]);
  const modes=[['paired',t('Conditional reachability','条件可达率')],['raw',t('Reachability','可达率')]];
  const warning=!variant.control?t('The first fragment was sent alone without a size-matched control. Reachability uses all measurement cases.','单独发送的首分片没有长度对照，当前展示全部所选样本的可达率。'):
    variant.family==='ESP'?t('ESP sizes are nominal. The control can be longer by the size of the upper-layer probe.','ESP 使用名义长度，对照包可能多出一个上层探测报文的长度。'):
    variant.family==='RH127'?t('Routing Type 127 is an unassigned type used for comparison.','路由类型 127 是实验对照所用的未分配类型。'):'';
  return `<section class="toolbar" aria-label="${t('Filters','筛选条件')}">
    ${field('family',t('Extension header','扩展报头'),familyChoices,variant.family)}
    ${field('size',t('Header length','报头长度'),familyItems.map(v=>[v.id,v.size+' '+t('bytes','字节')]),state.variant,familyItems.length===1)}
    ${field('site',t('Vantage point','观测点'),[['*',t('All sites','全部观测点')],...data.sites.map(s=>[s,country(s)+' ('+s+')'])],state.site)}
    ${field('proto',t('Upper-layer protocol','上层协议'),[['*',t('All protocols','全部协议')],...data.protocols.map(p=>[p,protoNames[p]])],state.proto)}
    ${field('mode',t('Metric','指标'),variant.control?modes:modes.slice(1),state.mode,!variant.control)}
    <button class="reset" data-action="reset" title="${t('Reset filters','重置筛选')}" aria-label="${t('Reset filters','重置筛选')}">${icon('reset',19)}</button>
  </section>${warning?`<div class="notice">${icon('info',16)}${warning}</div>`:''}`;
}

const palette=['#e1f3fe','#bce7ff','#91d4ff','#64b9fb','#3597ed','#2176e9','#1858d6','#183eae','#122874'];
const noData='#e1e6ee';
const rgb=palette.map(s=>s.slice(1).match(/../g).map(x=>parseInt(x,16)));
function color(rate){
  if(rate==null) return noData;
  const n=rate*(rgb.length-1), a=Math.min(Math.floor(n),rgb.length-2);
  return 'rgb('+rgb[a].map((c,i)=>Math.round(c+(n-a)*(rgb[a+1][i]-c))).join(',')+')';
}
function legend(){
  return `<div class="legend"><span>0%</span><i style="background:linear-gradient(to right,${palette.join(',')})"></i><span>100%</span>
    <span class="nodata"><i></i>${t('No data','无数据')}</span></div>`;
}
const sampleNote=m=>m.den>0&&m.den<10?`<span class="low">${t('Small sample','小样本')} · n = ${m.den}</span>`:'';
function tooltipHTML(title, m, extra='') {
  return `<b>${title}</b><div class="tip-value">${pct(m.rate,2)}</div>
  <div>${m.den?fmt(m.num)+' / '+fmt(m.den)+' '+t('measurement cases','个测量样本'):t('No eligible observations','无符合条件的观测')}</div>${extra}${sampleNote(m)}`;
}
function mapPanel(wide=false){
  const rows=db.summary(state.site,state.proto);
  const geography=Object.entries(world.countries).map(([cc,path])=>{
    const m=measure(rows[cc]);
    return `<path d="${path}" fill="${color(m.rate)}" ${rows[cc]?`data-country="${cc}" aria-label="${country(cc)} ${pct(m.rate)}"`:''}/>`;
  }).join('');
  const [, ,w,h]=world.box;
  const link=wide?`<button class="link" data-action="to-table">${t('Browse destinations','浏览目的地')} ${icon('down',15)}</button>`:`<button class="link" data-page="world">${t('Explore map','展开地图')} ${icon('up',15)}</button>`;
  return `<section class="panel map-panel ${wide?'wide':''}">
    <div class="panel-head"><div><h2>${t('Reachability by destination','按目的地查看可达性')}</h2>
      <p class="case-note"><b>${fmt(rows['*'][0])} ${t('measurement cases','个测量样本')}</b> · ${unitNote()}</p></div>${link}</div>
    <div class="map-area">
      <svg id="map" role="img" aria-label="${metric()} · ${vName()}" viewBox="-12 -8 ${w+24} ${h+16}">
        <g id="land"><path class="grid" d="${world.grid}"/><g class="countries">${geography}</g></g>
      </svg>
      <div class="zoom">${[['plus',t('Zoom in','放大')],['minus',t('Zoom out','缩小')],['home',t('Reset map','复位地图')]].map(([i,title])=>`<button title="${title}" aria-label="${title}" data-action="${i}">${icon(i,16)}</button>`).join('')}</div>
    </div>
    <div class="map-footer">${legend()}<span>${t('Select a country or territory for details','选择国家或地区查看详情')}</span></div>
  </section>`;
}
function currentRow(site=state.site, proto=state.proto){
  return state.asn?db.byAS(site,proto,state.cc).get(Number(state.asn)):db.summary(site,proto)[state.cc];
}
function chart(row){
  const sizes=familyItems;
  if(sizes.length===1) return protocolBars();
  const W=360, left=36, right=W-18, top=13, bottom=100;
  const x=i=>left+(right-left)*i/(sizes.length-1);
  const y=v=>bottom-v*(bottom-top);
  const ms=sizes.map(v=>measure(row,data.variants.indexOf(v)));
  const selected=sizes.indexOf(variant);
  const comparison=!paired()&&variant.control&&row?.[0];
  const controlLine=comparison?'<polyline points="'+ms.map((m,i)=>[x(i),y(m.ctl/m.n)].join(',')).join(' ')+'" fill="none" stroke="#71839a" stroke-dasharray="4 3" stroke-width="1.7" stroke-linejoin="round"/>':'';
  let lines='',markers='',start=-1;
  for(let i=0;i<ms.length;i++){
    const r=ms[i].rate;
    if(r!=null && start===-1) start=i;
    if(start!==-1 && (i===ms.length-1||ms[i+1].rate==null)){
      const coords=ms.slice(start,i+1).map((m,j)=>[x(start+j),y(m.rate)].join(',')).join(' ');
      lines+=`<polygon points="${x(start)},${bottom} ${coords} ${x(i)},${bottom}" fill="url(#chart-fill)"/>
       <polyline points="${coords}" fill="none" stroke="#2266ea" stroke-width="2.4" stroke-linejoin="round"/>`;
      start=-1;
    }
    const sel=selected===i, title=vName(sizes[i])+' · '+pct(r,2);
    markers+=`<g class="point ${sel?'selected':''}" role="button" tabindex="0" data-variant="${sizes[i].id}" aria-label="${title}">
      ${r==null?'':`<circle cx="${x(i)}" cy="${y(r)}" r="${sel?5:3.3}" fill="${sel?'#2164e8':'white'}" stroke="${sel?'white':'#2164e8'}" stroke-width="2" />`}
      <text x="${x(i)}" y="120" text-anchor="middle">${sizes[i].size}</text>
      <rect x="${x(i)-16}" y="0" width="32" height="128" fill="transparent"/>
      </g>`;
  }
  return `<div class="plot"><h3>${t('By header length','按报头长度')} <span>${t('bytes','字节')}</span>${comparison?'<small class="control-line">'+controlName()+'</small>':''}</h3>
    <svg viewBox="0 0 360 128" class="chart" aria-label="${t('Reachability by header length','各长度可达率')}">
    <defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#418dff" stop-opacity=".21"/><stop offset="1" stop-color="#418dff" stop-opacity=".02"/></linearGradient></defs>
    ${[0,.5,1].map(r=>`<path d="M${left},${y(r)}H${right}" stroke="#dbe2ef" stroke-dasharray="${r?'3 3':'none'}"/><text x="0" y="${y(r)+4}">${100*r}%</text>`).join('')}
    ${controlLine}${lines}<path d="M${x(selected)},${top}V${bottom}" stroke="#6b9bfe" stroke-dasharray="3 3"/>${markers}</svg></div>`;
}
function bars(values,site=true){
  return `<div class="bars"><h3>${site?t('By vantage point','按观测点'):t('By protocol','按上层协议')}</h3>${values.map(([key,m])=>{
    const selected=state[site?'site':'proto']===key;
    return `<button class="bar-item ${selected?'active':''}" data-${site?'site':'proto'}="${key}" aria-pressed="${selected}">
      <span>${site?flag(key)+country(key):protoNames[key]}</span>
      <span class="track"><i style="width:${(100*(m.rate||0)).toFixed(3)+'%'}"></i></span><b>${pct(m.rate)}</b>
    </button>`;
  }).join('')}</div>`;
}
function protocolBars(){
  return bars(data.protocols.map(p=>[p,measure(currentRow(state.site,p))]),false);
}
function siteBars(){
  return bars(data.sites.map(s=>[s,measure(currentRow(s))]));
}
function explainRate(m){
  if(!m.n)return t('No measurements for this selection.','此筛选条件下没有测量样本。');
  const num=`<b>${fmt(m.num)}</b>`, den=`<b>${fmt(m.den)}</b>`;
  if(!paired())return t(
    `The packet with the extension header reached the destination AS in ${num} of ${den} measurement cases.`,
    `在 ${den} 个测量样本中，携带扩展报头的包有 ${num} 次到达目的 AS。`);
  const control=controlName();
  if(!m.den)return t(`No destination AS replied to the ${control.toLowerCase()}. The conditional rate is undefined.`,
    `${control}的目的 AS 响应数为 0，无法计算条件可达率。`);
  return t(
    `The ${control.toLowerCase()} reached the destination AS in ${den} cases. In ${num} of those cases, the packet with the extension header also arrived.`,
    `${control}在 ${den} 个样本中到达了目的 AS。其中有 ${num} 个样本的两种包均到达。`);
}
function summaryPanel(){
  const row=currentRow(), m=measure(row);
  return `<aside class="panel stats">
    <div class="metric-head"><h2>${metric()} ${info()}</h2><span class="tag">${vName()}</span></div>
    <div><div class="score">${pct(m.rate,2)} ${sampleNote(m)}</div>
    <p class="desc">${explainRate(m)}</p></div>
    ${chart(row)}${siteBars()}
    </aside>`;
}
function matrix(){
  const row=currentRow();
  const sizes=[...new Set(data.variants.map(v=>v.size))].sort((a,b)=>a-b);
  const familiesInOrder=[...new Set(data.variants.map(v=>v.family))];
  const body=familiesInOrder.map(f=>{
    const cells=sizes.map(size=>{
      const i=data.variants.findIndex(v=>v.size===size&&v.family===f);
      if(i<0) return '<td class="missing"></td>';
      const m=measure(row,i), v=data.variants[i];
      const text=pct(m.rate).replace(/(?:\.0)?%$/,'');
      return `<td><button class="cell ${i===idx?'selected':''}" data-variant="${v.id}" aria-pressed="${i===idx}" aria-label="${vName(v)} ${pct(m.rate)}" style="background:${color(m.rate)};color:${m.rate>.5?'white':'#102744'}">${text}</button></td>`;
    }).join('');
    return `<tr><th scope="row">${term(label(f),longName(f))}</th>${cells}</tr>`;
  }).join('');
  return `<section class="panel matrix">
    <div class="panel-head"><div><h2>${t('Reachability by header type and length','不同报头类型和长度下的可达性')}</h2>
      <p>${metric()} (%) · ${t('Header length in bytes','报头长度以字节为单位')}</p></div>
      ${download('matrix')}</div>
    <div class="scroll"><table><thead><tr><th>${t('Header','报头')}</th>${sizes.map(s=>`<th>${s}</th>`).join('')}</tr></thead>
      <tbody>${body}</tbody></table></div>
    <div class="matrix-foot">${legend()}<span>${t('Blank cells indicate untested combinations. Select a value to update the view.','空白表示未测量，点击数值可切换变体。')}</span></div>
  </section>`;
}
function download(what){
  return `<button class="secondary" data-download="${what}">${icon('download',15)}${t('Export CSV','导出 CSV')}</button>`;
}
function details(){
  const m=measure(currentRow());
  const counters=state.asn?[]:db.coverage(state.site,state.proto,state.cc);
  const items=[
    ...counters.map((n,i)=>[i?t('Destination ASes','目的 AS 数'):t('Unique IPv6 targets','去重后的 IPv6 目标地址'),fmt(n)]),
    [t('Measurement cases','测量样本数'),fmt(m.n)],
    [t('Without EH','不携带扩展报头'),pct(ratio(m.plain,m.n),2),m.n?fmt(m.plain)+' / '+fmt(m.n):''],
    [controlName(),pct(ratio(m.ctl,m.n),2),m.n&&m.ctl!=null?fmt(m.ctl)+' / '+fmt(m.n):''],
    [t('With EH','携带扩展报头'),pct(ratio(m.eh,m.n),2),m.n?fmt(m.eh)+' / '+fmt(m.n):'']
  ];
  return `<section class="panel detail"><h2>${t('Destination AS responses','来自目的 AS 的响应')} ${info()}</h2><div class="detail-grid ${state.asn?'as-grid':''}">
    ${items.map(([name,value,counts])=>`<div><span>${name}</span><b>${value}</b>${counts?`<small>${counts}</small>`:''}</div>`).join('')}
  </div><p>${t('Each percentage counts replies from the destination AS, including errors, across all measurement cases.','各项比例均以全部测量样本为分母。来自目的 AS 的响应均计为到达，包括差错报文。')} ${unitNote()}</p>
  ${familyItems.length>1?protocolBars():''}</section>`;
}

let order='den', desc=true, query='', minN=10, pageNo=0, tableScope='';
const PAGE_SIZE=15;
function resetTable(){
  const scope=state.page+'-'+state.cc;
  if (scope!==tableScope){
    order='den';desc=true;query='';minN=state.page==='world'?1:10;pageNo=0;tableScope=scope;
  }
}
function makeTable(byCountry){
  const list=[];
  if(byCountry) {
    for(const [cc,row] of Object.entries(db.summary(state.site,state.proto))){
      if(cc==='*')continue;
      const [targets,ases]=db.coverage(state.site,state.proto,cc);
      list.push({key:cc,name:country(cc),targets,ases,...measure(row)});
    }
  }else{
    for(const [asn,row] of db.byAS(state.site,state.proto,state.cc)){
      list.push({key:asn,name:db.names[asn]||'',...measure(row)});
    }
  }
  for(const item of list) {
    item.search=(item.key+' '+item.name+' '+(byCountry?world.labels[item.key].join(' '):'AS'+item.key)).toLowerCase();
    item.plainRate=ratio(item.plain,item.n);
    item.controlRate=ratio(item.ctl,item.n);
    item.ehRate=ratio(item.eh,item.n);
  }
  table={byCountry,list};
}
function tableShell(byCountry=false){
  const prompt=byCountry?t('Country, territory or code','国家、地区或代码'):t('AS number or organization','自治系统编号或机构名称');
  const locations=data.countries.map(cc=>[cc,country(cc)]).sort((a,b)=>a[1].localeCompare(b[1]));
  const select=state.page==='networks'?`<label class="inline-field"><span>${t('Destination','目的地')}</span><select data-field="cc" id="cc">${options([['*',country('*')],...locations],state.cc)}</select></label>`:'';
  return `<section class="panel table-panel" id="ranking">
    <div class="panel-head"><div><h2>${byCountry?t('Countries and territories','国家和地区'):t('Destination networks','目的网络')} <span id="result-count"></span></h2>
      <p>${paired()?t('Conditional reachability is the share of control arrivals for which the packet with the extension header (EH) also arrived.','条件可达率表示对照包到达目的 AS 的样本中，携带扩展报头（EH）的包也到达的比例。'):t('Reachability is the share of measurement cases where the packet with the extension header (EH) reached the destination AS.','可达率表示携带扩展报头（EH）的包到达目的 AS 的样本占全部测量样本的比例。')} ${state.page==='networks'?unitNote():''}</p></div>${download('table')}</div>
    <div class="table-controls"><label class="search">${icon('search',17)}<input type="search" value="${esc(query)}" placeholder="${prompt}" aria-label="${prompt}" id="search"></label>
    ${select}
    <label class="inline-field"><span>${t('Minimum','最少')} ${paired()?t('control arrivals','对照可达数'):t('cases','样本数')}</span><select id="min">${options([0,1,10,50,100,1000].map(n=>[n,n?fmt(n):t('All','全部')]),minN)}</select></label></div>
    <div id="results"></div>
  </section>`;
}
function drawTable(){
  if(!$('#results')||!table)return;
  const {byCountry,list}=table;
  if(!paired()&&order==='den')order='n';
  const q=query.toLowerCase().trim().replace(/^as\s+(\d+)/,'as$1');
  const items=list.filter(r=>(r.den||0)>=minN && r.search.includes(q));
  items.sort((a,b)=>{
    const x=a[order],y=b[order];
    if(x==null||y==null)return (x==null)-(y==null);
    const cmp=typeof x==='string'?x.localeCompare(y):x-y;
    return cmp*(desc?-1:1)||b.n-a.n;
  });
  table.visible=items;
  const totalPages=Math.max(1,Math.ceil(items.length/PAGE_SIZE));
  pageNo=Math.max(0,Math.min(pageNo,totalPages-1));
  const cols=[
    ...(byCountry?[['name',t('Destination','目的地')],['targets',t('Unique targets','去重目标数')],['ases',t('Destination ASes','目的 AS 数'),asNote()]]:[['key','ASN',asnNote()],['name',t('Organization','机构名称')]]),
    ['n',t('Measurement cases','测量样本数'),unitNote()],
    ['plainRate',t('Without EH','不携带 EH'),t('Ordinary IPv6 packets without an extension header (EH) or added padding.','普通 IPv6 包，不携带扩展报头（EH），也没有额外填充。')],
    ...(variant.control?[['controlRate',controlName(),variant.family==='ESP'?t('The control uses the nominal ESP size. Total lengths can differ.','对照包对应 ESP 的名义长度，两种包的总长度可能不同。'):t('An ordinary packet padded to the same total length as the packet with the extension header.','通过填充载荷，使普通包与携带扩展报头的包总长度相同。')]]:[]),
    ...(paired()?[['ehRate',t('With EH','携带 EH'),t('Share of all cases where the packet with the extension header reached the destination AS.','携带扩展报头的包到达目的 AS 的样本数占所有样本的比例。')]]:[]),
    ['num',paired()?t('Both arrived','均到达'):t('EH arrivals','EH 到达数')], ...(paired()?[['den',t('Control arrivals','对照到达数')]]:[]),
    ['rate',metric()]
  ];
  const rateColumns=['plainRate','controlRate','ehRate','rate'];
  const head=cols.map(([key,title,help])=>`<th ${key===order?'aria-sort="'+(desc?'descending':'ascending')+'"':''}><button data-sort="${key}" ${help?`data-help="${esc(help)}"`:''}><span>${title}${rateColumns.includes(key)?' (%)':''}</span> ${key===order?(desc?'↓':'↑'):icon('sort',12)}</button></th>`).join('');
  const body=items.slice(pageNo*PAGE_SIZE,(pageNo+1)*PAGE_SIZE).map(r=>{
    const action=byCountry?`data-country="${r.key}"`:`data-asn="${r.key}"`;
    const leading=byCountry?`<td><button class="link" ${action}>${flag(r.key)}${esc(r.name)}</button></td><td>${fmt(r.targets)}</td><td>${fmt(r.ases)}</td>`:
      `<td><button class="link" ${action}>AS${r.key}</button></td><td class="org" title="${esc(r.name)}">${esc(r.name)||'—'}</td>`;
    return `<tr ${action}>${leading}<td>${fmt(r.n)}</td><td>${pct(r.plainRate)}</td>${variant.control?`<td>${pct(r.controlRate)}</td>`:''}
      ${paired()?`<td>${pct(r.ehRate)}</td>`:''}<td>${fmt(r.num)}</td>${paired()?`<td>${fmt(r.den)}</td>`:''}
      <td><span class="rate"><i style="background:${color(r.rate)}"></i>${pct(r.rate,2)}${r.den>0&&r.den<10?'<sup>*</sup>':''}</span></td></tr>`;
  }).join('');
  $('#result-count').textContent=fmt(items.length)+' / '+fmt(list.length);
  $('#results').innerHTML=`<div class="scroll"><table class="ranking ${byCountry?'':'net'}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
    ${items.length===0?`<div class="status">${t('No matching results. Try a smaller minimum or another search.','无匹配结果，请降低最小样本数或修改搜索词。')}</div>`:''}
    <div class="pagination"><span>${minN<10?t('* Fewer than 10 eligible cases.','* 分母少于 10。'):''}</span>
    <div><button class="secondary" data-turn="-1" aria-label="${t('Previous','上一页')}" ${pageNo?'':'disabled'}>${icon('back',15)}</button>
    <b>${pageNo+1} / ${totalPages}</b>
    <button class="secondary" data-turn="1" aria-label="${t('Next','下一页')}" ${pageNo+1===totalPages?'disabled':''}>${icon('arrow',15)}</button></div></div>`;
}
function exportCSV(what){
  const rows=[['date_utc','site','protocol','country','asn','label','header','length_bytes','cases','ordinary_arrivals','eh_arrivals','length_control_arrivals','both_arrivals','metric','numerator','denominator','percent']];
  function add(cc,asn,name,v,m){
    rows.push([data.date,state.site,state.proto,cc,asn,name,v.family,v.size,m.n,m.plain,m.eh,m.ctl,m.both,state.mode,m.num,m.den,m.rate==null?'':(m.rate*100).toFixed(6)]);
  }
  if(what==='matrix'){
    const row=currentRow();
    data.variants.forEach((v,i)=>add(state.cc,state.asn||'*',state.asn?db.names[state.asn]:country(state.cc),v,measure(row,i)));
  }else{
    for(const it of table.visible) add(table.byCountry?it.key:state.cc,table.byCountry?'*':it.key,it.name,variant,it);
  }
  function csv(s){
    let text=String(s??'');
    if(/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  link.download=['eh-atlas',data.date,state.page,what,state.variant,state.mode].join('-')+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function showMethods(){
  const [addresses,ases]=db.coverage('*','*');
  method.innerHTML=`<div class="panel-head"><h2>${t('About this snapshot','关于测量快照')}</h2><button data-action="close" aria-label="${t('Close','关闭')}">${icon('close')}</button></div>
    <div class="prose"><p>${t('On '+dateLabel(data.date)+' UTC, the Lost in Transit6 study tested 47 IPv6 extension header (EH) variants from China, France and the United States. The survey covered '+fmt(addresses)+' selected IPv6 addresses in '+fmt(ases)+' destination autonomous systems (ASes). Reference paths traversed '+fmt(data.transit)+' intermediate ASes.',
      'Lost in Transit6 于 '+dateLabel(data.date)+'（UTC）从中国、法国和美国三个观测点测量了 47 种 IPv6 扩展报头（EH）变体。'+fmt(addresses)+' 个目标地址位于 '+fmt(ases)+' 个目的自治系统（AS）中，普通参考路径覆盖 '+fmt(data.transit)+' 个中间 AS。')}</p>
    <p>${variantNote()} ${t('For example, RH Type 4 and RH Type 127 are routing headers with different Routing Type values. Both were tested at 24 bytes.','例如，RH 类型 4 和 RH 类型 127 采用不同的路由类型字段值。两者均测试了 24 字节的报头。')}</p>
    <h3>${t('What counts as an arrival?','如何判断到达？')}</h3>
    <p>${t('A reply from within the destination AS counts as an arrival, including router replies and error messages. This measures evidence of reaching the AS. A service can still reject the packet.','来自目的 AS 内部的响应均视为到达，包括路由器响应和差错报文。它表明探测包到达了目的 AS，目标服务仍可能拒绝该报文。')}</p>
    <p>${t('Each case represents a target address, a vantage point and a protocol. The same address can contribute to several cases. The site pools counts across selected groups before computing percentages.','每个样本是一组目标地址、观测点与上层协议。同一地址在不同组会重复计入。合并各组时先累加计数，再计算比例。')}</p>
    <h3>${t('Comparing packets','报文对照')}</h3>
    <p>${t('“Without EH” refers to an ordinary IPv6 packet. The size-matched control adds padding to that packet so its total length matches the packet with the extension header.','“不携带 EH”指普通 IPv6 包。等长对照包在普通包的载荷中添加填充，使它与携带扩展报头的包总长度相同。')}</p>
    <h3>${t('Two ways to read the map','地图的两种读法')}</h3>
    <p><b>${t('Conditional reachability.','条件可达率。')}</b> ${t('The fraction of control arrivals for which the corresponding EH packet also reached the destination AS.','在对照包到达目的 AS 的样本中，携带 EH 的包也到达该 AS 的比例。')}</p>
    <p><b>${t('Reachability.','可达率。')}</b> ${t('EH arrivals divided by all measurement cases, including cases without a reply. The ordinary packet and control columns use the same denominator.','携带 EH 的包到达目的 AS 的样本数除以所选样本总数。普通包与对照包两列也以所选样本总数为分母，包含无响应样本。')}</p>
    <p>${t('The isolated first fragment has no size-matched control. ESP uses a nominal size, so the total packet lengths can differ. A dash indicates missing or inapplicable data.','仅发送首分片时没有等长对照包。ESP 采用名义长度，其对照包与探测包的总长度可能不同。横线表示缺少数据或不适用。')}</p>
    <h3>${t('Coverage and interpretation','覆盖与解释')}</h3>
    <p>${t('Targets were selected to cover intermediate ASes. Sites and protocols have different target sets. Percentages describe these measured paths. A missing reply alone does not establish a drop location or a filtering policy.','目标选取优先覆盖中间 AS，各观测点与协议对应的目标集合存在差异。比例刻画这批实测路径。单凭缺少响应无法判定丢包位置或网络策略。')}</p>
    <p>${t('The map groups destination addresses by GeoLite2 Country. One AS can span multiple countries. Unknown locations count toward worldwide totals. Use the table to find territories too small to select on the map.','地图通过 GeoLite2 Country 确定每个目标地址的位置，同一 AS 可分布于多个国家。位置未知的样本计入全球汇总，地图上难以点选的小地区可通过表格查询。')}</p>
    <h3>${t('Sources','数据来源')}</h3><p><a href="${anonymousArtifact}" title="${t('Anonymous repository','匿名仓库')}" rel="noopener noreferrer" target="_blank">Lost in Transit6</a> ·
    <a target="_blank" rel="noopener" href="https://github.com/ZedongJia/6Travel">6Travel</a> ·
    <a target="_blank" rel="noopener" href="https://www.peeringdb.com/">PeeringDB</a> (2026-09-05) ·
    <a target="_blank" rel="noopener" href="https://www.maxmind.com/">GeoLite2</a> (Country ${data.geoDates[0]}, ASN ${data.geoDates[1]}) ·
    <a href="https://github.com/topojson/world-atlas" target="_blank" rel="noopener">World Atlas</a></p></div>`;
  method.showModal();
}

function hideTip(){tip.hidden=true;}
function showTip(el,x,y){
  let html;
  const {country:cc,variant:id,site,proto,help}=el.dataset;
  if(help){
    html=esc(help);
  }else if(cc){
    const row=db.summary(state.site,state.proto)[cc];
    const [ips,ases]=db.coverage(state.site,state.proto,cc);
    html=tooltipHTML(flag(cc)+country(cc),measure(row),`<div>${fmt(ips)} ${t('unique targets','个不同的目标地址')} · ${fmt(ases)} ${t('destination ASes','个目的 AS')}</div>`);
  }else if(id){
    const i=data.variants.findIndex(v=>v.id===id),v=data.variants[i];
    const m=measure(currentRow(),i);
    const extra=!paired() && v.control ? '<div>'+controlName(v)+' '+pct(ratio(m.ctl,m.n),2)+'</div>':'';
    html=paired()&&!v.control?t('First fragment only. Select to view reachability across all cases.','仅首分片。点击查看全部样本的可达率。'):tooltipHTML(longName(v.family)+' · '+v.size+' B',m,extra);
  }else if(site||proto){
    html=tooltipHTML(site?country(site):protoNames[proto],measure(currentRow(site||state.site,proto||state.proto)));
  }else return;
  if(tip.target!==el||tip.hidden){tip.innerHTML=html;tip.target=el;}
  tip.hidden=false;
  tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,x+14))+'px';
  tip.style.top=Math.max(8,y+tip.offsetHeight+20>innerHeight?y-tip.offsetHeight-12:y+15)+'px';
}
function updateMap(){
  const target=$('#land');
  if(!target)return;
  panX=Math.max(-550*(zoom-1),Math.min(550*(zoom-1),panX));
  panY=Math.max(-244*(zoom-1),Math.min(244*(zoom-1),panY));
  target.setAttribute('transform',`translate(${panX+550} ${panY+244}) scale(${zoom}) translate(-550 -244)`);
  $('#map').classList.toggle('zoomed',zoom>1);
  $('[data-action="minus"]').disabled=zoom<=1;
  $('[data-action="plus"]').disabled=zoom>=8;
}
function mapEvents(){
  const map=$('#map'); if(!map)return;
  updateMap();
  let start,dragging=false;
  map.onpointerdown=e=>{
    if(zoom<=1||e.button!==0)return;
    start={x:e.clientX,y:e.clientY,px:panX,py:panY};
  };
  map.addEventListener('pointermove',e=>{
    if(!start)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(!dragging&&Math.hypot(dx,dy)<4)return;
    if(!dragging)map.setPointerCapture(e.pointerId);
    dragging=true;
    hideTip();
    e.stopPropagation();
    const scale=map.getScreenCTM().a;
    panX=start.px+dx/scale;panY=start.py+dy/scale;
    updateMap();
  });
  const done=()=>{start=null;setTimeout(()=>{dragging=false;},0);};
  map.onpointerup=map.onpointercancel=map.onpointerleave=done;
  map.addEventListener('click',e=>{if(dragging)e.stopPropagation();},true);
}
const tipQuery='.countries [data-country],[data-variant],.bar-item,[data-help]';
app.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch')return;
  const el=e.target.closest(tipQuery); if(el) showTip(el,e.clientX,e.clientY);else hideTip();
});
app.addEventListener('focusin',e=>{
  const el=e.target.closest(tipQuery);
  if(!el||!el.matches(':focus-visible'))return;
  const r=el.getBoundingClientRect();showTip(el,r.x+r.width/2,r.y);
});
app.addEventListener('focusout',hideTip);
app.addEventListener('pointerleave',hideTip);
window.addEventListener('scroll',hideTip,{passive:true});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')hideTip();
  if(e.target.matches('g.point')&&['Enter',' '].includes(e.key)){
    e.preventDefault();chooseVariant(data.variants.find(v=>v.id===e.target.dataset.variant));
  }
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button,[data-country],[data-asn],g.point');
  if(el?.classList.contains('term')){
    const r=el.getBoundingClientRect();
    showTip(el,r.x+r.width/2,r.bottom);
    return;
  }
  hideTip();
  if(!el)return;
  const d=el.dataset;
  if(d.action){
    switch(d.action){
    case 'reset': change({variant:defaults.variant,site:'*',proto:'*',mode:'paired'});break;
    case 'lang': change({lang:t('zh','en')});break;
    case 'method': showMethods();break;
    case 'close': method.close();break;
    case 'plus':case 'minus':case 'home':{
      const prev=zoom;
      zoom=d.action==='home'?1:Math.max(1,Math.min(8,zoom*(d.action==='plus'?1.6:1/1.6)));
      panX*=zoom/prev;panY*=zoom/prev;updateMap();break;
    }
    case 'to-table':$('#ranking')?.scrollIntoView({block:'start'});$('#search')?.focus({preventScroll:true});break;
    case 'return-as':change({page:state.cc==='*'?'networks':'country',asn:''},true);break;
    }
  }else if(d.page) change({page:d.page,cc:'*',asn:''},true);
  else if(d.variant){
    const item=data.variants.find(v=>v.id===d.variant);
    matrixFocus=el.classList.contains('cell');chooseVariant(item);
  }else if(d.site)change({site:state.site===d.site?'*':d.site});
  else if(d.proto)change({proto:state.proto===d.proto?'*':d.proto});
  else if(d.country)change({page:'country',cc:d.country,asn:''},true);
  else if(d.asn)change({page:'network',asn:d.asn},true);
  else if(d.download)exportCSV(d.download);
  else if(d.sort){
    desc=order===d.sort?!desc:!['key','name'].includes(d.sort);
    order=d.sort;pageNo=0;drawTable();
  }else if(d.turn){pageNo+=Number(d.turn);drawTable();$('#ranking').scrollIntoView({block:'start'});}
});
method.addEventListener('click',e=>{if(e.target===method && (e.clientX<method.getBoundingClientRect().left||e.clientX>method.getBoundingClientRect().right||e.clientY<method.getBoundingClientRect().top||e.clientY>method.getBoundingClientRect().bottom))method.close();});
app.addEventListener('change',e=>{
  if(e.target.id==='min'){minN=Number(e.target.value);pageNo=0;drawTable();return;}
  const key=e.target.dataset.field, value=e.target.value;
  if(key==='family'){
    const candidates=data.variants.filter(v=>v.family===value);
    chooseVariant(candidates.find(v=>v.size===variant.size)||candidates[0]);
  }else if(key==='size')chooseVariant(data.variants.find(v=>v.id===value));
  else if(key) change({[key]:value});
});
app.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;pageNo=0;drawTable();}});
async function render(){
  const current=++version;
  hideTip();
  readState();
  document.documentElement.lang=t('en','zh-Hans');
  try {
    if(data?.date!==state.date){
      const date=state.date;
      if(loading?.date!==date) loading={date,promise:AtlasStore.loadScript('data/'+date+'/summary.js')};
      await loading.promise;
      if(current!==version)return;
      data=window.ATLAS;db=new AtlasStore.Store(data);
    }
    normalize();
    resetTable();table=null;
    header();
    const {page}=state;
    const showAS=['country','networks','network'].includes(page);
    if(showAS&&!db.networks){
      app.innerHTML=hero()+toolbar()+`<section class="panel status">${t('Loading destination networks…','加载目的网络…')}</section>`;
      await db.prepareAS();
      if(current!==version)return;
    }
    let body;
    if(page==='overview')body=`<div class="dashboard">${mapPanel()}${summaryPanel()}</div>${matrix()}`;
    if(page==='world'){
      makeTable(true);
      body=mapPanel(true)+tableShell(true);
    }
    if(page==='networks'){
      makeTable(false);body=tableShell();
    }
    if(page==='network'||page==='country'){
      body=`<div class="dashboard detail-row">${details()}${summaryPanel()}</div>`;
      if(page==='country'){makeTable(false);body+=tableShell();}
      body+=matrix();
    }
    const previous=$('.matrix .scroll')?.scrollLeft||0;
    app.innerHTML=hero()+toolbar()+body;
    if($('.matrix .scroll'))$('.matrix .scroll').scrollLeft=previous;
    mapEvents();drawTable();
    if(matrixFocus){
      const selected=$('.cell.selected');
      selected?.focus({preventScroll:true});
      $('.dashboard')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      matrixFocus=false;
    }
  }catch(err){
    console.error(err);
    app.innerHTML=`<section class="panel status">${t('Unable to read this snapshot. Open the complete docs folder in a current browser.','无法读取快照，请用新版浏览器打开完整的 docs 目录。')} <br>${esc(err.message)}</section>`;
  }
}
window.addEventListener('popstate',render);
render();
})();
