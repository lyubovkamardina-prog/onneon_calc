const STORAGE_KEY='onneon_combined_app_fixed_v4', DRAFT_KEY='onneon_calc_draft_fixed_v4', WORK_STATUSES=['Принят в работу','Готов к отправке','Отправлен','Выдан'];
const COLORS=[{name:"Холодный белый",hex:"#f2fbff"},{name:"Теплый белый",hex:"#fff0c7"},{name:"Розовый",hex:"#ff74d4"},{name:"Зеленый",hex:"#7dff7b"},{name:"Синий",hex:"#3b7cff"},{name:"Голубой",hex:"#5fe7ff"},{name:"Красный",hex:"#ff4c4c"},{name:"Золотисто-желтый",hex:"#ffd24d"},{name:"Лимонно-желтый",hex:"#f7ff4d"},{name:"Оранжевый",hex:"#ff9b3d"},{name:"Фиолетовый",hex:"#a668ff"}];
const COLOR_HEX=Object.fromEntries(COLORS.map(c=>[c.name,c.hex]));
const PS_RULES_AUTO=[{max:1.5,name:"2A",display:"2A",realW:24,price:470},{max:2.5,name:"3A",display:"3A",realW:36,price:590},{max:4.5,name:"6A",display:"6A",realW:72,price:700},{max:6,name:"8A",display:"8A",realW:96,price:800},{max:10,name:"150W",display:"150W",realW:110,price:500},{max:13,name:"200W",display:"200W",realW:150,price:750},{max:16.5,name:"300W",display:"300W",realW:195,price:850},{max:25,name:"400W",display:"400W",realW:340,price:1150}];
const OUTDOOR_PS=[{max:4,name:"Уличный 60W",display:"Уличный 60W",realW:45,price:750},{max:6.8,name:"Уличный 100W",display:"Уличный 100W",realW:75,price:950},{max:10,name:"Уличный 150W",display:"Уличный 150W",realW:110,price:1150}];
const defaultState={warehouse:{neon:Object.fromEntries(COLORS.map(c=>[c.name,{qty:8,min:3}])),acrylic:{qty:205*305,min:70*70,baseW:205,baseH:305,price:0},ps:Object.fromEntries([...PS_RULES_AUTO.map(x=>x.name),...OUTDOOR_PS.map(x=>x.name)].map(n=>[n,{qty:2,min:1}])),wires:{"Провод питающий 2×0.5":{qty:20,min:4,price:0},"Провод питающий 2×0.26":{qty:10,min:2,price:0},"Провод 220W":{qty:10,min:2,price:0}},mounts:{"Держатели":{qty:24,min:8,price:0},"Подвесы":{qty:6,min:2,price:0}}},archive:[]};

const $=id=>document.getElementById(id), fmt=n=>(Math.round(Number(n||0)*100)/100).toLocaleString('ru-RU'), money=n=>Math.round(Number(n||0)).toLocaleString('ru-RU')+' ₽', meters=n=>fmt(n)+' м', num=id=>parseFloat(($(id).value||'0').toString().replace(',','.'))||0;
const deepClone=obj=>JSON.parse(JSON.stringify(obj));
const colorOptions=(selected="")=>COLORS.map(c=>`<option value="${c.name}" ${c.name===selected?'selected':''}>${c.name}</option>`).join('');
let state = loadState();

function loadState(){const raw=localStorage.getItem(STORAGE_KEY); if(raw){try{return JSON.parse(raw)}catch(e){}} const seed=deepClone(defaultState); localStorage.setItem(STORAGE_KEY,JSON.stringify(seed)); return seed;}
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function saveDraft(){localStorage.setItem(DRAFT_KEY,JSON.stringify(currentDraft()));}
function clearDraft(){localStorage.removeItem(DRAFT_KEY);}
function syncFromStorage(){state = loadState(); renderArchive(); renderWork(); renderWarehouse();}
window.addEventListener('storage', e=>{ if(e.key===STORAGE_KEY){ syncFromStorage(); } });

function addNeonRow(color="",length=""){
  const row=document.createElement('div'); row.className='neonRow';
  row.innerHTML=`<div class="colorWrap"><span class="dot" style="background:${COLOR_HEX[color]||'#fff'}"></span><select class="neonColor">${color?colorOptions(color):`<option value="">Выберите цвет</option>${colorOptions()}`}</select></div><input class="neonMeters" type="number" step="0.1" min="0" value="${length}"><button class="btn-secondary removeNeon" type="button">Удалить</button>`;
  row.querySelector('.neonColor').addEventListener('change',e=>{row.querySelector('.dot').style.background=COLOR_HEX[e.target.value]||'#fff'; saveDraft(); renderCalc();});
  row.querySelector('.neonMeters').addEventListener('input',()=>{saveDraft(); renderCalc();});
  row.querySelector('.removeNeon').addEventListener('click',()=>{row.remove(); if(!document.querySelector('.neonRow')) addNeonRow(); saveDraft(); renderCalc();});
  $('neonList').appendChild(row);
}

