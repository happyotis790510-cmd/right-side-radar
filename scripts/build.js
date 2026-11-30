// 實價雷達 — 每日更新資料（GitHub Actions 執行）
// 產出 docs/data.json、docs/meta.json、docs/todo-gemini.txt
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const R = require('./lib.js');

const ROOT = path.join(__dirname, '..');
const CACHE = path.join(ROOT, '.cache');
const DOCS = path.join(ROOT, 'docs');
fs.mkdirSync(CACHE, { recursive: true });

// 範圍：新北 中和/永和/新店、台北 松山/信義/大安/文山（之後要加區，改這裡）
const NTPC = { '65000030': '中和區', '65000040': '永和區', '65000060': '新店區' };
const TPE = { '63000010': '松山區', '63000020': '信義區', '63000030': '大安區', '63000080': '文山區' };
const LVR_CITY = { f: Object.values(NTPC), a: Object.values(TPE) };
const YEARS = 2; // 抓最近幾年

const URL_NTPC = 'https://data.ntpc.gov.tw/api/datasets/d7b568ab-3819-40c8-a6e7-a6b199443101/csv/file';
const URL_TPE = 'https://data.taipei/api/dataset/b7c8e724-1e98-45ee-a0bd-f3840623ed97/resource/ce76ca0c-7f94-4935-ab47-1d2a41ca2abb/download';
const LVR = 'https://plvr.land.moi.gov.tw';

function download(url, file, maxAgeH) {
  if (fs.existsSync(file) && maxAgeH && (Date.now() - fs.statSync(file).mtimeMs) / 36e5 < maxAgeH) return true;
  try {
    execFileSync('curl', ['-sSL', '--fail', '--retry', '3', '--retry-delay', '5', '--max-time', '600',
      '-A', 'Mozilla/5.0 (radar-bot; open data)', '-o', file + '.part', url], { stdio: 'inherit' });
    fs.renameSync(file + '.part', file);
    return true;
  } catch (e) {
    console.warn('下載失敗', url);
    return false;
  }
}

function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return {};
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString('utf8');
    const lnl = buf.readUInt16LE(off + 26), lel = buf.readUInt16LE(off + 28);
    const data = buf.slice(off + 30 + lnl + lel, off + 30 + lnl + lel + csize);
    out[name] = () => (method === 0 ? data : zlib.inflateRawSync(data)).toString('utf8');
    p += 46 + nl + el + cl;
  }
  return out;
}

function seasonsBack(years) {
  const now = new Date(Date.now() + 8 * 36e5);
  let y = now.getUTCFullYear() - 1911, q = Math.floor(now.getUTCMonth() / 3) + 1;
  const list = [];
  for (let i = 0; i < years * 4 + 1; i++) {
    q--; if (q === 0) { q = 4; y--; }
    list.push(y + 'S' + q);
  }
  return list;
}

// ---------- 1. 門牌座標 ----------
const idx = R.makeIndex();
function loadAddr(file, codes, cols) {
  const txt = fs.readFileSync(file, 'utf8');
  let pos = txt.indexOf('\n') + 1, n = 0;
  while (pos < txt.length) {
    let e = txt.indexOf('\n', pos); if (e < 0) e = txt.length;
    const line = txt.slice(pos, e).replace(/\r$/, ''); pos = e + 1;
    const p = line.split(',');
    const dist = codes[p[1]];
    if (!dist) continue;
    R.addPoint(idx, dist, p[cols.road], p[cols.lane], p[cols.alley], p[cols.num], p[cols.x], p[cols.y]);
    if (p[cols.area]) R.addPoint(idx, dist, p[cols.road] + p[cols.area], p[cols.lane], p[cols.alley], p[cols.num], p[cols.x], p[cols.y]);
    n++;
  }
  console.log('門牌', path.basename(file), n);
}
const fN = path.join(CACHE, 'addr_ntpc.csv'), fT = path.join(CACHE, 'addr_tpe.csv');
download(URL_NTPC, fN, 24 * 7);
download(URL_TPE, fT, 24 * 7);
loadAddr(fN, NTPC, { road: 4, area: 5, lane: 6, alley: 7, num: 8, x: 9, y: 10 });
loadAddr(fT, TPE, { road: 4, area: 5, lane: 6, alley: 7, num: 8, x: 9, y: 10 });

