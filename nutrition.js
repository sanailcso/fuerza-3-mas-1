/* Diario personal: no se suben fotos salvo al pulsar Analizar. */
(()=>{
"use strict";
const $=s=>document.querySelector(s), KEY="fitNutritionV1";
const foods=[
 ["Pan",265,9], ["Pan integral",247,13], ["Atún al natural",100,23],
 ["Jamón serrano",241,31], ["Tomate",18,1], ["Aceite de oliva",884,0],
 ["Plátano",89,1.1], ["Pechuga de pollo",165,31], ["Arroz cocido",130,2.7],
 ["Pasta cocida",158,5.8], ["Patatas cocidas",87,1.9], ["Huevo",143,12.6],
 ["Leche entera",61,3.2], ["Queso curado",400,25], ["Café con leche",40,2]
];
let state=read(),editing=null,photo=null;
const day=()=>$('#date').value;
const round=n=>Math.round(Number(n)||0);
function read(){try{const d=JSON.parse(localStorage.getItem(KEY));return d&&Array.isArray(d.meals)?d:{meals:[],endpoint:""}}catch{return{meals:[],endpoint:""}}}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{alert("No queda espacio para guardar el diario en este dispositivo.");return false}}
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]))}
function totals(items){return items.reduce((a,i)=>{const factor=(Number(i.grams)||0)/100;a.kcal+=(Number(i.kcal100)||0)*factor;a.protein+=(Number(i.protein100)||0)*factor;return a},{kcal:0,protein:0})}
const civilDate=key=>new Date(key+"T00:00:00Z");
const dateKey=d=>d.toISOString().slice(0,10);
function shiftDay(key,delta){const d=civilDate(key);d.setUTCDate(d.getUTCDate()+delta);return dateKey(d)}
function monday(key){return shiftDay(key,-((civilDate(key).getUTCDay()+6)%7))}
const dateLabel=new Intl.DateTimeFormat("es-ES",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const spanLabel=new Intl.DateTimeFormat("es-ES",{day:"numeric",month:"short",timeZone:"UTC"});
const integer=new Intl.NumberFormat("es-ES",{maximumFractionDigits:0});
const decimal=new Intl.NumberFormat("es-ES",{maximumFractionDigits:1});
let weekOffset=0;

function averageForDays(daily,start,end,completeOnly=false){
  let days=0,kcal=0,protein=0;
  for(const [date,t] of daily){
    if(date<start||date>end||(completeOnly&&!t.complete))continue;
    days++;kcal+=t.kcal;protein+=t.protein;
  }
  return {days,kcal:days?kcal/days:null,protein:days?protein/days:null};
}
function formatDelta(value,format){
  const digits=format.format(Math.abs(value));
  return digits==="0"?"0":(value>0?"+":"−")+digits;
}
function reference(label,goal,actual,unit,format){
  if(!Number.isFinite(goal)||goal<=0)return "";
  return `<small>${label}: ${format.format(goal)} ${unit}${actual===null?"":` · ${formatDelta(actual-goal,format)} ${unit}`}</small>`;
}
const MIN_COMPLETE_DAYS=3, MAINTENANCE_BAND=100;
function weightTrend(daily,start,end,maintenance){
  const complete=averageForDays(daily,start,end,true);
  let title="Tendencia de peso sin estimar",detail;
  if(!Number.isFinite(maintenance)||maintenance<=0){
    detail="Añade tus calorías de mantenimiento.";
  }else if(complete.days<MIN_COMPLETE_DAYS){
    detail=`${complete.days} de ${MIN_COMPLETE_DAYS} días completos mínimos para mostrar una tendencia.`;
  }else{
    const balance=complete.kcal-maintenance;
    title=Math.abs(balance)<=MAINTENANCE_BAND?"Cerca del mantenimiento":balance<0?"Apunta a bajar de peso":"Apunta a subir de peso";
    detail=`${formatDelta(balance,integer)} kcal/día frente al mantenimiento · ${complete.days} días completos.`;
  }
  return `<div class="weight-trend"><strong>${title}</strong><small>${detail}</small></div>`;
}
function periodSummary(daily,start,end,range){
  const summary=averageForDays(daily,start,end),goals=state.goals||{};
  const elapsed=(civilDate(end)-civilDate(start))/86400000+1;
  const hasData=summary.days>0;
  const avg=(value,unit,format)=>hasData?`${format.format(value)} ${unit}`:"—";
  return `<p class="trend-note trend-coverage">${range}<br>${summary.days} de ${elapsed} ${elapsed===1?"día":"días"} con registro</p>
    <div class="trend-metrics"><div><span>Calorías / día</span><strong>${avg(summary.kcal,"kcal",integer)}</strong>
    ${reference("Objetivo",goals.kcal,summary.kcal,"kcal",integer)}${reference("Basal",goals.basal,summary.kcal,"kcal",integer)}</div>
    <div><span>Proteína / día</span><strong>${avg(summary.protein,"g",decimal)}</strong>
    ${reference("Objetivo",goals.protein,summary.protein,"g",decimal)}</div></div>
    ${hasData?"":'<p class="trend-note trend-empty">Sin comidas registradas en este periodo.</p>'}
    ${weightTrend(daily,start,end,goals.maintenance)}`;
}
function renderTrends(){
  const now=today(),daily=new Map();
  const completed=new Set(Array.isArray(state.completedDays)?state.completedDays:[]);
  let first=now;
  for(const meal of state.meals){
    if(typeof meal.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(meal.date)||meal.date>now||!Array.isArray(meal.items)||!meal.items.length)continue;
    const t=totals(meal.items),entry=daily.get(meal.date)||{kcal:0,protein:0,complete:completed.has(meal.date)};
    entry.kcal+=t.kcal;entry.protein+=t.protein;
    daily.set(meal.date,entry);
    if(meal.date<first)first=meal.date;
  }
  const currentMonday=monday(now);
  const oldestOffset=Math.round((civilDate(monday(first))-civilDate(currentMonday))/(7*86400000));
  weekOffset=Math.max(oldestOffset,Math.min(0,weekOffset));
  const start=shiftDay(currentMonday,weekOffset*7),end=weekOffset===0?now:shiftDay(start,6);
  const monthStart=now.slice(0,7)+"-01";
  $("#prevWeek").disabled=weekOffset<=oldestOffset;
  $("#nextWeek").disabled=weekOffset===0;
  $("#weekTitle").textContent=weekOffset===0?"Semana actual":"Resumen semanal";
  const weekRange=start===end?dateLabel.format(civilDate(end)):`${spanLabel.format(civilDate(start))} al ${dateLabel.format(civilDate(end))}`;
  $("#weekTrend").innerHTML=periodSummary(daily,start,end,weekRange);
  $("#monthTrend").innerHTML=periodSummary(daily,monthStart,now,`Hasta el ${dateLabel.format(civilDate(now))}`);
}
function render(){renderTrends();const meals=state.meals.filter(m=>m.date===day()).sort((a,b)=>b.created-a.created),sum=totals(meals.flatMap(m=>m.items));$('#totalKcal').textContent=round(sum.kcal);$('#totalProtein').textContent=round(sum.protein);$('#totalMeals').textContent=meals.length;
 $("#completeDayWrap").hidden=!meals.length||day()>today();
 $("#completeDay").checked=Array.isArray(state.completedDays)&&state.completedDays.includes(day());
 $('#mealList').innerHTML=meals.length?meals.map(m=>{const t=totals(m.items);return `<div class="meal"><button data-edit="${esc(m.id)}"><span><b>${esc(m.name)}</b><small>${m.items.length} ingredientes · ${round(t.protein)} g proteína</small></span><strong>${round(t.kcal)} kcal</strong></button></div>`}).join(""):'<p class="empty">Todavía no has registrado comidas este día.</p>';
 const seen=new Map();for(const m of state.meals){const k=m.name.trim().toLowerCase();const entry=seen.get(k)||{meal:m,count:0};entry.count++;if(m.created>entry.meal.created)entry.meal=m;seen.set(k,entry)}
 const frequent=[...seen.values()].sort((a,b)=>b.count-a.count||b.meal.created-a.meal.created).slice(0,8);$('#frequent').innerHTML=frequent.length?frequent.map(x=>`<button data-repeat="${esc(x.meal.id)}">${esc(x.meal.name)} · ${round(totals(x.meal.items).kcal)} kcal</button>`).join(""):'<span class="empty">Tus comidas guardadas aparecerán aquí para repetirlas en un toque.</span>';
}
function newItem(name="",grams=100,kcal100=0,protein100=0){return{name,grams,kcal100,protein100}}
function openEditor(meal=null,preview=null){editing=meal?.id||null;photo=preview;$('#editorTitle').textContent=meal?'Editar comida':'Nueva comida';$('#mealName').value=meal?.name||'';$('#photoPreview').innerHTML=preview?`<img class="previewImg" src="${preview}" alt="Foto seleccionada">`:'';$('#deleteMeal').hidden=!meal;$('#items').innerHTML='';for(const i of meal?.items||[])addRow(i);if(!meal)addRow();updateTotal();$('#capture').close();$('#editor').showModal()}
function addRow(item=newItem()){const el=document.createElement('div');el.className='item';el.innerHTML=`<div class="itemtop"><input class="foodname" list="foodSuggestions" placeholder="Ingrediente" aria-label="Ingrediente" maxlength="90" value="${esc(item.name)}"><input class="grams" type="number" min="0" max="10000" step="1" aria-label="Gramos" value="${Number(item.grams)||0}"><button type="button" class="remove" aria-label="Quitar ingrediente">×</button></div><div class="itemdetails"><label>Gramos<input class="gramsMirror" type="number" min="0" max="10000" step="1" value="${Number(item.grams)||0}"></label><label>kcal / 100 g<input class="kcal100" type="number" min="0" max="1000" step="0.1" value="${Number(item.kcal100)||0}"></label><label>Proteína / 100 g<input class="protein100" type="number" min="0" max="100" step="0.1" value="${Number(item.protein100)||0}"></label></div>`;$('#items').append(el);
 el.querySelector('.remove').onclick=()=>{el.remove();updateTotal()};el.querySelectorAll('input').forEach(input=>input.addEventListener('input',()=>{if(input.classList.contains('grams'))el.querySelector('.gramsMirror').value=input.value;if(input.classList.contains('gramsMirror'))el.querySelector('.grams').value=input.value;if(input.classList.contains('foodname')){const f=foods.find(f=>f[0].toLowerCase()===input.value.trim().toLowerCase());if(f){el.querySelector('.kcal100').value=f[1];el.querySelector('.protein100').value=f[2]}}updateTotal()}))}
function items(){return [...$('#items .item')].map(el=>({name:el.querySelector('.foodname').value.trim(),grams:Number(el.querySelector('.grams').value),kcal100:Number(el.querySelector('.kcal100').value),protein100:Number(el.querySelector('.protein100').value)})).filter(i=>i.name&&Number.isFinite(i.grams)&&i.grams>0)}
function updateTotal(){const t=totals(items());$('#editKcal').textContent=`${round(t.kcal)} kcal`;$('#editProtein').textContent=`${round(t.protein)} g proteína`}
function save(){const name=$('#mealName').value.trim(),rows=items();if(!name||!rows.length||rows.some(i=>i.grams>10000||i.kcal100<0||i.kcal100>1000||i.protein100<0||i.protein100>100)){alert('Añade un nombre y al menos un ingrediente con valores válidos.');return}const before=JSON.stringify(state);if(editing){const m=state.meals.find(x=>x.id===editing);if(m){m.name=name;m.items=rows}}else state.meals.push({id:crypto.randomUUID(),date:day(),name,items:rows,created:Date.now()});if(!persist()){state=JSON.parse(before);return}$('#editor').close();render()}
function capture(body,title){$('#captureTitle').textContent=title;$('#captureBody').innerHTML=body;$('#capture').showModal()}
function photoFlow(){capture(`<p>Haz una foto o elige una imagen. Puedes añadir una nota sobre aceite, salsas o ingredientes ocultos.</p><label>Nota para el análisis<textarea id="photoNote" placeholder="Por ejemplo: lleva una cucharada de aceite"></textarea></label><button id="pickPhoto" class="primary">Elegir foto</button><p class="note">La foto solo se envía al servicio de análisis cuando pulses Analizar.</p>`,'Analizar una foto');$('#pickPhoto').onclick=()=>$('#photoInput').click()}
async function compressed(file){const bitmap=await createImageBitmap(file),scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();return canvas.toDataURL('image/jpeg',.8)}
async function picked(file){if(!file)return;let data;try{data=await compressed(file)}catch{alert('No se ha podido abrir la imagen.');return}const note=$('#photoNote').value;$('#captureBody').innerHTML=`<img class="previewImg" alt="Foto para analizar"><p class="status" id="analysisStatus"></p><div class="captureActions"><button id="manualPhoto">Registrar a mano</button><button id="analyzePhoto" class="primary">Analizar foto</button></div><p class="hint">Si el análisis falla, puedes registrar la comida a mano.</p>`;$('#captureBody img').src=data;$('#manualPhoto').onclick=()=>openEditor(null,data);$('#analyzePhoto').onclick=()=>analyze(data,note)}
async function analyze(image,note){if(!state.endpoint||!sessionStorage.getItem('fitNutritionToken')){settings(image,note);return}const status=$('#analysisStatus'),btn=$('#analyzePhoto');btn.disabled=true;status.textContent='Analizando la comida…';try{const response=await fetch(state.endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${sessionStorage.getItem('fitNutritionToken')}`},body:JSON.stringify({image,note})});if(!response.ok)throw Error(`Error ${response.status}`);const result=await response.json();if(!Array.isArray(result.items)||!result.items.length)throw Error('Respuesta sin ingredientes');const meal={name:String(result.name||'Comida').slice(0,100),items:result.items.map(i=>newItem(String(i.name||''),Number(i.grams),Number(i.kcal100),Number(i.protein100)))};openEditor(meal,image);editing=null}catch(e){status.textContent=`No se pudo analizar (${e.message}). Puedes registrarla a mano.`}finally{btn.disabled=false}}
function settings(image,note){$('#captureBody').innerHTML=`<p>Para analizar fotos hace falta conectar el servidor de nutrición. La clave de IA se guarda allí; aquí solo se introduce el acceso personal.</p><label>Dirección HTTPS del servidor<input id="endpoint" type="url" placeholder="https://tu-servidor.example/analyze" value="${esc(state.endpoint)}"></label><label>Acceso personal<input id="accessToken" type="password" autocomplete="off" placeholder="Token del servidor"></label><div class="captureActions"><button id="manualPhoto">Registrar a mano</button><button id="saveEndpoint" class="primary">Conectar y analizar</button></div><p class="hint">El acceso personal se conserva solo hasta cerrar esta pestaña. No introduzcas aquí la clave de OpenAI.</p>`;$('#manualPhoto').onclick=()=>openEditor(null,image);$('#saveEndpoint').onclick=()=>{let u;try{u=new URL($('#endpoint').value);if(u.protocol!=='https:'||!$('#accessToken').value.trim())throw Error()}catch{alert('Introduce la dirección HTTPS y el acceso personal.');return}state.endpoint=u.href;sessionStorage.setItem('fitNutritionToken',$('#accessToken').value.trim());persist();$('#captureBody').innerHTML='<p id="analysisStatus" class="status"></p><button id="analyzePhoto" class="primary">Analizar foto</button>';$('#analyzePhoto').onclick=()=>analyze(image,note);$('#analyzePhoto').click()}}
function description(){capture(`<label>¿Qué has comido?<textarea id="description" placeholder="Por ejemplo: pan integral, atún y una cucharada de aceite"></textarea></label><button class="primary" id="useDescription">Continuar</button><p class="hint">La descripción sirve de guía. Comprueba las cantidades antes de guardar.</p>`,'Describir comida');$('#useDescription').onclick=()=>{const v=$('#description').value.trim();if(!v)return;openEditor(null);$('#mealName').value=v.slice(0,100);let lower=v.toLowerCase().replaceAll('atún','atún al natural');const found=[];for(const f of [...foods].sort((a,b)=>b[0].length-a[0].length)){const name=f[0].toLowerCase();if(lower.includes(name)){found.push(f);lower=lower.replace(name,' ')}}$('#items').innerHTML='';for(const f of found)addRow(newItem(f[0],100,f[1],f[2]));if(!found.length)addRow();updateTotal()}}
function barcode(){capture(`<p>Introduce el número del código de barras del producto.</p><label>Código EAN<input id="ean" inputmode="numeric" pattern="[0-9]*" placeholder="841…"></label><button id="lookup" class="primary">Buscar producto</button><p class="status" id="lookupStatus"></p>`,'Buscar un producto');$('#lookup').onclick=async()=>{const ean=$('#ean').value.trim();if(!/^\d{8,14}$/.test(ean)){alert('Introduce un código de 8 a 14 cifras.');return}$('#lookupStatus').textContent='Buscando producto…';try{const res=await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,nutriments,brands`,{headers:{'User-Agent':'Fuerza3Plus1/1.0'}});const data=await res.json(),p=data.product,n=p?.nutriments;if(!res.ok||data.status!==1||!n)throw Error('Producto no encontrado');const kcal=Number(n['energy-kcal_100g']),protein=Number(n.proteins_100g);if(!Number.isFinite(kcal)||!Number.isFinite(protein))throw Error('Faltan datos nutricionales');const name=String(p.product_name||p.brands||'Producto');openEditor({name,items:[newItem(name,100,kcal,protein)]});editing=null}catch(e){$('#lookupStatus').textContent=`${e.message}. Puedes introducir la etiqueta manualmente.`}}}
const goalFields={kcal:$("#kcalGoal"),basal:$("#basalGoal"),maintenance:$("#maintenanceGoal"),protein:$("#proteinGoal")};
for(const [key,input] of Object.entries(goalFields))input.value=state.goals?.[key]??"";
$("#prevWeek").onclick=()=>{weekOffset--;renderTrends()};
$("#nextWeek").onclick=()=>{weekOffset++;renderTrends()};
$("#trendGoals").onsubmit=event=>{
  event.preventDefault();
  const previous=state.goals;
  state.goals=Object.fromEntries(Object.entries(goalFields).map(([key,input])=>[key,input.value===""?null:input.valueAsNumber]));
  if(!persist()){state.goals=previous;return}
  renderTrends();
  $("#goalStatus").textContent="Guardados en este dispositivo.";
};
$("#trendGoals").oninput=()=>{$("#goalStatus").textContent=""};
$("#completeDay").onchange=event=>{
  const date=day();
  if(!date||date>today()||!state.meals.some(meal=>meal.date===date)){render();return}
  const previous=state.completedDays, dates=new Set(Array.isArray(previous)?previous:[]);
  if(event.target.checked)dates.add(date);else dates.delete(date);
  state.completedDays=[...dates];
  if(!persist())state.completedDays=previous;
  render();
};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderTrends()});
$('#date').value=today();$('#date').onchange=render;$('#photoBtn').onclick=photoFlow;$('#textBtn').onclick=description;$('#barcodeBtn').onclick=barcode;$('#closeCapture').onclick=()=>$('#capture').close();$('#photoInput').onchange=e=>{picked(e.target.files[0]);e.target.value=''};$('#addItem').onclick=()=>addRow();$('#saveMeal').onclick=save;
$('#deleteMeal').onclick=()=>{if(!editing||!confirm('¿Eliminar esta comida?'))return;const previous=state.meals,completed=state.completedDays,date=previous.find(m=>m.id===editing)?.date;state.meals=previous.filter(m=>m.id!==editing);if(date&&!state.meals.some(m=>m.date===date)&&Array.isArray(completed))state.completedDays=completed.filter(d=>d!==date);if(persist()){$('#editor').close();render()}else{state.meals=previous;state.completedDays=completed}};
$('#mealList').onclick=e=>{const b=e.target.closest('[data-edit]');if(b)openEditor(state.meals.find(m=>m.id===b.dataset.edit))};
$('#frequent').onclick=e=>{const b=e.target.closest('[data-repeat]'),m=b&&state.meals.find(m=>m.id===b.dataset.repeat);if(!m)return;state.meals.push({id:crypto.randomUUID(),date:day(),name:m.name,items:m.items.map(i=>({...i})),created:Date.now()});persist();render()};
$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,meals:state.meals,goals:state.goals,completedDays:state.completedDays},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`fuerza-comidas-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const datalist=document.createElement('datalist');datalist.id='foodSuggestions';datalist.innerHTML=foods.map(f=>`<option value="${esc(f[0])}">`).join('');document.body.append(datalist);render();
})();