function choosePowerSupply(totalBase,isOutdoor){const arr=isOutdoor?OUTDOOR_PS:PS_RULES_AUTO; for(const item of arr){if(totalBase<=item.max) return {...item,supplier:"авто",mode:"auto"};} return {name:"БП не найден",display:"—",realW:0,price:0,supplier:"авто",mode:"auto"};}
function calcPower(totalBase,ps){const neededW=totalBase*9,current=neededW/12,points=Math.max(1,Math.ceil(totalBase/5)); let comment="До 5 м — одной точки обычно достаточно"; if(totalBase>5&&totalBase<=10) comment="5–10 м: лучше подавать питание в 2 точки"; if(totalBase>10) comment="Большие вывески: питание лучше распределить по нескольким точкам"; return {neededW,current,points,comment,rec:ps.display||ps.name};}

function collectCalc(){
  const neonRows=[...document.querySelectorAll('.neonRow')].map(r=>({color:r.querySelector('.neonColor').value,metersBase:parseFloat((r.querySelector('.neonMeters').value||"0").replace(',','.'))||0})).filter(x=>x.color&&x.metersBase>0);
  const neonReserve=Object.fromEntries(neonRows.map(x=>[x.color,x.metersBase*1.1]));
  const totalBase=neonRows.reduce((s,x)=>s+x.metersBase,0), totalReserve=Object.values(neonReserve).reduce((s,x)=>s+x,0);
  const width=num('widthCm'), height=num('heightCm'), milling=num('millingM'), elements=num('elements');
  const mountType=$('mountType').value, mountQty=mountType==='Держатели'?4:1, mountCost=200;
  const acrylicArea=width*height, backingCost=acrylicArea*0.33, millingCost=Math.max(milling>0?milling*80:0,milling>0?500:0), neonCost=totalReserve*180;
  let ps;
  if(document.querySelector('input[name="psMode"]:checked').value==='manual'){
    const manualName=$('psName').value.trim()||"Ручной БП", manualPower=$('psPower').value.trim()||"—";
    ps={name:manualName,display:`${manualName} · ${manualPower}`,power:manualPower,realW:0,price:num('psPrice'),supplier:"вручную",mode:'manual'};
  } else { ps=choosePowerSupply(totalBase,$('isOutdoor').checked); ps.power=ps.display||ps.name; }
  const power=calcPower(totalBase,ps);
  const wire05Qty=power.points, wire026Qty=totalBase>6?1:0, wire220Qty=1;
  const wire05Cost=wire05Qty*32, wire026Cost=wire026Qty*32, wire220Cost=wire220Qty*130;
  const packagingCost=$('packaging').value==='manual'?num('manualPackaging'):parseFloat($('packaging').value||"0");
  const packagingLabel=$('packaging').value==='190'?'Стандарт':$('packaging').value==='250'?'Крупная':'Сложная';
  const sealingCost=parseFloat($('sealing').value||"0"), sealingLabel=sealingCost===0?'Нет':sealingCost===700?'Малая':sealingCost===1200?'Средняя':'Большая';
  const ads=300, gas=260, design=200, deliveryMe=num('deliveryToMe'), deliveryClient=num('deliveryToClient');
  const work=totalBase*250+elements*65;
  const costBase=neonCost+backingCost+millingCost+ps.price+wire05Cost+wire026Cost+wire220Cost+mountCost+packagingCost+sealingCost+ads+gas+design+deliveryMe+deliveryClient;
  const profit=(costBase+work)*0.30, clean=work+profit, sbp=costBase+work+profit, legal=sbp*1.06;
  return {id:Date.now(),createdAt:new Date().toLocaleString('ru-RU'),client:$('clientName').value.trim(),city:$('clientCity').value.trim(),project:$('projectName').value.trim(),deadline:$('deadline').value.trim(),comment:$('commentText').value.trim(),totals:{totalBase,totalReserve,costBase,work,profit,clean,sbp,legal},neonReserve,acrylicArea,milling,elements,mount:{type:mountType,qty:mountQty,cost:mountCost},ps,power,wires:{"Провод питающий 2×0.5":wire05Qty,"Провод питающий 2×0.26":wire026Qty,"Провод 220W":wire220Qty},packaging:{label:packagingLabel,cost:packagingCost},sealing:{label:sealingLabel,cost:sealingCost},extra:{deliveryMe,deliveryClient},status:"Черновик",deducted:false};
}

