// 實價雷達 — 資料處理核心（瀏覽器與 Node 共用）
(function (root) {
  'use strict';

  // ---------- 基本工具 ----------
  function parseCSV(text) {
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function toObjects(text, skipRows) {
    const rows = parseCSV(text.replace(/^﻿/, ''));
    const head = rows[0].map(s => s.trim());
    return rows.slice(1 + (skipRows || 0)).filter(r => r.length > 3).map(r => {
      const o = {};
      head.forEach((h, i) => { o[h] = (r[i] || '').trim(); });
      return o;
    });
  }

  // 全形轉半形
  function half(s) {
    return String(s || '').replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
  }

  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  function cnNum(s) {
    s = half(s);
    if (/^\d+$/.test(s)) return +s;
    let total = 0, cur = 0, seen = false;
    for (const ch of s) {
      if (ch in CN) { cur = CN[ch]; seen = true; }
      else if (ch === '十') { total += (cur || 1) * 10; cur = 0; seen = true; }
      else if (ch === '百') { total += (cur || 1) * 100; cur = 0; seen = true; }
      else break;
    }
    return seen ? total + cur : null;
  }

  // 移轉層次「十二層」「一層，平台」「全」→ 數字
  function floorOf(s) {
    const m = String(s || '').match(/^([零〇一二兩三四五六七八九十百\d]+)層/);
    return m ? cnNum(m[1]) : null;
  }

  // 民國日期 1151005 → 2026-10-05
  function rocDate(s) {
    s = String(s || '').replace(/\D/g, '');
    if (s.length < 6) return null;
    const y = +s.slice(0, s.length - 4) + 1911, m = s.slice(-4, -2), d = s.slice(-2);
    return y + '-' + m + '-' + d;
  }
  function rocYear(s) {
    s = String(s || '').replace(/\D/g, '');
    if (s.length < 5) return null;
    return +s.slice(0, s.length - 4) + 1911;
  }

  // TWD97 TM2 (EPSG:3826) → WGS84
  function tm2ToWgs(x, y) {
    const a = 6378137, f = 1 / 298.257222101, k0 = 0.9999, lon0 = 121 * Math.PI / 180, E0 = 250000;
    const e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const M = y / k0;
    const mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
    const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
      + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
    const C1 = ep2 * Math.cos(p1) ** 2, T1 = Math.tan(p1) ** 2;
    const N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2);
    const R1 = a * (1 - e2) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5;
    const D = (x - E0) / (N1 * k0);
    const lat = p1 - (N1 * Math.tan(p1) / R1) * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4 / 24
      + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6 / 720);
    const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5 / 120) / Math.cos(p1);
    return [+(lat * 180 / Math.PI).toFixed(6), +(lon * 180 / Math.PI).toFixed(6)];
  }

  // ---------- 地址拆解 ----------
  // 回傳 {road, lane, alley, num, numInt}；num 形如「92之2號」
  function splitAddr(addr, district) {
    let s = half(addr).replace(/\s/g, '').replace(/[－\-~～]/g, '之');
    s = s.replace(/^(新北市|臺北市|台北市)/, '');
    if (district) s = s.replace(new RegExp('^' + district), '');
    s = s.replace(/^[^路街道]{1,6}?[里村]\d+鄰/, '').replace(/^\d+鄰/, '');
    const m = s.match(/^(.*?)(?:(\d+)巷)?(?:(\d+)弄)?(?:(\d+(?:之\d+)?)號)/);
    if (m) {
      const num = m[4];
      return { road: m[1], lane: m[2] || '', alley: m[3] || '', num: num + '號', numInt: parseInt(num, 10) };
    }
    const m2 = s.match(/^(.*?(?:路|街|大道)(?:[一二三四五六七八九十]段)?)(?:.*?(\d+)巷)?(?:(\d+)弄)?/);
    if (m2) return { road: m2[1], lane: m2[2] || '', alley: m2[3] || '', num: '', numInt: null };
    return null;
  }

  // 門牌資料的「號」欄位 → 「92之2號」（去掉樓層、地下室）
  function dbNum(s) {
    s = half(s).replace(/[－\-]/g, '之');
    const m = s.match(/^(\d+(?:之\d+)?)號/);
    return m ? m[1] + '號' : null;
  }
  function dbPart(s, unit) {
    s = half(s).replace(new RegExp(unit + '$'), '');
    return s;
  }

  // ---------- 門牌座標索引 ----------
  function makeIndex() {
    return { exact: new Map(), lane: new Map(), road: new Map(), roadPts: new Map() };
  }
  // dist: 行政區名；road 含段；lane/alley 數字字串
  function addPoint(idx, dist, road, lane, alley, numStr, x, y) {
    const num = dbNum(numStr);
    if (!num) return;
    road = half(road).replace(/\s/g, '');
    lane = dbPart(lane, '巷'); alley = dbPart(alley, '弄');
    const k = dist + '|' + road + '|' + lane + '|' + alley + '|' + num;
    if (idx.exact.has(k)) return;
    const ll = tm2ToWgs(+x, +y);
    idx.exact.set(k, ll);
    const lk = dist + '|' + road + '|' + lane + '|' + alley;
    let arr = idx.lane.get(lk); if (!arr) idx.lane.set(lk, arr = []);
    arr.push([parseInt(num, 10), ll[0], ll[1]]);
    const rk = dist + '|' + road;
    let r = idx.road.get(rk); if (!r) idx.road.set(rk, r = [0, 0, 0]);
    r[0] += ll[0]; r[1] += ll[1]; r[2]++;
    let rp = idx.roadPts.get(rk); if (!rp) idx.roadPts.set(rk, rp = []);
    if (r[2] % 3 === 1) rp.push(ll);
  }

  // 「A路與B路交叉口」→ 兩條路最接近的點
  function crossing(idx, dist, addr) {
    const s = half(addr).replace(/^(新北市|臺北市|台北市)/, '').replace(new RegExp('^' + dist), '');
    const roads = [...s.matchAll(/([^與、．\/口交叉]+?(?:路|街|大道)(?:[一二三四五六七八九十]段)?)/g)].map(m => m[1]);
    if (roads.length < 2) return null;
    const A = idx.roadPts.get(dist + '|' + roads[0]), B = idx.roadPts.get(dist + '|' + roads[1]);
    if (!A || !B) return null;
    let best = null, bd = 1e9;
    for (const a of A) for (const b of B) {
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
      if (d < bd) { bd = d; best = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    }
    return bd < 1e-6 ? [+best[0].toFixed(6), +best[1].toFixed(6)] : null;
  }

  function geocode(idx, dist, addr) {
    const p = splitAddr(addr, dist);
    if (!p) return null;
    if (!p.num && /與|交叉/.test(addr)) {
      const c = crossing(idx, dist, addr);
      if (c) return { ll: c, pr: 'lane', p };
    }
    const base = dist + '|' + p.road + '|' + p.lane + '|' + p.alley;
    if (p.num) {
      const e = idx.exact.get(base + '|' + p.num);
      if (e) return { ll: e, pr: 'exact', p };
      const arr = idx.lane.get(base);
      if (arr && arr.length) {
        let best = null, bd = 1e9;
        for (const a of arr) {
          const d = Math.abs(a[0] - p.numInt) + ((a[0] % 2) !== (p.numInt % 2) ? 0.5 : 0);
          if (d < bd) { bd = d; best = a; }
        }
        if (bd <= 20) return { ll: [best[1], best[2]], pr: 'near', p };
      }
    }
    // 巷弄層級：取該巷所有門牌中心
    for (const k of (p.lane ? [base, dist + '|' + p.road + '|' + p.lane + '|'] : [])) {
      const arr = idx.lane.get(k);
      if (arr && arr.length) {
        let la = 0, lo = 0; for (const a of arr) { la += a[1]; lo += a[2]; }
        return { ll: [+(la / arr.length).toFixed(6), +(lo / arr.length).toFixed(6)], pr: 'lane', p };
      }
    }
    const r = idx.road.get(dist + '|' + p.road);
    if (r) return { ll: [+(r[0] / r[2]).toFixed(6), +(r[1] / r[2]).toFixed(6)], pr: 'road', p };
    return { ll: null, pr: 'none', p };
  }

  // ---------- 成交資料整理 ----------
  const PING = 3.30579;
  const SPECIAL = /親友|特殊關係|債權債務|急買急賣|瑕疵|凶宅|政府機關|法拍|拍賣|畸零|地上權|含增建或未登記建物之交易|毛胚|僅車位/;

  function cleanDeal(o, isPresale) {
    const target = o['交易標的'] || '';
    if (!/建物/.test(target)) return null;
    const type = o['建物型態'] || '';
    if (/工廠|倉庫|辦公|店面|廠辦|其他/.test(type)) return null;
    const use = o['主要用途'] || '';
    if (use && !/住|見其他/.test(use)) return null;
    if (isPresale && o['解約情形']) return null;
    const total = +o['總價元'] || 0;
    const area = +o['建物移轉總面積平方公尺'] || 0;
    if (!total || !area) return null;
    const parkArea = +o['車位移轉總面積平方公尺'] || 0;
    const parkPrice = +o['車位總價元'] || 0;
    const hasPark = /車位/.test(target) || !!o['車位類別'];
    const houseArea = Math.max(area - parkArea, 1);
    const pin = houseArea / PING;
    const note = o['備註'] || '';
    let flag = 0; // 0 正常、1 特殊交易、2 有車位但沒拆價（單價偏高）
    if (SPECIAL.test(note)) flag = 1;
    else if (hasPark && !parkPrice) flag = 2;
    const unit = (total - parkPrice) / pin / 10000;
    return {
      id: o['編號'],
      date: rocDate(o['交易年月日']),
      fl: floorOf(o['移轉層次']),
      tf: cnNum((o['總樓層數'] || '').replace(/層$/, '')),
      tw: Math.round(total / 10000),
      pin: +pin.toFixed(1),
      unit: +unit.toFixed(1),
      rm: [o['建物現況格局-房'], o['建物現況格局-廳'], o['建物現況格局-衛']].map(v => +v || 0).join('/'),
      pk: hasPark ? (o['車位類別'] || '有') : '',
      pw: Math.round(parkPrice / 10000),
      flag,
      type,
      built: rocYear(o['建築完成年月']),
      elev: o['電梯'] || '',
      mgmt: o['有無管理組織'] || '',
      name: o['建案名稱'] || '',
      addr: o['土地位置建物門牌'] || ''
    };
  }

  function shortType(t) {
    if (/住宅大樓/.test(t)) return '大樓';
    if (/華廈/.test(t)) return '華廈';
    if (/公寓/.test(t)) return '公寓';
    if (/透天/.test(t)) return '透天';
    if (/套房/.test(t)) return '套房';
    return t.replace(/\(.*\)/, '');
  }

  // rows: [{dist, presale:boolean, obj}]；回傳建物陣列
  function buildGroups(idx, rows, todayYear) {
    const groups = new Map();
    const seen = new Set();
    for (const r of rows) {
      const d = cleanDeal(r.obj, r.presale);
      if (!d || !d.date) continue;
      if (seen.has(d.id)) continue; seen.add(d.id);
      const g = geocode(idx, r.dist, d.addr);
      const p = g && g.p;
      let key;
      if (r.presale && d.name) key = 'P|' + r.dist + '|' + d.name;
      else key = 'U|' + r.dist + '|' + (p ? p.road + '|' + p.lane : d.addr) + '|' + (d.built || '?') + '|' + (d.tf || '?');
      let G = groups.get(key);
      if (!G) {
        G = { key, presale: r.presale, dist: r.dist, name: r.presale ? d.name : '', addrs: new Set(), pts: [], prs: [], built: d.built, tf: d.tf, type: shortType(d.type), elev: d.elev, mgmt: d.mgmt, deals: [] };
        groups.set(key, G);
      }
      if (g && g.ll) { G.pts.push(g.ll); G.prs.push(g.pr); }
      if (p) G.addrs.add(p.road + (p.lane ? p.lane + '巷' : '') + (p.alley ? p.alley + '弄' : '') + (p.num || ''));
      if (d.tf && (!G.tf || d.tf > G.tf)) G.tf = d.tf;
      G.deals.push([d.date, d.fl, d.tw, d.pin, d.unit, d.rm, d.pk, d.pw, d.flag]);
    }
    const out = [];
    let i = 0;
    const rank = { exact: 0, near: 1, lane: 2, road: 3, none: 4 };
    for (const G of groups.values()) {
      if (!G.pts.length) continue;
      // 用最精準那一級的點取平均
      const bestR = Math.min(...G.prs.map(x => rank[x]));
      const use = G.pts.filter((_, k) => rank[G.prs[k]] === bestR);
      const la = use.reduce((s, x) => s + x[0], 0) / use.length;
      const lo = use.reduce((s, x) => s + x[1], 0) / use.length;
      G.deals.sort((a, b) => b[0] < a[0] ? -1 : 1);
      let kind = G.presale ? 'p' : (G.built && todayYear - G.built <= 5 ? 'n' : 'u');
      out.push({
        i: hashKey(G.key), k: kind, nm: G.name, d: G.dist,
        a: [...G.addrs].slice(0, 4),
        la: +la.toFixed(6), lo: +lo.toFixed(6),
        pr: Object.keys(rank)[bestR],
        y: G.built || null, f: G.tf || null, bt: G.type, el: G.elev, mg: G.mgmt,
        ds: G.deals
      });
    }
    return out;
  }

  function hashKey(str) {
    let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
    return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 10);
  }

  const api = { hashKey, parseCSV, toObjects, half, cnNum, floorOf, rocDate, rocYear, tm2ToWgs, splitAddr, dbNum, makeIndex, addPoint, geocode, cleanDeal, buildGroups };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RADAR = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
