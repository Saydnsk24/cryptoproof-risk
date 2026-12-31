"use strict";
const labels={
 local:['● Только на устройстве','● On device only'],title:['Анализ сделок','Trade analysis'],print:['Печать / PDF','Print / PDF'],
 drop:['↑ Выбрать или перетащить CSV','↑ Choose or drop a CSV'],capital:['Начальный капитал','Starting balance'],block:['Сделок в блоке','Trades per block'],
 order:['Порядок строк','Row order'],auto:['По времени, если есть','By time if available'],keep:['Сначала старые','Oldest first'],reverse:['Сначала новые','Newest first'],
 go:['Пересчитать','Recalculate'],demo:['Демо','Load demo'],demoName:['Демо-данные','Demo data'],guide:['Формат данных','Data format'],
 help:['UTF-8, до 8 МБ. Заголовки pnl,fee для валовой прибыли и комиссии либо Closed P&L для Bybit. Одна валюта расчёта на файл. Разделители — запятая, точка с запятой или табуляция. Блок — число соседних сделок, которые моделируются вместе.','UTF-8 up to 8 MB. Use pnl,fee for gross results and fees or Closed P&L for Bybit. Use one settlement currency per file. Separate fields with commas, semicolons or tabs. Block size sets how many consecutive trades are sampled together.'],
 curve:['Динамика капитала','Equity curve'],net:['● Капитал','● Equity'],stress:['┄ Комиссии ×2','┄ Double fees'],depth:['▼ Просадка','▼ Drawdown'],
 jump:['К минимуму','Inspect trough'],history:['Результаты сделок','Trade outcomes'],model:['Моделирование','Resampled paths'],
 size:['Нужно от 1 до 50 000 сделок, до 8 МБ.','Use 1 to 50,000 trades, up to 8 MB.'],format:['Нужны колонки pnl,fee или Closed P&L. Проверьте заголовки.','Expected pnl,fee or Closed P&L. Check headers.'],
 invalid:['Проверьте числа и количество полей. Строка','Invalid number or field count at row'],unit:['Валюта не определена или валюты различаются. Строка','Missing or mixed settlement currency at row'],
 time:['Проверьте дату или задайте порядок вручную. Строка','Check date or select a manual order. Row'],params:['Укажите капитал больше нуля и целый блок от 1 до числа сделок.','Enter a positive balance and an integer block size from 1 to the trade count.'],
 read:['Не удалось прочитать файл UTF-8.','Cannot read the UTF-8 file.'],sorted:['По времени','Sorted by time'],fileOrder:['Порядок файла','File order'],
 included:['Комиссии уже учтены в Closed P&L.','Closed P&L already includes fees.'],balance:['Итоговый капитал','Final equity'],max:['Макс. просадка','Max drawdown'],rate:['Прибыльных сделок','Win rate'],gain:['Результат','Net change'],
 trade:['Сделка','Trade'],peak:['Пик','Peak'],low:['Минимум','Trough'],back:['Восстановление','Recovery'],open:['Не восстановлено','Not recovered'],flat:['Просадок нет','No drawdown'],
 streak:['Убытков подряд','Loss streak'],duration:['Сделок ниже пика подряд','Consecutive closes below peak'],factor:['Профит-фактор','Profit factor'],count:['Всего сделок','Trades'],cost:['Комиссии','Total fees'],end2:['Итог при комиссиях ×2','End at double fees'],
 runs:['сценариев','paths'],loss:['Итог ниже старта','Ended below start'],zero:['Касание нуля или ниже','Reached zero or below'],p95:['Просадка P95','P95 drawdown'],range:['Капитал P05–P95','Equity P05–P95'],
 warning:['Блок равен всей истории. Все сценарии одинаковы.','One full-length block repeats the same history.'],
 explain:['P95 — уровень, который не превысили как минимум 95% смоделированных просадок. Порядок внутри блока сохраняется. Сценарии продолжаются и после обнуления. Это не прогноз.','At least 95% of simulated maximum drawdowns were at or below P95. Order is preserved within blocks. Paths continue after depletion. This is not a forecast.']
};
const sample='pnl,fee\n45,2\n-12,2\n60,3\n-42,2\n-28,2\n35,2\n48,2\n-6,1\n75,3\n-24,2\n39,2';
const $=id=>document.getElementById(id);
let lang=0,text=sample,nameOfFile='',token=0,active=null,problem=null;
const t=k=>labels[k][lang],fmt=v=>v==null?'—':v.toLocaleString(lang?'en-US':'ru-RU',{maximumFractionDigits:Math.abs(v)<1?8:4}),pct=v=>fmt(Math.round(v*10000)/100)+'%';
function cards(id,list){
  const box=$(id);box.replaceChildren();
  for(const [label,value] of list){
    const card=document.createElement('article'),b=document.createElement('b');
    card.textContent=t(label);b.textContent=value;card.append(b);box.append(card);
  }
}
function render(){
  document.documentElement.lang=lang?'en':'ru';
  $('lang').textContent=lang?'RU':'EN';
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  $('results').hidden=!active;$('print').disabled=!active;
  $('error').textContent=problem?t(labels[problem.message]?problem.message:'read')+' '+(problem.line||''):'';
  $('status').textContent=nameOfFile||t('demoName');
  if(!active)return;
  const {source:s,result:r,block,order}=active;
  const n=s.data.length,end=r.eq[n],max=r.dd[r.trough];
  $('status').textContent+=' · '+(s.sorted?t('sorted'):t(order==='reverse'?'reverse':'fileOrder'))+(s.bybit?' · '+t('included'):'');
  $('source').textContent=(s.bybit?'Bybit · Closed P&L':nameOfFile?'CSV':'DEMO')+' '+s.unit;
  cards('stats',[['balance',fmt(end)],['max',pct(max)],['gain',fmt(end-r.eq[0])],['rate',pct(r.win)]]);
  const details=[['count',n],['factor',fmt(r.pf)],['streak',r.streak],['duration',r.duration]];
  if(!s.bybit)details.push(['cost',fmt(r.fees)],['end2',fmt(r.stress[n])]);
  cards('details',details);
  $('method').textContent=r.runs+' '+t('runs')+' · '+t('block')+' '+block;
  cards('sim',[['p95',pct(r.p95)],['loss',pct(r.loss)],['zero',pct(r.zero)],['range',fmt(r.p05eq)+' – '+fmt(r.p95eq)]]);
  $('note').textContent=t(block===n?'warning':'explain');
  const min=r.stress.reduce((a,b)=>Math.min(a,b)),top=r.eq.reduce((a,b)=>Math.max(a,b));
  const x=i=>5+750*i/n,y=v=>150-138*(v-min)/(top-min||1);
  const points=(a,f)=>a.map((v,i)=>x(i).toFixed(2)+','+f(v).toFixed(2)).join(' ');
  const path=points(r.eq,y);
  $('line').setAttribute('points',path);
  $('area').setAttribute('points',path+' 755,150 5,150');
  $('stressLabel').hidden=s.bybit;$('fees').setAttribute('points',s.bybit?'':points(r.stress,y));
  $('dd').setAttribute('points',points(r.dd,v=>178+58*v/(max||1))+' 755,178 5,178');
  $('route').textContent=max?t('peak')+' #'+r.high+' → '+t('low')+' #'+r.trough+' → '+(r.recovery===null?t('open'):t('back')+' #'+r.recovery):t('flat');
  $('jump').hidden=!max;
  const slider=$('scrub');slider.max=n;slider.value=active.index;
  slider.oninput=()=>{
    const i=active.index=+slider.value;
    $('cursor').setAttribute('d','M'+x(i)+' 4V242');
    $('dot').setAttribute('cx',x(i));$('dot').setAttribute('cy',y(r.eq[i]));
    $('value').textContent=t('trade')+' '+i+' / '+n+' · '+t('net')+' '+fmt(r.eq[i])+' · '+t('depth')+' '+pct(r.dd[i])+(s.bybit?'':' · '+t('stress')+' '+fmt(r.stress[i]));
  };
  $('jump').onclick=()=>{slider.value=r.trough;slider.oninput();slider.focus()};
  slider.oninput();
}
function run(){
  if(!text)return;
  problem=active=null;
  try{
    const order=$('order').value,block=+$('block').value,source=parseCSV(text,order);
    active={source,block,order,index:source.data.length,result:analyzeCSV(source.data,+$('capital').value,block)};
  }catch(e){problem=e}
  render();
}
async function loadFile(file){
  if(!file)return;
  const ticket=++token;nameOfFile=file.name;active=problem=text=null;render();
  try{
    if(file.size>8*1024*1024)fail('size');
    const buf=await file.arrayBuffer();if(ticket!==token)return;
    text=new TextDecoder('utf-8',{fatal:true}).decode(buf);
    if(!text)fail('size');
    run();
  }catch(e){if(ticket===token){problem=e;render()}}
}
$('lang').onclick=()=>{lang=1-lang;render()};
$('demo').onclick=()=>{token++;text=sample;nameOfFile='';$('order').value='auto';$('capital').value=1000;$('block').value=1;run()};
$('go').onclick=run;
for(const id of ['block','capital','order'])$(id).onchange=run;
$('print').onclick=()=>window.print();
$('drop').onclick=()=>$('file').click();
$('file').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''};
window.ondragover=e=>e.preventDefault();
window.ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');loadFile(e.dataTransfer.files[0])};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')};
$('drop').ondragleave=()=>$('drop').classList.remove('over');
run();