function calcShortages(calc){
  const out=[]; Object.entries(calc.neonReserve).forEach(([k,v])=>{const have=state.warehouse.neon[k]?.qty||0; if(have<v) out.push({name:`Неон ${k}`,lack:v-have,unit:'м'});});
  if(state.warehouse.acrylic.qty<calc.acrylicArea) out.push({name:'Акрил',lack:calc.acrylicArea-state.warehouse.acrylic.qty,unit:'см²'});
  const psHave=state.warehouse.ps[calc.ps.name]?.qty||0; if(calc.ps.mode!=='manual'&&psHave<1) out.push({name:`БП ${calc.ps.name}`,lack:1-psHave,unit:'шт'});
  Object.entries(calc.wires).forEach(([k,v])=>{const have=state.warehouse.wires[k]?.qty||0; if(have<v) out.push({name:k,lack:v-have,unit:k.includes('220W')?'шт':'м'});});
  const mountHave=state.warehouse.mounts[calc.mount.type]?.qty||0; if(mountHave<calc.mount.qty) out.push({name:calc.mount.type,lack:calc.mount.qty-mountHave,unit:'шт'});
  return out;
}

function makeEstimateText(calc,shortages=[]){
  return [`Клиент: ${calc.client||'—'}`,`Город: ${calc.city||'—'}`,`Проект: ${calc.project||'—'}`,`Дедлайн: ${calc.deadline||'—'}`,`Комментарий: ${calc.comment||'—'}`,'','ФИНАНСЫ:',`- Себестоимость: ${money(calc.totals.costBase)}`,`- Работа: ${money(calc.totals.work)}`,`- Прибыль: ${money(calc.totals.profit)}`,`- Итог через СБП: ${money(calc.totals.sbp)}`,`- Итог с налогом 6%: ${money(calc.totals.legal)}`,'','ЧЕК-ЛИСТ:',...Object.entries(calc.neonReserve).map(([k,v])=>`- Неон ${k}: ${fmt(v)} м`),`- Блок питания: ${calc.ps.name}`,`- Мощность БП: ${calc.ps.power || calc.ps.display || '—'}`,`- Цена БП: ${money(calc.ps.price)}`,`- Точки питания: ${calc.power.points}`,...Object.entries(calc.wires).filter(([,v])=>v>0).map(([k,v])=>`- ${k}: ${fmt(v)} ${k.includes('220W')?'шт':'м'}`),`- Крепление: ${calc.mount.type}, ${calc.mount.qty} шт`,...(shortages.length?['','НЕ ХВАТАЕТ НА СКЛАДЕ:',...shortages.map(x=>`- ${x.name}: ${fmt(x.lack)} ${x.unit}`)]:[])].join('\\n');
}

function renderCalc(){
  const calc=collectCalc();
  $('outNeonTotal').textContent=meters(calc.totals.totalReserve); $('outCostBase').textContent=money(calc.totals.costBase); $('outWork').textContent=money(calc.totals.work); $('outProfit').textContent=money(calc.totals.profit); $('outClean').textContent=money(calc.totals.clean); $('outSbp').textContent=money(calc.totals.sbp); $('outLegal').textContent=money(calc.totals.legal);
  $('powerNeed').textContent=`${Math.round(calc.power.neededW)} W`; $('powerAmp').textContent=`${calc.power.current.toFixed(2).replace('.',',')} A`; $('powerPs').textContent=calc.power.rec; $('powerPoints').textContent=calc.power.points; $('powerComment').textContent=calc.power.comment;
  const psLabel=calc.ps.mode==='manual'?`БП: ${calc.ps.name} (${calc.ps.power||'—'})`:`БП: ${calc.ps.name}`;
  const rows=[['Неон',calc.totals.totalReserve*180],['Подложка',calc.acrylicArea*0.33],['Фрезеровка',Math.max(calc.milling>0?calc.milling*80:0,calc.milling>0?500:0)],[psLabel,calc.ps.price],['Провод 2×0.5',calc.wires["Провод питающий 2×0.5"]*32],['Провод 2×0.26',calc.wires["Провод питающий 2×0.26"]*32],['Провод 220W',calc.wires["Провод 220W"]*130],[`Крепление: ${calc.mount.type}`,calc.mount.cost],[`Упаковка: ${calc.packaging.label}`,calc.packaging.cost],[`Герметизация: ${calc.sealing.label}`,calc.sealing.cost],['Реклама',300],['Бензин до Антона',260],['Макет',200],['Доставка до меня',calc.extra.deliveryMe],['Доставка до клиента',calc.extra.deliveryClient]];
  $('breakdown').innerHTML=rows.map(r=>`<tr><td>${r[0]}</td><td class="right">${money(r[1])}</td></tr>`).join('');
  const shortages=calcShortages(calc); $('shortageBox').innerHTML=shortages.length?shortages.map(x=>`<div class="redText">Не хватает: ${x.name} — ${fmt(x.lack)} ${x.unit}</div>`).join(''):`<span class="badge ok">Материалов хватает</span>`;
  $('estimateText').value=makeEstimateText(calc,shortages); saveDraft(); return calc;
}

