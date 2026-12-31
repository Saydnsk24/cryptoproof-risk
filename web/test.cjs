const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'CryptoProof-Risk.html','utf8');
const nodes={};
function element(){
  return {append(){},replaceChildren(){},focus(){},setAttribute(k,v){this[k]=v},classList:{remove(){},add(){}}};
}
for(const [,id] of html.matchAll(/ id="(\w+)"/g))nodes[id]=element();
nodes.capital.value='1000';nodes.order.value='auto';nodes.block.value='1';
const fields=[...html.matchAll(/data-t="(\w+)"/g)].map(m=>({dataset:{t:m[1]}}));
const ctx=vm.createContext({TextDecoder,window:{},document:{
  documentElement:{},getElementById:id=>nodes[id],querySelectorAll:()=>fields,createElement:element
}});
for(const [,body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(body,ctx);
const val=s=>vm.runInContext(s,ctx);
const {parseCSV,analyzeCSV,loadFile}=ctx;
const example=fs.readFileSync('examples/bybit-synthetic.csv','utf8');
const data=parseCSV(example);
assert.equal(data.unit,'USDT');
assert.equal(data.data[0].net,5);
assert.equal(parseCSV(example,'reverse').data[0].net,5);
assert.equal(parseCSV(example,'keep').data[0].net,19.5);
assert.equal(analyzeCSV(data.data,1000,1).eq.at(-1),1012);
assert.equal(parseCSV('\uFEFFpnl;fee\r\n"2,5";0,5').data[0].net,2);
assert.equal(parseCSV('Closed PnL,Note\n-1,"a, ""b"""').data[0].net,-1);
assert.throws(()=>parseCSV('pnl,fee\n1,'),/invalid/);
assert.throws(()=>parseCSV('pnl,fee\n1,-2'),/invalid/);
assert.throws(()=>parseCSV('pnl,fee\nNaN,2'),/invalid/);
assert.throws(()=>parseCSV('symbol,Closed P&L\nXUSDT,1\nYUSDC,2'),/unit/);
assert.throws(()=>parseCSV('Closed P&L,Time\n2,2025-02-30'),/time/);
assert.throws(()=>parseCSV('time,quantity\n1,2'),/format/);
assert.throws(()=>analyzeCSV(data.data,0,1),/params/);
assert.equal(val('active.result.eq.at(-1)'),1167);
assert.equal(val('active.result.stress.at(-1)'),1144);
assert.equal(val('active.result.recovery'),7);
nodes.jump.onclick();
assert.equal(val('active.index'),5);
nodes.lang.onclick();
assert.equal(ctx.document.documentElement.lang,'en');
assert.equal(val('active.index'),5);
assert.match(nodes.value.textContent,/6.81%/);
const full=analyzeCSV(data.data,1000,3);
assert.equal(full.p05eq,full.p95eq);
assert.equal(full.p95eq,1012);
async function check(){
 const file=s=>({size:s.length,name:'<b>demo.csv</b>',arrayBuffer:async()=>Buffer.from(s)});
 await loadFile(file(example));
 assert.equal(nodes.stressLabel.hidden,true);
 assert.equal(val('active.result.eq.at(-1)'),1012);
 await loadFile(file('bad,header\n2,2'));
 assert.equal(nodes.results.hidden,true);
 nodes.demo.onclick();
 assert.equal(nodes.results.hidden,false);
 nodes.lang.onclick();
 assert.equal(ctx.document.documentElement.lang,'ru');
 console.log('CSV, scenario calculations, import, language switch, demo reset and chart controls passed');
}
check().catch(e=>{console.error(e);process.exitCode=1});
