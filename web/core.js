"use strict";
function fail(key,line=''){throw Object.assign(new Error(key),{line})}
function parseCSV(text,order='auto'){
  text=text.replace(/^\uFEFF/,'').trim();
  const lines=text.split(/\r\n?|\n/);
  if(lines.length<2||lines.length>50001)fail('size');
  const sep=lines[0].includes(';')?';':lines[0].includes('\t')?'\t':',';
  function split(s,line){
    const cells=[];let v='',quoted=false,closed=false;
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(quoted){
        if(c!=='"')v+=c;
        else if(s[i+1]==='"'){v+='"';i++}
        else{quoted=false;closed=true}
      }else if(c===sep){cells.push(v.trim());v='';closed=false}
      else if(c==='"'&&!v&&!closed)quoted=true;
      else if(c==='"'||(closed&&c.trim()))fail('invalid',line);
      else v+=c;
    }
    if(quoted)fail('invalid',line);
    cells.push(v.trim());return cells;
  }
  const headers=split(lines[0],1);
  const h=headers.map(s=>s.toLowerCase().replace(/\(utc(?:\+0{1,2}(?::00)?)?\)|[\s_&.-]/g,''));
  const find=(...cols)=>h.findIndex(c=>cols.includes(c));
  const closed=find('closedpl','closedpnl','closedpl(usdt)','closedpnl(usdt)');
  const bybit=closed>=0,pi=bybit?closed:find('pnl'),fi=find('fee');
  if(h.filter(c=>/^(closedpl|closedpnl)(\(usdt\))?$/.test(c)).length>1)fail('format');
  if(pi<0||(!bybit&&fi<0)||new Set(h).size!==h.length)fail('format');
  const ti=find('closedtime','closetime','closedon','closingdate','closingtime','updatedtime','time','date','tradetime','transactiontime','datetime');
  const mi=find('settlecoin','settlementcoin','currency','coin','settlementcurrency');
  const si=find('contracts','contract','symbol','tradingpair');
  const units=new Set();
  if(bybit&&h[pi].endsWith('(usdt)'))units.add('USDT');
  function num(v,line){
    if(sep!==',')v=v.replace(',','.');
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v)||!Number.isFinite(+v)||Math.abs(+v)>1e15)fail('invalid',line);
    return +v;
  }
  function time(v,i){
    if(/^\d{10}(\d{3})?$/.test(v))return +v*(v.length===10?1000:1);
    const s=v.replaceAll('/','-').replace(' ','T');
    if(!/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)?)?$/.test(s))fail('time',i);
    const t=Date.parse(s.includes('T')&&!/(Z|[+-]\d\d:\d\d)$/.test(s)?s+'Z':s);
    if(!Number.isFinite(t)||!Number.isFinite(Date.parse(s.slice(0,10)))||new Date(s.slice(0,10)).toISOString().slice(0,10)!==s.slice(0,10))fail('time',i);
    return t;
  }
  const data=lines.slice(1).map((s,j)=>{
    const i=j+2,r=split(s,i);
    if(r.length!==h.length)fail('invalid',i);
    if(mi>=0){if(!r[mi])fail('unit',i);units.add(r[mi].toUpperCase())}
    if(bybit&&si>=0){
      const symbol=r[si].toUpperCase(),unit=symbol.match(/(USDT|USDC)$/)?.[1];
      if(unit)units.add(unit);
      else if(mi<0)fail('unit',i);
    }
    if(units.size>1)fail('unit',i);
    const fee=bybit?0:num(r[fi],i);
    if(fee<0)fail('invalid',i);
    return {net:num(r[pi],i)-fee,fee,t:ti>=0&&order==='auto'?time(r[ti],i):i};
  });
  if(order==='reverse')data.reverse();
  else if(order==='auto'&&ti>=0)data.sort((a,b)=>a.t-b.t);
  return {data,bybit,unit:[...units][0]||'',sorted:order==='auto'&&ti>=0};
}
function analyzeCSV(rows,capital,block){
  const n=rows.length;
  if(!(capital>0&&capital<=1e15&&Number.isInteger(block)&&block>=1&&block<=n))fail('params');
  const eq=[capital],stress=[capital],dd=[0];
  let peak=capital,p=0,trough=0,high=0,recovery=null,losing=0,streak=0,under=0,duration=0,wins=0,pos=0,neg=0,fees=0;
  for(let i=1;i<=n;i++){
    const {net,fee}=rows[i-1];
    fees+=fee;eq.push(eq[i-1]+net);stress.push(stress[i-1]+net-fee);
    if(eq[i]>=peak){peak=eq[i];p=i;if(trough&&recovery===null)recovery=i}
    dd.push((peak-eq[i])/peak);
    if(dd[i]>dd[trough]){high=p;trough=i;recovery=null}
    losing=net<0?losing+1:0;streak=Math.max(streak,losing);
    under=dd[i]>0?under+1:0;duration=Math.max(duration,under);
    wins+=net>0;pos+=Math.max(net,0);neg+=Math.max(-net,0);
  }
  // Seeded xorshift32 for repeatable browser simulations.
  let seed=42;
  function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  const depths=[],ends=[],runs=Math.min(1000,Math.floor(10000000/n));
  let loss=0,zero=0;
  for(let k=0;k<runs;k++){
    let v=capital,top=v,m=0,depleted=false;
    for(let i=0;i<n;i+=block){
      const start=Math.floor(rand()*(n-block+1));
      for(let j=0;j<block&&i+j<n;j++){
        v+=rows[start+j].net;top=Math.max(top,v);m=Math.max(m,(top-v)/top);depleted ||= v<=0;
      }
    }
    depths.push(m);ends.push(v);loss+=v<capital;zero+=depleted;
  }
  depths.sort((a,b)=>a-b);ends.sort((a,b)=>a-b);
  const q=(a,t)=>a[Math.ceil(t*runs)-1];
  return {eq,stress,dd,high,trough,recovery,streak,duration,win:wins/n,pf:neg?pos/neg:null,fees,
    runs,loss:loss/runs,zero:zero/runs,p95:q(depths,.95),p05eq:q(ends,.05),p95eq:q(ends,.95)};
}