function currentDraft(){return {neonRows:[...document.querySelectorAll('.neonRow')].map(r=>({color:r.querySelector('.neonColor').value,meters:r.querySelector('.neonMeters').value})),widthCm:$('widthCm').value,heightCm:$('heightCm').value,millingM:$('millingM').value,elements:$('elements').value,mountType:$('mountType').value,psMode:document.querySelector('input[name="psMode"]:checked').value,isOutdoor:$('isOutdoor').checked,psName:$('psName').value,psPower:$('psPower').value,psPrice:$('psPrice').value,packaging:$('packaging').value,manualPackaging:$('manualPackaging').value,sealing:$('sealing').value,deliveryToMe:$('deliveryToMe').value,deliveryToClient:$('deliveryToClient').value,clientName:$('clientName').value,clientCity:$('clientCity').value,projectName:$('projectName').value,deadline:$('deadline').value,commentText:$('commentText').value};}

function applyDraft(d){
  $('neonList').innerHTML=''; (d.neonRows&&d.neonRows.length?d.neonRows:[{color:'',meters:''}]).forEach(x=>addNeonRow(x.color,x.meters));
  $('widthCm').value=d.widthCm||''; $('heightCm').value=d.heightCm||''; $('millingM').value=d.millingM||''; $('elements').value=d.elements||''; $('mountType').value=d.mountType||'Держатели';
  document.querySelector(`input[name="psMode"][value="${d.psMode||'auto'}"]`).checked=true; $('manualPsBlock').classList.toggle('hidden',(d.psMode||'auto')!=='manual');
  $('isOutdoor').checked=!!d.isOutdoor; $('psName').value=d.psName||''; $('psPower').value=d.psPower||''; $('psPrice').value=d.psPrice||'';
  $('packaging').value=d.packaging||'190'; $('manualPackagingWrap').classList.toggle('hidden',(d.packaging||'190')!=='manual'); $('manualPackaging').value=d.manualPackaging||'';
  $('sealing').value=d.sealing||'0'; $('deliveryToMe').value=d.deliveryToMe||'0'; $('deliveryToClient').value=d.deliveryToClient||'0';
  $('clientName').value=d.clientName||''; $('clientCity').value=d.clientCity||''; $('projectName').value=d.projectName||''; $('deadline').value=d.deadline||''; $('commentText').value=d.commentText||'';
}
function resetCalc(askConfirm=true){if(askConfirm&&!confirm('Сбросить текущий расчёт?')) return; applyDraft({neonRows:[{color:'',meters:''}],widthCm:'',heightCm:'',millingM:'',elements:'',mountType:'Держатели',psMode:'auto',isOutdoor:false,psName:'',psPower:'',psPrice:'',packaging:'190',manualPackaging:'',sealing:'0',deliveryToMe:'0',deliveryToClient:'0',clientName:'',clientCity:'',projectName:'',deadline:'',commentText:''}); clearDraft(); renderCalc();}
function loadDraft(){const raw=localStorage.getItem(DRAFT_KEY); if(raw){try{applyDraft(JSON.parse(raw)); return;}catch(e){}} addNeonRow();}

function deductFromWarehouse(calc){
  Object.entries(calc.neonReserve).forEach(([k,v])=>state.warehouse.neon[k].qty-=v);
  state.warehouse.acrylic.qty-=calc.acrylicArea;
  if(calc.ps.mode!=='manual'&&state.warehouse.ps[calc.ps.name]) state.warehouse.ps[calc.ps.name].qty-=1;
  Object.entries(calc.wires).forEach(([k,v])=>{if(state.warehouse.wires[k]) state.warehouse.wires[k].qty-=v;});
  state.warehouse.mounts[calc.mount.type].qty-=calc.mount.qty;
}
function returnToWarehouse(calc){
  Object.entries(calc.neonReserve).forEach(([k,v])=>state.warehouse.neon[k].qty+=v);
  state.warehouse.acrylic.qty+=calc.acrylicArea;
  if(calc.ps.mode!=='manual'){
    if(!state.warehouse.ps[calc.ps.name]) state.warehouse.ps[calc.ps.name]={qty:0,min:1};
    state.warehouse.ps[calc.ps.name].qty+=1;
  }
  Object.entries(calc.wires).forEach(([k,v])=>{if(state.warehouse.wires[k]) state.warehouse.wires[k].qty+=v;});
  state.warehouse.mounts[calc.mount.type].qty+=calc.mount.qty;
}

const moneySummaryHtml=calc=>`<div class="card moneyGrid"><div class="item"><span>Себестоимость</span><b>${money(calc.totals.costBase)}</b></div><div class="item"><span>Работа</span><b>${money(calc.totals.work)}</b></div><div class="item"><span>Прибыль</span><b>${money(calc.totals.profit)}</b></div><div class="item"><span>Итог через СБП</span><b class="greenText">${money(calc.totals.sbp)}</b></div><div class="item"><span>Итог с налогом 6%</span><b>${money(calc.totals.legal)}</b></div></div>`;

