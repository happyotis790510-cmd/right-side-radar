/* 年薪試算資料整理規則：瀏覽器與 GitHub Actions（Node）共用同一份 */
(function(root){
const RULES={"scales":{"國泰":["3","3+/3前","4","5"],"玉山":["I","S","G","E","O"],"富邦":["甲下","甲","甲上","優","特優"],"中信":["C-","C","C+","B","B+","A"],"台新":["3B","3A","2","1"],"永豐":["乙","甲下","甲","甲上","優"],"凱基":["只填3","2","3L","3M","3H","4"],"元大":["2","3","4","5"],"新光":["B","A-","A","A+"],"聯邦":["甲下","甲","甲上","優"]},"notes":{"國泰":"5 最好；「3+」和「3前」視為同一級；填 3.5、優甲乙、A 的不計","玉山":"O > E > G > S > I（OEGSIU 制），大小寫與英文全名統一","富邦":"特優 > 優 > 甲上 > 甲 > 甲下；「優等」併入優；填數字的不計","中信":"A > B+ > B > C+ > C > C-；小寫 c 併入 C；C1、B1 等寫法不計","台新":"1 最好（有人註明 2 是「次佳」），其次 2、3A、3B；3B-、丁 筆數太少不計","永豐":"優 > 甲上 > 甲 > 甲下 > 乙；甲上上、E 不計","凱基":"4 > 3H > 3M > 3L；只寫 3、沒寫 L/M/H 的列為「只填3」（混了 3L/3M/3H，放在最下面，不參與高低比較）；4.3 併入 4","元大":"1–5 級，5 最好；3.1、3.2、3.25 併入 3；未公布或只寫推測的不計","新光":"A+ > A > A- > B；填數字的不計","聯邦":"優 > 甲上 > 甲 > 甲下；未公布的不計"},"grade":{"國泰|優":null,"國泰|4":"4","國泰|3前":"3+/3前","台新|3b":"3B","國泰|5":"5","國泰|3+":"3+/3前","凱基|3L":"3L","凱基|3":"只填3","新光|A":"A","中信|B":"B","元大|4":"4","國泰|甲":null,"元大|5":"5","國泰|3":"3","中信|B+":"B+","富邦|2":null,"富邦|優":"優","中信|C":"C","永豐|甲":"甲","玉山|G":"G","永豐|優":"優","國泰|A":null,"聯邦|4月公布":null,"聯邦|甲":"甲","玉山|E":"E","玉山|S":"S","玉山|OEGSIU:S":"S","玉山|O":"O","玉山|A":null,"玉山|還沒發":null,"玉山|G/Good":"G","玉山|S(OEGSIU)":"S","國泰|3.5":null,"元大|優":null,"玉山|0":null,"玉山|s":"S","玉山|A+":null,"玉山|c":null,"玉山|不知 應該Ｇ或Ｓ":null,"玉山|Excellent":"E","玉山|I":"I","玉山|o":"O","永豐|甲上":"甲上","富邦|特優":"特優","富邦|甲上":"甲上","富邦|無考績":null,"富邦|甲":"甲","聯邦|未開放":null,"富邦|不清楚":null,"新光|A+":"A+","新光|A-":"A-","新光|不知道":null,"台新|2":"2","台新|A":null,"台新|1":"1","元大|還沒看":null,"富邦|4":null,"台新|3a":"3A","台新|3A":"3A","元大|未公布 應該是3":null,"台新|3B":"3B","元大|應該是3":null,"元大|尚未公布":null,"元大|2":"2","元大|未知，應該4or5":null,"富邦|甲下":"甲下","元大|3":"3","元大|3.2":"3","永豐|甲下":"甲下","凱基|3H":"3H","凱基|4":"4","中信|A":"A","凱基|2":"2","中信|c":"C","中信|C1":null,"中信|C+":"C+","永豐|沒注意":null,"中信|C-":"C-","中信|C或C-":null,"新光|B":"B","元大|A":null,"中信|B-":null,"中信|甲":null,"玉山|S (EGSIU)":"S","新光|3":null,"台新|甲":null,"永豐|無":null,"中信|B1":null,"聯邦|優":"優","富邦|3":null,"凱基|甲":null,"國泰|特優":null,"聯邦|甲下":"甲下","聯邦|未知":null,"元大|甲":null,"聯邦|甲上":"甲上","台新|優":null,"聯邦|不知道":null,"台新|3B-":null,"玉山|i":"I","永豐|E":null,"玉山|優":null,"元大|3.1":"3","凱基|3M":"3M","永豐|忘了 反正挺高的":null,"台新|2 （次佳）":"2","中信|C2":null,"富邦|A":null,"台新|3b-":null,"富邦|特":null,"中信|無":null,"玉山|不確定":null,"台新|B2":null,"元大|3.25":"3","永豐|乙":"乙","富邦|優等":"優","聯邦|尚未出來":null,"台新|XA":null,"凱基|3l":"3L","凱基|4.3":"4","台新|無":null},"excl":{"2024/1/22 下午 10:28:41":"全年月數不合理（少於 10 或多於 60）","2024/1/30 下午 1:12:06":"和前一筆完全重複","2024/2/1 上午 10:25:12":"和 2024/1/31 那筆完全重複","2024/2/2 上午 8:52:47":"填答者自己更正、重填了一次","2025/1/28 下午 1:37:05":"同時段亂填：協理卻在櫃員單位","2025/1/28 下午 1:49:41":"同時段亂填：年終和月數對不起來","2025/1/28 下午 2:13:59":"同時段亂填：年薪和月數對不起來","2025/1/28 下午 2:15:33":"同時段亂填：年薪和月數對不起來","2025/1/28 下午 2:22:02":"全年月數不合理（少於 10 或多於 60）","2025/1/28 下午 3:58:37":"留言自承亂填","2025/1/28 下午 4:01:39":"留言自承亂填","2025/1/28 下午 4:05:30":"留言自承亂填","2025/1/29 下午 2:29:03":"留言自承亂填","2025/9/13 下午 9:58:14":"和前一筆完全重複","2026/2/6 下午 1:04:07":"全年月數不合理（少於 10 或多於 60）"}};
const CODES={'013':'國泰','254':'國泰','808':'玉山','257':'玉山','012':'富邦','252':'富邦','822':'中信','255':'中信','812':'台新','259':'台新','807':'永豐','256':'永豐','809':'凱基','806':'元大','258':'元大','103':'新光','260':'新光','803':'聯邦'};
const NAMEKW=[['國泰',['國泰','大樹','樹壽']],['富邦',['富邦','勇士','宇宙邦']],['玉山',['玉山']],['中信',['中信','中國信託']],['台新',['台新']],['永豐',['永豐']],['凱基',['凱基','kg']],['元大',['元大']],['新光',['新光']],['聯邦',['聯邦']]];
const COS=Object.keys(RULES.scales);
const SUBS=['銀行','金控','人壽','產險','證券','投信投顧','期貨','其他'];
const SUBMAP={'投信／投顧':'投信投顧','期貨／投信／投顧':'投信投顧'};
const CATS=['內勤','業務（AO、理專、財富）','櫃員','投資交易'];
const LVLS=['專員級','襄理級（含助理襄理）','副理以上'];
function parseCSV(t){const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}
  if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
const num=s=>{const v=parseFloat(String(s).trim());return isFinite(v)?v:null};
function company(code,name){code=String(code).trim();if(CODES[code])return CODES[code];
  if(code!=='999')return null;const n=String(name).trim().toLowerCase();if(CODES[n])return CODES[n];
  for(const [co,kws] of NAMEKW)if(kws.some(k=>n.includes(k.toLowerCase())))return co;return null}
function grade(co,g){g=String(g).trim();const k=co+'|'+g;if(k in RULES.grade)return RULES.grade[k];
  const sc=RULES.scales[co]||[];const u=g.toUpperCase();return sc.find(s=>s.toUpperCase()===u)||null}
function cat(u){if(['法金AO','理專','財富','櫃員／交易員／理專／營業員'].includes(u))return 1;if(u==='櫃員')return 2;if(u==='投資交易')return 3;return 0}
function lvl(t){if(t.includes('專員')&&!t.includes('襄理'))return 0;if(t.includes('襄理'))return 1;return 2}
function tsVal(ts){const m=String(ts).match(/(\d{4})\/(\d{1,2})\/(\d{1,2})\s*(上午|下午)?\s*(\d{1,2}):(\d{2})/);if(!m)return 0;let h=+m[5]%12;if(m[4]==='下午')h+=12;return Date.UTC(+m[1],+m[2]-1,+m[3],h,+m[6])}
function clean(csvText){
  const all=parseCSV(csvText.replace(/^﻿/,'')).filter(r=>r.length>10&&r[0].trim());
  const body=all.slice(1);const seen=new Set();const rows=[];let total=body.length,ours=0,dropped=0,nograde=0,lastTs='';
  for(const r of body){
    const ts=r[0].trim();if(tsVal(ts)>tsVal(lastTs))lastTs=ts;
    const co=company(r[1],r[2]);if(!co)continue;ours++;
    const sig=r.slice(1).map(s=>s.trim()).join('|');
    const months=num(r[8]);
    if(RULES.excl[ts]||seen.has(sig)||months==null&&!(num(r[10])&&num(r[14]))||(months!=null&&(months<10||months>60))){seen.add(sig);dropped++;continue}
    seen.add(sig);
    const G=grade(co,r[7]);if(!G){nograde++;continue}
    const sub=SUBMAP[r[3].trim()]||r[3].trim();const si=SUBS.indexOf(sub);if(si<0){dropped++;continue}
    const yr=parseInt(String(r[6]).trim().slice(0,4),10);if(!(yr>2000)){dropped++;continue}
    const annual=num(r[10]),monthly=num(r[14]);let m=null;
    if(annual&&monthly){const x=annual/monthly;if(x>=10&&x<=60)m=Math.round(x*1000)/1000}
    if(m==null)m=months;if(m==null){dropped++;continue}
    rows.push([COS.indexOf(co),si,yr,RULES.scales[co].indexOf(G),m,cat(r[4].trim()),lvl(r[5].trim())]);
  }
  return {cos:COS,subs:SUBS,cats:CATS,lvls:LVLS,scales:RULES.scales,notes:RULES.notes,rows,
    meta:{responses:total,ours,dropped,nograde,kept:rows.length,lastResponse:lastTs}};
}
root.SalaryClean={clean,parseCSV};
if(typeof module!=='undefined')module.exports={clean,parseCSV};
})(typeof window!=='undefined'?window:globalThis);
