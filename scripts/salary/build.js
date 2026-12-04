// 讀 data-raw/salary.csv → 用 docs/salary/clean.js 整理 → 寫 docs/salary/data.json
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const {clean}=require(path.join(root,'docs','salary','clean.js'));
const out=clean(fs.readFileSync(path.join(root,'data-raw','salary.csv'),'utf8'));
const now=new Date(Date.now()+8*3600e3).toISOString().slice(0,16).replace('T',' ');
out.meta.built=now+'（台灣時間）';
fs.writeFileSync(path.join(root,'docs','salary','data.json'),JSON.stringify(out));
console.log(out.meta);