function renderArchive(selectedId=null){
  const archiveOnly=state.archive.filter(calc=>!WORK_STATUSES.includes(calc.status));
  $('archiveList').innerHTML=archiveOnly.length?archiveOnly.map(calc=>{const lacks=calcShortages(calc); return `<div class="calcItem"><div class="calcHead"><div><div class="calcTitle">${calc.project||'Без названия'}</div><div class="calcMeta">${calc.client||'—'} · ${calc.createdAt}</div></div><div><span class="badge ${calc.status==='Отменено'?'bad':'muted'}">${calc.status}</span><div class="small">${calc.deducted?'Материалы списаны':'Не списано'}</div></div></div>${lacks.length?lacks.map(x=>`<div class="redText">Не хватает: ${x.name} — ${fmt(x.lack)} ${x.unit}</div>`).join(''):'<span class="badge ok">Материалов хватает</span>'}<div class="actions" style="margin-top:10px"><button class="btn-secondary openCalc" data-id="${calc.id}" type="button">Открыть</button>${calc.status!=='Отменено'?`<button class="btn-primary toWork" data-id="${calc.id}" type="button">В работу</button><button class="btn-danger cancelCalc" data-id="${calc.id}" type="button">Отменить</button>`:''}</div></div>`;}).join(''):'<div class="small">Архив пока пуст.</div>';
  document.querySelectorAll('.openCalc').forEach(btn=>btn.addEventListener('click',()=>showArchiveCalc(Number(btn.dataset.id))));
  document.querySelectorAll('.toWork').forEach(btn=>btn.addEventListener('click',()=>moveCalcToWork(Number(btn.dataset.id))));
  document.querySelectorAll('.cancelCalc').forEach(btn=>btn.addEventListener('click',()=>cancelCalc(Number(btn.dataset.id))));
  if(selectedId) showArchiveCalc(selectedId);
}

function showArchiveCalc(id){
  const calc=state.archive.find(x=>x.id===id); if(!calc) return; const lacks=calcShortages(calc);
  $('archiveDetail').innerHTML=`<div class="card"><div class="name">${calc.project||'Без названия'}</div><div class="small">${calc.client||'—'} · ${calc.createdAt}</div><div class="sectionTitle">Финансы</div>${moneySummaryHtml(calc)}<div class="sectionTitle">Комментарий</div><div>${calc.comment||'—'}</div><div class="sectionTitle">Чек-лист</div>${Object.entries(calc.neonReserve).map(([k,v])=>`<div><span class="dot" style="background:${COLOR_HEX[k]||'#fff'}"></span> Неон ${k} — ${fmt(v)} м</div>`).join('')}<div>Блок питания — ${calc.ps.name}</div><div>Мощность БП — ${calc.ps.power || calc.ps.display || '—'}</div><div>Цена БП — ${money(calc.ps.price)}</div><div>Точки питания — ${calc.power.points}</div>${Object.entries(calc.wires).filter(([,v])=>v>0).map(([k,v])=>`<div>${k} — ${fmt(v)} ${k.includes('220W')?'шт':'м'}</div>`).join('')}<div>Крепление — ${calc.mount.type}, ${calc.mount.qty} шт</div><div class="sectionTitle">Проверка склада</div>${lacks.length?lacks.map(x=>`<div class="redText">${x.name}: не хватает ${fmt(x.lack)} ${x.unit}</div>`).join(''):'<span class="badge ok">Материалов хватает</span>'}</div>`;
}

function renderWork(selectedId=null){
  const inWork=state.archive.filter(calc=>WORK_STATUSES.includes(calc.status));
  $('workList').innerHTML=inWork.length?inWork.map(calc=>`<div class="calcItem"><div class="calcHead"><div><div class="calcTitle">${calc.project||'Без названия'}</div><div class="calcMeta">${calc.client||'—'} · ${calc.city||'—'} · ${calc.createdAt}</div></div><div><span class="badge ok">${calc.status}</span><div class="small">${calc.deducted?'Материалы списаны':'Не списано'}</div></div></div><div class="small">СБП: ${money(calc.totals.sbp)} · Юр. лицо: ${money(calc.totals.legal)}</div><div class="actions" style="margin-top:10px"><button class="btn-secondary openWork" data-id="${calc.id}" type="button">Открыть</button><button class="btn-secondary nextStatus" data-id="${calc.id}" type="button">Следующий статус</button><button class="btn-danger cancelCalc" data-id="${calc.id}" type="button">Отменить</button></div></div>`).join(''):'<div class="small">Пока нет расчётов в работе.</div>';
  document.querySelectorAll('.openWork').forEach(btn=>btn.addEventListener('click',()=>showWorkCalc(Number(btn.dataset.id))));
  document.querySelectorAll('.nextStatus').forEach(btn=>btn.addEventListener('click',()=>advanceWorkStatus(Number(btn.dataset.id))));
  document.querySelectorAll('#workList .cancelCalc').forEach(btn=>btn.addEventListener('click',()=>cancelCalc(Number(btn.dataset.id))));
  if(selectedId) showWorkCalc(selectedId);
}