// ---------- 2. 實價登錄 ----------
const zips = [];
for (const s of seasonsBack(YEARS)) {
  const f = path.join(CACHE, 'lvr_' + s + '.zip');
  // 已結束的季檔案很少變動，快取 20 天
  if (download(LVR + '/DownloadSeason?season=' + s + '&type=zip&fileName=lvr_landcsv.zip', f, 24 * 20) && fs.statSync(f).size > 100000) zips.push(f);
}
const fCur = path.join(CACHE, 'lvr_current.zip');
if (download(LVR + '/Download?type=zip&fileName=lvr_landcsv.zip', fCur, 0)) zips.push(fCur);

const rows = [];
for (const f of zips) {
  const z = unzip(fs.readFileSync(f));
  for (const c of ['a', 'f']) for (const t of ['a', 'b']) {
    const get = z[c + '_lvr_land_' + t + '.csv'];
    if (!get) continue;
    for (const o of R.toObjects(get(), 1)) {
      if (LVR_CITY[c].includes(o['鄉鎮市區'])) rows.push({ dist: o['鄉鎮市區'], presale: t === 'b', obj: o });
    }
  }
}
console.log('成交筆數', rows.length, '來自', zips.length, '個檔案');

const year = new Date().getUTCFullYear();
let groups = R.buildGroups(idx, rows, year);

// 只留最近 YEARS 年有成交的
const cutoff = (year - YEARS) + new Date().toISOString().slice(4, 10);
groups.forEach(g => { g.ds = g.ds.filter(d => d[0] >= cutoff); });
groups = groups.filter(g => g.ds.length);

// ---------- 3. 合併 Gemini 補的社區資料 ----------
const commFile = path.join(DOCS, 'communities.json');
const comm = fs.existsSync(commFile) ? JSON.parse(fs.readFileSync(commFile, 'utf8')) : {};
for (const g of groups) {
  const c = comm[g.i];
  if (!c) continue;
  if (c.nm) g.nm = c.nm;
  if (c.hh) g.hh = c.hh;
  if (c.la && c.lo) { g.la = c.la; g.lo = c.lo; g.pr = 'fix'; }
}

// ---------- 4. 輸出 ----------
const latest = groups.reduce((m, g) => (g.ds[0][0] > m ? g.ds[0][0] : m), '');
const meta = { gen: new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' '), groups: groups.length, deals: groups.reduce((s, g) => s + g.ds.length, 0), latest, areas: [...Object.values(NTPC), ...Object.values(TPE)] };
fs.writeFileSync(path.join(DOCS, 'data.json'), JSON.stringify({ meta, b: groups }));
fs.writeFileSync(path.join(DOCS, 'meta.json'), JSON.stringify(meta));

// 給 Gemini 的待查清單：沒有名稱的中古/新成屋（成交 2 筆以上），以及位置不準的預售案
const todo = [];
groups.filter(g => g.k !== 'p' && !comm[g.i] && g.ds.length >= 2 && /大樓|華廈/.test(g.bt))
  .sort((a, b) => b.ds.length - a.ds.length)
  .forEach(g => todo.push(['社區', g.i, g.d, g.a.join('、'), (g.y || '?') + '年完工', (g.f || '?') + '樓'].join('｜')));
groups.filter(g => g.k === 'p' && !comm[g.i] && g.pr !== 'exact' && g.pr !== 'near')
  .forEach(g => todo.push(['預售位置', g.i, g.d, g.nm, g.a.join('、')].join('｜')));
fs.writeFileSync(path.join(DOCS, 'todo-gemini.txt'), todo.join('\n') + '\n');

const prs = {}; groups.forEach(g => { prs[g.pr] = (prs[g.pr] || 0) + 1; });
console.log('完成', JSON.stringify(meta), '定位精度', JSON.stringify(prs), '待查', todo.length);