function showWorkCalc(id){
  const calc=state.archive.find(x=>x.id===id); if(!calc) return;
  const statusButtons=WORK_STATUSES.map(status=>`<button class="${calc.status===status?'btn-primary':'btn-secondary'} setStatus" data-id="${calc.id}" data-status="${status}" type="button">${status}</button>`).join('');
  const shortages=calcShortages(calc);
  $('workDetail').innerHTML=`<div class="card"><div class="name">${calc.project||'Без названия'}</div><div class="small">${calc.client||'—'} · ${calc.city||'—'} · ${calc.createdAt}</div><div class="sectionTitle">Статус</div><div class="statusBar">${statusButtons}</div><div class="sectionTitle">Финансы</div>${moneySummaryHtml(calc)}<div class="sectionTitle">Данные клиента</div><div>Имя: ${calc.client||'—'}</div><div>Город: ${calc.city||'—'}</div><div>Дедлайн: ${calc.deadline||'—'}</div><div>Комментарий: ${calc.comment||'—'}</div><div class="sectionTitle">Параметры вывески</div>${Object.entries(calc.neonReserve).map(([k,v])=>`<div><span class="dot" style="background:${COLOR_HEX[k]||'#fff'}"></span> Неон ${k} — ${fmt(v)} м</div>`).join('')}<div>Площадь акрила — ${fmt(calc.acrylicArea)} см²</div><div>Фрезеровка — ${fmt(calc.milling)} м</div><div>Количество элементов — ${fmt(calc.elements)}</div><div>Крепление — ${calc.mount.type}, ${calc.mount.qty} шт</div><div class="sectionTitle">Питание и комплектующие</div><div>Блок питания — ${calc.ps.name}</div><div>Мощность БП — ${calc.ps.power || calc.ps.display || '—'}</div><div>Цена БП — ${money(calc.ps.price)}</div><div>Нужная мощность — ${Math.round(calc.power.neededW)} W</div><div>Ток — ${calc.power.current.toFixed(2).replace('.',',')} A</div><div>Точки питания — ${calc.power.points}</div><div>Комментарий по питанию — ${calc.power.comment}</div>${Object.entries(calc.wires).filter(([,v])=>v>0).map(([k,v])=>`<div>${k} — ${fmt(v)} ${k.includes('220W')?'шт':'м'}</div>`).join('')}<div class="sectionTitle">Упаковка и логистика</div><div>Упаковка — ${calc.packaging.label} (${money(calc.packaging.cost)})</div><div>Герметизация — ${calc.sealing.label} (${money(calc.sealing.cost)})</div><div>Доставка до меня — ${money(calc.extra.deliveryMe)}</div><div>Доставка до клиента — ${money(calc.extra.deliveryClient)}</div><div class="sectionTitle">Проверка склада</div>${shortages.length?shortages.map(x=>`<div class="redText">${x.name}: не хватает ${fmt(x.lack)} ${x.unit}</div>`).join(''):'<span class="badge ok">Материалов хватает</span>'}<div class="actions" style="margin-top:12px"><button class="btn-danger cancelCalc" data-id="${calc.id}" type="button">Отменить заказ</button></div></div>`;
  document.querySelectorAll('.setStatus').forEach(btn=>btn.addEventListener('click',()=>{const c=state.archive.find(x=>x.id===Number(btn.dataset.id)); if(!c) return; c.status=btn.dataset.status; saveState(); renderArchive(); renderWork(c.id);}));
  const cancelBtn = $('workDetail').querySelector('.cancelCalc'); if(cancelBtn) cancelBtn.addEventListener('click',()=>cancelCalc(Number(cancelBtn.dataset.id)));
}

function advanceWorkStatus(id){const calc=state.archive.find(x=>x.id===id); if(!calc) return; const i=WORK_STATUSES.indexOf(calc.status); calc.status=WORK_STATUSES[Math.min(i+1,WORK_STATUSES.length-1)]; saveState(); renderArchive(); renderWork(id);}
function moveCalcToWork(id){const calc=state.archive.find(x=>x.id===id); if(!calc) return; if(!calc.deducted){const lacks=calcShortages(calc); if(lacks.length){const msg=lacks.map(x=>`• ${x.name}: не хватает ${fmt(x.lack)} ${x.unit}`).join('\\n'); if(!confirm(`Не хватает материалов:\\n\\n${msg}\\n\\nНажми OK, чтобы списать всё равно.`)) return;} deductFromWarehouse(calc); calc.deducted=true;} calc.status='Принят в работу'; saveState(); renderArchive(); renderWork(id); renderWarehouse();}

function cancelCalc(id){
  const calc=state.archive.find(x=>x.id===id); if(!calc) return;
  if(calc.deducted){ returnToWarehouse(calc); calc.deducted=false; }
  calc.status='Отменено';
  saveState(); renderArchive(id); renderWork(); renderWarehouse();
  if($('workDetail')) $('workDetail').innerHTML='Заказ отменён. Комплектующие возвращены на склад.';
}

function getWarehouseDraft(){
  const draft=deepClone(state.warehouse);
  document.querySelectorAll('[data-path]').forEach(inp=>{
    const p=inp.dataset.path.split('|');
    const value=parseFloat(inp.value||'0');
    if(p[0]==='acrylic') draft.acrylic[p[1]]=value;
    else draft[p[0]][p[1]][p[2]]=value;
  });
  return draft;
}
function saveWarehouseEdits(){ state.warehouse = getWarehouseDraft(); saveState(); renderWarehouse(); alert('Склад сохранён'); }
function reloadWarehouse(){ syncFromStorage(); alert('Склад обновлён'); }

const badgeFor=item=>item.qty<item.min?'<span class="badge bad">Ниже минимума</span>':item.qty<=item.min*1.2?'<span class="badge warn">Близко к минимуму</span>':'<span class="badge ok">ОК</span>';
const approxRect=(area,baseW=205)=>`${Math.max(0,Math.round(baseW))} × ${Math.max(0,Math.round(area/baseW))} см`;
function lowItems(){const out=[]; Object.entries(state.warehouse.neon).forEach(([name,it])=>{if(it.qty<it.min) out.push(`${name}: осталось ${fmt(it.qty)} м`);}); const a=state.warehouse.acrylic; if(a.qty<a.min) out.push(`Акрил: осталось ${fmt(a.qty)} см²`); Object.entries(state.warehouse.ps).forEach(([name,it])=>{if(it.qty<it.min) out.push(`${name}: осталось ${fmt(it.qty)} шт`);}); Object.entries(state.warehouse.wires).forEach(([name,it])=>{if(it.qty<it.min) out.push(`${name}: осталось ${fmt(it.qty)} ${name.includes('220W')?'шт':'м'}`);}); Object.entries(state.warehouse.mounts).forEach(([name,it])=>{if(it.qty<it.min) out.push(`${name}: осталось ${fmt(it.qty)} шт`);}); return out;}
function populateReceiptItems(){const opts=[]; Object.keys(state.warehouse.neon).forEach(k=>opts.push({path:`neon|${k}`,label:`Неон — ${k}`})); opts.push({path:`acrylic|Акрил`,label:`Акрил`}); Object.keys(state.warehouse.ps).forEach(k=>opts.push({path:`ps|${k}`,label:`БП — ${k}`})); Object.keys(state.warehouse.wires).forEach(k=>opts.push({path:`wires|${k}`,label:`Провод — ${k}`})); Object.keys(state.warehouse.mounts).forEach(k=>opts.push({path:`mounts|${k}`,label:`Крепление — ${k}`})); $('receiptItem').innerHTML=opts.map(o=>`<option value="${o.path}">${o.label}</option>`).join('');}
function renderWarehouse(){
  $('neonItems').innerHTML=Object.entries(state.warehouse.neon).map(([name,item])=>`<div class="card"><div class="rowSimple"><div><div class="name"><span class="dot" style="background:${COLOR_HEX[name]||'#fff'}"></span>${name}</div><div class="small">Единица: м</div></div><div><label>Остаток</label><input data-path="neon|${name}|qty" type="number" step="0.1" value="${item.qty}"></div><div><label>Мин. остаток</label><input data-path="neon|${name}|min" type="number" step="0.1" value="${item.min}"></div><div class="right">${badgeFor(item)}</div></div></div>`).join('');
  const a=state.warehouse.acrylic; $('acrylicItems').innerHTML=`<div class="card"><div class="row"><div><div class="name">Акрил (лист 205×305 см)</div><div class="small">Остаток: ${fmt(a.qty)} см² · примерно осталось ${approxRect(a.qty,a.baseW)}</div></div><div><label>Остаток</label><input data-path="acrylic|qty" type="number" step="1" value="${a.qty}"></div><div><label>Мин. остаток</label><input data-path="acrylic|min" type="number" step="1" value="${a.min}"></div><div><label>Закуп. цена</label><input data-path="acrylic|price" type="number" step="0.01" value="${a.price||0}"></div><div class="right">${badgeFor(a)}</div></div></div>`;
  $('psItems').innerHTML=Object.entries(state.warehouse.ps).map(([name,item])=>`<div class="card"><div class="rowSimple"><div><div class="name">${name}</div><div class="small">Единица: шт</div></div><div><label>Остаток</label><input data-path="ps|${name}|qty" type="number" step="1" value="${item.qty}"></div><div><label>Мин. остаток</label><input data-path="ps|${name}|min" type="number" step="1" value="${item.min}"></div><div class="right">${badgeFor(item)}</div></div></div>`).join('');
  $('wireItems').innerHTML=Object.entries(state.warehouse.wires).map(([name,item])=>`<div class="card"><div class="row"><div><div class="name">${name}</div><div class="small">Единица: ${name.includes('220W')?'шт':'м'}</div></div><div><label>Остаток</label><input data-path="wires|${name}|qty" type="number" step="0.1" value="${item.qty}"></div><div><label>Мин. остаток</label><input data-path="wires|${name}|min" type="number" step="0.1" value="${item.min}"></div><div><label>Закуп. цена</label><input data-path="wires|${name}|price" type="number" step="0.01" value="${item.price||0}"></div><div class="right">${badgeFor(item)}</div></div></div>`).join('');
  $('mountItems').innerHTML=Object.entries(state.warehouse.mounts).map(([name,item])=>`<div class="card"><div class="row"><div><div class="name">${name}</div><div class="small">Единица: шт</div></div><div><label>Остаток</label><input data-path="mounts|${name}|qty" type="number" step="1" value="${item.qty}"></div><div><label>Мин. остаток</label><input data-path="mounts|${name}|min" type="number" step="1" value="${item.min}"></div><div><label>Закуп. цена</label><input data-path="mounts|${name}|price" type="number" step="0.01" value="${item.price||0}"></div><div class="right">${badgeFor(item)}</div></div></div>`).join('');
  const lows=lowItems(); $('lowCount').textContent=lows.length; $('itemCount').textContent=COLORS.length+1+Object.keys(state.warehouse.ps).length+Object.keys(state.warehouse.wires).length+Object.keys(state.warehouse.mounts).length; $('lowList').innerHTML=lows.length?lows.map(x=>`<div class="card"><span class="badge bad">⚠</span> ${x}</div>`).join(''):`<div class="card"><span class="badge ok">Всё в норме</span></div>`; populateReceiptItems();
}

$('calcBtn').addEventListener('click',renderCalc);
$('shareBtn').addEventListener('click',async()=>{renderCalc(); const text=$('estimateText').value; if(navigator.share){try{await navigator.share({title:'OnNeon — смета',text})}catch(e){}} else {try{await navigator.clipboard.writeText(text); alert('Смета скопирована')}catch(e){}}});
$('copyBtn').addEventListener('click',async()=>{renderCalc(); try{await navigator.clipboard.writeText($('estimateText').value); alert('Смета скопирована')}catch(e){}});
$('saveCalcBtn').addEventListener('click',()=>{const calc=renderCalc(); state.archive.unshift(deepClone(calc)); saveState(); renderArchive(); renderWork(); alert('Расчёт сохранён в архив');});
$('addColorBtn').addEventListener('click',()=>{addNeonRow(); saveDraft();});
$('resetCalcBtn').addEventListener('click',()=>resetCalc(true));

$('warehouseSaveBtn').addEventListener('click',saveWarehouseEdits);
$('warehouseReloadBtn').addEventListener('click',reloadWarehouse);

$('receiptSave').addEventListener('click',()=>{
  const path=$('receiptItem').value.split('|'), qty=parseFloat($('receiptQty').value||'0'), price=parseFloat($('receiptPrice').value||'0'); if(!qty) return alert('Введите количество');
  state.warehouse = getWarehouseDraft();
  if(path[0]==='acrylic'){state.warehouse.acrylic.qty+=qty; if(price) state.warehouse.acrylic.price=price;}
  else if(path[0]==='neon'){state.warehouse.neon[path[1]].qty+=qty;}
  else if(path[0]==='ps'){state.warehouse.ps[path[1]].qty+=qty;}
  else if(path[0]==='wires'){state.warehouse.wires[path[1]].qty+=qty; if(price) state.warehouse.wires[path[1]].price=price;}
  else if(path[0]==='mounts'){state.warehouse.mounts[path[1]].qty+=qty; if(price) state.warehouse.mounts[path[1]].price=price;}
  $('receiptQty').value=''; $('receiptPrice').value=''; saveState(); renderWarehouse(); alert('Поступление сохранено');
});

document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); ['calc','archive','work','warehouse'].forEach(name=>$('tab-'+name).classList.toggle('hidden',name!==btn.dataset.tab));}));
document.querySelectorAll('input[name="psMode"]').forEach(radio=>radio.addEventListener('change',()=>{$('manualPsBlock').classList.toggle('hidden',document.querySelector('input[name="psMode"]:checked').value!=='manual'); saveDraft(); renderCalc();}));
$('isOutdoor').addEventListener('change',()=>{saveDraft(); renderCalc();});
$('packaging').addEventListener('change',()=>{$('manualPackagingWrap').classList.toggle('hidden',$('packaging').value!=='manual'); saveDraft(); renderCalc();});
['widthCm','heightCm','millingM','elements','mountType','psName','psPower','psPrice','manualPackaging','sealing','deliveryToMe','deliveryToClient','clientName','clientCity','projectName','deadline','commentText'].forEach(id=>{$(id).addEventListener('input',()=>{saveDraft(); renderCalc();}); $(id).addEventListener('change',()=>{saveDraft(); renderCalc();});});

loadDraft(); renderCalc(); renderArchive(); renderWork(); renderWarehouse();
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));}
