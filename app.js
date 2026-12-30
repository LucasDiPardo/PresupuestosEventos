{
/* ================= CONFIG ================= */
const SB_URL='https://pirbfzakwgmfdywrsppt.supabase.co';
const SB_KEY='sb_publishable_EsbRFn9a_DoQZoLP-OuE5Q_yH_JT8s9';
const BUCKET='fotos';

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const blob=id=>!id?'':/^(img\/|https:\/\/)/.test(id)?id:`${SB_URL}/storage/v1/object/public/${BUCKET}/${String(id).split('/').map(encodeURIComponent).join('/')}`;
const bgi=id=>id?`background-image:url('${esc(blob(id))}')`:'';
const CATS=['Musicalización','Sonido','Iluminación','Pantallas LED','Efectos especiales','Escenarios y estructuras','Pisos y techos','Ambientación','Logística y viáticos','Otros'];
const UNITS=['unidad','m²','metro','hora','evento','km'];
const STATUS=['borrador','enviado','aceptado','perdido'];
const VIEWS=['presupuestos','armados','salones','catalogo','stock','fotos','marcas','usuarios'];
const S={items:[],photos:[],brands:[],quotes:[],layouts:[],salones:[],subs:[],stab:'disp',sd0:'',sd1:'',sal:null,salSel:null,salWalls:false,members:[],settings:{rate:1200},cur:null,editing:null,lay:null,laySel:null,backTo:null,pf:'Todas',q:'',iq:''};
let sb=null,user=null,saveT=null,laySaveT=null,pvT=null,started=false;
/* selección múltiple: laySel/salSel es el principal; layMore/salMore los demás. Asignar laySel/salSel a mano limpia el resto. */
S.layMore=[];S.salMore=[];S.layMulti=false;S.layHide=new Set();S.salHide=new Set();
for(const[k,m]of[['laySel','layMore'],['salSel','salMore']]){let v=S[k];delete S[k];Object.defineProperty(S,k,{get:()=>v,set:x=>{v=x;S[m]=[]},enumerable:true})}
function setMulti(k,m,ids){ids=[...new Set(ids.filter(Boolean))];S[k]=ids[0]||null;S[m]=ids.slice(1)}
const isSel=(s,id)=>s instanceof Set?s.has(id):s===id;
const app=$('#app');

/* ================= DATOS (Supabase) ================= */
const subs={},refT={};
async function refresh(col){if(!sb)return;const{data,error}=await sb.from('docs').select('id,data').eq('col',col);
  if(error){toast('Error al leer '+col+': '+error.message);return}
  const docs=data.map(r=>({id:r.id,data:()=>r.data}));(subs[col]||[]).forEach(f=>f({docs}))}
const refreshSoon=col=>{clearTimeout(refT[col]);refT[col]=setTimeout(()=>refresh(col),250)};
const db={collection:col=>({onSnapshot(fn){(subs[col]??=[]).push(fn);refresh(col)}}),
  doc:p=>{const i=p.indexOf('/'),col=p.slice(0,i),id=p.slice(i+1);return{
    set:async d=>{const{error}=await sb.from('docs').upsert({col,id,data:d,updated_at:new Date().toISOString()});if(error)throw error},
    delete:async()=>{const{error}=await sb.from('docs').delete().eq('col',col).eq('id',id);if(error)throw error;refreshSoon(col)}}}};
const assets={upload:async b=>{const ext=({'image/png':'png','image/webp':'webp','image/svg+xml':'svg','image/jpeg':'jpg'})[b.type]||'jpg';const path=`u/${uid()}.${ext}`;
    const{error}=await sb.storage.from(BUCKET).upload(path,b,{contentType:b.type||'image/jpeg',upsert:false});if(error)throw error;return{id:path}},
  delete:async id=>{if(!id||/^img\//.test(id))return;await sb.storage.from(BUCKET).remove([id])}};
function saveFile(b,name){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},3000)}

/* ---------- utilidades de dinero ---------- */
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:0};
const conv=(v,from,to)=>{v=num(v);if((from||'USD')===(to||'USD'))return v;const r=num(S.settings.rate)||1;return (from||'USD')==='USD'?v*r:v/r};
const fmt=(v,c)=>(c==='ARS'?'$ ':'USD ')+Math.round(v).toLocaleString('es-AR');
const fmtN=n=>(Math.round(n*100)/100).toLocaleString('es-AR');
const lineQty=l=>l.unit==='m²'&&num(l.w)&&num(l.h)?num(l.w)*num(l.h):num(l.qty);
const lineTot=(l,c)=>conv(lineQty(l)*num(l.price),l.cur,c);
const lineCost=(l,c)=>conv(lineQty(l)*num(l.cost),l.cur,c);
const packSub=(p,c)=>(p.lines||[]).reduce((a,l)=>a+lineTot(l,c),0);
const packCost=(p,c)=>(p.lines||[]).reduce((a,l)=>a+lineCost(l,c),0);
const packTot=(p,c)=>{const s=packSub(p,c);if(p.adj==='pct')return s*(1-num(p.adjVal)/100);if(p.adj==='final'&&p.adjVal!=='')return num(p.adjVal);return s};
const lineLabel=l=>{const q=lineQty(l),n=l.name||'Ítem';let t;
  if(l.unit==='m²')t=`<b>${esc(n)}</b> — ${fmtN(q)} m²`+(num(l.w)&&num(l.h)?` (${fmtN(num(l.w))} × ${fmtN(num(l.h))} m)`:'');
  else if(l.unit==='hora')t=`<b>${esc(n)}:</b> ${fmtN(q)} horas`;
  else if(l.unit==='metro')t=`<b>${esc(n)}</b> — ${fmtN(q)} m`;
  else if(l.unit==='km')t=`<b>${esc(n)}</b> — ${fmtN(q)} km`;
  else if(l.unit==='evento')t=`<b>${esc(n)}</b>`;
  else t=q>1?`<b>${esc(n)}</b> × ${fmtN(q)}`:`<b>${esc(n)}</b>`;
  if(l.note)t+=` · ${esc(l.note)}`;return t};
const dmy=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');return m?`${m[3]}/${m[2]}/${m[1]}`:(d||'')};
const hex=(h,d)=>/^#[0-9a-f]{6}$/i.test(h||'')?h:d;
const rgba=(h,a)=>{h=hex(h,'#888888');return `rgba(${parseInt(h.slice(1,3),16)},${parseInt(h.slice(3,5),16)},${parseInt(h.slice(5,7),16)},${a})`};
const lum=h=>{h=hex(h,'#000000');const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3200)};
const clone=o=>JSON.parse(JSON.stringify(o));
const brandOf=id=>S.brands.find(b=>b.id===id)||S.brands[0]||{id:'',name:'Tu marca',c1:'#8b5cf6',c2:'#2563eb',bg:'#0b0b0f',conditions:''};

/* ---------- diálogos ---------- */
function modal(title,body,{ok='Listo',cancel=null,wide=true}={}){return new Promise(res=>{
  const ov=document.createElement('div');ov.className='ov';
  ov.innerHTML=`<div class="dlg" style="${wide?'':'max-width:440px'}"><header><h3>${esc(title)}</h3><button class="btn ghost sm" data-c>✕</button></header><div class="bd"></div><footer>${cancel?`<button class="btn" data-c>${esc(cancel)}</button>`:''}<button class="btn pri" data-ok>${esc(ok)}</button></footer></div>`;
  const bd=$('.bd',ov);if(typeof body==='string')bd.innerHTML=body;else bd.appendChild(body);
  const close=v=>{ov.remove();res(v)};
  ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-c]'))close(false);if(e.target.closest('[data-ok]'))close(bd)});
  document.body.appendChild(ov);$('[data-ok]',ov).focus()})}
const confirmar=(t,m,ok='Eliminar')=>modal(t,`<p style="margin:0">${esc(m)}</p>`,{ok,cancel:'Cancelar',wide:false});

async function put(col,obj){try{await db.doc(col+'/'+obj.id).set(clone(obj));refreshSoon(col);return true}catch(e){toast('No se pudo guardar: '+(e.message||e));return false}}
async function del(col,id){try{await db.doc(col+'/'+id).delete()}catch(e){toast('No se pudo borrar: '+(e.message||e))}}

/* ================= LOGIN ================= */
function renderLogin(mode='in',msg='',isErr=true){$('#top').hidden=true;
  const t={in:['Entrar','Ingresá con tu email y contraseña.'],up:['Crear cuenta','Solo pueden entrar los emails habilitados.'],reset:['Recuperar contraseña','Te mandamos un email para elegir una nueva.'],newpw:['Nueva contraseña','Elegí tu nueva contraseña.']}[mode];
  app.innerHTML=`<div class="login"><form class="card" id="lf" data-mode="${mode}"><h2>${t[0]}</h2><p>${t[1]}</p>
   ${mode!=='newpw'?`<label class="f">Email<input type="email" name="email" autocomplete="email" required></label>`:''}
   ${mode!=='reset'?`<label class="f">Contraseña<input type="password" name="pw" minlength="6" autocomplete="${mode==='in'?'current-password':'new-password'}" required></label>`:''}
   ${msg?`<div class="${isErr?'err':'ok'}">${esc(msg)}</div>`:''}
   <button class="btn pri" type="submit">${t[0]}</button>
   ${mode==='in'?'<button class="linkb" type="button" data-m="up">Primera vez: crear cuenta</button><button class="linkb" type="button" data-m="reset">Olvidé mi contraseña</button>':mode!=='newpw'?'<button class="linkb" type="button" data-m="in">Ya tengo cuenta: entrar</button>':''}
  </form></div>`;
  const f=$('#lf');$$('[data-m]',f).forEach(b=>b.onclick=()=>renderLogin(b.dataset.m));
  f.onsubmit=async e=>{e.preventDefault();const fd=new FormData(f),email=(fd.get('email')||'').trim(),pw=fd.get('pw');const btn=$('button[type=submit]',f);btn.disabled=true;
    try{
      if(mode==='in'){const{error}=await sb.auth.signInWithPassword({email,password:pw});if(error)throw error}
      else if(mode==='up'){const{data,error}=await sb.auth.signUp({email,password:pw,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;
        if(!data.session){const r=await sb.auth.signInWithPassword({email,password:pw});if(r.error)throw r.error}}
      else if(mode==='reset'){const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error;renderLogin('in','Te mandamos un email para elegir una contraseña nueva.',false);return}
      else{const{error}=await sb.auth.updateUser({password:pw});if(error)throw error;toast('Contraseña actualizada');start()}
    }catch(err){const m=String(err.message||err);renderLogin(mode,/not confirmed/i.test(m)?'Ese email todavía no está habilitado. Pedile a alguien del equipo que lo agregue en Usuarios.':/invalid login/i.test(m)?'Email o contraseña incorrectos.':/already registered/i.test(m)?'Ese email ya tiene cuenta: entrá con tu contraseña.':/rate limit/i.test(m)?'Demasiados intentos seguidos. Probá de nuevo en un rato.':m)}};
}

/* ================= VISTAS ================= */
const view=()=>{const h=location.hash.slice(1);return VIEWS.includes(h)?h:'presupuestos'};
function render(){if(!user)return;
  const v=view();$$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
  if(v==='presupuestos')S.editing?renderEditor():renderList();
  else if(v==='armados')S.lay?renderDesigner():renderLayouts();
  else if(v==='salones')S.sal?renderSalon():renderSalones();
  else if(v==='catalogo')renderCatalog();else if(v==='stock')renderStock();else if(v==='fotos')renderPhotos();else if(v==='marcas')renderBrands();else renderUsers();
}

/* ---------- lista de presupuestos ---------- */
function renderList(){
  const qs=[...S.quotes].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).filter(q=>!S.q||((q.title||'')+' '+(q.client||'')+' '+(q.venue||'')).toLowerCase().includes(S.q.toLowerCase()));
  app.innerHTML=`<div class="hrow"><div><h2>Presupuestos</h2><p>Armá cada presupuesto con los precios del catálogo; el total se calcula solo.</p></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="search" id="qs" placeholder="Buscar evento, cliente, salón" value="${esc(S.q)}"><button class="btn pri" id="newq">+ Nuevo presupuesto</button></div></div>
   ${qs.length?`<div class="qlist">${qs.map(q=>{const c=q.currency||'USD',ts=(q.packs||[]).map(p=>packTot(p,c)),b=brandOf(q.brandId);
     return `<button class="card qc" data-open="${esc(q.id)}"><div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(q.title||'Sin título')}</span><span class="chip ${esc(q.status)}">${esc(q.status||'borrador')}</span></div>
     <span class="m">${esc([q.client,q.venue,dmy(q.date)].filter(Boolean).join(' · ')||'—')}</span>
     <div class="b"><span class="m">${esc(b.name||'')}</span><span class="tot">${ts.length>1?'desde '+fmt(Math.min(...ts),c):ts.length?fmt(ts[0],c):'—'}</span></div></button>`}).join('')}</div>`
   :`<div class="empty">${S.quotes.length?'Nada coincide con la búsqueda.':'Todavía no hay presupuestos. Tocá “Nuevo presupuesto” para armar el primero.'}</div>`}`;
}
function newQuote(){const b=S.brands[0]||{};return{id:uid(),title:'',client:'',contact:'',date:'',venue:'',brandId:b.id||'',status:'borrador',currency:'USD',intro:'',
  packs:[{id:uid(),name:'Pack',desc:'',rec:false,lines:[],adj:'none',adjVal:''}],extras:[],showExtraPrices:true,showLinePrices:false,photoIds:[],itemPhotos:false,layoutIds:[],
  conditions:b.conditions||'',createdAt:Date.now(),updatedAt:Date.now()}}
function openQuote(id){const q=S.quotes.find(x=>x.id===id);if(!q)return;S.editing=id;S.cur=clone(q);S.cur.packs??=[];S.cur.extras??=[];S.cur.photoIds??=[];S.cur.layoutIds??=[]}

/* ---------- editor de presupuesto ---------- */
function catOptions(){return `<option value="">+ Agregar del catálogo…</option>`+CATS.map(c=>{const its=S.items.filter(i=>(i.cat||'Otros')===c);return its.length?`<optgroup label="${esc(c)}">${its.map(i=>`<option value="${esc(i.id)}">${esc(i.name)} — ${num(i.price)?fmt(num(i.price),i.cur):'sin precio'} / ${esc(i.unit)}</option>`).join('')}</optgroup>`:''}).join('')}
function lineRow(l,base){const c=S.cur.currency||'USD';
  const qty=l.unit==='m²'?`<div class="wh"><input data-p="${base}.w" data-n value="${esc(l.w??'')}" placeholder="ancho" aria-label="Ancho en metros">×<input data-p="${base}.h" data-n value="${esc(l.h??'')}" placeholder="alto" aria-label="Alto en metros"></div><span class="unit">ancho × alto en metros${num(l.w)&&num(l.h)?' = '+fmtN(lineQty(l))+' m²':(num(l.qty)?' · '+fmtN(num(l.qty))+' m²':'')}</span>`
   :`<input data-p="${base}.qty" data-n value="${esc(l.qty??1)}" aria-label="Cantidad"><span class="unit">${esc(l.unit||'unidad')}</span>`;
  return `<div class="ln"><div class="nm"><input data-p="${base}.name" value="${esc(l.name)}" aria-label="Nombre"><input data-p="${base}.note" value="${esc(l.note||'')}" placeholder="detalle (opcional)" style="margin-top:3px;font-size:13px;padding:4px 8px" aria-label="Detalle"></div>
   <div>${qty}</div><div><input data-p="${base}.price" data-n value="${esc(l.price??'')}" aria-label="Precio unitario"><span class="unit">${esc(l.cur||'USD')} c/u</span></div>
   <div class="sub" data-sub="${base}">${fmt(lineTot(l,c),c)}</div><button class="btn ghost sm x" data-rm="${base}" aria-label="Quitar">✕</button></div>`}
function renderEditor(){
  const q=S.cur,c=q.currency||'USD';
  const sel=(p,opts,v)=>`<select data-p="${p}">${opts.map(o=>`<option value="${esc(o[0])}" ${o[0]===v?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
  const inp=(p,label,v,type='text',ph='')=>`<label class="f">${label}<input data-p="${p}" type="${type}" value="${esc(v||'')}" placeholder="${esc(ph)}"></label>`;
  const lh=`<div class="ln lnh"><span>Ítem</span><span>Cantidad</span><span>Precio</span><span style="text-align:right">Subtotal</span><span></span></div>`;
  const allPh=quotePhotos(q);
  app.innerHTML=`<div class="edbar"><button class="btn" id="back">← Presupuestos</button><span class="saved" id="saved">Guardado</span><span class="sp"></span>
    <button class="btn sm" id="refresh" title="Trae los precios actuales del catálogo">↻ Precios del catálogo</button><button class="btn sm" id="dup">Duplicar</button><button class="btn sm x" id="delq">Eliminar</button>
    <button class="btn pri" id="pdf">Descargar PDF</button></div>
  <div class="ed"><div class="form">
   <div class="card sec"><h3>Evento</h3><div class="grid">
     ${inp('title','Título (ej: XV AÑOS)',q.title,'text','XV AÑOS')}${inp('client','Solicitante',q.client)}${inp('contact','Contacto',q.contact)}
     ${inp('date','Fecha',q.date,'date')}${inp('venue','Salón / lugar',q.venue)}
     <label class="f">Marca${sel('brandId',S.brands.map(b=>[b.id,b.name||'Sin nombre']),q.brandId)}</label>
     <label class="f">Moneda${sel('currency',[['USD','Dólares (USD)'],['ARS','Pesos (ARS)']],c)}</label>
     <label class="f">Estado${sel('status',STATUS.map(s=>[s,s[0].toUpperCase()+s.slice(1)]),q.status||'borrador')}</label></div>
     <label class="f" style="margin-top:10px">Texto de introducción (opcional)<textarea data-p="intro" rows="2">${esc(q.intro||'')}</textarea></label></div>

   <div class="card sec"><h3>Packs / opciones <button class="btn sm" id="addpack">+ Pack</button></h3>
    ${q.packs.map((p,i)=>`<div class="pack"><div class="pack-h"><input data-p="packs.${i}.name" value="${esc(p.name)}" placeholder="Nombre del pack" style="font-weight:700">
      <div style="display:flex;gap:4px"><button class="btn sm ghost" data-duppack="${i}" title="Duplicar pack">⧉</button>${q.packs.length>1?`<button class="btn sm ghost x" data-rmpack="${i}" title="Quitar pack">✕</button>`:''}</div></div>
      <input data-p="packs.${i}.desc" value="${esc(p.desc||'')}" placeholder="Descripción corta (opcional)" style="margin-bottom:8px">
      ${p.lines.length?lh+p.lines.map((l,j)=>lineRow(l,`packs.${i}.lines.${j}`)).join(''):'<p class="muted small" style="margin:4px 0">Sumá equipos y servicios desde el catálogo, o pasalos desde un armado.</p>'}
      <div class="adds"><select data-addto="packs.${i}.lines">${catOptions()}</select><button class="btn sm" data-free="packs.${i}.lines">+ Línea libre</button></div>
      <div class="grid" style="margin-top:10px"><label class="f">Ajuste${sel(`packs.${i}.adj`,[['none','Sin ajuste'],['pct','Descuento %'],['final','Precio final redondeado']],p.adj||'none')}</label>
       ${p.adj&&p.adj!=='none'?`<label class="f">${p.adj==='pct'?'Descuento %':'Precio final ('+c+')'}<input data-p="packs.${i}.adjVal" data-n value="${esc(p.adjVal??'')}"></label>`:''}
       <label class="ck" style="align-self:end;padding-bottom:8px"><input type="checkbox" data-p="packs.${i}.rec" ${p.rec?'checked':''}> Recomendado</label></div>
      <div class="tots" data-tots="${i}"></div></div>`).join('')}
    <label class="ck"><input type="checkbox" data-p="showLinePrices" ${q.showLinePrices?'checked':''}> Mostrar al cliente el precio de cada ítem</label></div>

   <div class="card sec"><h3>Stock y fechas</h3><div id="avail">${availHTML(q)}</div></div>

   <div class="card sec"><h3>Adicionales (no suman al total)</h3>
    ${q.extras.length?lh+q.extras.map((l,j)=>lineRow(l,`extras.${j}`)).join(''):'<p class="muted small" style="margin:4px 0">Servicios opcionales para ofrecer aparte.</p>'}
    <div class="adds"><select data-addto="extras">${catOptions()}</select><button class="btn sm" data-free="extras">+ Línea libre</button></div>
    <label class="ck" style="margin-top:10px"><input type="checkbox" data-p="showExtraPrices" ${q.showExtraPrices?'checked':''}> Mostrar precios de los adicionales</label></div>

   <div class="card sec"><h3>Armados de pantalla <span style="display:flex;gap:6px"><button class="btn sm" id="picklay">Agregar armado</button><button class="btn sm" id="newlay">Diseñar nuevo</button></span></h3>
    <div class="chips">${(q.layoutIds||[]).map(id=>S.layouts.find(l=>l.id===id)).filter(Boolean).map(l=>`<span class="chipx">${esc(l.name||'Armado')}<button data-editlay="${esc(l.id)}" title="Editar">✎</button><button data-unlay="${esc(l.id)}" aria-label="Quitar">✕</button></span>`).join('')||'<span class="muted small">Ningún armado. Cada armado agregado suma una hoja con el dibujo al PDF.</span>'}</div></div>

   <div class="card sec"><h3>Fotos para adjuntar <button class="btn sm" id="pickph">Elegir fotos</button></h3>
    <div class="thumbs">${(q.photoIds||[]).map(id=>S.photos.find(p=>p.id===id)).filter(Boolean).map(p=>`<div class="th" style="${bgi(p.assetId)}" title="${esc(p.title)}"><button data-unph="${esc(p.id)}" aria-label="Quitar foto">✕</button></div>`).join('')||'<span class="muted small">Sin fotos elegidas.</span>'}</div>
    <label class="ck" style="margin-top:10px"><input type="checkbox" data-p="itemPhotos" ${q.itemPhotos?'checked':''}> Sumar automáticamente las fotos de los equipos cotizados</label>
    <p class="muted small" style="margin:6px 0 0">${allPh.length?`Se agregan ${allPh.length} foto${allPh.length>1?'s':''} en hojas aparte, 6 por hoja.`:''}</p></div>

   <div class="card sec"><h3>Condiciones comerciales <button class="btn sm" id="resetcond">Usar las de la marca</button></h3>
    <textarea data-p="conditions" rows="6" placeholder="Una condición por línea">${esc(q.conditions||'')}</textarea></div>
  </div>
  <div class="pvwrap"><p class="pvnote" id="pvnote">Vista previa — así lo recibe el cliente.</p><div class="pv" id="pv"></div></div></div>`;
  updTotals();schedulePv(0);
}
function updTotals(){const q=S.cur,c=q.currency||'USD';
  q.packs.forEach((p,i)=>{const el=$(`[data-tots="${i}"]`);if(!el)return;const s=packSub(p,c),t=packTot(p,c),k=packCost(p,c);
    el.innerHTML=`<div>Suma de ítems<b>${fmt(s,c)}</b></div><div>Total al cliente<b>${fmt(t,c)}</b></div>${k?`<div class="mg">Costo / ganancia<b>${fmt(k,c)} / ${fmt(t-k,c)}</b></div>`:''}`});
  $$('[data-sub]').forEach(el=>{const l=getP(q,el.dataset.sub);if(l)el.textContent=fmt(lineTot(l,c),c)})}
const getP=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setP=(o,p,v)=>{const ks=p.split('.'),last=ks.pop();ks.reduce((a,k)=>a[k],o)[last]=v};
function touch(full){S.cur.updatedAt=Date.now();if(!full)setTimeout(updAvail,0);const s=$('#saved');if(s)s.textContent='Guardando…';clearTimeout(saveT);
  const q=S.cur;saveT=setTimeout(async()=>{await put('quotes',q);const s=$('#saved');if(s)s.textContent='Guardado'},900);
  if(full)renderEditor();else{updTotals();schedulePv()}}
function itemToLine(it){return{id:uid(),itemId:it.id,name:it.name,unit:it.unit||'unidad',qty:1,w:'',h:'',price:num(it.price),cur:it.cur||'USD',cost:num(it.cost),note:''}}

/* ---------- documento ---------- */
function quotePhotos(q){const ids=[...(q.photoIds||[])];
  if(q.itemPhotos)[...q.packs.flatMap(p=>p.lines),...q.extras].forEach(l=>{const it=S.items.find(i=>i.id===l.itemId);if(it&&it.photoId&&!ids.includes(it.photoId))ids.push(it.photoId)});
  return ids.map(id=>S.photos.find(p=>p.id===id)).filter(Boolean)}
function brandVars(b){const bg=hex(b.bg,'#0b0b0f'),dk=lum(bg)<.5,c1=hex(b.c1,'#8b5cf6'),c2=hex(b.c2,'#2563eb');
  return `--d-bg:${bg};--d-c1:${c1};--d-c2:${c2};--d-ink:${dk?'#e7e5ee':'#24222c'};--d-mut:${dk?'#a1a1b5':'#64616f'};--d-strong:${dk?'#ffffff':'#0d0c12'};--d-c1a:${rgba(c1,.28)};--d-c1b:${rgba(c1,.5)};--d-c1g:${rgba(c1,dk?.22:.1)};--d-c2a:${rgba(c2,.4)};--d-c2b:${rgba(c2,.08)};--d-card:${dk?'rgba(255,255,255,.04)':'rgba(0,0,0,.025)'};--d-line:${dk?'rgba(255,255,255,.08)':'rgba(0,0,0,.1)'};--d-glow1:${rgba(c1,dk?.45:.16)};--d-glow2:${rgba(c2,dk?.25:.1)}`}
function logoHTML(b){if(b.logo)return `<div class="d-logo ${b.showName===false?'big':''}" style="${bgi(b.logo)}"></div>`;
  const c1=hex(b.c1,'#8b5cf6'),c2=hex(b.c2,'#2563eb'),g='g'+uid();
  return `<svg class="d-logo" viewBox="0 0 100 100"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="none" stroke="url(#${g})" stroke-width="6"/><rect x="31" y="44" width="8" height="22" rx="2" fill="${c1}"/><rect x="46" y="32" width="8" height="34" rx="2" fill="${c1}"/><rect x="61" y="40" width="8" height="26" rx="2" fill="${c2}"/></svg>`}
function pageShell(q,b,cont,label){return `<div class="a4 ${cont?'cont':''}" style="${brandVars(b)}"><div class="d-head"><div class="d-brand">${logoHTML(b)}<div>${b.showName===false&&b.logo?'':`<div class="d-bn">${esc(b.name||'')}</div>`}<div class="d-bs">${esc(b.sub||'')}</div></div></div>
  <div class="d-lab"><div class="t">${esc(label||'Presupuesto')}</div><div class="e">${esc(q.title||'')}</div></div></div><div class="d-bar"></div><div class="d-body"></div>
  <div class="d-foot"><div><div class="n">${esc(b.sign||b.name||'')}</div><div class="r">${esc(b.role||'')}</div></div><div class="fr">${b.ig?`<div class="ig">${esc(b.ig)}</div>`:''}${esc([b.phone,b.place].filter(Boolean).join(' · '))}</div></div></div>`}
function sections(q){const c=q.currency||'USD',out=[];
  const datos=[['Solicitante',q.client],['Contacto',q.contact],['Fecha',dmy(q.date)],['Salón',q.venue]].filter(d=>d[1]);
  if(datos.length)out.push(`<div class="d-datos" style="grid-template-columns:repeat(${datos.length},1fr)">${datos.map(d=>`<div class="d-dato"><div class="k">${d[0]}</div><div class="v">${esc(d[1])}</div></div>`).join('')}</div>`);
  if(q.intro)out.push(`<p class="d-intro">${esc(q.intro)}</p>`);
  const ps=q.packs.filter(p=>p.lines.length||p.name);const lp=l=>q.showLinePrices&&num(l.price)?` <span class="pr">· ${fmt(lineTot(l,c),c)}</span>`:'';
  if(ps.length===1){const p=ps[0];out.push(`<h2 class="d-h2">Servicio cotizado</h2><div class="d-pack"><div><div class="d-pn">${esc(p.name)}</div>${p.desc?`<div class="d-pd">${esc(p.desc)}</div>`:'<div style="height:8px"></div>'}
    <ul class="d-items">${p.lines.map(l=>`<li>${lineLabel(l)}${lp(l)}</li>`).join('')}</ul></div><div class="d-pbox"><div class="k">Total</div><div class="p">${fmt(packTot(p,c),c)}</div>${p.adj==='pct'&&num(p.adjVal)?`<div class="s">Incluye ${fmtN(num(p.adjVal))}% de descuento</div>`:''}</div></div>`)}
  else if(ps.length){const cols=ps.length===2?2:3;out.push(`<h2 class="d-h2">Opciones cotizadas</h2><div class="d-pks" style="grid-template-columns:repeat(${cols},1fr)">${ps.map(p=>`<div class="d-pk ${p.rec?'rec':''}"><div class="lbl">${p.rec?'Recomendado':''}</div><div class="nm">${esc(p.name)}</div>${p.desc?`<div class="ds">${esc(p.desc)}</div>`:''}<div class="pr">${fmt(packTot(p,c),c)}</div><ul>${p.lines.map(l=>`<li>${lineLabel(l)}${lp(l)}</li>`).join('')}</ul></div>`).join('')}</div>`)}
  if(q.extras.length)out.push(`<h2 class="d-h2">Adicionales${q.showExtraPrices?'':' a consultar'}</h2><p class="d-intro">${q.showExtraPrices?'Servicios opcionales, no incluidos en el total. Se suman a cualquier opción.':'Si querés potenciar la fiesta, también ofrecemos estos servicios. Consultanos y armamos una propuesta a medida.'}</p>
    <div class="d-ex">${q.extras.map(l=>`<div class="d-exi">${esc(l.name)}${q.showExtraPrices&&num(l.price)?`<span>${fmt(lineTot(l,c),c)}</span>`:''}</div>`).join('')}</div>`);
  const cs=(q.conditions||'').split('\n').map(s=>s.trim()).filter(Boolean);
  if(cs.length)out.push(`<h2 class="d-h2">Condiciones comerciales</h2><ul class="d-cond">${cs.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`);
  return out}
function buildPages(host,q){const b=brandOf(q.brandId);host.innerHTML='';
  const mk=(cont,label)=>{const w=document.createElement('div');w.innerHTML=pageShell(q,b,cont,label);const pg=w.firstElementChild;host.appendChild(pg);return $('.d-body',pg)};
  let body=mk(false),n=0;
  for(const h of sections(q)){const s=document.createElement('div');s.className='d-sec';s.innerHTML=h;body.appendChild(s);
    if(n>0&&body.scrollHeight>body.clientHeight+1){s.remove();body=mk(true);body.appendChild(s);n=0}n++}
  (q.layoutIds||[]).map(id=>S.layouts.find(l=>l.id===id)).filter(Boolean).forEach(L=>{const bd=mk(true,'Armado');
    bd.innerHTML=`<p class="d-galt">${esc(L.name||'Armado propuesto')}</p><p class="d-gals">Vista frontal · medidas en metros${L.notes?' · '+esc(L.notes):''}</p><div class="d-lay">${layoutSVG(L,{fit:[678,560]})}</div><div class="d-lsum">${sumChips(L).map(t=>`<span>${esc(t)}</span>`).join('')}</div>`});
  const ph=quotePhotos(q);
  for(let i=0;i<ph.length;i+=6){const bd=mk(true,'Referencias');const chunk=ph.slice(i,i+6);
    bd.innerHTML=`${i===0?'<p class="d-galt">Equipos y montajes de referencia</p><p class="d-gals">Imágenes de trabajos realizados y del equipamiento que proponemos.</p>':''}<div class="d-gal" style="grid-template-rows:repeat(${Math.ceil(chunk.length/2)},1fr)">${chunk.map(p=>`<div class="d-ph" style="${bgi(p.assetId)}">${p.title?`<span>${esc(p.title)}</span>`:''}</div>`).join('')}</div>`}
  return $$('.a4',host)}
function schedulePv(ms=250){clearTimeout(pvT);pvT=setTimeout(drawPv,ms)}
async function drawPv(){const pv=$('#pv');if(!pv||!S.cur)return;try{await document.fonts.ready}catch(e){}
  const tmp=document.createElement('div');tmp.style.cssText='position:absolute;left:-30000px;top:0';document.body.appendChild(tmp);const pages=buildPages(tmp,S.cur);pv.innerHTML='';const s=pv.clientWidth/794;
  pages.forEach(p=>{const w=document.createElement('div');w.className='pvp';w.style.width=794*s+'px';w.style.height=1123*s+'px';p.style.transform=`scale(${s})`;w.appendChild(p);pv.appendChild(w)});tmp.remove();
  const n=$('#pvnote');if(n)n.textContent=`Vista previa — ${pages.length} hoja${pages.length>1?'s':''} A4. Así lo recibe el cliente.`}
let lastW=0;const pvRO=new ResizeObserver(()=>{const w=app.clientWidth;if(w!==lastW){lastW=w;if($('#pv'))schedulePv(120);if($('#cv'))drawCanvas()}});

/* ---------- PDF ---------- */
const loadJs=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.appendChild(s)});
const waitImg=src=>new Promise(r=>{const i=new Image();i.crossOrigin='anonymous';i.onload=i.onerror=r;i.src=src});
const cleanName=s=>s.replace(/[^\p{L}\p{N} _.-]/gu,'').replace(/\s+/g,' ').trim();
async function exportPdf(btn,{build,imgs=[],name}){const label=btn.textContent;btn.disabled=true;btn.textContent='Generando…';var cover;
  try{if(!window.html2canvas)await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    if(!window.jspdf)await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    await document.fonts.ready;cover=document.createElement('div');cover.className='ov';cover.innerHTML='<div class="dlg" style="max-width:320px;padding:22px;text-align:center">Generando el PDF…</div>';document.body.appendChild(cover);
    const ex=$('#exp');const pages=build(ex);await Promise.all(imgs.filter(Boolean).map(waitImg));
    let pdf=null;
    for(let i=0;i<pages.length;i++){btn.textContent=`Hoja ${i+1} de ${pages.length}…`;const land=pages[i].classList.contains('land'),W=land?1123:794,H=land?794:1123;
      const cv=await window.html2canvas(pages[i],{scale:2,useCORS:true,backgroundColor:null,logging:false,width:W,height:H,scrollX:0,scrollY:0});
      if(!pdf)pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',orientation:land?'l':'p',compress:true});else pdf.addPage('a4',land?'l':'p');
      pdf.addImage(cv.toDataURL('image/jpeg',.9),'JPEG',0,0,land?297:210,land?210:297)}
    saveFile(pdf.output('blob'),(cleanName(name)||'Documento')+'.pdf');toast('PDF listo')}
  catch(e){toast('No se pudo generar el PDF: '+(e.message||e))}
  finally{$('#exp').innerHTML='';if(cover)cover.remove();btn.disabled=false;btn.textContent=label}}
function exportQuote(btn){const q=S.cur,b=brandOf(q.brandId);
  return exportPdf(btn,{build:h=>buildPages(h,q),imgs:[...quotePhotos(q).map(p=>blob(p.assetId)),b.logo?blob(b.logo):''],name:'Presupuesto '+[q.title,q.client].filter(Boolean).join(' ')})}

/* ================= ARMADOS (diseñador 2D) ================= */
const KINDS={beam:['Cabezal Beam','#a78bfa',/beam/i],spot:['Spot','#fbbf24',/spot/i],wash:['Wash','#60a5fa',/wash/i],mstrobe:['Cabezal strobo','#e5e7eb',/cabezal strobo/i],strobe:['Strobo / barra','#f1f5f9',/^strobo/i],par:['Par LED','#f472b6',/par/i]};
const TNAME={screen:'Pantalla LED',stage:'Escenario',light:'Luz',truss:'Truss',tower:'Torre Layher',booth:'Cabina DJ',person:'Persona (escala)',shape:'Forma',table:'Mesa',speaker:'Sonido',mask:'Máscara / forma plana'};
/* sonido: [nombre, color, regex para buscar el ítem en Precios, medidas w×h×d (m)] */
const SPK={sub18:['Sub 18" simple','#fb923c',/sub.*18|18.*simple/i,{w:.55,h:.7,d:.75}],sub218:['Sub 18" doble','#f97316',/doble.*18|2\s*x\s*18|18.*doble/i,{w:1.1,h:.62,d:.8}],
  v10:['Line array V10','#22d3ee',/v10/i,{w:.81,h:.29,d:.49}],k12:['Caja QSC K12','#a3e635',/k12|qsc/i,{w:.36,h:.6,d:.35}]};
const V10H=.29;
/* máscaras para pantallas: formas planas; con hueco tapan todo menos la forma */
const MASKS={circle:'Círculo / óvalo',triangle:'Triángulo',diamond:'Rombo',hexagon:'Hexágono',octagon:'Octógono',star:'Estrella',arch:'Arco',cross:'Cruz',rrect:'Rectángulo redondeado'};
function maskPts(k,w,h,n=48){const P=[],poly=(m,r0=0)=>{for(let i=0;i<m;i++){const a=r0+i*2*Math.PI/m;P.push([.5+.5*Math.sin(a),.5+.5*Math.cos(a)])}};
  if(k==='triangle')P.push([0,0],[1,0],[.5,1]);else if(k==='diamond')P.push([.5,0],[1,.5],[.5,1],[0,.5]);
  else if(k==='hexagon')poly(6,Math.PI/6);else if(k==='octagon')poly(8,Math.PI/8);
  else if(k==='star'){for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?.2:.5;P.push([.5+r*Math.sin(a),.52+r*Math.cos(a)])}}
  else if(k==='cross'){const t=1/3;P.push([t,0],[1-t,0],[1-t,t],[1,t],[1,1-t],[1-t,1-t],[1-t,1],[t,1],[t,1-t],[0,1-t],[0,t],[t,t])}
  else if(k==='arch'){const r=Math.min(.5,w/2/h*1);const rr=.5,ry=Math.min(1,w/2/h);P.push([0,0],[1,0]);for(let i=0;i<=24;i++){const a=i*Math.PI/24;P.push([.5+rr*Math.cos(a),1-ry+ry*Math.sin(a)])}}
  else if(k==='rrect'){const rx=Math.min(.25,.25*h/w),ry=Math.min(.25,.25*w/h);[[1-rx,1-ry,0],[rx,1-ry,1],[rx,ry,2],[1-rx,ry,3]].forEach(([cx,cy,q])=>{for(let i=0;i<=6;i++){const a=(q+i/6)*Math.PI/2;P.push([cx+rx*Math.cos(a),cy+ry*Math.sin(a)])}})}
  else poly(n);return P}
/* mesas dentro de un armado (por ejemplo, mesa principal arriba de un escenario) */
const TABLES={round:'Mesa redonda',square:'Mesa cuadrada',tablon:'Mesa principal / tablón'};
const TDEF={round:{w:1.5,d:1.5,seats:10},square:{w:1.2,d:1.2,seats:4},tablon:{w:4,d:.8,seats:6,chairs:'back'}};
/* sillas en coordenadas locales (centro de la mesa; +z = hacia el público) */
function chairSpots(e){const w=num(e.w),d=num(e.d),n=Math.max(0,Math.round(num(e.seats))),o=[];
  if(e.kind==='round'){for(let i=0;i<n;i++){const a=2*Math.PI*i/n+Math.PI/2;o.push([(w/2+.32)*Math.cos(a),(w/2+.32)*Math.sin(a)])}}
  else if(e.kind==='square'){const per=Math.ceil(n/4);let k=0;for(let sd=0;sd<4&&k<n;sd++)for(let i=0;i<per&&k<n;i++,k++){const t=((i+.5)/per-.5)*w;o.push([[t,-w/2-.32],[w/2+.32,t],[-t,w/2+.32],[-w/2-.32,-t]][sd])}}
  else{const both=e.chairs==='both',back=both?Math.ceil(n/2):n,front=n-back;for(let i=0;i<back;i++)o.push([-w/2+(i+.5)*w/back,-d/2-.32]);for(let i=0;i<front;i++)o.push([-w/2+(i+.5)*w/front,d/2+.32])}
  return o}
/* formas libres para escenografía y techos */
const SHAPES={box:'Caja / rectángulo',cylinder:'Cilindro',sphere:'Esfera',cone:'Cono',panel:'Panel',hexagon:'Hexágono / barra'};
/* hexágono visto de arriba: puntas a izquierda y derecha (w = punta a punta, d = lado a lado); ring = ancho de mesada (0 = macizo) */
const hexPts=(w,d,s=1)=>[0,1,2,3,4,5].map(i=>{const a=i*Math.PI/3;return[w/2*s*Math.cos(a),d/2*s*Math.sin(a)]});
const hexIn=e=>{const r=num(e.ring),w=num(e.w)||1;return r>0&&r<w/2*.866?Math.max(.05,1-r/(w/2*.866)):0};
const AXES={y:'Parado (vertical)',x:'Acostado a lo ancho',z:'Acostado hacia atrás'};
const FINISH={mate:'Mate',espejado:'Espejado',trans:'Translúcido'};
const SDEF={box:{w:1,h:1,d:1},cylinder:{w:.6,h:2,d:.6},sphere:{w:.5,h:.5,d:.5,y:3},cone:{w:1,h:1.5,d:1},panel:{w:2,h:2.5,d:.05},hexagon:{w:4,h:1.1,d:3.46}};
function shapeDims(e){const a=e.axis||'y';if(e.shape==='sphere')return{diam:num(e.w)};if(e.shape==='cone')return{diam:num(e.w),len:num(e.h)};
  if(e.shape==='cylinder')return a==='x'?{diam:num(e.h),len:num(e.w)}:a==='z'?{diam:num(e.w),len:num(e.d)}:{diam:num(e.w),len:num(e.h)};return{}}
function shapeSet(e,f,v){v=Math.max(.02,v);const a=e.axis||'y';
  if(f==='diam'){if(e.shape==='sphere'){e.w=e.h=e.d=v}else if(e.shape==='cylinder'&&a==='x'){e.h=e.d=v}else if(e.shape==='cylinder'&&a==='z'){e.w=e.h=v}else{e.w=e.d=v}}
  else if(f==='len'){if(e.shape==='cylinder'&&a==='x')e.w=v;else if(e.shape==='cylinder'&&a==='z')e.d=v;else e.h=v}else e[f]=v}
function shapeNorm(e,prevDims){if(e.shape==='hexagon'){e.axis='y';if(Math.abs(num(e.d)-num(e.w)*.866)>num(e.w)*.4)e.d=+(num(e.w)*.866).toFixed(2);return}const pd=prevDims||{},dm=pd.diam||Math.min(num(e.w)||1,num(e.h)||1),ln=pd.len||Math.max(num(e.w)||1,num(e.h)||1);
  if(e.shape==='sphere')shapeSet(e,'diam',dm);else if(e.shape==='cylinder'||e.shape==='cone'){if(e.shape==='cone')e.axis='y';shapeSet(e,'diam',dm);shapeSet(e,'len',ln)}}
const shapeColor=e=>e.finish==='espejado'?'#e2e8f0':hex(e.color,'#a1a1aa');
/* campos de una forma; attr(f) arma el atributo data-* según dónde se edite */
function shapeFields(e,attr){const nIn=(f,l,v,step='.05')=>`<label class="f">${l}<input type="number" step="${step}" min="0" ${attr(f)} value="${esc(+(+v).toFixed(3))}"></label>`,sel=(f,l,opts,v)=>`<label class="f">${l}<select ${attr(f)}>${Object.entries(opts).map(([k,t])=>`<option value="${k}" ${v===k?'selected':''}>${t}</option>`).join('')}</select></label>`;
  const sd=shapeDims(e);let h=sel('shape','Forma',SHAPES,e.shape||'box');
  if(e.shape==='cylinder')h+=sel('axis','Posición',AXES,e.axis||'y');
  if(e.shape==='hexagon')h+=nIn('w','Ancho, punta a punta (m)',e.w)+nIn('d','Fondo, lado a lado (m)',e.d)+nIn('h','Alto (m)',e.h)+nIn('ring','Ancho de mesada (m, 0 = maciza)',num(e.ring));else
  if(e.shape==='sphere')h+=nIn('diam','Diámetro (m)',sd.diam);
  else if(e.shape==='cylinder'||e.shape==='cone')h+=nIn('diam',e.shape==='cone'?'Diámetro de la base (m)':'Diámetro (m)',sd.diam)+nIn('len',e.shape==='cone'||(e.axis||'y')==='y'?'Alto (m)':'Largo (m)',sd.len);
  else h+=nIn('w','Ancho (m)',e.w)+nIn('h','Alto (m)',e.h)+nIn('d','Fondo (m)',e.d,'.01');
  h+=`<label class="f">Color<input type="color" ${attr('color')} value="${hex(e.color,'#a1a1aa')}" style="height:40px;padding:2px"></label>`+sel('finish','Acabado',FINISH,e.finish||'mate')+`<label class="f">Nombre (opcional)<input ${attr('label')} value="${esc(e.label||'')}" placeholder="ej: Arco de entrada"></label>`;return h}
const half=v=>Math.max(.5,Math.round(num(v)*2)/2);
/* pantallas viejas guardadas en módulos -> metros */
function normEl(e){if(e.t==='screen'&&e.w==null&&e.cols!=null){e.w=e.cols*(e.rot?1:.5);e.h=e.rows*(e.rot?.5:1);delete e.cols;delete e.rows;delete e.rot}return e}
const DDEF={screen:.15,stage:2.4,booth:.7,truss:.3,tower:2,light:.4,person:.3,shape:1,table:1.5,speaker:.5,mask:.05};
const dOf=e=>e.t==='light'||e.t==='person'?DDEF[e.t]:(num(e.d)||DDEF[e.t]||.5);
function box(e){return{...box2(e),d:dOf(e)}}
function box2(e){normEl(e);switch(e.t){case 'light':return e.kind==='strobe'?{w:.6,h:.22}:e.kind==='mstrobe'?{w:.6,h:.45}:{w:.4,h:.45};case 'person':return{w:.5,h:1.75};case 'speaker':{const D=(SPK[e.kind]||SPK.k12)[3];return e.kind==='v10'?{w:D.w,h:V10H*Math.max(1,Math.round(num(e.n)||4))}:{w:D.w,h:D.h}}default:return{w:num(e.w)||1,h:num(e.h)||1}}}
function layoutSum(L){const r={screens:[],m2:0,stages:[],stageM2:0,lights:{},trussM:0,towers:0,booths:0,shapes:{},tables:0,seats:0,spk:{},masks:0};
  for(const e of L.els||[]){const b=box(e);
    if(e.t==='screen'){const m2=b.w*b.h;r.screens.push({w:b.w,h:b.h,m2,label:e.label||''});r.m2+=m2}
    else if(e.t==='stage'){const m2=b.w*num(e.d);r.stages.push({w:b.w,d:num(e.d),h:b.h,m2});r.stageM2+=m2}
    else if(e.t==='shape'){const k=SHAPES[e.shape||'box'];r.shapes[k]=(r.shapes[k]||0)+1}
    else if(e.t==='table'){r.tables++;r.seats+=Math.round(num(e.seats))}
    else if(e.t==='speaker'){const k=SPK[e.kind]?e.kind:'k12';r.spk[k]=(r.spk[k]||0)+(k==='v10'?Math.max(1,Math.round(num(e.n)||4)):1)}
    else if(e.t==='mask')r.masks++;
    else if(e.t==='light')r.lights[e.kind]=(r.lights[e.kind]||0)+1;
    else if(e.t==='truss')r.trussM+=Math.max(b.w,b.h);
    else if(e.t==='tower')r.towers++;else if(e.t==='booth')r.booths++}
  return r}
function sumChips(L){const r=layoutSum(L),o=[];
  r.screens.forEach(s=>o.push(`${s.label?s.label+': ':''}Pantalla ${fmtN(s.w)} × ${fmtN(s.h)} m (${fmtN(s.m2)} m²)`));
  if(r.screens.length>1)o.push(`Total pantalla: ${fmtN(r.m2)} m²`);
  r.stages.forEach(s=>o.push(`Escenario ${fmtN(s.w)} × ${fmtN(s.d)} m · h ${fmtN(s.h)} m`));
  Object.entries(r.lights).forEach(([k,n])=>o.push(`${n} × ${KINDS[k]?.[0]||k}`));
  Object.entries(r.shapes).forEach(([k,n])=>o.push(`${n} × ${k.split(' /')[0]}`));
  Object.entries(r.spk).forEach(([k,n])=>o.push(`${n} × ${SPK[k][0]}${k==='v10'?' (módulos)':''}`));
  if(r.tables)o.push(`${r.tables} mesa${r.tables>1?'s':''} · ${r.seats} lugares`);
  if(r.trussM)o.push(`Truss ${fmtN(r.trussM)} m`);if(r.towers)o.push(`${r.towers} torre${r.towers>1?'s':''} Layher`);if(r.booths)o.push('Cabina DJ');
  return o}
/* giro visto de arriba (yaw, grados, horario). x' = a·cos − c·sin, z' = a·sin + c·cos (c = +z hacia el público) */
const yawOf=e=>((num(e.yaw)%360)+360)%360;
const rotLocal=(a,c,deg)=>{const t=deg*Math.PI/180,co=Math.cos(t),si=Math.sin(t);return[a*co-c*si,a*si+c*co]};
function projBox(e){const b=box(e),y=yawOf(e);if(!y)return null;const t=y*Math.PI/180,co=Math.abs(Math.cos(t)),si=Math.abs(Math.sin(t));
  return{W:b.w*co+b.d*si,D:b.w*si+b.d*co,cx:num(e.x)+b.w/2,cz:num(e.z)+b.d/2}}
/* copia para dibujar de frente o de costado: misma caja que ocupa girada */
function projEl(e){const p=projBox(e);if(!p||e.t==='light'||e.t==='person')return e;const c={...e,w:p.W,d:p.D,x:p.cx-p.W/2,z:p.cz-p.D/2,_yaw:yawOf(e),_orig:e};
  if(e.t==='table')c._sp=chairSpots(e).map(([a,z])=>rotLocal(a,z,yawOf(e)));return c}
function elSVG(e,selId){const b=box(e),x=num(e.x),y=-(num(e.y)+b.h),w=b.w,h=b.h,o=[];const fs=v=>v.toFixed(3);
  if(e.t==='screen'){o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="#101a30"/>`);
    for(let i=1;i<w-1e-6;i++)o.push(`<line x1="${fs(x+i)}" y1="${fs(y)}" x2="${fs(x+i)}" y2="${fs(y+h)}" stroke="#22304f" stroke-width=".012"/>`);
    for(let j=1;j<h-1e-6;j++)o.push(`<line x1="${fs(x)}" y1="${fs(y+h-j)}" x2="${fs(x+w)}" y2="${fs(y+h-j)}" stroke="#22304f" stroke-width=".012"/>`);
    o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="none" stroke="#38bdf8" stroke-width=".04"/>`);
    const t1=(e.label?e.label+' · ':'')+fmtN(w)+' × '+fmtN(h)+' m',f=Math.min(.34,h*.2,w*.92/(.62*t1.length));
    o.push(`<text x="${fs(x+w/2)}" y="${fs(y+h/2)}" font-size="${fs(f)}" fill="#e0f2fe" text-anchor="middle" font-weight="700">${esc(t1)}</text><text x="${fs(x+w/2)}" y="${fs(y+h/2+f*1.25)}" font-size="${fs(f*.72)}" fill="#7dd3fc" text-anchor="middle">${fmtN(w*h)} m²</text>`)}
  else if(e.t==='stage'){o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="#34343c" stroke="#6b6b75" stroke-width=".025"/><line x1="${fs(x)}" y1="${fs(y)}" x2="${fs(x+w)}" y2="${fs(y)}" stroke="#a1a1aa" stroke-width=".04"/>`);
    if(h>=.3){const f=Math.min(.2,h*.4);o.push(`<text x="${fs(x+w/2)}" y="${fs(y+h/2+f*.35)}" font-size="${fs(f)}" fill="#d4d4d8" text-anchor="middle">Escenario ${fmtN(w)} × ${fmtN(num(e.d))} · h ${fmtN(h)}</text>`)}}
  else if(e.t==='booth'){o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="#1c1c22" stroke="#a1a1aa" stroke-width=".025" rx=".03"/><text x="${fs(x+w/2)}" y="${fs(y+h/2+.06)}" font-size="${fs(Math.min(.18,w*.13))}" fill="#a1a1aa" text-anchor="middle">Cabina DJ</text>`)}
  else if(e.t==='truss'){const hor=w>=h,s=hor?h:w;o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="none" stroke="#c4c8d0" stroke-width=".025"/>`);let p='';
    if(hor){for(let i=0;i*s<w-1e-6;i++){const a=x+i*s,c=Math.min(x+w,a+s);p+=`M${fs(a)} ${fs(i%2?y:y+h)} L${fs(c)} ${fs(i%2?y+h:y)} `}}else{for(let i=0;i*s<h-1e-6;i++){const a=y+i*s,c=Math.min(y+h,a+s);p+=`M${fs(i%2?x:x+w)} ${fs(a)} L${fs(i%2?x+w:x)} ${fs(c)} `}}
    o.push(`<path d="${p}" stroke="#9aa0aa" stroke-width=".015" fill="none"/>`)}
  else if(e.t==='tower'){o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="rgba(160,160,170,.06)" stroke="#a3a3a3" stroke-width=".03"/>`);const n=Math.max(1,Math.round(h/2));let p='';
    for(let i=0;i<n;i++){const a=y+h-i*h/n,c=a-h/n;p+=`M${fs(x)} ${fs(a)} L${fs(x+w)} ${fs(c)} M${fs(x)} ${fs(c)} L${fs(x+w)} ${fs(c)} `}o.push(`<path d="${p}" stroke="#8a8a8a" stroke-width=".015" fill="none"/>`)}
  else if(e.t==='light'){const k=KINDS[e.kind]||KINDS.beam,col=k[1],cx=x+w/2,by=-num(e.y);
    if(e.kind==='strobe'){o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="${col}" stroke="#94a3b8" stroke-width=".02" rx=".02"/><line x1="${fs(x+.05)}" y1="${fs(y+h/2)}" x2="${fs(x+w-.05)}" y2="${fs(y+h/2)}" stroke="#fde68a" stroke-width=".03"/>`)}
    else if(e.kind==='mstrobe'){/* misma barra que el strobo, montada en una base con horquilla */
      o.push(`<rect x="${fs(cx-.18)}" y="${fs(by-.09)}" width=".36" height=".09" fill="#3f3f46" stroke="#94a3b8" stroke-width=".012"/>`,
        `<path d="M${fs(cx-.24)} ${fs(by-.09)} L${fs(cx-.24)} ${fs(by-.33)} M${fs(cx+.24)} ${fs(by-.09)} L${fs(cx+.24)} ${fs(by-.33)}" stroke="#71717a" stroke-width=".03"/>`,
        `<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height=".22" fill="${col}" stroke="#94a3b8" stroke-width=".02" rx=".02"/><line x1="${fs(x+.05)}" y1="${fs(y+.11)}" x2="${fs(x+w-.05)}" y2="${fs(y+.11)}" stroke="#fde68a" stroke-width=".03"/>`)}
    else{if(L_RAYS)o.push(`<polygon points="${fs(cx-.08)},${fs(by-.32)} ${fs(cx+.08)},${fs(by-.32)} ${fs(cx+.32)},${fs(by-2.2)} ${fs(cx-.32)},${fs(by-2.2)}" fill="${col}" opacity=".13"/>`);
      o.push(`<rect x="${fs(x)}" y="${fs(by-.1)}" width="${fs(w)}" height=".1" fill="#3f3f46" stroke="${col}" stroke-width=".015"/><circle cx="${fs(cx)}" cy="${fs(by-.28)}" r=".15" fill="#27272a" stroke="${col}" stroke-width=".035"/>`)}}
  else if(e.t==='table'){const cl=hex(e.color,'#e7e5e4'),sp=(e._sp||chairSpots(e)).filter(c=>c[1]<-.01),by=-num(e.y);
    sp.forEach(([cx])=>o.push(`<rect x="${fs(x+w/2+cx-.21)}" y="${fs(by-.98)}" width=".42" height=".55" rx=".05" fill="#44403c" stroke="#78716c" stroke-width=".015"/>`));
    if(e.kind==='round')o.push(`<path d="M${fs(x)} ${fs(by)} L${fs(x+.08)} ${fs(y+.04)} Q${fs(x+w/2)} ${fs(y-.03)} ${fs(x+w-.08)} ${fs(y+.04)} L${fs(x+w)} ${fs(by)} Z" fill="${cl}" stroke="rgba(0,0,0,.25)" stroke-width=".015"/>`);
    else o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="${cl}" stroke="rgba(0,0,0,.25)" stroke-width=".015"/><line x1="${fs(x)}" y1="${fs(y+.05)}" x2="${fs(x+w)}" y2="${fs(y+.05)}" stroke="rgba(0,0,0,.18)" stroke-width=".02"/>`);
    if(e.label&&w>=.9)o.push(`<text x="${fs(x+w/2)}" y="${fs(y+h/2+.06)}" font-size="${fs(Math.min(.16,w*.9/(.6*e.label.length)))}" fill="#44403c" text-anchor="middle">${esc(e.label)}</text>`)}
  else if(e.t==='shape'){const col=shapeColor(e),op=e.finish==='trans'?'.35':'1',st=e.finish==='espejado'?'#f8fafc':'rgba(0,0,0,.35)',a=e.axis||'y';
    if(e.shape==='sphere'||(e.shape==='cylinder'&&a==='z'))o.push(`<circle cx="${fs(x+w/2)}" cy="${fs(y+h/2)}" r="${fs(Math.min(w,h)/2)}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/>`);
    else if(e.shape==='cone')o.push(`<polygon points="${fs(x)},${fs(y+h)} ${fs(x+w/2)},${fs(y)} ${fs(x+w)},${fs(y+h)}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/>`);
    else if(e.shape==='hexagon'&&!e._yaw)o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/><path d="M${fs(x+w/4)} ${fs(y)} V${fs(y+h)} M${fs(x+w*.75)} ${fs(y)} V${fs(y+h)}" stroke="rgba(0,0,0,.35)" stroke-width=".02"/>`);
    else if(e.shape==='cylinder'&&a==='x')o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" rx="${fs(h/2)}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/>`);
    else if(e.shape==='cylinder')o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/><ellipse cx="${fs(x+w/2)}" cy="${fs(y)}" rx="${fs(w/2)}" ry="${fs(Math.min(.12,w*.15))}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/>`);
    else o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="${col}" fill-opacity="${op}" stroke="${st}" stroke-width=".02"/>`);
    if(e.label&&w>=.8)o.push(`<text x="${fs(x+w/2)}" y="${fs(y+h/2+.07)}" font-size="${fs(Math.min(.2,w*.9/(.6*e.label.length)))}" fill="#0b0c10" text-anchor="middle">${esc(e.label)}</text>`)}
  else if(e.t==='speaker'){const K=SPK[e.kind]||SPK.k12,col=K[1];
    if(e.kind==='v10'){const n=Math.max(1,Math.round(num(e.n)||4)),mh=h/n;for(let i=0;i<n;i++){const yy=y+i*mh;o.push(`<rect x="${fs(x)}" y="${fs(yy)}" width="${fs(w)}" height="${fs(mh)}" fill="#18181b" stroke="${col}" stroke-width=".02"/><circle cx="${fs(x+w*.2)}" cy="${fs(yy+mh/2)}" r="${fs(mh*.36)}" fill="#27272a" stroke="#52525b" stroke-width=".012"/><circle cx="${fs(x+w*.8)}" cy="${fs(yy+mh/2)}" r="${fs(mh*.36)}" fill="#27272a" stroke="#52525b" stroke-width=".012"/><rect x="${fs(x+w*.4)}" y="${fs(yy+mh*.3)}" width="${fs(w*.2)}" height="${fs(mh*.4)}" fill="#3f3f46"/>`)}
      o.push(`<rect x="${fs(x-.03)}" y="${fs(y-.06)}" width="${fs(w+.06)}" height=".06" fill="#52525b"/>`)}
    else{o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="#18181b" stroke="${col}" stroke-width=".025" rx=".02"/>`);
      if(e.kind==='sub218'){[.27,.73].forEach(f=>o.push(`<circle cx="${fs(x+w*f)}" cy="${fs(y+h/2)}" r="${fs(Math.min(w*.22,h*.4))}" fill="#27272a" stroke="#52525b" stroke-width=".015"/>`))}
      else if(e.kind==='sub18')o.push(`<circle cx="${fs(x+w/2)}" cy="${fs(y+h/2)}" r="${fs(Math.min(w,h)*.4)}" fill="#27272a" stroke="#52525b" stroke-width=".015"/>`);
      else o.push(`<circle cx="${fs(x+w/2)}" cy="${fs(y+h*.62)}" r="${fs(w*.4)}" fill="#27272a" stroke="#52525b" stroke-width=".015"/><rect x="${fs(x+w*.3)}" y="${fs(y+h*.1)}" width="${fs(w*.4)}" height="${fs(h*.14)}" fill="#3f3f46"/>`)}
    const lab=e.label||K[0].replace('Caja ','');if(w>=.5)o.push(`<text x="${fs(x+w/2)}" y="${fs(y-.08)}" font-size="${fs(Math.min(.13,w*.9/(.6*lab.length)))}" fill="${col}" text-anchor="middle">${esc(lab)}</text>`)}
  else if(e.t==='mask'){const col=hex(e.color,'#000000'),pts=maskPts(e.shape||'circle',w,h).map(([u,v])=>`${fs(x+u*w)} ${fs(y+(1-v)*h)}`),poly='M'+pts.join(' L')+' Z';
    if(e.hole!==false)o.push(`<path d="M${fs(x)} ${fs(y)} H${fs(x+w)} V${fs(y+h)} H${fs(x)} Z ${poly}" fill="${col}" fill-opacity=".9" fill-rule="evenodd"/><path d="${poly}" fill="none" stroke="#e2e8f0" stroke-width=".02" stroke-dasharray=".1 .06"/><rect x="${fs(x)}" y="${fs(y)}" width="${fs(w)}" height="${fs(h)}" fill="none" stroke="#64748b" stroke-width=".015"/>`);
    else o.push(`<path d="${poly}" fill="${col}" stroke="rgba(255,255,255,.4)" stroke-width=".02"/>`);
    if(e.label&&w>=.8)o.push(`<text x="${fs(x+w/2)}" y="${fs(y+h+.18)}" font-size="${fs(Math.min(.16,w*.9/(.6*e.label.length)))}" fill="#cbd5e1" text-anchor="middle">${esc(e.label)}</text>`)}
  else if(e.t==='person'){const cx=x+w/2,by=-num(e.y);o.push(`<circle cx="${fs(cx)}" cy="${fs(by-1.6)}\" r=".12" fill="#52525b"/><rect x="${fs(cx-.18)}" y="${fs(by-1.45)}" width=".36" height=".7" rx=".08" fill="#52525b"/><rect x="${fs(cx-.15)}" y="${fs(by-.8)}" width=".12" height=".8" fill="#52525b"/><rect x="${fs(cx+.03)}" y="${fs(by-.8)}" width=".12" height=".8" fill="#52525b"/>`)}
  if(isSel(selId,e.id))o.push(`<rect x="${fs(x-.06)}" y="${fs(y-.06)}" width="${fs(w+.12)}" height="${fs(h+.12)}" fill="none" stroke="#f59e0b" stroke-width=".035" stroke-dasharray=".12 .08"/>`);
  const ang=num(e.ang)%360;const tr=ang?` transform="rotate(${ang} ${fs(x+w/2)} ${fs(y+h/2)})"`:'';
  return `<g data-id="${esc(e.id)}"${tr}>${o.join('')}</g>`}
let L_RAYS=true;
const ORDER={tower:0,truss:1,stage:2,booth:3,table:3.2,speaker:3.3,shape:3.5,screen:4,mask:4.5,person:5,light:6};
const VNAME={front:'Frente',top:'Planta (vista de arriba)',side:'Costado (vista lateral)'};
const VAX={front:['x','y'],top:['x','z'],side:['z','y']};
function spaceOf(L,v){const W=num(L.w)||12,H=num(L.h)||6,D=num(L.dep)||6;return v==='top'?[W,D]:v==='side'?[D,H]:[W,H]}
function uvOf(e,v){const b=box(e),x=num(e.x),y=num(e.y),z=num(e.z);return v==='top'?{u:x,v:z,du:b.w,dv:b.d}:v==='side'?{u:z,v:y,du:b.d,dv:b.h}:{u:x,v:y,du:b.w,dv:b.h}}
const FLAT={screen:['#101a30','#38bdf8'],stage:['#34343c','#8a8a95'],booth:['#1c1c22','#a1a1aa'],truss:['rgba(196,200,208,.08)','#c4c8d0'],tower:['rgba(160,160,170,.1)','#a3a3a3'],person:['#52525b','#71717a'],mask:['rgba(0,0,0,.85)','#94a3b8']};
/* planta y costado: cada elemento como su caja vista desde ese lado */
function elFlat(e,v,selId){const{u,v:vv,du,dv}=uvOf(e,v),x=u,y=-(vv+dv),o=[];const fs=n=>n.toFixed(3);
  if(e.t==='light'){const col=(KINDS[e.kind]||KINDS.beam)[1];
    if(v==='top')o.push(`<circle cx="${fs(x+du/2)}" cy="${fs(y+dv/2)}" r="${fs(Math.min(du,dv)/2)}" fill="#27272a" stroke="${col}" stroke-width=".035"/>`);
    else o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(du)}" height="${fs(dv)}" fill="#27272a" stroke="${col}" stroke-width=".03" rx=".04"/>`)}
  else if(e.t==='table'){const cl=hex(e.color,'#e7e5e4'),cx=x+du/2,cy=y+dv/2;
    if(v==='top'){chairSpots(e).forEach(([a,b])=>o.push(`<rect x="${fs(cx+a-.21)}" y="${fs(cy+b-.21)}" width=".42" height=".42" rx=".07" fill="#44403c" stroke="#78716c" stroke-width=".02"/>`));
      o.push(e.kind==='round'?`<circle cx="${fs(cx)}" cy="${fs(cy)}" r="${fs(du/2)}" fill="${cl}" stroke="rgba(0,0,0,.3)" stroke-width=".02"/>`:`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(du)}" height="${fs(dv)}" fill="${cl}" stroke="rgba(0,0,0,.3)" stroke-width=".02"/>`)}
    else{const by=-vv;(e._sp||chairSpots(e)).map(c=>Math.round(c[1]*20)/20).filter((v,i,a)=>a.indexOf(v)===i).forEach(zc=>o.push(`<rect x="${fs(x+du/2-zc-.21)}" y="${fs(by-.95)}" width=".42" height=".5" rx=".05" fill="#44403c"/>`));
      o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(du)}" height="${fs(dv)}" fill="${cl}" stroke="rgba(0,0,0,.25)" stroke-width=".015"/>`)}}
  else if(e.t==='shape'){const col=shapeColor(e),op=e.finish==='trans'?'.35':'.9',a=e.axis||'y',normal=v==='top'?'y':'x';
    const round=e.shape==='sphere'||((e.shape==='cylinder'||e.shape==='cone')&&a===normal);
    if(round)o.push(`<ellipse cx="${fs(x+du/2)}" cy="${fs(y+dv/2)}" rx="${fs(du/2)}" ry="${fs(dv/2)}" fill="${col}" fill-opacity="${op}" stroke="rgba(0,0,0,.35)" stroke-width=".02"/>`);
    else if(e.shape==='cone')o.push(`<polygon points="${fs(x)},${fs(y+dv)} ${fs(x+du/2)},${fs(y)} ${fs(x+du)},${fs(y+dv)}" fill="${col}" fill-opacity="${op}"/>`);
    else if(e.shape==='hexagon'&&v==='top'){const cx=x+du/2,cy=y+dv/2,P=sc=>'M'+hexPts(du,dv,sc).map(([a,b])=>`${fs(cx+a)} ${fs(cy-b)}`).join(' L')+' Z',k=hexIn(e);o.push(`<path d="${P(1)}${k?' '+P(k):''}" fill="${col}" fill-opacity="${op}" fill-rule="evenodd" stroke="rgba(0,0,0,.35)" stroke-width=".02"/>`);if(e.label&&du>=1)o.push(`<text x="${fs(cx)}" y="${fs(cy+.07)}" font-size="${fs(Math.min(.22,du*.6/(.6*e.label.length)))}" fill="${k?'#e5e7eb':'#0b0c10'}" text-anchor="middle">${esc(e.label)}</text>`)}
    else o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(du)}" height="${fs(dv)}" ${e.shape==='cylinder'?`rx="${fs(Math.min(du,dv)/2)}"`:''} fill="${col}" fill-opacity="${op}" stroke="rgba(0,0,0,.35)" stroke-width=".02"/>`)}
  else if(e.t==='person'){if(v==='top')o.push(`<circle cx="${fs(x+du/2)}" cy="${fs(y+dv/2)}" r=".2" fill="#52525b"/>`);
    else{const cx=x+du/2,by=-vv;o.push(`<circle cx="${fs(cx)}" cy="${fs(by-1.6)}" r=".12" fill="#52525b"/><rect x="${fs(cx-.13)}" y="${fs(by-1.45)}" width=".26" height="1.45" rx=".08" fill="#52525b"/>`)}}
  else{const c=e.t==='speaker'?['#18181b',(SPK[e.kind]||SPK.k12)[1]]:FLAT[e.t]||['#222','#888'];o.push(`<rect x="${fs(x)}" y="${fs(y)}" width="${fs(du)}" height="${fs(dv)}" fill="${c[0]}" stroke="${c[1]}" stroke-width=".03"/>`);
    if(e.t==='truss'||e.t==='tower')o.push(`<path d="M${fs(x)} ${fs(y)} L${fs(x+du)} ${fs(y+dv)} M${fs(x+du)} ${fs(y)} L${fs(x)} ${fs(y+dv)}" stroke="${c[1]}" stroke-width=".012" opacity=".6"/>`);
    const lab=e.t==='screen'?(e.label||'Pantalla')+' '+fmtN(box(e).w)+'×'+fmtN(box(e).h):e.t==='stage'?'Escenario h '+fmtN(box(e).h):e.t==='booth'?'Cabina':e.t==='tower'?'Layher':e.t==='speaker'?(e.kind==='v10'?'V10':e.kind==='k12'?'K12':'Sub'):'';
    if(lab&&du>=.8){const f=Math.min(.2,du*.9/(.6*lab.length));const inside=dv>=f*1.6;o.push(`<text x="${fs(x+du/2)}" y="${fs(inside?y+dv/2+f*.35:y-.06)}" font-size="${fs(f)}" fill="${e.t==='screen'?'#7dd3fc':'#d4d4d8'}" text-anchor="middle">${esc(lab)}</text>`)}}
  if(isSel(selId,e.id))o.push(`<rect x="${fs(x-.06)}" y="${fs(y-.06)}" width="${fs(du+.12)}" height="${fs(dv+.12)}" fill="none" stroke="#f59e0b" stroke-width=".035" stroke-dasharray=".12 .08"/>`);
  const yw=v==='top'?yawOf(e):0;return `<g data-id="${esc(e.id)}"${yw?` transform="rotate(${yw} ${fs(x+du/2)} ${fs(y+dv/2)})"`:''}>${o.join('')}</g>`}
function layoutSVG(L,{sel=null,edit=false,fit=null,view='front'}){const[U,V]=spaceOf(L,view),p=.7,top=.3,bot=view==='front'?.75:1.0;
  let sz='';if(fit){const a=(U+p*2)/(V+top+bot),pw=Math.min(fit[0],fit[1]*a);sz=`width="${Math.round(pw)}" height="${Math.round(pw/a)}" style="width:${Math.round(pw)}px;height:${Math.round(pw/a)}px"`}
  const vb=`${-p} ${-(V+top)} ${U+p*2} ${V+top+bot}`;const g=[];
  g.push(`<rect x="${-p}" y="${-(V+top)}" width="${U+p*2}" height="${V+top+bot}" fill="#0b0c10"/>`);
  if(view==='top')g.push(`<rect x="0" y="${-V}" width="${U}" height="${V}" fill="#111318"/>`);
  for(let i=0;i<=Math.floor(U);i++)g.push(`<line x1="${i}" y1="${-V}" x2="${i}" y2="0" stroke="#1b1e27" stroke-width=".012"/><text x="${i}" y=".38" font-size=".2" fill="#6b7280" text-anchor="middle">${i}</text>`);
  for(let j=1;j<=Math.floor(V);j++)g.push(`<line x1="0" y1="${-j}" x2="${U}" y2="${-j}" stroke="#1b1e27" stroke-width=".012"/><text x="-.15" y="${-j+.07}" font-size=".2" fill="#6b7280" text-anchor="end">${j}</text>`);
  const axes={front:'ancho · alto (m)',top:'ancho · profundidad (m)',side:'profundidad · alto (m)'}[view];
  g.push(`<text x="${U}" y=".62" font-size=".18" fill="#6b7280" text-anchor="end">${axes}</text>`);
  if(view==='top')g.push(`<text x="${U/2}" y=".85" font-size=".22" fill="#a1a1aa" text-anchor="middle" font-weight="700">▼ FRENTE · PÚBLICO</text>`);
  if(view==='side')g.push(`<text x="0" y=".85" font-size=".22" fill="#a1a1aa" font-weight="700">◀ FRENTE · PÚBLICO</text>`);
  const els=[...(L.els||[])];
  if(view==='front')els.map(projEl).sort((a,b)=>(num(b.z)-num(a.z))||ORDER[a.t]-ORDER[b.t]).forEach(e=>g.push(elSVG(e,sel)));
  else if(view==='top')els.sort((a,b)=>(num(a.y)+box(a).h)-(num(b.y)+box(b).h)).forEach(e=>g.push(elFlat(e,'top',sel)));
  else els.map(projEl).sort((a,b)=>num(a.x)-num(b.x)).forEach(e=>g.push(elFlat(e,'side',sel)));
  g.push(`<line x1="${-p}" y1="0" x2="${U+p}" y2="0" stroke="#71717a" stroke-width=".035"/>`);
  return `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" font-family="Poppins, Arial, sans-serif" ${sz} ${edit?'id="cvs"':''}>${g.join('')}</svg>`}

/* ---------- 3D (three.js) ---------- */
const TB='https://cdn.jsdelivr.net/npm/three@0.128.0';
async function loadThree(){if(!window.THREE)await loadJs(TB+'/build/three.min.js');if(!THREE.OrbitControls)await loadJs(TB+'/examples/js/controls/OrbitControls.js');if(!THREE.GLTFExporter)await loadJs(TB+'/examples/js/exporters/GLTFExporter.js')}
function buildScene(L){const T=THREE,sc=new T.Scene(),W=num(L.w)||12,D=num(L.dep)||6;sc.name=L.name||'Armado';
  const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.75,metalness:.1,...o});
  const floor=new T.Mesh(new T.PlaneGeometry(W,D),mat('#2a2a30'));floor.rotation.x=-Math.PI/2;floor.name='Piso '+fmtN(W)+'x'+fmtN(D);sc.add(floor);
  for(const e of L.els||[]){const b=box(e),g=new T.Group();g.name=(TNAME[e.t]||e.t)+(e.t==='light'?' '+(KINDS[e.kind]?.[0]||''):'')+(e.label?' '+e.label:'')+` ${fmtN(b.w)}x${fmtN(b.h)}x${fmtN(b.d)}`;
    g.position.set(num(e.x)+b.w/2-W/2,num(e.y)+b.h/2,D/2-(num(e.z)+b.d/2));g.rotation.order='YXZ';g.rotation.y=-yawOf(e)*Math.PI/180;g.rotation.z=-num(e.ang)*Math.PI/180;
    const add=(geo,m,name)=>{const me=new T.Mesh(geo,m);me.name=name||g.name;g.add(me);return me};
    if(e.t==='screen'){const fr=mat('#0b1222'),led=mat('#1d4ed8',{emissive:'#1e3a8a',emissiveIntensity:.8});/* cara LED = frente de la caja (sin lámina superpuesta: evita parpadeo en el visor) */add(new T.BoxGeometry(b.w,b.h,b.d),[fr,fr,fr,fr,led,fr]).name=g.name+' (cara LED adelante)'}
    else if(e.t==='stage')add(new T.BoxGeometry(b.w,b.h,b.d),mat('#3f3f46'));
    else if(e.t==='booth')add(new T.BoxGeometry(b.w,b.h,b.d),mat('#18181b'));
    else if(e.t==='truss'||e.t==='tower')add(new T.BoxGeometry(b.w,b.h,b.d),mat(e.t==='truss'?'#c0c4cc':'#9ca3af',{transparent:true,opacity:.35}));
    else if(e.t==='light'){const col=(KINDS[e.kind]||KINDS.beam)[1];if(e.kind==='strobe'||e.kind==='mstrobe'){add(new T.BoxGeometry(b.w,.22,.2),mat('#e5e7eb',{emissive:'#fef3c7',emissiveIntensity:.4})).position.y=b.h/2-.11}
      else{add(new T.BoxGeometry(b.w,.1,.35),mat('#27272a')).position.y=-b.h/2+.05;const hd=add(new T.CylinderGeometry(.14,.14,.26,16),mat('#27272a',{emissive:col,emissiveIntensity:.25}));hd.position.y=.06}}
    else if(e.t==='table'){const cl=mat(hex(e.color,'#e7e5e4')),ch=mat('#57534e');
      if(e.kind==='round')add(new T.CylinderGeometry(b.w/2,b.w/2*1.04,b.h,28),cl);else add(new T.BoxGeometry(b.w,b.h,b.d),cl);
      chairSpots(e).forEach(([a,c])=>{const m_=add(new T.BoxGeometry(.42,.92,.42),ch,'Silla');m_.position.set(a,-b.h/2+.46,c)})}
    else if(e.t==='shape'){const m=mat(shapeColor(e),e.finish==='espejado'?{metalness:.7,roughness:.18}:e.finish==='trans'?{transparent:true,opacity:.4}:{}),a=e.axis||'y';
      if(e.shape==='sphere')add(new T.SphereGeometry(b.w/2,24,16),m);
      else if(e.shape==='cone')add(new T.ConeGeometry(b.w/2,b.h,24),m);
      else if(e.shape==='hexagon'){const V=sc=>hexPts(b.w,b.d,sc).map(([a,c])=>new T.Vector2(a,c)),sh=new T.Shape(V(1)),k=hexIn(e);if(k)sh.holes.push(new T.Path(V(k)));const geo=new T.ExtrudeGeometry(sh,{depth:b.h,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,-b.h/2,0);add(geo,m)}
      else if(e.shape==='cylinder'){const sd=shapeDims(e),me=add(new T.CylinderGeometry(sd.diam/2,sd.diam/2,sd.len,24),m);if(a==='x')me.rotation.z=Math.PI/2;else if(a==='z')me.rotation.x=Math.PI/2}
      else add(new T.BoxGeometry(b.w,b.h,b.d),m)}
    else if(e.t==='speaker'){const K=SPK[e.kind]||SPK.k12,cab=mat('#1c1c1f'),gr=mat('#2a2a2e',{roughness:.95});
      if(e.kind==='v10'){const n=Math.max(1,Math.round(num(e.n)||4)),sp=num(e.splay??3)*Math.PI/180;let yy=b.h/2,zz=0,a=0;
        for(let i=0;i<n;i++){const m_=add(new T.BoxGeometry(b.w,V10H*.97,b.d),cab,'V10 módulo '+(i+1));m_.rotation.x=a;m_.position.set(0,yy-V10H/2*Math.cos(a),zz+V10H/2*Math.sin(a));yy-=V10H*Math.cos(a);zz+=V10H*Math.sin(a);a+=sp;}
        add(new T.BoxGeometry(b.w+.06,.05,b.d*.9),mat('#3f3f46'),'Bumper').position.y=b.h/2+.03}
      else add(new T.BoxGeometry(b.w,b.h,b.d),[cab,cab,cab,cab,gr,cab])}
    else if(e.t==='mask'){const pts=maskPts(e.shape||'circle',b.w,b.h).map(([u,v])=>new T.Vector2((u-.5)*b.w,(v-.5)*b.h));let sh;
      if(e.hole!==false){sh=new T.Shape([new T.Vector2(-b.w/2,-b.h/2),new T.Vector2(b.w/2,-b.h/2),new T.Vector2(b.w/2,b.h/2),new T.Vector2(-b.w/2,b.h/2)]);sh.holes.push(new T.Path(pts))}else sh=new T.Shape(pts);
      const geo=new T.ExtrudeGeometry(sh,{depth:b.d,bevelEnabled:false});geo.translate(0,0,-b.d/2);add(geo,mat(hex(e.color,'#000000'),{roughness:.9}))}
    else if(e.t==='person'){add(new T.CylinderGeometry(.18,.18,1.45,12),mat('#52525b')).position.y=-b.h/2+.725;add(new T.SphereGeometry(.12,12,10),mat('#52525b')).position.y=b.h/2-.15}
    sc.add(g)}
  return sc}
let V3=null;
async function draw3D(){const cv=$('#cv');if(!cv)return;
  if(!window.THREE){cv.innerHTML='<div class="status">Cargando el visor 3D…</div>';try{await loadThree()}catch(e){cv.innerHTML='<div class="status">No se pudo cargar el visor 3D. Revisá la conexión.</div>';return}if(S.lview!=='3d'||!$('#cv'))return}
  const T=THREE,L=S.lay,W=num(L.w)||12,H=num(L.h)||6,D=num(L.dep)||6,w=cv.clientWidth||800,h=S.big?Math.max(300,cv.clientHeight):Math.round(w*.56);
  if(!V3){const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(Math.min(2,devicePixelRatio||1));
    const cam=new T.PerspectiveCamera(42,w/h,.1,500);cam.position.set(W*.25,H*.7,D/2+Math.max(W*.8,H*1.4));
    const ctl=new T.OrbitControls(cam,r.domElement);ctl.target.set(0,H*.35,0);ctl.maxPolarAngle=Math.PI*.495;ctl.update();
    V3={r,cam,ctl,sc:null,id:L.id};ctl.addEventListener('change',()=>V3&&V3.sc&&V3.r.render(V3.sc,V3.cam))}
  if(V3.id!==L.id){V3.id=L.id;V3.cam.position.set(W*.25,H*.7,D/2+Math.max(W*.8,H*1.4));V3.ctl.target.set(0,H*.35,0);V3.ctl.update()}
  const sc=buildScene(L);sc.background=new T.Color('#0b0c10');sc.add(new T.HemisphereLight('#ffffff','#30303a',.9));const dl=new T.DirectionalLight('#ffffff',.7);dl.position.set(4,10,8);sc.add(dl);
  if(V3.sc)V3.sc.traverse(o=>{o.geometry&&o.geometry.dispose();o.material&&[].concat(o.material).forEach(m=>m.dispose())});V3.sc=sc;
  V3.r.setSize(w,h);V3.cam.aspect=w/h;V3.cam.updateProjectionMatrix();if(V3.r.domElement.parentNode!==cv){cv.innerHTML='';cv.appendChild(V3.r.domElement)}V3.r.render(sc,V3.cam)}
async function exportGlb(btn){const L=S.lay,label=btn.textContent;btn.disabled=true;btn.textContent='Generando…';
  try{await loadThree();const sc=buildScene(L);await new Promise((ok,ko)=>{try{new THREE.GLTFExporter().parse(sc,res=>{saveFile(new Blob([res],{type:'model/gltf-binary'}),(cleanName('Armado '+[L.name,L.client].filter(Boolean).join(' '))||'Armado')+'.glb');ok()},{binary:true})}catch(e){ko(e)}});toast('Archivo 3D listo')}
  catch(e){toast('No se pudo generar el 3D: '+(e.message||e))}finally{btn.disabled=false;btn.textContent=label}}

/* hoja apaisada de propuesta (sin precios) */
function buildLayoutPage(host,L){const b=brandOf(L.brandId);host.innerHTML='';
  return ['front','top','side'].map((v,i)=>{const w=document.createElement('div');w.innerHTML=pageShell({title:L.client||''},b,false,'Propuesta de armado');const pg=w.firstElementChild;pg.classList.add('land');host.appendChild(pg);
    $('.d-body',pg).innerHTML=`<p class="d-galt">${esc(L.name||'Armado')} · ${VNAME[v]}</p><p class="d-gals">Medidas en metros · espacio ${fmtN(num(L.w)||12)} m de ancho × ${fmtN(num(L.dep)||6)} m de fondo × ${fmtN(num(L.h)||6)} m de alto${L.notes&&!i?' · '+esc(L.notes):''}</p><div class="d-lay">${layoutSVG(L,{fit:[1003,i?430:455],view:v})}</div>${i?'':`<div class="d-lsum">${sumChips(L).map(t=>`<span>${esc(t)}</span>`).join('')}</div>`}`;
    return pg})}
function exportLayout(btn){const L=S.lay,b=brandOf(L.brandId);return exportPdf(btn,{build:h=>buildLayoutPage(h,L),imgs:[b.logo?blob(b.logo):''],name:'Armado '+[L.name,L.client].filter(Boolean).join(' ')})}

function renderLayouts(){const f=(S.lq||'').toLowerCase();
  const ls=[...S.layouts].filter(L=>!L.fromSalon).filter(L=>!f||((L.name||'')+' '+(L.client||'')).toLowerCase().includes(f)).sort((a,b)=>(b.template?1:0)-(a.template?1:0)||(b.updatedAt||0)-(a.updatedAt||0));
  const when=t=>t>1e12?new Date(t).toLocaleDateString('es-AR'):'';
  app.innerHTML=`<div class="hrow"><div><h2>Armados</h2><p>Propuestas de escenario, pantallas y luces dibujadas de frente. Se guardan solas: podés armarlas en la reunión, descargarlas en PDF y pasarlas a un presupuesto cuando quieras.</p></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="search" id="lq" placeholder="Buscar armado o cliente" value="${esc(S.lq||'')}"><button class="btn pri" id="newlay2">+ Nuevo armado</button></div></div>
  ${ls.length?`<div class="lcards">${ls.map(L=>`<button class="card lcard" data-openlay="${esc(L.id)}"><div class="mini">${layoutSVG(L,{})}</div><span class="t">${esc(L.name||'Sin nombre')}${L.template?' <span class="chip">Pack predeterminado</span>':''}</span><span class="m">${esc([L.client,when(L.updatedAt)].filter(Boolean).join(' · ')||sumChips(L).slice(0,2).join(' · ')||'Vacío')}</span></button>`).join('')}</div>`:`<div class="empty">${S.layouts.length?'Nada coincide con la búsqueda.':'Todavía no hay armados.'}</div>`}`}
function newLayout(base){const L=base?clone(base):{w:12,h:6,dep:6,els:[],notes:'',client:''};L.id=uid();L.name=base?(base.name+(base.template?'':' (copia)')):'Nuevo armado';L.template=false;L.createdAt=L.updatedAt=Date.now();
  if(!L.brandId)L.brandId=S.brands[0]?.id||'';
  if(!base)L.els=[{id:uid(),t:'stage',x:3,y:0,z:0,w:6,h:.6,d:3},{id:uid(),t:'screen',x:3.5,y:.6,z:2.6,w:5,h:3},{id:uid(),t:'person',x:1,y:0,z:0}];return L}
function openLayout(id){const L=S.layouts.find(l=>l.id===id);if(!L)return;S.lay=clone(L);S.lay.els??=[];S.lay.els.forEach(normEl);S.laySel=null;S.layHide=new Set();
  const W=num(S.lay.w)||12,H=num(S.lay.h)||6,D=num(S.lay.dep)||6;let n=0;/* elementos que un arrastre mandó lejos: vuelven adentro del espacio */
  S.lay.els.forEach(e=>{const b=box(e);if(num(e.x)>W+3){e.x=+Math.max(0,W-b.w).toFixed(2);n++}if(num(e.y)>H+3){e.y=+Math.max(0,H-b.h).toFixed(2);n++}if(num(e.z)>D+3){e.z=+Math.max(0,D-b.d).toFixed(2);n++}});
  if(n){toast('Traje de vuelta elementos que habían quedado fuera del espacio');layTouch(false)}}
function renderDesigner(){const L=S.lay,e=L.els.find(x=>x.id===S.laySel);const r=layoutSum(L);
  const n=(k,l,v,step='.25',min='0')=>`<label class="f">${l}<input type="number" step="${step}" min="${min}" data-lp="${k}" value="${esc(v)}"></label>`;
  let props='<p class="muted small" style="margin:0">Tocá un elemento del dibujo para editarlo. Arrastralo para moverlo en la vista que estés mirando (en la planta lo movés hacia atrás o adelante); con las flechas lo corrés de a 25 cm. La R lo gira (en Planta, visto de arriba; en Frente, lo inclina).</p><p class="muted small" style="margin:8px 0 0"><b>Varios a la vez:</b> arrastrá sobre un lugar vacío para encerrarlos, o tocá con Shift (o con "Seleccionar varios" activado) para sumar o sacar. Ctrl+A selecciona todo.</p>';
  if(e){const b=box(e);props=`<h3>${esc(TNAME[e.t])}${e.t==='light'?' · '+esc(KINDS[e.kind]?.[0]||''):''}</h3><div class="grid">`;
    if(e.t==='screen')props+=n('w','Ancho (m)',e.w,'.5','.5')+n('h','Alto (m)',e.h,'.5','.5')+`<label class="f" style="grid-column:1/-1">Nombre (opcional)<input data-lp="label" value="${esc(e.label||'')}" placeholder="ej: Central, Lateral izq."></label>`;
    else if(e.t==='stage')props+=n('w','Ancho (m)',e.w)+n('d','Fondo (m)',e.d)+n('h','Altura (m)',e.h,'.05');
    else if(e.t==='light')props+=`<label class="f" style="grid-column:1/-1">Tipo<select data-lp="kind">${Object.entries(KINDS).map(([k,v])=>`<option value="${k}" ${e.kind===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>`;
    else if(e.t==='truss')props+=n('w','Ancho (m)',e.w)+n('h','Alto (m)',e.h);
    else if(e.t==='tower'||e.t==='booth')props+=n('w','Ancho (m)',e.w)+n('h','Alto (m)',e.h,'.05');
    else if(e.t==='shape')props+=shapeFields(e,f=>`data-lp="${f}"`);
    else if(e.t==='speaker')props+=`<label class="f" style="grid-column:1/-1">Equipo<select data-lp="kind">${Object.entries(SPK).map(([k,v])=>`<option value="${k}" ${e.kind===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>`+
      (e.kind==='v10'?n('n','Módulos',Math.max(1,Math.round(num(e.n)||4)),'1','1')+n('splay','Ángulo entre módulos (°)',num(e.splay??3),'1'):'')+`<label class="f" style="grid-column:1/-1">Nombre (opcional)<input data-lp="label" value="${esc(e.label||'')}" placeholder="ej: PA izquierda"></label>`;
    else if(e.t==='mask')props+=`<label class="f">Forma<select data-lp="shape">${Object.entries(MASKS).map(([k,v])=>`<option value="${k}" ${(e.shape||'circle')===k?'selected':''}>${v}</option>`).join('')}</select></label>
      <label class="f">Tipo<select data-lp="hole"><option value="1" ${e.hole!==false?'selected':''}>Máscara (tapa todo menos la forma)</option><option value="0" ${e.hole===false?'selected':''}>Forma sólida</option></select></label>`+
      n('w','Ancho (m)',e.w,'.05','.1')+n('h','Alto (m)',e.h,'.05','.1')+`<label class="f">Color<input type="color" data-lp="color" value="${hex(e.color,'#000000')}" style="height:40px;padding:2px"></label><label class="f">Nombre (opcional)<input data-lp="label" value="${esc(e.label||'')}" placeholder="ej: Máscara círculo"></label>
      <div style="grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" id="mfit">Ajustar a la pantalla</button></div>`;
    else if(e.t==='table')props+=`<label class="f" style="grid-column:1/-1">Tipo<select data-lp="kind">${Object.entries(TABLES).map(([k,l])=>`<option value="${k}" ${e.kind===k?'selected':''}>${l}</option>`).join('')}</select></label>`+
      (e.kind==='round'?n('w','Diámetro (m)',e.w,'.1','.3'):e.kind==='square'?n('w','Lado (m)',e.w,'.1','.3'):n('w','Largo (m)',e.w,'.1','.3')+n('d','Ancho (m)',e.d,'.05','.3'))+n('h','Alto de la mesa (m)',e.h,'.01')+n('seats','Lugares',e.seats,'1')+
      (e.kind==='tablon'?`<label class="f">Sillas<select data-lp="chairs"><option value="back" ${e.chairs!=='both'?'selected':''}>De un lado (mirando al público)</option><option value="both" ${e.chairs==='both'?'selected':''}>De los dos lados</option></select></label>`:'')+
      `<label class="f">Color del mantel<input type="color" data-lp="color" value="${hex(e.color,'#e7e5e4')}" style="height:40px;padding:2px"></label><label class="f">Nombre (opcional)<input data-lp="label" value="${esc(e.label||'')}" placeholder="ej: Mesa principal"></label>`;
    props+=n('x','Desde la izquierda (m)',e.x,'.05')+n('y','Altura desde el piso (m)',e.y,'.05')+n('z','Desde el frente hacia atrás (m)',num(e.z),'.05')+(['screen','booth','truss','tower'].includes(e.t)?n('d','Fondo (m)',dOf(e),'.05','.05'):'')+`</div>
    <div class="f" style="margin-top:10px"><span style="font-size:12.5px;font-weight:600;color:var(--mut)">Girar (visto de arriba)</span><div style="display:flex;gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">
      <button class="btn sm" data-yaw="-90">⟲ 90°</button><button class="btn sm" data-yaw="-15">⟲ 15°</button><input type="number" step="5" data-lp="yaw" value="${esc(num(e.yaw))}" aria-label="Giro visto de arriba, en grados" style="width:74px">°<button class="btn sm" data-yaw="15">⟳ 15°</button><button class="btn sm" data-yaw="90">⟳ 90°</button></div></div>
    <div class="f" style="margin-top:10px"><span style="font-size:12.5px;font-weight:600;color:var(--mut)">Inclinar (visto de frente)</span><div style="display:flex;gap:6px;align-items:center;margin-top:4px">
      <button class="btn sm" data-turn="-15" title="Inclinar a la izquierda">⟲ 15°</button><input type="number" step="5" data-lp="ang" value="${esc(num(e.ang))}" aria-label="Inclinación en grados" style="width:74px">°<button class="btn sm" data-turn="15" title="Inclinar a la derecha">⟳ 15°</button><button class="btn sm ghost" data-turn="0">Derecho</button></div></div>
    ${e.t==='screen'?`<p class="small" style="margin:8px 0 0"><b>${fmtN(b.w)} × ${fmtN(b.h)} m</b> · ${fmtN(b.w*b.h)} m²</p>`:''}
    <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" id="dupel">Duplicar</button><button class="btn sm" id="mirel" title="Copia al otro lado, en espejo (para sonido, torres, luces)">Copiar en espejo</button><button class="btn sm x" id="delel">Eliminar</button></div>
    <details style="margin-top:12px"><summary class="small" style="cursor:pointer;font-weight:600">Repetir en grilla (techos, filas)</summary><div class="grid" style="margin-top:8px"><label class="f">A lo ancho<input type="number" min="1" step="1" id="repx" value="4"></label><label class="f">Hacia atrás<input type="number" min="1" step="1" id="repz" value="1"></label><label class="f">Separación (m)<input type="number" min="0" step=".05" id="repg" value=".5"></label></div><button class="btn sm" id="repgo" style="margin-top:8px">Repetir</button><p class="muted small" style="margin:6px 0 0">Crea copias a la derecha y hacia atrás de este elemento.</p></details>`}
  const mids=layIds();if(mids.length>1){const els=layEls(),nm=e=>e.t==='light'?(KINDS[e.kind]?.[0]||'Luz'):e.label||(e.t==='shape'?SHAPES[e.shape]?.split(' /')[0]:e.t==='table'?TABLES[e.kind]:e.t==='speaker'?(SPK[e.kind]||SPK.k12)[0]:e.t==='mask'?MASKS[e.shape||'circle']:TNAME[e.t]);
    const cnt={};els.forEach(e=>{const k=nm(e);cnt[k]=(cnt[k]||0)+1});const hasCol=els.some(e=>e.t==='shape'||e.t==='table'||e.t==='mask');const B=(a,l,t='')=>`<button class="btn sm" data-mop="${a}" ${t?`title="${t}"`:''}>${l}</button>`;
    const row=(l,h)=>`<div class="f" style="margin-top:10px"><span style="font-size:12.5px;font-weight:600;color:var(--mut)">${l}</span><div style="display:flex;gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">${h}</div></div>`;
    props=`<h3>${mids.length} elementos seleccionados</h3><p class="small" style="margin:0 0 4px">${Object.entries(cnt).map(([k,n])=>`${n} × ${esc(k)}`).join(' · ')}</p><p class="muted small" style="margin:0">Arrastrá cualquiera para moverlos juntos, o usá las flechas.</p>`+
      row('Girar cada uno (visto de arriba)',B('yaw:-90','⟲ 90°')+B('yaw:-15','⟲ 15°')+B('yaw:15','⟳ 15°')+B('yaw:90','⟳ 90°'))+
      row('Girar el conjunto (visto de arriba)',B('gyaw:-90','⟲ 90°','Gira todo el grupo sobre su centro')+B('gyaw:90','⟳ 90°','Gira todo el grupo sobre su centro'))+
      row('Inclinar cada uno (visto de frente)',B('turn:-15','⟲ 15°')+B('turn:15','⟳ 15°')+`<button class="btn sm ghost" data-mop="turn:0">Derecho</button>`)+
      row('Alinear',B('l','Izquierda')+B('c','Centro')+B('r','Derecha')+B('f','Al frente')+B('b','Atrás'))+
      row('Repartir parejo',B('dx','A lo ancho')+B('dz','Hacia atrás'))+
      `<div class="grid" style="margin-top:10px"><label class="f">Altura desde el piso (m, a todos)<input type="number" step=".05" min="0" data-mset="y" placeholder="—"></label>${hasCol?`<label class="f">Color (a todos)<input type="color" data-mset="color" value="${hex(els.find(e=>e.color)?.color,'#a1a1aa')}" style="height:40px;padding:2px"></label>`:''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-mop="dup">Duplicar juntos</button><button class="btn sm x" data-mop="del">Eliminar los ${mids.length}</button><button class="btn sm ghost" id="mnone">Deseleccionar</button></div>`}
  app.innerHTML=`<div class="edbar"><button class="btn" id="layback">← ${S.backTo?'Volver al presupuesto':S.backToSal?'Volver al salón':'Armados'}</button><button class="btn sm" id="laysave">Guardar</button><span class="saved" id="lsaved">Guardado</span><span class="sp"></span>
    <button class="btn sm" id="laydup">Duplicar</button><button class="btn sm x" id="laydel">Eliminar</button><button class="btn sm" id="laypdf">PDF de planos</button><button class="btn sm" id="layglb" title="Para abrir en Blender">Exportar 3D (.glb)</button><button class="btn sm" id="layshare" title="Link para que el cliente lo vea en 3D">Compartir 3D</button><button class="btn pri" id="toquote">Pasar a presupuesto</button></div>
  <div class="dz${S.big?' big':''}"><div><div class="tools">
     <button class="btn sm" data-add="screen">+ Pantalla</button><button class="btn sm" data-add="stage">+ Escenario</button><button class="btn sm" data-add="booth">+ Cabina DJ</button>
     <button class="btn sm" data-add="light:beam">+ Beam</button><button class="btn sm" data-add="light:mstrobe">+ Cabezal strobo</button><button class="btn sm" data-add="light:strobe">+ Strobo</button><button class="btn sm" data-add="light:spot">+ Spot</button>
     <button class="btn sm" data-add="tower">+ Torre Layher</button><button class="btn sm" data-add="truss">+ Truss</button><button class="btn sm" data-add="person">+ Persona</button></div>
    <div class="tools"><span class="muted small" style="align-self:center">Sonido:</span><button class="btn sm" data-add="speaker:sub18">+ Sub 18" simple</button><button class="btn sm" data-add="speaker:sub218">+ Sub 18" doble</button><button class="btn sm" data-add="speaker:v10">+ Line array V10</button><button class="btn sm" data-add="speaker:k12">+ Caja QSC K12</button><button class="btn sm" data-add="pa:v10">+ PA V10 izq. y der.</button></div>
    <div class="tools"><span class="muted small" style="align-self:center">Mesas:</span><button class="btn sm" data-add="table:tablon">+ Mesa principal</button><button class="btn sm" data-add="table:round">+ Mesa redonda</button><button class="btn sm" data-add="table:square">+ Mesa cuadrada</button><span class="muted small" style="align-self:center;margin-left:8px">Formas:</span>${Object.entries(SHAPES).map(([k,l])=>`<button class="btn sm" data-add="shape:${k}">+ ${l.split(' /')[0]}</button>`).join('')}<button class="btn sm" data-add="mask:circle" title="Forma plana para recortar la pantalla">+ Máscara</button></div>
    <div class="vtabs">${[['front','Frente'],['top','Planta'],['side','Costado'],['3d','3D']].map(([k,l])=>`<button class="${(S.lview||'front')===k?'on':''}" data-lview="${k}">${l}</button>`).join('')}${S.lview!=='3d'?`<button id="lmulti" class="${S.layMulti?'on':''}" style="margin-left:6px" title="Cada toque suma o saca un elemento">☐ Seleccionar varios</button><button id="lall">Todo</button>`:''}${S.lview==='3d'?'<button id="lrec" style="margin-left:6px">🎥 Grabar recorrido</button><span class="muted small">Arrastrá para girar · rueda o pellizco para acercar</span>':''}<button id="bigv" style="margin-left:auto" title="Agrandar el dibujo a toda la pantalla (Esc para volver)">${S.big?'✕ Achicar':'⛶ Agrandar'}</button></div>
    <div class="cv" id="cv"></div>
    <div class="card sec" style="margin-top:12px"><div class="grid"><label class="f">Nombre del armado<input data-lk="name" value="${esc(L.name||'')}"></label>
      <label class="f">Cliente / evento<input data-lk="client" value="${esc(L.client||'')}" placeholder="ej: XV Camila · Vallerga"></label>
      <label class="f">Marca del PDF<select data-lk="brandId">${S.brands.map(b=>`<option value="${esc(b.id)}" ${b.id===L.brandId?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label>
      <label class="f">Ancho del espacio (m)<input type="number" min="2" step="1" data-lk="w" value="${esc(L.w)}"></label><label class="f">Alto del espacio (m)<input type="number" min="2" step="1" data-lk="h" value="${esc(L.h)}"></label><label class="f">Fondo del espacio (m)<input type="number" min="2" step="1" data-lk="dep" value="${esc(num(L.dep)||6)}"></label>
      <label class="f">Nota para el cliente (opcional)<input data-lk="notes" value="${esc(L.notes||'')}"></label></div>
      <label class="ck" style="margin-top:8px"><input type="checkbox" data-lk="template" ${L.template?'checked':''}> Pack predeterminado (aparece primero para reusar)</label></div></div>
   <div class="side"><div class="card sec" id="props">${props}</div><div class="card sec" id="lels">${layListHTML(L)}</div>
    <div class="card sec" id="lsum">${sumHTML(L)}</div></div></div>`;
  drawCanvas()}
function sumHTML(L){const r=layoutSum(L);return `<h3>Resumen</h3>${r.screens.map(s=>`<div class="sumrow"><span>${esc(s.label||'Pantalla')} ${fmtN(s.w)}×${fmtN(s.h)}</span><b>${fmtN(s.m2)} m²</b></div>`).join('')}
     ${r.screens.length>1?`<div class="sumrow"><span>Total pantalla</span><b>${fmtN(r.m2)} m²</b></div>`:''}
     ${r.stages.map(s=>`<div class="sumrow"><span>Escenario ${fmtN(s.w)}×${fmtN(s.d)} h ${fmtN(s.h)}</span><b>${fmtN(s.m2)} m²</b></div>`).join('')}
     ${Object.entries(r.lights).map(([k,c])=>`<div class="sumrow"><span>${esc(KINDS[k]?.[0]||k)}</span><b>${c}</b></div>`).join('')}
     ${r.tables?`<div class="sumrow"><span>Mesas (lugares)</span><b>${r.tables} (${r.seats})</b></div>`:''}
     ${Object.entries(r.shapes).map(([k,c])=>`<div class="sumrow"><span>${esc(k.split(' /')[0])}</span><b>${c}</b></div>`).join('')}
     ${Object.entries(r.spk).map(([k,c])=>`<div class="sumrow"><span>${esc(SPK[k][0])}${k==='v10'?' (módulos)':''}</span><b>${c}</b></div>`).join('')}${r.masks?`<div class="sumrow"><span>Máscaras / formas planas</span><b>${r.masks}</b></div>`:''}
     ${r.trussM?`<div class="sumrow"><span>Truss</span><b>${fmtN(r.trussM)} m</b></div>`:''}${r.towers?`<div class="sumrow"><span>Torres Layher</span><b>${r.towers}</b></div>`:''}${r.booths?`<div class="sumrow"><span>Cabina DJ</span><b>${r.booths}</b></div>`:''}
     ${!L.els.length?'<p class="muted small">Vacío.</p>':''}${stockCheckHTML(L)}`}
function drawCanvas(){const ls=$('#lsum');if(ls&&S.lay)ls.innerHTML=sumHTML(S.lay);const cv=$('#cv');if(!cv||!S.lay)return;if(S.lview==='3d'){clearTimeout(S.d3t);S.d3t=setTimeout(draw3D,60);return}cv.innerHTML=layoutSVG(S.layHide.size?{...S.lay,els:S.lay.els.filter(e=>!S.layHide.has(e.id))}:S.lay,{sel:new Set(layIds()),edit:true,view:S.lview||'front'})}
function layTouch(full){S.lay.updatedAt=Date.now();const s=$('#lsaved');if(s)s.textContent='Guardando…';clearTimeout(laySaveT);const L=S.lay;
  laySaveT=setTimeout(async()=>{if(await put('layouts',L)){const s=$('#lsaved');if(s)s.textContent='Guardado'}},700);if(full)renderDesigner();else drawCanvas()}
function addEl(spec){const L=S.lay,[t,kind]=spec.split(':'),W=num(L.w)||12;let e={id:uid(),t,x:W/2-1,y:0,z:0,ang:0};
  if(t==='table'){const D=TDEF[kind]||TDEF.round,st=L.els.filter(x=>x.t==='stage').sort((a,b)=>num(b.h)-num(a.h))[0];Object.assign(e,{kind,w:D.w,d:D.d,h:.75,seats:D.seats,chairs:D.chairs||'',color:'#e7e5e4',x:st?+(num(st.x)+num(st.w)/2-D.w/2).toFixed(2):W/2-D.w/2,y:st?num(st.h):0,z:st?+(num(st.z)+num(st.d)/2-D.d/2).toFixed(2):1})}
  if(t==='shape'){const D=SDEF[kind]||SDEF.box;Object.assign(e,{shape:kind,axis:'y',w:D.w,h:D.h,d:D.d,y:D.y||0,x:W/2-D.w/2,z:1,color:kind==='sphere'?'#e2e8f0':'#a1a1aa',finish:kind==='sphere'?'espejado':'mate'})}
  if(t==='shape'&&kind==='hexagon')Object.assign(e,{ring:.6,color:'#d6d3d1',x:W/2-2});
  if(t==='screen')Object.assign(e,{w:3,h:2,y:1,x:W/2-1.5,z:2});else if(t==='stage')Object.assign(e,{w:3,h:.5,d:2.4});else if(t==='booth')Object.assign(e,{w:1.5,h:1.1,x:W/2-.75});
  else if(t==='light')Object.assign(e,{kind,x:W/2-.2});else if(t==='tower')Object.assign(e,{w:2.5,h:4});else if(t==='truss')Object.assign(e,{w:6,h:.3,y:4.5,x:W/2-3});else if(t==='person')e.x=.5;
  if(t==='speaker'){const D=(SPK[kind]||SPK.k12)[3];Object.assign(e,{kind,w:D.w,h:D.h,d:D.d,x:+(W/2-D.w/2).toFixed(2),z:.3});
    if(kind==='v10'){Object.assign(e,{n:4,splay:3,h:V10H*4,y:+Math.max(0,Math.min(num(L.h)||6,4.5)-V10H*4).toFixed(2)})}
    if(kind==='k12'){const st=L.els.filter(x=>x.t==='stage').sort((a,b)=>num(b.h)-num(a.h))[0];if(st)e.y=num(st.h)}}
  if(t==='mask'){const scr=L.els.find(x=>x.id===S.laySel&&x.t==='screen')||L.els.filter(x=>x.t==='screen').sort((a,b)=>num(b.w)*num(b.h)-num(a.w)*num(a.h))[0];
    Object.assign(e,{shape:kind||'circle',hole:true,color:'#000000',d:.05},scr?{x:num(scr.x),y:num(scr.y),w:num(scr.w),h:num(scr.h),z:+Math.max(0,num(scr.z)-.06).toFixed(2),yaw:num(scr.yaw)}:{w:3,h:2,y:1,x:W/2-1.5,z:1})}
  L.els.push(e);S.laySel=e.id;layTouch(true)}
function addPA(){const L=S.lay,W=num(L.w)||12,H=num(L.h)||6,D=SPK.v10[3],y=+Math.max(0,Math.min(H,4.5)-V10H*4).toFixed(2),ids=[];
  [[.3,'PA izquierda'],[W-.3-D.w,'PA derecha']].forEach(([x,label])=>{const e={id:uid(),t:'speaker',kind:'v10',n:4,splay:3,w:D.w,h:V10H*4,d:D.d,x:+x.toFixed(2),y,z:.3,ang:0,label};L.els.push(e);ids.push(e.id)});
  setMulti('laySel','layMore',ids);layTouch(true);toast('Dos arrays de 4 módulos: cambiá "Módulos" a 3 si va de a 3')}
const layIds=()=>S.lay&&S.laySel?[...new Set([S.laySel,...S.layMore])].filter(id=>S.lay.els.some(x=>x.id===id)):[];
const layEls=()=>layIds().map(id=>S.lay.els.find(x=>x.id===id));
function extOf(e){const b=box(e),p=projBox(e),w=p?p.W:b.w,d=p?p.D:b.d,cx=num(e.x)+b.w/2,cz=num(e.z)+b.d/2;return{x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,cx,cz}}
function keepIn(els){const ex=els.map(extOf),mx=Math.min(...ex.map(r=>r.x0)),mz=Math.min(...ex.map(r=>r.z0));els.forEach(e=>{if(mx<0)e.x=+(num(e.x)-mx).toFixed(2);if(mz<0)e.z=+(num(e.z)-mz).toFixed(2)})}
const normDeg=v=>{v=((v%360)+360)%360;return v>180?v-360:v};
function multiOp(op,v){const els=layEls();if(!els.length)return;const ex=els.map(extOf),X0=Math.min(...ex.map(r=>r.x0)),X1=Math.max(...ex.map(r=>r.x1)),Z0=Math.min(...ex.map(r=>r.z0)),Z1=Math.max(...ex.map(r=>r.z1));
  const mvx=(e,r,nx0)=>e.x=+(num(e.x)+nx0-r.x0).toFixed(2),mvz=(e,r,nz0)=>e.z=+(num(e.z)+nz0-r.z0).toFixed(2);
  if(op==='yaw')els.forEach(e=>e.yaw=normDeg(num(e.yaw)+v));
  else if(op==='turn')els.forEach(e=>e.ang=v===0?0:normDeg(num(e.ang)+v));
  else if(op==='gyaw'){const gx=(X0+X1)/2,gz=(Z0+Z1)/2,t=v*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
    els.forEach((e,i)=>{const b=box(e),dx=ex[i].cx-gx,dz=ex[i].cz-gz,nx=gx+dx*co+dz*si,nz=gz-dx*si+dz*co;e.x=+(nx-b.w/2).toFixed(2);e.z=+(nz-b.d/2).toFixed(2);e.yaw=normDeg(num(e.yaw)+v)});keepIn(els)}
  else if(op==='l')els.forEach((e,i)=>mvx(e,ex[i],X0));
  else if(op==='r')els.forEach((e,i)=>mvx(e,ex[i],X1-(ex[i].x1-ex[i].x0)));
  else if(op==='c')els.forEach((e,i)=>mvx(e,ex[i],(X0+X1)/2-(ex[i].x1-ex[i].x0)/2));
  else if(op==='f')els.forEach((e,i)=>mvz(e,ex[i],Z0));
  else if(op==='b')els.forEach((e,i)=>mvz(e,ex[i],Z1-(ex[i].z1-ex[i].z0)));
  else if(op==='dx'||op==='dz'){const a=op==='dx'?['x0','x1']:['z0','z1'],o=els.map((e,i)=>({e,r:ex[i]})).sort((p,q)=>(p.r[a[0]]+p.r[a[1]])-(q.r[a[0]]+q.r[a[1]]));if(o.length<3)return toast('Elegí 3 o más para repartir');
    const lo=o[0].r[a[0]],hi=o[o.length-1].r[a[1]],tot=o.reduce((s,q)=>s+q.r[a[1]]-q.r[a[0]],0),gap=(hi-lo-tot)/(o.length-1);let c=lo;o.forEach(q=>{(op==='dx'?mvx:mvz)(q.e,q.r,c);c+=q.r[a[1]]-q.r[a[0]]+gap})}
  else if(op==='dup'){const off=+(X1-X0+.25).toFixed(2),n=els.map(e=>{const c=clone(e);c.id=uid();c.x=+(num(e.x)+off).toFixed(2);return c});S.lay.els.push(...n);setMulti('laySel','layMore',n.map(c=>c.id));toast(n.length+' copias a la derecha')}
  else if(op==='del'){const ids=new Set(els.map(e=>e.id));S.lay.els=S.lay.els.filter(x=>!ids.has(x.id));S.laySel=null;toast(ids.size+' elementos eliminados')}
  layTouch(true)}
function elName(e){return e.label||(e.t==='light'?(KINDS[e.kind]?.[0]||'Luz'):e.t==='shape'?SHAPES[e.shape||'box'].split(' /')[0]:e.t==='table'?TABLES[e.kind]:e.t==='speaker'?(SPK[e.kind]||SPK.k12)[0]:e.t==='mask'?'Máscara '+(MASKS[e.shape||'circle']||'').toLowerCase():TNAME[e.t]||e.t)}
function elInfo(e){const b=box(e);if(e.t==='light'||e.t==='person')return `x ${fmtN(num(e.x))} · alt ${fmtN(num(e.y))}`;if(e.t==='speaker'&&e.kind==='v10')return `${Math.round(num(e.n)||4)} módulos · alt ${fmtN(num(e.y))}`;
  return `${fmtN(b.w)} × ${fmtN(b.h)}${e.t==='stage'||e.t==='table'?' × '+fmtN(b.d):''} m${num(e.y)?' · alt '+fmtN(num(e.y)):''}`}
const EYE=(off)=>off?'🙈':'👁';
function layListHTML(L){const sel=new Set(layIds()),els=[...L.els].sort((a,b)=>(ORDER[a.t]??9)-(ORDER[b.t]??9)||elName(a).localeCompare(elName(b)));
  return `<h3 style="display:flex;align-items:center;gap:8px">Elementos <span class="muted small" style="font-weight:500">${L.els.length}</span>${S.layHide.size?`<button class="btn sm ghost" id="lshowall" style="margin-left:auto">Mostrar todo (${S.layHide.size} ocultos)</button>`:''}</h3>
  <p class="muted small" style="margin:0 0 6px">Tocá uno para editarlo, con Shift o Ctrl sumás varios. El ojo oculta en el dibujo lo que está encima (no lo borra).</p>
  <div class="elist">${els.map(e=>`<div class="erow ${sel.has(e.id)?'on':''} ${S.layHide.has(e.id)?'off':''}"><button class="ename" data-lpick="${esc(e.id)}"><b>${esc(elName(e))}</b><span>${esc(elInfo(e))}</span></button><button class="eeye" data-lhide="${esc(e.id)}" title="${S.layHide.has(e.id)?'Mostrar':'Ocultar en el dibujo'}">${EYE(S.layHide.has(e.id))}</button></div>`).join('')||'<p class="muted small">Vacío.</p>'}</div>`}
function yawSel(d){if(layIds().length>1)return multiOp('yaw',d);const el=S.lay?.els.find(x=>x.id===S.laySel);if(!el)return;let v=((num(el.yaw)+d)%360+360)%360;if(v>180)v-=360;el.yaw=v;layTouch(true)}
function turnSel(d){if(layIds().length>1)return multiOp('turn',d);const el=S.lay?.els.find(x=>x.id===S.laySel);if(!el)return;el.ang=d===0?0:((num(el.ang)+d)%360+360)%360;if(el.ang>180)el.ang-=360;layTouch(true)}
const snap=(v,s)=>Math.round(v/s)*s;
let drag=null,band=null;
const addKey=e=>e.shiftKey||e.ctrlKey||e.metaKey;
function bandStart(e,svg,kind){const pt=svgPt(svg,e);band={kind,svg,sx:pt.x,sy:pt.y,cx:e.clientX,cy:e.clientY,add:addKey(e)||(kind==='lay'?S.layMulti:S.salMulti),moved:false};try{svg.setPointerCapture?.(e.pointerId)}catch(_){}}
function bandMove(e){if(!band)return false;if(!band.moved&&Math.hypot(e.clientX-band.cx,e.clientY-band.cy)<6)return true;band.moved=true;const pt=svgPt(band.svg,e);let r=band.svg.querySelector('#band');
  if(!r){r=document.createElementNS('http://www.w3.org/2000/svg','rect');r.id='band';r.setAttribute('fill','rgba(245,158,11,.12)');r.setAttribute('stroke','#f59e0b');r.setAttribute('stroke-width','.03');r.setAttribute('stroke-dasharray','.12 .08');band.svg.appendChild(r)}
  r.setAttribute('x',Math.min(pt.x,band.sx));r.setAttribute('y',Math.min(pt.y,band.sy));r.setAttribute('width',Math.abs(pt.x-band.sx));r.setAttribute('height',Math.abs(pt.y-band.sy));band.ex=e.clientX;band.ey=e.clientY;return true}
function bandHits(band,attr,ok){const x0=Math.min(band.cx,band.ex),x1=Math.max(band.cx,band.ex),y0=Math.min(band.cy,band.ey),y1=Math.max(band.cy,band.ey);
  return[...band.svg.querySelectorAll(`[${attr}]`)].filter(g=>{if(!ok(g))return false;const r=g.getBoundingClientRect();return r.right>=x0&&r.left<=x1&&r.bottom>=y0&&r.top<=y1}).map(g=>g.getAttribute(attr))}
app.addEventListener('pointerdown',e=>{const g=e.target.closest('#cvs [data-id]'),svg=$('#cvs');if(!svg||!S.lay)return;
  if(!g){if(e.target.closest('#cvs')){e.preventDefault();bandStart(e,svg,'lay')}return}
  const el=S.lay.els.find(x=>x.id===g.dataset.id);if(!el)return;e.preventDefault();
  const ids=layIds(),inSel=ids.includes(el.id),add=addKey(e)||S.layMulti;let toggleOff=false,solo=false;
  if(add){if(inSel)toggleOff=true;else{setMulti('laySel','layMore',[...ids,el.id]);renderDesigner()}}
  else if(inSel&&ids.length>1)solo=true;
  else if(S.laySel!==el.id){S.laySel=el.id;renderDesigner()}
  const cvs=$('#cvs'),pt=svgPt(cvs,e),ax=VAX[S.lview||'front']||VAX.front,els=layEls().length?layEls():[el];
  drag={el,els,orig:els.map(x=>[num(x[ax[0]]),num(x[ax[1]])]),ax,sx:pt.x,sy:pt.y,moved:false,svg:cvs,toggleOff,solo};
  try{drag.svg.setPointerCapture?.(e.pointerId)}catch(_){}});
app.addEventListener('pointermove',e=>{if(band&&band.kind==='lay'){bandMove(e);return}if(!drag)return;const pt=svgPt(drag.svg,e),fine=drag.els.every(x=>x.t==='light'||x.t==='person'),s=fine?.05:.25;
  const mx=Math.min(...drag.orig.map(o=>o[0])),my=Math.min(...drag.orig.map(o=>o[1]));
  const dx=Math.max(-mx,snap(pt.x-drag.sx,s)),dy=Math.max(-my,snap(-(pt.y-drag.sy),s));const[a,b]=drag.ax;
  if(drag.els.some((x,i)=>+(drag.orig[i][0]+dx).toFixed(2)!==num(x[a])||+(drag.orig[i][1]+dy).toFixed(2)!==num(x[b]))){drag.els.forEach((x,i)=>{x[a]=+(drag.orig[i][0]+dx).toFixed(2);x[b]=+(drag.orig[i][1]+dy).toFixed(2)});drag.moved=true;drawCanvas();drag.svg=$('#cvs')}});
addEventListener('pointerup',()=>{if(band&&band.kind==='lay'){const B=band;band=null;
    if(B.moved){const hit=bandHits(B,'data-id',()=>true);B.svg.querySelector('#band')?.remove();setMulti('laySel','layMore',B.add?[...layIds(),...hit]:hit);renderDesigner()}
    else if(!B.add&&S.laySel){S.laySel=null;renderDesigner()}return}
  if(drag){const D=drag;drag=null;if(D.moved)return layTouch(true);
    if(D.toggleOff){setMulti('laySel','layMore',layIds().filter(i=>i!==D.el.id));renderDesigner()}else if(D.solo){S.laySel=D.el.id;renderDesigner()}}});
function svgPt(svg,e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(svg.getScreenCTM().inverse())}
addEventListener('keydown',e=>{if(e.key==='Escape'&&S.big&&((view()==='armados'&&S.lay&&S.lview==='3d')||(view()==='salones'&&S.sal&&S.salView==='3d'))){S.big=false;view()==='salones'?renderSalon():renderDesigner()}});
addEventListener('keydown',e=>{if(!S.lay||S.lview==='3d'||view()!=='armados'||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
  if((e.ctrlKey||e.metaKey)&&(e.key==='a'||e.key==='A')){e.preventDefault();setMulti('laySel','layMore',S.lay.els.map(x=>x.id));renderDesigner();return}
  if(e.key==='Escape'&&S.big&&!S.laySel){S.big=false;renderDesigner();return}
  if(!S.laySel)return;if(e.key==='Escape'){S.laySel=null;renderDesigner();return}
  const els=layEls();if(!els.length)return;const d={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,.25],ArrowDown:[0,-.25]}[e.key];
  if(d){e.preventDefault();const[a,b]=VAX[S.lview]||VAX.front,dx=Math.max(d[0],-Math.min(...els.map(x=>num(x[a])))),dy=Math.max(d[1],-Math.min(...els.map(x=>num(x[b]))));els.forEach(el=>{el[a]=+(num(el[a])+dx).toFixed(2);el[b]=+(num(el[b])+dy).toFixed(2)});layTouch(true)}
  else if(e.key==='r'||e.key==='R'){e.preventDefault();(S.lview==='top'?yawSel:turnSel)(e.shiftKey?-15:15)}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();if(els.length>1)return multiOp('del');S.lay.els=S.lay.els.filter(x=>x.id!==els[0].id);S.laySel=null;layTouch(true)}});

/* ================= SALONES (planta a escala + armados ubicados) ================= */
const FIXK={barra:['Barra','#57534e'],columna:['Columna','#78716c'],puerta:['Puerta / paso libre','#b91c1c'],otro:['Fijo','#525252']};
const salOf=id=>S.salones.find(s=>s.id===id);
/* mobiliario y áreas: x,y = esquina superior izquierda del espacio que ocupa (mesa + sillas) */
const FURN={mesa_r:{n:'Mesa redonda',w:1.5,d:1.5,seats:10},mesa_c:{n:'Mesa cuadrada',w:1.2,d:1.2,seats:4},tablon:{n:'Tablón',w:2.4,d:.8,seats:8},living:{n:'Living',w:2.4,d:2.4,seats:6},pista:{n:'Piso metalizado',w:6,d:6},techo:{n:'Techo espejado',w:6,d:6,h:3.5}};
const isTable=f=>f.t==='mesa_r'||f.t==='mesa_c'||f.t==='tablon'||f.t==='living';
function fp(f){const x=num(f.x),y=num(f.y),w=num(f.w)||FURN[f.t]?.w||1,d=num(f.d)||FURN[f.t]?.d||1;
  if(f.t==='mesa_r'||f.t==='mesa_c')return{x0:x,y0:y,x1:x+w+1.2,y1:y+w+1.2};if(f.t==='tablon')return{x0:x,y0:y,x1:x+w+.2,y1:y+d+1.2};return{x0:x,y0:y,x1:x+w,y1:y+d}}
const fpArea=f=>(num(f.w)||FURN[f.t].w)*(num(f.d)||FURN[f.t].d);
function furnSVG(f,sel,bad){const r=fp(f),cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2,w=num(f.w)||FURN[f.t].w,d=num(f.d)||FURN[f.t].d,n=Math.max(0,Math.round(num(f.seats))),fs=v=>(+v).toFixed(3),o=[];
  const st=bad?'#ef4444':sel?'#f59e0b':'#a8a29e',ch=(x,y)=>`<rect x="${fs(x-.21)}" y="${fs(y-.21)}" width=".42" height=".42" rx=".07" fill="#44403c" stroke="${st}" stroke-width=".025"/>`;
  if(f.t==='pista'){o.push(`<rect x="${fs(r.x0)}" y="${fs(r.y0)}" width="${fs(w)}" height="${fs(d)}" fill="rgba(203,213,225,.22)" stroke="${bad?'#ef4444':sel?'#f59e0b':'#cbd5e1'}" stroke-width=".06"/><rect x="${fs(r.x0+.15)}" y="${fs(r.y0+.15)}" width="${fs(Math.max(0,w-.3))}" height="${fs(Math.max(0,d-.3))}" fill="none" stroke="rgba(241,245,249,.35)" stroke-width=".03" stroke-dasharray=".3 .2"/>
    <text x="${fs(cx)}" y="${fs(cy)}" font-size="${fs(Math.min(.42,w/9))}" fill="#e2e8f0" text-anchor="middle" font-weight="700">${esc(f.name||'Piso metalizado')}</text><text x="${fs(cx)}" y="${fs(cy+Math.min(.42,w/9)*1.2)}" font-size="${fs(Math.min(.32,w/12))}" fill="#cbd5e1" text-anchor="middle">${fmtN(w)} × ${fmtN(d)} m · ${fmtN(w*d)} m²</text>`)}
  else if(f.t==='techo'){o.push(`<rect x="${fs(r.x0)}" y="${fs(r.y0)}" width="${fs(w)}" height="${fs(d)}" fill="rgba(196,181,253,.08)" stroke="${bad?'#ef4444':sel?'#f59e0b':'#c4b5fd'}" stroke-width=".05" stroke-dasharray=".25 .15"/>`);
    const sp=w*d>200?1:.6;for(let i=sp/2;i<w;i+=sp)for(let j=sp/2;j<d;j+=sp)o.push(`<circle cx="${fs(r.x0+i)}" cy="${fs(r.y0+j)}" r=".09" fill="none" stroke="rgba(221,214,254,.55)" stroke-width=".02"/>`);
    o.push(`<text x="${fs(cx)}" y="${fs(r.y0+.5)}" font-size="${fs(Math.min(.36,w/10))}" fill="#ddd6fe" text-anchor="middle" font-weight="700">${esc(f.name||'Techo espejado')} · ${fmtN(w*d)} m² · a ${fmtN(num(f.h))} m</text>`)}
  else if(f.t==='mesa_r'){o.push(`<circle cx="${fs(cx)}" cy="${fs(cy)}" r="${fs((r.x1-r.x0)/2)}" fill="none" stroke="rgba(168,162,158,.25)" stroke-width=".02" stroke-dasharray=".12 .1"/>`);
    for(let i=0;i<n;i++){const a=2*Math.PI*i/n,R0=w/2+.32;o.push(ch(cx+R0*Math.cos(a),cy+R0*Math.sin(a)))}
    o.push(`<circle cx="${fs(cx)}" cy="${fs(cy)}" r="${fs(w/2)}" fill="#292524" stroke="${st}" stroke-width=".04"/>`)}
  else if(f.t==='mesa_c'){const per=Math.ceil(n/4);let k=0;for(let sd=0;sd<4&&k<n;sd++)for(let i=0;i<per&&k<n;i++,k++){const t=(i+.5)/per-.5;const p=[[cx+t*w,cy-w/2-.32],[cx+w/2+.32,cy+t*w],[cx-t*w,cy+w/2+.32],[cx-w/2-.32,cy-t*w]][sd];o.push(ch(p[0],p[1]))}
    o.push(`<rect x="${fs(cx-w/2)}" y="${fs(cy-w/2)}" width="${fs(w)}" height="${fs(w)}" fill="#292524" stroke="${st}" stroke-width=".04"/>`)}
  else if(f.t==='tablon'){const per=Math.ceil(n/2);for(let i=0;i<n;i++){const sd=i<per?0:1,j=sd?i-per:i,m=sd?n-per:per;const xx=cx-w/2+(j+.5)*w/m;o.push(ch(xx,sd?cy+d/2+.32:cy-d/2-.32))}
    o.push(`<rect x="${fs(cx-w/2)}" y="${fs(cy-d/2)}" width="${fs(w)}" height="${fs(d)}" fill="#292524" stroke="${st}" stroke-width=".04"/>`)}
  else if(f.t==='living'){o.push(`<rect x="${fs(r.x0)}" y="${fs(r.y0)}" width="${fs(w)}" height="${fs(d)}" rx=".15" fill="#3b342c" stroke="${st}" stroke-width=".04"/><path d="M${fs(r.x0+.15)} ${fs(r.y1-.15)} V${fs(r.y0+.15)} H${fs(r.x1-.15)} V${fs(r.y1-.15)}" fill="none" stroke="#a8a29e" stroke-width=".18" opacity=".55"/><rect x="${fs(cx-.35)}" y="${fs(cy-.2)}" width=".7" height=".5" fill="#57534e"/>`)}
  if(isTable(f)&&f.name&&f.name!==FURN[f.t].n)o.push(`<text x="${fs(cx)}" y="${fs(cy+.09)}" font-size=".26" fill="#e7e5e4" text-anchor="middle">${esc(f.name)}</text>`);
  return `<g data-sid="furn:${esc(f.id)}">${o.join('')}</g>`}
function plMap(pl,lx,lz){const vx=lx,vy=-lz,r=((num(pl.rot)%360)+360)%360;let X,Y;
  if(r===90){X=-vy;Y=vx}else if(r===180){X=-vx;Y=-vy}else if(r===270){X=vy;Y=-vx}else{X=vx;Y=vy}return[num(pl.x)+X,num(pl.y)+Y]}
function plRect(pl,x0,z0,x1,z1){const p=[plMap(pl,x0,z0),plMap(pl,x1,z0),plMap(pl,x0,z1),plMap(pl,x1,z1)];
  return{x0:Math.min(...p.map(q=>q[0])),y0:Math.min(...p.map(q=>q[1])),x1:Math.max(...p.map(q=>q[0])),y1:Math.max(...p.map(q=>q[1]))}}
function plFoot(pl){const L=S.layouts.find(l=>l.id===pl.layoutId);if(!L)return null;
  const els=(L.els||[]).map(e=>{const b=box(e),p=projBox(e);return{e,b,top:num(e.y)+b.h,...(p?plRect(pl,p.cx-p.W/2,p.cz-p.D/2,p.cx+p.W/2,p.cz+p.D/2):plRect(pl,num(e.x),num(e.z),num(e.x)+b.w,num(e.z)+b.d))}});
  const all=plRect(pl,0,0,num(L.w)||12,num(L.dep)||6);return{L,els,all}}
const ov=(a,b,eps=.01)=>a.x0<b.x1-eps&&a.x1>b.x0+eps&&a.y0<b.y1-eps&&a.y1>b.y0+eps;
const zr=z=>({x0:num(z.x),y0:num(z.y),x1:num(z.x)+num(z.w),y1:num(z.y)+num(z.d)});
function inZones(Sa,x,y){return (Sa.zones||[]).some(z=>{const r=zr(z);return x>=r.x0-1e-6&&x<=r.x1+1e-6&&y>=r.y0-1e-6&&y<=r.y1+1e-6})}
function salonChecks(Sa){const out=[];
  for(const pl of Sa.places||[]){const f=plFoot(pl);if(!f){out.push({pl:pl.id,msg:'El armado ya no existe.'});continue}
    for(const it of f.els){if(it.e.t==='person')continue;const nm=it.e.t==='light'?(KINDS[it.e.kind]?.[0]||'Luz'):(TNAME[it.e.t]||'')+(it.e.label?' '+it.e.label:'');
      let outside=false;const st=.25;
      for(let x=it.x0+.01;x<=it.x1-.01+1e-9&&!outside;x+=Math.max(.01,Math.min(st,it.x1-it.x0-.02)||st))for(let y=it.y0+.01;y<=it.y1-.01+1e-9;y+=Math.max(.01,Math.min(st,it.y1-it.y0-.02)||st)){if(!inZones(Sa,x,y)){outside=true;break}}
      [[it.x0+.01,it.y0+.01],[it.x1-.01,it.y0+.01],[it.x0+.01,it.y1-.01],[it.x1-.01,it.y1-.01]].forEach(([x,y])=>{if(!inZones(Sa,x,y))outside=true});
      if(outside)out.push({pl:pl.id,el:it.e.id,msg:`${f.L.name}: ${nm} se sale del salón.`});
      const hs=(Sa.zones||[]).filter(z=>ov(zr(z),it,0)&&num(z.h)>0).map(z=>num(z.h));
      if(hs.length&&it.top>Math.min(...hs)+1e-6)out.push({pl:pl.id,el:it.e.id,msg:`${f.L.name}: ${nm} llega a ${fmtN(it.top)} m y el techo está a ${fmtN(Math.min(...hs))} m.`});
      for(const fx of Sa.fixed||[]){if(ov(zr(fx),it))out.push({pl:pl.id,el:it.e.id,msg:`${f.L.name}: ${nm} choca con ${fx.name||FIXK[fx.t]?.[0]||'un fijo'}.`})}}}
  const furn=Sa.furn||[],tabs=furn.filter(isTable),feet=(Sa.places||[]).map(pl=>plFoot(pl)).filter(Boolean);
  const outside=r=>{const st=.25;for(let x=r.x0+.02;x<=r.x1-.02+1e-9;x+=Math.max(.05,Math.min(st,r.x1-r.x0-.04)||st))for(let y=r.y0+.02;y<=r.y1-.02+1e-9;y+=Math.max(.05,Math.min(st,r.y1-r.y0-.04)||st))if(!inZones(Sa,x,y))return true;return false};
  for(const f of furn){const r=fp(f),nm=f.name||FURN[f.t]?.n||'Mueble';
    if(outside(r))out.push({el:f.id,msg:`${nm} se sale del salón.`});
    for(const fx of Sa.fixed||[])if(ov(zr(fx),r))out.push({el:f.id,msg:`${nm} choca con ${fx.name||FIXK[fx.t]?.[0]||'un fijo'}.`});
    if(f.t==='techo'){const hs=(Sa.zones||[]).filter(z=>ov(zr(z),r,0)&&num(z.h)>0).map(z=>num(z.h));if(hs.length&&num(f.h)>Math.min(...hs)+1e-6)out.push({el:f.id,msg:`${nm} está a ${fmtN(num(f.h))} m y el techo del salón a ${fmtN(Math.min(...hs))} m.`})}
    if(isTable(f)){for(const ft of feet)if(ft.els.some(it=>it.e.t!=='person'&&ov(it,r)))out.push({el:f.id,msg:`${nm} choca con ${ft.L.name||'un armado'}.`});
      if(furn.some(p=>p.t==='pista'&&ov(fp(p),r)))out.push({el:f.id,msg:`${nm} está sobre el piso metalizado.`})}}
  for(let i=0;i<tabs.length;i++)for(let j=i+1;j<tabs.length;j++)if(ov(fp(tabs[i]),fp(tabs[j]),.05)){out.push({el:tabs[i].id,msg:'Mesas muy juntas: las sillas se chocan.'});out.push({el:tabs[j].id,msg:'Mesas muy juntas: las sillas se chocan.'})}
  const cnt=new Map();out.forEach(w=>{const k=w.msg;if(!cnt.has(k))cnt.set(k,{...w,n:0,els:[]});const c=cnt.get(k);c.n++;c.els.push(w.el)});
  return [...cnt.values()].map(c=>{if(c.msg.startsWith('Mesas muy juntas'))c.n=Math.ceil(c.n/2);return{...c,msg:c.n>1?(c.msg.includes(': ')&&!c.msg.startsWith('Mesas')?c.msg.replace(/: /,`: ${c.n} × `):`${c.n} × ${c.msg}`):c.msg}})}
function salBounds(Sa){const rs=[...(Sa.zones||[]).map(zr),...(Sa.furn||[]).map(fp),...(Sa.places||[]).map(pl=>plFoot(pl)?.all).filter(Boolean)];if(!rs.length)return{x0:0,y0:0,x1:20,y1:12};
  return{x0:Math.min(0,...rs.map(r=>r.x0)),y0:Math.min(0,...rs.map(r=>r.y0)),x1:Math.max(...rs.map(r=>r.x1)),y1:Math.max(...rs.map(r=>r.y1))}}
function salonSVG(Sa,{sel=null,edit=false,fit=null,warn=null}={}){const B=salBounds(Sa),p=1.2,W=B.x1-B.x0+p*2,H=B.y1-B.y0+p*2;const fs=n=>(+n).toFixed(3);
  let sz='';if(fit){const a=W/H,pw=Math.min(fit[0],fit[1]*a);sz=`width="${Math.round(pw)}" height="${Math.round(pw/a)}" style="width:${Math.round(pw)}px;height:${Math.round(pw/a)}px"`}
  const bad=new Set((warn||[]).flatMap(w=>w.els||[w.el]).filter(Boolean)),g=[];
  g.push(`<rect x="${B.x0-p}" y="${B.y0-p}" width="${W}" height="${H}" fill="#0b0c10"/>`);
  for(let i=Math.ceil(B.x0);i<=B.x1;i++)g.push(`<line x1="${i}" y1="${B.y0-p*.4}" x2="${i}" y2="${B.y1+p*.4}" stroke="${i%5?'#15171e':'#22252f'}" stroke-width=".02"/>`+(i%5?'':`<text x="${i}" y="${fs(B.y0-p*.5)}" font-size=".4" fill="#6b7280" text-anchor="middle">${i}</text>`));
  for(let j=Math.ceil(B.y0);j<=B.y1;j++)g.push(`<line x1="${B.x0-p*.4}" y1="${j}" x2="${B.x1+p*.4}" y2="${j}" stroke="${j%5?'#15171e':'#22252f'}" stroke-width=".02"/>`+(j%5?'':`<text x="${fs(B.x0-p*.55)}" y="${j+.14}" font-size=".4" fill="#6b7280" text-anchor="end">${j}</text>`));
  (Sa.zones||[]).forEach(z=>{const r=zr(z),s=isSel(sel,'zone:'+z.id);g.push(`<g data-sid="zone:${esc(z.id)}"><rect x="${fs(r.x0)}" y="${fs(r.y0)}" width="${fs(num(z.w))}" height="${fs(num(z.d))}" fill="#1a1d26" stroke="${s?'#f59e0b':'#9ca3af'}" stroke-width="${s?.09:.06}"/>
    <text x="${fs(r.x0+.3)}" y="${fs(r.y0+.6)}" font-size=".42" fill="#9ca3af" font-weight="700">${esc(z.name||'Zona')}</text><text x="${fs(r.x0+.3)}" y="${fs(r.y0+1.1)}" font-size=".32" fill="#6b7280">${fmtN(num(z.w))} × ${fmtN(num(z.d))} m${num(z.h)>0?' · techo '+fmtN(num(z.h))+' m':' · techo sin cargar'}</text></g>`)});
  (Sa.furn||[]).filter(f=>f.t==='pista').forEach(f=>g.push(furnSVG(f,isSel(sel,'furn:'+f.id),bad.has(f.id))));
  (Sa.fixed||[]).forEach(f=>{const r=zr(f),k=FIXK[f.t]||FIXK.otro,s=isSel(sel,'fixed:'+f.id);g.push(`<g data-sid="fixed:${esc(f.id)}"><rect x="${fs(r.x0)}" y="${fs(r.y0)}" width="${fs(num(f.w))}" height="${fs(num(f.d))}" fill="${f.t==='puerta'?'rgba(185,28,28,.25)':k[1]}" stroke="${s?'#f59e0b':f.t==='puerta'?'#ef4444':'#a8a29e'}" stroke-width="${s?.08:.04}" ${f.t==='puerta'?'stroke-dasharray=".2 .12"':''}/>
    <text x="${fs(r.x0+num(f.w)/2)}" y="${fs(r.y0+num(f.d)/2+.13)}" font-size="${fs(Math.min(.36,Math.max(.18,num(f.w)/((f.name||k[0]).length*.62))))}" fill="#e7e5e4" text-anchor="middle">${esc(f.name||k[0])}</text></g>`)});
  (Sa.furn||[]).filter(isTable).forEach(f=>g.push(furnSVG(f,isSel(sel,'furn:'+f.id),bad.has(f.id))));
  (Sa.places||[]).forEach(pl=>{const f=plFoot(pl);if(!f)return;const s=isSel(sel,'pl:'+pl.id),a=f.all;
    g.push(`<g data-sid="pl:${esc(pl.id)}"><rect x="${fs(a.x0)}" y="${fs(a.y0)}" width="${fs(a.x1-a.x0)}" height="${fs(a.y1-a.y0)}" fill="rgba(124,58,237,.07)" stroke="${s?'#f59e0b':'#7c3aed'}" stroke-width="${s?.08:.04}" stroke-dasharray=".25 .15"/>`);
    [...f.els].sort((x,y)=>x.top-y.top).forEach(it=>{const c=it.e.t==='light'?(KINDS[it.e.kind]||KINDS.beam)[1]:(FLAT[it.e.t]||['#333','#999'])[1];const isBad=bad.has(it.e.id);
      if(it.e.t==='shape'&&it.e.shape==='hexagon'&&!yawOf(it.e)){const W_=it.x1-it.x0,H_=it.y1-it.y0,cx=(it.x0+it.x1)/2,cy=(it.y0+it.y1)/2,hor=num(pl.rot)%180===0,k=hexIn(it.e),P=sc=>'M'+hexPts(1,1,sc).map(([a,b])=>hor?`${fs(cx+a*W_)} ${fs(cy+b*H_)}`:`${fs(cx+b*W_)} ${fs(cy+a*H_)}`).join(' L')+' Z';
        g.push(`<path d="${P(1)}${k?' '+P(k):''}" fill="${shapeColor(it.e)}" fill-opacity=".85" fill-rule="evenodd" stroke="${isBad?'#ef4444':'#a8a29e'}" stroke-width=".05"/>`);return}
      g.push(it.e.t==='light'||it.e.t==='person'?`<circle cx="${fs((it.x0+it.x1)/2)}" cy="${fs((it.y0+it.y1)/2)}" r="${fs(Math.max(.12,Math.min(it.x1-it.x0,it.y1-it.y0)/2))}" fill="${it.e.t==='person'?'#52525b':'#27272a'}" stroke="${isBad?'#ef4444':c}" stroke-width=".05"/>`
        :`<rect x="${fs(it.x0)}" y="${fs(it.y0)}" width="${fs(it.x1-it.x0)}" height="${fs(it.y1-it.y0)}" fill="${(FLAT[it.e.t]||['#333'])[0]}" stroke="${isBad?'#ef4444':c}" stroke-width="${isBad?.09:.05}"/>`)});
    const fr=plMap(pl,(num(f.L.w)||12)/2,-.55);g.push(`<text x="${fs(fr[0])}" y="${fs(fr[1]+.12)}" font-size=".34" fill="#c4b5fd" text-anchor="middle" font-weight="700">${esc(f.L.name||'Armado')} · frente</text></g>`)});
  (Sa.furn||[]).filter(f=>f.t==='techo').forEach(f=>g.push(furnSVG(f,isSel(sel,'furn:'+f.id),bad.has(f.id))));
  if(edit){(Sa.zones||[]).filter(o=>o.locked).forEach(o=>g.push(lockGlyph(num(o.x),num(o.y)+.6)));(Sa.fixed||[]).filter(o=>o.locked).forEach(o=>g.push(lockGlyph(num(o.x),num(o.y)-.45)));(Sa.furn||[]).filter(o=>o.locked).forEach(o=>{const r=fp(o);g.push(lockGlyph(r.x0,r.y0))});(Sa.places||[]).filter(o=>o.locked).forEach(o=>{const a=plFoot(o)?.all;if(a)g.push(lockGlyph(a.x0,a.y0))})}
  g.push(`<line x1="${fs(B.x1-5)}" y1="${fs(B.y1+p*.65)}" x2="${fs(B.x1)}" y2="${fs(B.y1+p*.65)}" stroke="#a1a1aa" stroke-width=".06"/><text x="${fs(B.x1-2.5)}" y="${fs(B.y1+p*.55)}" font-size=".34" fill="#a1a1aa" text-anchor="middle">5 m</text>`);
  return `<svg viewBox="${B.x0-p} ${B.y0-p} ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Poppins, Arial, sans-serif" ${sz} ${edit?'id="svs"':''}>${g.join('')}</svg>`}

function renderSalones(){app.innerHTML=`<div class="hrow"><div><h2>Salones</h2><p>Plantas a escala de los salones. Ubicá tus armados adentro y la web avisa si algo pasa el techo, se sale de las paredes o choca con la barra, una columna o una puerta.</p></div><button class="btn pri" id="newsal">+ Nuevo salón</button></div>
  ${S.salones.length?`<div class="lcards">${[...S.salones].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(Sa=>{const w=salonChecks(Sa).length;return `<button class="card lcard" data-opensal="${esc(Sa.id)}"><div class="mini">${salonSVG(Sa)}</div><span class="t">${esc(Sa.name||'Salón')}</span><span class="m">${(Sa.places||[]).length} armado${(Sa.places||[]).length===1?'':'s'} ubicado${(Sa.places||[]).length===1?'':'s'}${w?` · <b style="color:var(--bad)">${w} aviso${w>1?'s':''}</b>`:''}</span></button>`}).join('')}</div>`:'<div class="empty">Todavía no hay salones.</div>'}`}
function newSalon(){return{id:uid(),name:'Nuevo salón',notes:'',brandId:S.brands[0]?.id||'',zones:[{id:uid(),name:'Salón',x:0,y:0,w:20,d:12,h:4}],fixed:[],places:[],furn:[],createdAt:Date.now(),updatedAt:Date.now()}}
function openSalon(id){const s=salOf(id);if(!s)return;S.sal=clone(s);S.sal.zones??=[];S.sal.fixed??=[];S.sal.places??=[];S.sal.furn??=[];S.salSel=null;S.salHide=new Set()}
function salTouch(full){S.sal.updatedAt=Date.now();const s=$('#ssaved');if(s)s.textContent='Guardando…';clearTimeout(S.salT);const Sa=S.sal;
  S.salT=setTimeout(async()=>{if(await put('salones',Sa)){const s=$('#ssaved');if(s)s.textContent='Guardado'}},700);if(full)renderSalon();else drawSalon()}
function salSumHTML(Sa){const f=Sa.furn||[],tabs=f.filter(isTable),seats=tabs.reduce((a,t)=>a+Math.round(num(t.seats)),0),by={};tabs.forEach(t=>{const k=FURN[t.t].n;by[k]=(by[k]||0)+1});
  const pi=f.filter(x=>x.t==='pista'),te=f.filter(x=>x.t==='techo');
  if(!f.length)return '<h3>Mobiliario</h3><p class="muted small" style="margin:0">Sumá mesas, living, piso metalizado o techo espejado para medir cómo queda el espacio.</p>';
  return `<h3>Mobiliario</h3>${Object.entries(by).map(([k,n])=>`<div class="sumrow"><span>${esc(k)}</span><b>${n}</b></div>`).join('')}${tabs.length?`<div class="sumrow"><span>Lugares sentados</span><b>${seats}</b></div>`:''}
   ${pi.map(p=>`<div class="sumrow"><span>${esc(p.name||'Piso metalizado')} ${fmtN(num(p.w))}×${fmtN(num(p.d))}</span><b>${fmtN(fpArea(p))} m²</b></div>`).join('')}${te.map(p=>`<div class="sumrow"><span>${esc(p.name||'Techo espejado')} ${fmtN(num(p.w))}×${fmtN(num(p.d))}</span><b>${fmtN(fpArea(p))} m²</b></div>`).join('')}`}
function drawSalon(){const ss=$('#ssum');if(ss&&S.sal)ss.innerHTML=salSumHTML(S.sal);const w=salonChecks(S.sal),cv=$('#scv');if(cv){if(S.salView==='3d'){clearTimeout(S.s3t);S.s3t=setTimeout(drawSalon3D,80)}else{const hid=S.salHide,Sv=hid.size?{...S.sal,furn:S.sal.furn.filter(o=>!hid.has('furn:'+o.id)),places:S.sal.places.filter(o=>!hid.has('pl:'+o.id)),fixed:S.sal.fixed.filter(o=>!hid.has('fixed:'+o.id))}:S.sal;cv.innerHTML=salonSVG(Sv,{sel:new Set(salIds()),edit:true,warn:w})}}
  const wl=$('#swarn');if(wl)wl.innerHTML=w.length?`<h3 style="color:var(--bad)">${w.length} aviso${w.length>1?'s':''}</h3>${w.map(x=>`<div class="sumrow"><span>${esc(x.msg)}</span></div>`).join('')}`:`<h3 style="color:var(--ok)">Todo entra</h3><p class="muted small" style="margin:0">${(S.sal.places||[]).length?'Nada pasa el techo, se sale de las paredes ni choca con fijos, puertas o mesas.':'Agregá un armado o mesas para controlarlos.'}</p>`}
const SKEY={zone:'zones',fixed:'fixed',pl:'places',furn:'furn'};
const salIds=()=>S.sal&&S.salSel?[...new Set([S.salSel,...S.salMore])].filter(sid=>salObj(sid)):[];
function salObj(sid){const[k,id]=String(sid).split(':');return S.sal?.[SKEY[k]]?.find(x=>x.id===id)}
function salRect(sid){const[k]=sid.split(':'),o=salObj(sid);return k==='furn'?fp(o):k==='pl'?plFoot(o)?.all:zr(o)}
const salMovable=sid=>{const k=sid.split(':')[0],o=salObj(sid);return o&&!o.locked&&(k==='pl'||k==='furn'||S.salWalls)};
function salRemove(sid){const[k,id]=sid.split(':');if(k==='pl'){const pl=S.sal.places.find(x=>x.id===id),L=pl&&S.layouts.find(l=>l.id===pl.layoutId);if(L&&L.fromSalon===S.sal.id){del('layouts',L.id);S.layouts=S.layouts.filter(x=>x.id!==L.id)}}S.sal[SKEY[k]]=S.sal[SKEY[k]].filter(x=>x.id!==id)}
function salRot(pl,dl){const f=plFoot(pl);if(!f)return;const c0=[(f.all.x0+f.all.x1)/2,(f.all.y0+f.all.y1)/2];pl.rot=((num(pl.rot)+ +dl)%360+360)%360;const a=plFoot(pl).all;pl.x=+(num(pl.x)+c0[0]-(a.x0+a.x1)/2).toFixed(2);pl.y=+(num(pl.y)+c0[1]-(a.y0+a.y1)/2).toFixed(2)}
async function salMultiOp(op,v){const ids=salIds();if(!ids.length)return;
  if(op==='lock'||op==='unlock'){ids.forEach(sid=>salObj(sid).locked=op==='lock');return salTouch(true)}
  if(op==='del'){const del2=ids.filter(sid=>/^(furn|pl):/.test(sid));if(!del2.length)return toast('Paredes y fijos se borran de a uno');if(!await confirmar('Eliminar',`Se borran ${del2.length} cosas del salón (los armados completos no se borran, solo se sacan).`))return;del2.forEach(salRemove);S.salSel=null;toast(del2.length+' eliminados');return salTouch(true)}
  if(op==='dup'){const fs=ids.filter(sid=>sid.startsWith('furn:')).map(salObj);if(!fs.length)return toast('Solo se duplica el mobiliario');const rs=fs.map(fp),off=+(Math.max(...rs.map(r=>r.x1))-Math.min(...rs.map(r=>r.x0))+.3).toFixed(2);
    const n=fs.map(f=>{const c=clone(f);c.id=uid();c.locked=false;c.x=+(num(f.x)+off).toFixed(2);return c});S.sal.furn.push(...n);setMulti('salSel','salMore',n.map(c=>'furn:'+c.id));toast(n.length+' copias a la derecha');return salTouch(true)}
  const mv=ids.filter(salMovable);if(!mv.length)return toast('Lo seleccionado está bloqueado');
  if(op==='rot'){const pls=mv.filter(sid=>sid.startsWith('pl:'));if(!pls.length)return toast('Solo se giran los armados y piezas');pls.forEach(sid=>salRot(salObj(sid),v));return salTouch(true)}
  const rs=mv.map(salRect),X0=Math.min(...rs.map(r=>r.x0)),X1=Math.max(...rs.map(r=>r.x1)),Y0=Math.min(...rs.map(r=>r.y0)),Y1=Math.max(...rs.map(r=>r.y1));
  const sh=(sid,dx,dy)=>{const o=salObj(sid);o.x=+(num(o.x)+dx).toFixed(2);o.y=+(num(o.y)+dy).toFixed(2)};
  mv.forEach((sid,i)=>{const r=rs[i],w=r.x1-r.x0,h=r.y1-r.y0;
    if(op==='l')sh(sid,X0-r.x0,0);else if(op==='r')sh(sid,X1-w-r.x0,0);else if(op==='c')sh(sid,(X0+X1)/2-w/2-r.x0,0);
    else if(op==='t')sh(sid,0,Y0-r.y0);else if(op==='b')sh(sid,0,Y1-h-r.y0);else if(op==='m')sh(sid,0,(Y0+Y1)/2-h/2-r.y0)});
  if(op==='dx'||op==='dy'){const a=op==='dx'?['x0','x1']:['y0','y1'],o=mv.map((sid,i)=>({sid,r:rs[i]})).sort((p,q)=>(p.r[a[0]]+p.r[a[1]])-(q.r[a[0]]+q.r[a[1]]));if(o.length<3)return toast('Elegí 3 o más para repartir');
    const lo=o[0].r[a[0]],hi=o[o.length-1].r[a[1]],tot=o.reduce((s2,q)=>s2+q.r[a[1]]-q.r[a[0]],0),gap=(hi-lo-tot)/(o.length-1);let c=lo;o.forEach(q=>{const d2=c-q.r[a[0]];op==='dx'?sh(q.sid,d2,0):sh(q.sid,0,d2);c+=q.r[a[1]]-q.r[a[0]]+gap})}
  salTouch(true)}
function salName(sid){const[k]=sid.split(':'),o=salObj(sid);if(k==='pl'){const L=S.layouts.find(l=>l.id===o.layoutId);return[(L?.name||'Armado'),isPiece(L)?'Pieza suelta':'Armado'+(num(o.rot)?' · girado '+num(o.rot)+'°':'')]}
  if(k==='furn')return[o.name||FURN[o.t]?.n,FURN[o.t]?.n+(isTable(o)?' · '+Math.round(num(o.seats))+' lugares':' · '+fmtN(num(o.w))+' × '+fmtN(num(o.d))+' m')];
  if(k==='fixed')return[o.name||FIXK[o.t]?.[0]||'Fijo','Fijo · '+fmtN(num(o.w))+' × '+fmtN(num(o.d))+' m'];return[o.name||'Zona','Zona · '+fmtN(num(o.w))+' × '+fmtN(num(o.d))+' m']}
function salListHTML(Sa){const sel=new Set(salIds()),grp=[['Armados y piezas','pl','places'],['Mobiliario','furn','furn'],['Fijos','fixed','fixed'],['Zonas','zone','zones']];
  const row=sid=>{const[n,i]=salName(sid),o=salObj(sid);return `<div class="erow ${sel.has(sid)?'on':''} ${S.salHide.has(sid)?'off':''}"><button class="ename" data-spick="${esc(sid)}"><b>${o.locked?'🔒 ':''}${esc(n)}</b><span>${esc(i)}</span></button>${sid.startsWith('zone:')?'':`<button class="eeye" data-shide="${esc(sid)}" title="${S.salHide.has(sid)?'Mostrar':'Ocultar en el plano'}">${EYE(S.salHide.has(sid))}</button>`}</div>`};
  return `<h3 style="display:flex;align-items:center;gap:8px">Elementos${S.salHide.size?`<button class="btn sm ghost" id="sshowall" style="margin-left:auto">Mostrar todo (${S.salHide.size} ocultos)</button>`:''}</h3>
  <p class="muted small" style="margin:0 0 6px">Tocá uno para editarlo, con Shift o Ctrl sumás varios. El ojo oculta en el plano lo que está encima (no lo borra).</p>
  <div class="elist">${grp.map(([t,k,key])=>(Sa[key]||[]).length?`<div class="egrp">${t}</div>`+(Sa[key]||[]).map(o=>row(k+':'+o.id)).join(''):'').join('')}</div>`}
function salMultiHTML(ids){const Sa=S.sal,cnt={};ids.forEach(sid=>{const[k]=sid.split(':'),o=salObj(sid);const n=k==='furn'?FURN[o.t]?.n:k==='pl'?'Armado / pieza':k==='zone'?'Zona':FIXK[o.t]?.[0]||'Fijo';cnt[n]=(cnt[n]||0)+1});
  const B=(a,l)=>`<button class="btn sm" data-smop="${a}">${l}</button>`,row=(l,h)=>`<div class="f" style="margin-top:10px"><span style="font-size:12.5px;font-weight:600;color:var(--mut)">${l}</span><div style="display:flex;gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">${h}</div></div>`;
  const locked=ids.filter(sid=>salObj(sid).locked).length,seats=ids.filter(sid=>sid.startsWith('furn:')).map(salObj).filter(isTable).reduce((a,t)=>a+Math.round(num(t.seats)),0);
  return `<h3>${ids.length} seleccionados</h3><p class="small" style="margin:0 0 4px">${Object.entries(cnt).map(([k,n])=>`${n} × ${esc(k)}`).join(' · ')}${seats?` · ${seats} lugares`:''}</p><p class="muted small" style="margin:0">Arrastrá cualquiera para moverlos juntos, o usá las flechas.${locked?` ${locked} bloqueado${locked>1?'s':''}: esos no se mueven.`:''}</p>`+
    row('Alinear',B('l','Izquierda')+B('c','Centro')+B('r','Derecha')+B('t','Arriba')+B('m','Medio')+B('b','Abajo'))+
    row('Repartir parejo',B('dx','A lo ancho')+B('dy','A lo largo'))+
    (ids.some(sid=>sid.startsWith('pl:'))?row('Girar armados (cada uno)',B('rot:-90','⟲ 90°')+B('rot:90','⟳ 90°')):'')+
    `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px">${B('lock','🔒 Bloquear')}${B('unlock','🔓 Desbloquear')}${ids.some(sid=>sid.startsWith('furn:'))?B('dup','Duplicar juntos'):''}<button class="btn sm x" data-smop="del">Eliminar</button><button class="btn sm ghost" id="smnone">Deseleccionar</button></div>`}
function renderSalon(){const Sa=S.sal,[k,id]=(S.salSel||':').split(':');
  const ni=(kind,o,f,l,step='.25')=>`<label class="f">${l}<input type="number" step="${step}" data-so="${kind}:${esc(o.id)}:${f}" value="${esc(num(o[f]))}"></label>`;
  const ti=(kind,o,f,l)=>`<label class="f">${l}<input data-so="${kind}:${esc(o.id)}:${f}" value="${esc(o[f]||'')}"></label>`;
  const lockB=(kind,o)=>`<button class="btn sm" data-slock="${kind}:${esc(o.id)}">${o.locked?'🔓 Desbloquear':'🔒 Bloquear'}</button>`;
  let det='<p class="muted small" style="margin:0">Tocá algo del plano para editarlo. Lo bloqueado (candado) no se mueve. Armados, mesas, piso y techo se arrastran (o se mueven con las flechas); para mover paredes y fijos activá "Editar paredes y fijos".</p><p class="muted small" style="margin:8px 0 0"><b>Varios a la vez:</b> arrastrá sobre un lugar vacío para encerrarlos, o tocá con Shift (o con "Seleccionar varios") para sumar o sacar. Ctrl+A selecciona mesas y armados.</p>';
  if(k==='zone'){const z=Sa.zones.find(x=>x.id===id);if(z)det=`<h3>Zona</h3><div class="grid">${ti('zone',z,'name','Nombre')}${ni('zone',z,'h','Altura del techo (m, 0 = sin dato)','.1')}${ni('zone',z,'w','Ancho (m)')}${ni('zone',z,'d','Largo (m)')}${ni('zone',z,'x','Desde la izquierda (m)')}${ni('zone',z,'y','Desde arriba (m)')}</div><div style="display:flex;gap:6px;margin-top:10px">${lockB('zone',z)}<button class="btn sm x" data-sdel="zone:${esc(z.id)}">Eliminar zona</button></div>`}
  else if(k==='fixed'){const f=Sa.fixed.find(x=>x.id===id);if(f)det=`<h3>${esc(FIXK[f.t]?.[0]||'Fijo')}</h3><div class="grid">${ti('fixed',f,'name','Nombre')}${ni('fixed',f,'h','Alto (m)','.1')}${ni('fixed',f,'w','Ancho (m)')}${ni('fixed',f,'d','Largo (m)')}${ni('fixed',f,'x','Desde la izquierda (m)')}${ni('fixed',f,'y','Desde arriba (m)')}</div><div style="display:flex;gap:6px;margin-top:10px">${lockB('fixed',f)}<button class="btn sm x" data-sdel="fixed:${esc(f.id)}">Eliminar</button></div>`}
  else if(k==='furn'){const f=Sa.furn.find(x=>x.id===id);if(f){const T=FURN[f.t];det=`<h3>${esc(T.n)}</h3><div class="grid">${ti('furn',f,'name','Nombre')}`+
    (f.t==='mesa_r'?ni('furn',f,'w','Diámetro de la mesa (m)','.1'):f.t==='mesa_c'?ni('furn',f,'w','Lado de la mesa (m)','.1'):ni('furn',f,'w','Ancho (m)','.25')+ni('furn',f,'d','Largo (m)','.25'))+
    (isTable(f)?ni('furn',f,'seats','Lugares','1'):'')+(f.t==='techo'?ni('furn',f,'h','Altura de colgado (m)','.1'):'')+ni('furn',f,'x','Desde la izquierda (m)')+ni('furn',f,'y','Desde arriba (m)')+`</div>
    ${isTable(f)?`<p class="muted small" style="margin:8px 0 0">Ocupa ${fmtN(fp(f).x1-fp(f).x0)} × ${fmtN(fp(f).y1-fp(f).y0)} m con las sillas.</p>`:`<p class="small" style="margin:8px 0 0"><b>${fmtN(fpArea(f))} m²</b></p>`}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${lockB('furn',f)}<button class="btn sm" data-sdup="${esc(f.id)}:r">Duplicar a la derecha</button><button class="btn sm" data-sdup="${esc(f.id)}:d">Duplicar abajo</button><button class="btn sm x" data-sdel="furn:${esc(f.id)}">Eliminar</button></div>`}}
  else if(k==='pl'){const pl=Sa.places.find(x=>x.id===id),L=pl&&S.layouts.find(l=>l.id===pl.layoutId);
    if(pl&&isPiece(L)){const e=L.els[0],pe=(f,l,step='.25',min='0')=>`<label class="f">${l}<input type="number" step="${step}" min="${min}" data-pe="${esc(L.id)}:${f}" value="${esc(num(e[f]))}"></label>`;
      det=`<h3>${esc(TNAME[e.t])}</h3><div class="grid"><label class="f" style="grid-column:1/-1">Nombre<input data-pn="${esc(L.id)}" value="${esc(L.name||'')}"></label>`+
        (e.t==='shape'?shapeFields(e,f=>`data-pe="${esc(L.id)}:${f}"`)+pe('y','Altura desde el piso (m)','.05'):e.t==='screen'?pe('w','Ancho (m)','.5','.5')+pe('h','Alto (m)','.5','.5')+pe('y','Altura desde el piso (m)','.05'):e.t==='truss'?pe('w','Largo (m)')+pe('y','Altura (m)','.05'):pe('w','Ancho (m)')+pe('d','Fondo (m)')+pe('h','Alto (m)','.05'))+
        ni('pl',pl,'x','Posición X (m)')+ni('pl',pl,'y','Posición Y (m)')+`</div><p class="small" style="margin:8px 0 0">${e.t==='screen'?`<b>${fmtN(num(e.w)*num(e.h))} m²</b>`:e.t==='stage'?`<b>${fmtN(num(e.w)*num(e.d))} m²</b>`:''}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" data-srot="${esc(pl.id)}:-90">⟲ 90°</button><button class="btn sm" data-srot="${esc(pl.id)}:90">⟳ 90°</button>${lockB('pl',pl)}<button class="btn sm" data-openlay="${esc(L.id)}">Abrir en el diseñador</button><button class="btn sm x" data-sdel="pl:${esc(pl.id)}">Eliminar pieza</button></div>`}
    else if(pl)det=`<h3>${esc(L?.name||'Armado')}</h3><p class="muted small" style="margin:0 0 8px">El texto "frente" marca hacia dónde mira el público.</p><div class="grid">${ni('pl',pl,'x','Posición X (m)')}${ni('pl',pl,'y','Posición Y (m)')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" data-srot="${esc(pl.id)}:-90">⟲ 90°</button><button class="btn sm" data-srot="${esc(pl.id)}:90">⟳ 90°</button>${lockB('pl',pl)}${L?`<button class="btn sm" data-openlay="${esc(L.id)}">Editar armado</button>`:''}<button class="btn sm x" data-sdel="pl:${esc(pl.id)}">Sacar del salón</button></div>`}
  if(salIds().length>1)det=salMultiHTML(salIds());
  app.innerHTML=`<div class="edbar"><button class="btn" id="salback">← Salones</button><span class="saved" id="ssaved">Guardado</span><span class="sp"></span>
    <button class="btn sm" id="saldup">Duplicar</button><button class="btn sm x" id="saldel">Eliminar</button><button class="btn sm" id="salpdf">PDF del salón</button><button class="btn sm" id="salshare" title="Link para que el cliente lo vea en 3D">Compartir 3D</button><button class="btn pri" id="salglb">Exportar 3D (.glb)</button></div>
  <div class="dz${S.big?' big':''}"><div><div class="tools"><select id="addpl" style="width:auto;min-width:220px"><option value="">+ Ubicar un armado…</option>${[...S.layouts].filter(L=>!L.fromSalon).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(L=>`<option value="${esc(L.id)}">${esc(L.name||'Armado')}${L.client?' · '+esc(L.client):''}</option>`).join('')}</select><button class="btn sm" id="salnewlay">+ Armado nuevo acá</button>
      <label class="ck" style="margin-left:6px"><input type="checkbox" id="walls" ${S.salWalls?'checked':''}> Editar paredes y fijos</label>
      </div><div class="tools"><button class="btn sm" data-piece="stage">+ Escenario</button><button class="btn sm" data-piece="screen">+ Pantalla</button><button class="btn sm" data-piece="booth">+ Cabina DJ</button><button class="btn sm" data-piece="tower">+ Torre Layher</button><button class="btn sm" data-piece="truss">+ Truss</button><button class="btn sm" data-piece="shape">+ Forma</button><button class="btn sm" data-piece="shape:hexagon">+ Barra hexagonal</button></div><div class="tools"><button class="btn sm" data-sfurn="mesa_r">+ Mesa redonda</button><button class="btn sm" data-sfurn="mesa_c">+ Mesa cuadrada</button><button class="btn sm" data-sfurn="tablon">+ Tablón</button><button class="btn sm" data-sfurn="living">+ Living</button><button class="btn sm" data-sfurn="pista">+ Piso metalizado</button><button class="btn sm" data-sfurn="techo">+ Techo espejado</button>
      ${S.salWalls?'<button class="btn sm" data-sadd="zone">+ Zona</button><button class="btn sm" data-sadd="barra">+ Barra</button><button class="btn sm" data-sadd="columna">+ Columna</button><button class="btn sm" data-sadd="puerta">+ Puerta</button><button class="btn sm" data-sadd="otro">+ Otro fijo</button>':''}</div>
    <div class="vtabs">${[['plan','Planta'],['3d','3D']].map(([k,l])=>`<button class="${(S.salView||'plan')===k?'on':''}" data-sview="${k}">${l}</button>`).join('')}${S.salView!=='3d'?`<button id="smulti" class="${S.salMulti?'on':''}" style="margin-left:6px" title="Cada toque suma o saca">☐ Seleccionar varios</button>`:''}${S.salView==='3d'?'<button id="srec" style="margin-left:6px">🎥 Grabar recorrido</button><span class="muted small">Arrastrá para girar · rueda o pellizco para acercar · para mover cosas volvé a Planta</span>':''}<button id="bigv" style="margin-left:auto" title="Agrandar el dibujo a toda la pantalla (Esc para volver)">${S.big?'✕ Achicar':'⛶ Agrandar'}</button></div>
    <div class="cv" id="scv"></div>
    <div class="card sec" style="margin-top:12px"><div class="grid"><label class="f">Nombre del salón<input data-sk="name" value="${esc(Sa.name||'')}"></label><label class="f">Marca del PDF<select data-sk="brandId">${S.brands.map(b=>`<option value="${esc(b.id)}" ${b.id===Sa.brandId?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label><label class="f">Notas<input data-sk="notes" value="${esc(Sa.notes||'')}"></label></div></div></div>
   <div class="side"><div class="card sec">${det}</div><div class="card sec" id="sels">${salListHTML(Sa)}</div><div class="card sec" id="swarn"></div><div class="card sec" id="ssum"></div></div></div>`;
  drawSalon()}
function salonPage(host,Sa){const b=brandOf(Sa.brandId);host.innerHTML='';const w=document.createElement('div');w.innerHTML=pageShell({title:Sa.name||''},b,false,'Planta del salón');const pg=w.firstElementChild;pg.classList.add('land');host.appendChild(pg);
  const names=(Sa.places||[]).map(pl=>S.layouts.find(l=>l.id===pl.layoutId)?.name).filter(Boolean);
  $('.d-body',pg).innerHTML=`<p class="d-galt">${esc(Sa.name||'Salón')}</p><p class="d-gals">Planta a escala · medidas en metros${names.length?' · '+esc(names.join(', ')):''}${Sa.notes?' · '+esc(Sa.notes):''}</p><div class="d-lay">${salonSVG(Sa,{fit:[1003,470]})}</div>`;return[pg]}
function buildSalonScene(Sa){const T=THREE,sc=new T.Scene();sc.name=Sa.name||'Salón';const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,...o});
    (Sa.zones||[]).forEach(z=>{const r=zr(z),m=new T.Mesh(new T.PlaneGeometry(num(z.w),num(z.d)),mat('#3a3a40'));m.rotation.x=-Math.PI/2;m.position.set((r.x0+r.x1)/2,0,(r.y0+r.y1)/2);m.name='Piso '+(z.name||'')+` ${fmtN(num(z.w))}x${fmtN(num(z.d))}`+(num(z.h)>0?` techo ${fmtN(num(z.h))}`:'');sc.add(m)});
    (Sa.fixed||[]).forEach(f=>{const r=zr(f),h=num(f.h)||(f.t==='puerta'?.02:1.1),m=new T.Mesh(new T.BoxGeometry(num(f.w),h,num(f.d)),mat(f.t==='puerta'?'#b91c1c':'#78716c',f.t==='puerta'?{transparent:true,opacity:.4}:{}));m.position.set((r.x0+r.x1)/2,h/2,(r.y0+r.y1)/2);m.name=(f.name||FIXK[f.t]?.[0]||'Fijo');sc.add(m)});
    (Sa.furn||[]).forEach(f=>{const r=fp(f),cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2,w=num(f.w)||FURN[f.t].w,d=num(f.d)||FURN[f.t].d,n=Math.round(num(f.seats)),g=new T.Group();g.name=(f.name||FURN[f.t].n);g.position.set(cx,0,cy);
      const add=(geo,m,y)=>{const me=new T.Mesh(geo,m);me.position.y=y;me.name=g.name;g.add(me);return me};
      if(f.t==='pista')add(new T.BoxGeometry(w,.02,d),mat('#d1d5db',{metalness:.7,roughness:.22}),.01).name=`Piso metalizado ${fmtN(w)}x${fmtN(d)}`;
      else if(f.t==='techo'){const m=add(new T.PlaneGeometry(w,d),mat('#e5e7eb',{metalness:.7,roughness:.18,side:T.DoubleSide}),num(f.h)||3.5);m.rotation.x=Math.PI/2;m.name=`Techo espejado ${fmtN(w)}x${fmtN(d)} a ${fmtN(num(f.h))} m`}
      else if(f.t==='living')add(new T.BoxGeometry(w,.8,d),mat('#3b342c'),.4);
      else{if(f.t==='mesa_r')add(new T.CylinderGeometry(w/2,w/2,.75,24),mat('#e7e5e4'),.375);else add(new T.BoxGeometry(w,.75,f.t==='tablon'?d:w),mat('#e7e5e4'),.375);
        for(let i=0;i<n;i++){let px,pz;if(f.t==='mesa_r'){const a=2*Math.PI*i/n;px=(w/2+.32)*Math.cos(a);pz=(w/2+.32)*Math.sin(a)}else if(f.t==='tablon'){const per=Math.ceil(n/2),sd=i<per?0:1,j=sd?i-per:i,m=sd?n-per:per;px=-w/2+(j+.5)*w/m;pz=sd?d/2+.32:-d/2-.32}else{const per=Math.ceil(n/4),sd=Math.floor(i/per),t=((i%per)+.5)/per-.5;[px,pz]=[[t*w,-w/2-.32],[w/2+.32,t*w],[-t*w,w/2+.32],[-w/2-.32,-t*w]][sd%4]}
          const c=add(new T.BoxGeometry(.42,.9,.42),mat('#57534e'),.45);c.position.x=px;c.position.z=pz;c.name='Silla'}}
      sc.add(g)});
    (Sa.places||[]).forEach(pl=>{const L=S.layouts.find(l=>l.id===pl.layoutId);if(!L)return;const piv=new T.Group();piv.name=L.name||'Armado';piv.position.set(num(pl.x),0,num(pl.y));piv.rotation.y=-num(pl.rot)*Math.PI/180;
      const g=buildScene(L);g.children.filter(c=>/^Piso/.test(c.name)).forEach(c=>g.remove(c));const gr=new T.Group();g.children.slice().forEach(c=>gr.add(c));gr.position.set((num(L.w)||12)/2,0,-(num(L.dep)||6)/2);piv.add(gr);sc.add(piv)});
    return sc}
async function exportSalonGlb(btn){const Sa=S.sal,label=btn.textContent;btn.disabled=true;btn.textContent='Generando…';
  try{await loadThree();const T=THREE,sc=buildSalonScene(Sa);
    await new Promise((ok,ko)=>{try{new T.GLTFExporter().parse(sc,res=>{saveFile(new Blob([res],{type:'model/gltf-binary'}),(cleanName('Salon '+(Sa.name||''))||'Salon')+'.glb');ok()},{binary:true})}catch(e){ko(e)}});toast('Archivo 3D listo')}
  catch(e){toast('No se pudo generar el 3D: '+(e.message||e))}finally{btn.disabled=false;btn.textContent=label}}
let V3S=null;
async function drawSalon3D(){const cv=$('#scv');if(!cv)return;
  if(!window.THREE){cv.innerHTML='<div class="status">Cargando el visor 3D…</div>';try{await loadThree()}catch(e){cv.innerHTML='<div class="status">No se pudo cargar el visor 3D. Revisá la conexión.</div>';return}if(S.salView!=='3d'||!$('#scv'))return}
  const T=THREE,Sa=S.sal,B=salBounds(Sa),cx=(B.x0+B.x1)/2,cz=(B.y0+B.y1)/2,sz=Math.max(B.x1-B.x0,B.y1-B.y0,8),w=cv.clientWidth||900,h=S.big?Math.max(300,cv.clientHeight):Math.round(Math.min(w*.6,innerHeight*.7));
  if(!V3S){const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(Math.min(2,devicePixelRatio||1));const cam=new T.PerspectiveCamera(45,w/h,.1,2000);
    const ctl=new T.OrbitControls(cam,r.domElement);ctl.maxPolarAngle=Math.PI*.495;V3S={r,cam,ctl,sc:null,id:null};ctl.addEventListener('change',()=>V3S&&V3S.sc&&V3S.r.render(V3S.sc,V3S.cam))}
  if(V3S.id!==Sa.id){V3S.id=Sa.id;V3S.cam.position.set(cx+sz*.15,sz*.55,cz+sz*.8);V3S.ctl.target.set(cx,0,cz);V3S.ctl.update()}
  const sc=buildSalonScene(Sa);sc.background=new T.Color('#0b0c10');sc.add(new T.HemisphereLight('#ffffff','#30303a',.9));const dl=new T.DirectionalLight('#ffffff',.7);dl.position.set(cx+10,25,cz+15);sc.add(dl);
  (Sa.zones||[]).forEach(z=>{const r=zr(z),hh=num(z.h)||3,g=new T.BoxGeometry(r.x1-r.x0,hh,r.y1-r.y0),ln=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:'#6b7280',transparent:true,opacity:.45}));ln.position.set((r.x0+r.x1)/2,hh/2,(r.y0+r.y1)/2);sc.add(ln)});
  if(V3S.sc)V3S.sc.traverse(o=>{o.geometry&&o.geometry.dispose();o.material&&[].concat(o.material).forEach(m=>m.dispose())});V3S.sc=sc;
  V3S.r.setSize(w,h);V3S.cam.aspect=w/h;V3S.cam.updateProjectionMatrix();if(V3S.r.domElement.parentNode!==cv){cv.innerHTML='';cv.appendChild(V3S.r.domElement)}V3S.r.render(sc,V3S.cam)}

/* piezas sueltas: armados de un solo elemento creados desde el salón (L.fromSalon) */
const PIECES={shape:{w:1,h:1,d:1},stage:{w:3,h:.6,d:2.4},screen:{w:3,h:2,d:.15,y:1},booth:{w:1.5,h:1.1,d:.7},tower:{w:2.5,h:4,d:2},truss:{w:6,h:.3,d:.3,y:4}};
const isPiece=L=>!!(L&&L.fromSalon&&(L.els||[]).length===1);
function fitPiece(L){const e=L.els[0],b=box(e);e.x=0;e.z=0;L.w=b.w;L.dep=b.d;L.h=Math.max(3,num(e.y)+b.h+.5)}
async function newPiece(t){const Sa=S.sal,[t0,sk]=t.split(':');t=t0;const D=PIECES[t],e={id:uid(),t,x:0,z:0,y:D.y||0,w:D.w,h:D.h,d:D.d,ang:0};if(t==='shape')Object.assign(e,{shape:'box',axis:'y',color:'#a1a1aa',finish:'mate'});
  if(sk==='hexagon')Object.assign(e,{shape:'hexagon',w:4,d:3.46,h:1.1,ring:.6,color:'#d6d3d1',label:'Barra'});
  const L={id:uid(),name:e.label||TNAME[t],client:'',brandId:Sa.brandId||'',notes:'',template:false,fromSalon:Sa.id,els:[e],createdAt:Date.now(),updatedAt:Date.now()};fitPiece(L);
  await put('layouts',L);S.layouts=[...S.layouts.filter(x=>x.id!==L.id),L];
  const z=Sa.zones[0]||{x:0,y:0,w:10,d:10},pid=uid();Sa.places.push({id:pid,layoutId:L.id,x:+(num(z.x)+num(z.w)/2-L.w/2).toFixed(2),y:+(num(z.y)+num(z.d)/2+L.dep/2).toFixed(2),rot:0});
  S.salSel='pl:'+pid;salTouch(true)}
function pieceTouch(L){L.updatedAt=Date.now();fitPiece(L);clearTimeout(S.pieceT);S.pieceT=setTimeout(()=>put('layouts',L),600);drawSalon()}
function lockGlyph(x,y){const f=v=>(+v).toFixed(3);return `<g pointer-events="none"><rect x="${f(x+.08)}" y="${f(y+.2)}" width=".3" height=".24" rx=".04" fill="#f59e0b"/><path d="M${f(x+.13)} ${f(y+.2)} v-.07 a.1 .1 0 0 1 .2 0 v.07" fill="none" stroke="#f59e0b" stroke-width=".05"/></g>`}

/* ---------- compartir 3D (link para el cliente) y recorrido en video ---------- */
const sceneToGlb=sc=>new Promise((ok,ko)=>{try{new THREE.GLTFExporter().parse(sc,ok,{binary:true})}catch(e){ko(e)}});
const shareBase=()=>location.origin+location.pathname.replace(/[^/]*$/,'');
async function share3D(btn,kind){const obj=kind==='lay'?S.lay:S.sal,label=btn.textContent;btn.disabled=true;btn.textContent='Subiendo…';
  try{await loadThree();const buf=await sceneToGlb(kind==='lay'?buildScene(obj):buildSalonScene(obj));
    if(!obj.shareKey)obj.shareKey=(uid()+uid()).replace(/[^a-z0-9]/g,'');
    const path=`share/${obj.shareKey}.glb`;
    const{error}=await sb.storage.from(BUCKET).upload(path,new Blob([buf],{type:'model/gltf-binary'}),{contentType:'model/gltf-binary',upsert:true,cacheControl:'60'});if(error)throw error;
    if(kind==='lay'){clearTimeout(laySaveT);await put('layouts',obj)}else{clearTimeout(S.salT);await put('salones',obj)}
    const b=brandOf(obj.brandId),mUrl=`${SB_URL}/storage/v1/object/public/${BUCKET}/${path}?v=${Date.now()}`;
    const link=shareBase()+'ver.html?'+new URLSearchParams({m:mUrl,t:obj.name||'Propuesta 3D',s:[obj.client,b.name].filter(Boolean).join(' · '),...(kind==='lay'?{ar:'fixed'}:{})}).toString();
    const bx=document.createElement('div');
    bx.innerHTML=`<p style="margin:0 0 10px">Link para el cliente: ve el ${kind==='lay'?'armado':'salón'} en 3D, lo gira con el dedo y, en celulares compatibles, lo ve en realidad aumentada${kind==='lay'?' a escala real':''}. No muestra precios.</p>
      <input readonly id="shl" style="font-size:13px"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" id="shc">Copiar link</button><a class="btn sm" id="sho" target="_blank" rel="noopener">Abrir</a><a class="btn sm" id="shw" target="_blank" rel="noopener">Mandar por WhatsApp</a></div>
      <p class="muted small" style="margin:10px 0 0">Si después cambiás el ${kind==='lay'?'armado':'salón'}, tocá "Compartir 3D" de nuevo: el link sigue siendo el mismo y se actualiza.</p>`;
    $('#shl',bx).value=link;$('#sho',bx).href=link;$('#shw',bx).href='https://wa.me/?text='+encodeURIComponent((obj.name||'Propuesta 3D')+': '+link);
    $('#shc',bx).onclick=async()=>{try{await navigator.clipboard.writeText(link);toast('Link copiado')}catch(e){$('#shl',bx).select();toast('Copialo con Ctrl+C')}};
    modal('Compartir en 3D',bx,{ok:'Listo',wide:false})}
  catch(e){toast('No se pudo compartir: '+(e.message||e))}finally{btn.disabled=false;btn.textContent=label}}

const lerp=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u),ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function tourPath(kind){
  if(kind==='lay'){const L=S.lay,W=num(L.w)||12,H=num(L.h)||6,D=num(L.dep)||6,tg=[0,H*.4,0],r=D/2+Math.max(4,W*.5),far=D/2+Math.max(W,H)*1.4;
    return k=>{if(k<.45){const u=ease(k/.45);return{p:lerp([0,1.7,far],[0,1.7,r],u),l:tg}}const u=ease((k-.45)/.55),a=u*Math.PI*.42;return{p:[r*Math.sin(a),1.7+(H*.85-1.7)*u,r*Math.cos(a)],l:tg}}}
  const Sa=S.sal,B=salBounds(Sa),z=Sa.zones[0]?zr(Sa.zones[0]):B,cx=(z.x0+z.x1)/2,cz=(z.y0+z.y1)/2,bx=(B.x0+B.x1)/2,bz=(B.y0+B.y1)/2,sz=Math.max(B.x1-B.x0,B.y1-B.y0,8);
  const P=[cx,1.7,cz+(z.y1-z.y0)*.2],fa=(Sa.places||[]).map(pl=>plFoot(pl)?.all).filter(Boolean);let y0=0;
  if(fa.length){const ax=fa.reduce((s,r)=>s+(r.x0+r.x1)/2,0)/fa.length,az=fa.reduce((s,r)=>s+(r.y0+r.y1)/2,0)/fa.length;y0=Math.atan2(ax-P[0],-(az-P[2]))}
  const look=y=>[P[0]+Math.sin(y+y0)*8,1.5,P[2]-Math.cos(y+y0)*8],over=[bx+sz*.15,sz*.55,bz+sz*.75];
  return k=>{if(k<.6){const u=ease(k/.6),y=(-110+220*u)*Math.PI/180;return{p:lerp(P,[P[0]+Math.sin(y0)*(z.y1-z.y0)*.15,1.7,P[2]-Math.cos(y0)*(z.y1-z.y0)*.15],u),l:look(y)}}
    const u=ease((k-.6)/.4),end=look(110*Math.PI/180);return{p:lerp([P[0]+Math.sin(y0)*(z.y1-z.y0)*.15,1.7,P[2]-Math.cos(y0)*(z.y1-z.y0)*.15],over,u),l:lerp(end,[bx,0,bz],u)}}}
async function recordTour(btn,kind){const V=kind==='lay'?V3:V3S;if(!V||!V.sc)return toast('Abrí la vista 3D primero');
  const cv=V.r.domElement;if(!window.MediaRecorder||!cv.captureStream)return toast('Este navegador no puede grabar video. Probá con Chrome en la compu.');
  const type=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)return toast('Este navegador no puede grabar video.');
  const r=V.r,cam=V.cam,ctl=V.ctl,pr=r.getPixelRatio(),pos=cam.position.clone(),tg=ctl.target.clone(),path=tourPath(kind),DUR=kind==='lay'?12000:16000;let cancel=false;
  const cover=document.createElement('div');cover.className='ov';cover.innerHTML='<div class="dlg" style="max-width:340px;padding:22px;text-align:center;gap:10px"><b>Grabando el recorrido…</b><span class="muted small" id="rect">0 s</span><button class="btn sm" id="recx">Cancelar</button></div>';document.body.appendChild(cover);$('#recx',cover).onclick=()=>{cancel=true};
  ctl.enabled=false;r.setPixelRatio(1);r.setSize(1280,720,false);cam.aspect=1280/720;cam.updateProjectionMatrix();
  const rec=new MediaRecorder(cv.captureStream(30),{mimeType:type,videoBitsPerSecond:8e6}),chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  try{rec.start(250);const t0=performance.now();
    await new Promise(res=>{const step=now=>{const k=Math.min(1,(now-t0)/DUR),{p,l}=path(k);cam.position.set(...p);cam.lookAt(...l);r.render(V.sc,cam);const el=$('#rect',cover);if(el)el.textContent=Math.round((now-t0)/1000)+' de '+DUR/1000+' s';if(k<1&&!cancel)requestAnimationFrame(step);else res()};requestAnimationFrame(step)});
    await new Promise(res=>{rec.onstop=res;rec.stop()});
    if(!cancel){const obj=kind==='lay'?S.lay:S.sal,ext=type.includes('mp4')?'mp4':'webm';saveFile(new Blob(chunks,{type:type.split(';')[0]}),(cleanName('Recorrido '+(obj.name||''))||'Recorrido')+'.'+ext);toast(ext==='webm'?'Video listo (WebM: se ve en WhatsApp web y en la mayoría de los celulares)':'Video listo')}}
  catch(e){toast('No se pudo grabar: '+(e.message||e))}
  finally{cover.remove();cam.position.copy(pos);ctl.target.copy(tg);ctl.enabled=true;r.setPixelRatio(pr);ctl.update();kind==='lay'?draw3D():drawSalon3D()}}
let sdrag=null;
app.addEventListener('pointerdown',e=>{const svg=$('#svs');if(!svg||!S.sal)return;const g=e.target.closest('#svs [data-sid]');
  const sid0=g?.dataset.sid,k0=sid0?.split(':')[0],add=addKey(e)||S.salMulti;
  if(!g){if(e.target.closest('#svs')){e.preventDefault();bandStart(e,svg,'sal')}return}
  if((k0==='zone'||k0==='fixed')&&!S.salWalls&&!add&&!salIds().includes(sid0)&&e.pointerType==='mouse'){/* zona/fijo sin editar paredes: con el mouse, arrastrar encierra varios */e.preventDefault();bandStart(e,svg,'sal');band.pick=sid0;return}
  const o=salObj(sid0);if(!o)return;const ids=salIds(),inSel=ids.includes(sid0);let toggleOff=false,solo=false;
  if(add){if(inSel)toggleOff=true;else{setMulti('salSel','salMore',[...ids,sid0]);renderSalon()}}
  else if(inSel&&ids.length>1)solo=true;
  else if(S.salSel!==sid0){S.salSel=sid0;renderSalon()}
  const mv=(salIds().length?salIds():[sid0]).filter(salMovable);
  if(!mv.includes(sid0)&&!toggleOff&&!solo)return;e.preventDefault();const s2=$('#svs'),pt=svgPt(s2,e);
  sdrag={sid:sid0,items:mv.map(sid=>{const x=salObj(sid);return{o:x,ox:num(x.x),oy:num(x.y)}}),sx:pt.x,sy:pt.y,svg:s2,moved:false,toggleOff,solo};try{s2.setPointerCapture?.(e.pointerId)}catch(_){}});
app.addEventListener('pointermove',e=>{if(band&&band.kind==='sal'){bandMove(e);return}if(!sdrag||!sdrag.items.length)return;const pt=svgPt(sdrag.svg,e),dx=snap(pt.x-sdrag.sx,.25),dy=snap(pt.y-sdrag.sy,.25),f=sdrag.items[0];
  if(+(f.ox+dx).toFixed(2)!==num(f.o.x)||+(f.oy+dy).toFixed(2)!==num(f.o.y)){sdrag.items.forEach(it=>{it.o.x=+(it.ox+dx).toFixed(2);it.o.y=+(it.oy+dy).toFixed(2)});sdrag.moved=true;drawSalon();sdrag.svg=$('#svs')}});
addEventListener('keydown',e=>{if(!S.sal||S.salView==='3d'||view()!=='salones'||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
  if((e.ctrlKey||e.metaKey)&&(e.key==='a'||e.key==='A')){e.preventDefault();setMulti('salSel','salMore',[...S.sal.furn.map(x=>'furn:'+x.id),...S.sal.places.map(x=>'pl:'+x.id)]);renderSalon();return}
  if(e.key==='Escape'&&S.big&&!S.salSel){S.big=false;renderSalon();return}
  if(!S.salSel)return;if(e.key==='Escape'){S.salSel=null;renderSalon();return}
  const ids=salIds(),d={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]}[e.key];
  if(d){const mv=ids.filter(salMovable);if(!mv.length)return;e.preventDefault();mv.forEach(sid=>{const o=salObj(sid);o.x=+(num(o.x)+d[0]).toFixed(2);o.y=+(num(o.y)+d[1]).toFixed(2)});salTouch(false)}
  else if(e.key==='Delete'||e.key==='Backspace'){if(ids.length>1){e.preventDefault();salMultiOp('del');return}const[k]=ids[0].split(':'),o=salObj(ids[0]);if(!o||o.locked||(k!=='furn'&&k!=='pl'))return;e.preventDefault();salRemove(ids[0]);S.salSel=null;salTouch(true)}});
addEventListener('pointerup',()=>{if(band&&band.kind==='sal'){const B=band;band=null;
    if(B.moved){const hit=bandHits(B,'data-sid',g=>{const k=g.getAttribute('data-sid').split(':')[0];return k==='furn'||k==='pl'||S.salWalls});B.svg.querySelector('#band')?.remove();setMulti('salSel','salMore',B.add?[...salIds(),...hit]:hit);renderSalon()}
    else if(B.pick){S.salSel=B.pick;renderSalon()}else if(!B.add&&S.salSel){S.salSel=null;renderSalon()}return}
  if(sdrag){const D=sdrag;sdrag=null;if(D.moved)return salTouch(true);
    if(D.toggleOff){setMulti('salSel','salMore',salIds().filter(i=>i!==D.sid));renderSalon()}else if(D.solo){S.salSel=D.sid;renderSalon()}}});


/* ================= STOCK (cantidades por dueño, disponibilidad por fecha, subalquileres) ================= */
const OWN_DEF=[{id:'lucas',name:'Lucas Di Pardo'},{id:'bb',name:'Barisone Barbalace'}];
const owners=()=>Array.isArray(S.settings.owners)&&S.settings.owners.length?S.settings.owners:OWN_DEF;
const stockOf=it=>Object.values(it?.stock||{}).reduce((a,v)=>a+num(v),0);
const todayStr=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const isDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
const addDays=(d,n)=>{const[y,m,dd]=d.split('-').map(Number);return new Date(Date.UTC(y,m-1,dd+n)).toISOString().slice(0,10)};
function daysBetween(a,b,max=93){const o=[];let d=a;while(d<=b&&o.length<max){o.push(d);d=addDays(d,1)}return o}
const unitLbl=u=>u==='unidad'?'u.':u==='metro'?'m':u||'';
function quoteSpan(q){if(!isDay(q.date))return null;return[addDays(q.date,-Math.max(0,Math.round(num(q.daysBefore??1)))),addDays(q.date,Math.max(0,Math.round(num(q.daysAfter??1))))]}
function countedPack(q){const ps=q.packs||[];if(!ps.length)return null;const ch=ps.find(p=>p.id===q.chosenPack);if(ch)return ch;
  return ps.reduce((a,p)=>packTot(p,'USD')>packTot(a,'USD')?p:a,ps[0])}
function demandOf(q){const m={},p=countedPack(q);if(!p)return m;for(const l of p.lines||[])if(l.itemId)m[l.itemId]=(m[l.itemId]||0)+lineQty(l);return m}
const subsOn=(itemId,day)=>S.subs.filter(s=>s.itemId===itemId&&s.from<=day&&day<=s.to).reduce((a,s)=>a+num(s.qty),0);
/* uso de un ítem un día: reservas firmes (aceptados) y tentativas (enviados) */
function useOn(itemId,day,exclId){const firm=[],tent=[];
  for(const q of S.quotes){if(q.id===exclId||(q.status!=='aceptado'&&q.status!=='enviado'))continue;const sp=quoteSpan(q);if(!sp||day<sp[0]||day>sp[1])continue;
    const n=demandOf(q)[itemId];if(!n)continue;(q.status==='aceptado'?firm:tent).push({q,n})}
  return{firm,tent,f:firm.reduce((a,x)=>a+x.n,0),t:tent.reduce((a,x)=>a+x.n,0)}}
/* peor día de un rango para un ítem */
function availRange(it,days,exclId){let w=null;for(const d of days){const u=useOn(it.id,d,exclId),tot=stockOf(it)+subsOn(it.id,d),free=tot-u.f;
  if(!w||free<w.free||(free===w.free&&free-u.t<w.free-w.t))w={day:d,tot,sub:subsOn(it.id,d),free,t:u.t,firm:u.firm,tent:u.tent}}return w}

/* recuadro del presupuesto */
function availHTML(q){const sp=quoteSpan(q),p=countedPack(q);
  const packSel=(q.packs||[]).length>1?`<label class="f">Pack que cuenta para el stock<select data-p="chosenPack"><option value="">Automático (el más grande)</option>${q.packs.map(pk=>`<option value="${esc(pk.id)}" ${q.chosenPack===pk.id?'selected':''}>${esc(pk.name||'Pack')}</option>`).join('')}</select></label>`:'';
  const head=`<div class="grid">${packSel}<label class="f">Días de armado antes<input type="number" min="0" step="1" data-p="daysBefore" value="${esc(q.daysBefore??1)}"></label><label class="f">Días de desarme después<input type="number" min="0" step="1" data-p="daysAfter" value="${esc(q.daysAfter??1)}"></label></div>`;
  if(!sp)return head+'<p class="muted small" style="margin:10px 0 0">Poné la fecha del evento para ver si te da el equipo.</p>';
  const dem=demandOf(q),ids=Object.keys(dem);const days=daysBetween(sp[0],sp[1]);
  const st={aceptado:'Reserva el equipo',enviado:'Tentativo: todavía no reserva',borrador:'Borrador: no reserva',perdido:'Perdido: no reserva'}[q.status||'borrador'];
  if(!ids.length)return head+`<p class="muted small" style="margin:10px 0 0">El pack no tiene ítems del catálogo para controlar.</p>`;
  const rows=ids.map(id=>{const it=S.items.find(i=>i.id===id);if(!it)return '';const need=dem[id],w=availRange(it,days,q.id),falt=Math.max(0,need-w.free),risk=falt?0:Math.max(0,need-(w.free-w.t));
    const who=[...w.firm.map(x=>x.q.title||'Sin título'),...w.tent.map(x=>(x.q.title||'Sin título')+' (tentativo)')];
    return `<tr><td><b>${esc(it.name)}</b>${who.length?`<div class="muted small">También: ${esc([...new Set(who)].join(', '))}</div>`:''}</td><td class="num">${fmtN(need)} ${esc(unitLbl(it.unit))}</td><td class="num">${fmtN(w.free)}${w.sub?`<div class="muted small">incl. ${fmtN(w.sub)} subalq.</div>`:''}</td>
      <td>${falt?`<span class="stk bad">Faltan ${fmtN(falt)}</span> <button class="btn sm" data-subadd="${esc(id)}:${falt}">Anotar subalquiler</button>`:risk?`<span class="stk warn">Justo: depende de un tentativo</span>`:`<span class="stk ok">Alcanza</span>`}</td></tr>`}).join('');
  return head+`<p class="small" style="margin:10px 0 6px"><b>${dmy(sp[0])} al ${dmy(sp[1])}</b> · ${esc(p?.name||'')} · <span class="muted">${st}</span></p><div class="scroll"><table class="tbl"><thead><tr><th>Equipo</th><th class="num">Pide</th><th class="num">Libre</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted small" style="margin:6px 0 0">Solo avisa: no bloquea nada. "Libre" es el peor día del período, sin contar este presupuesto.</p>`}
function updAvail(force){const el=$('#avail');if(el&&S.cur&&(force||!(document.activeElement&&el.contains(document.activeElement))))el.innerHTML=availHTML(S.cur)}

async function subModal(pre={}){const bx=document.createElement('div');const sp=pre.span||[todayStr(),todayStr()];
  bx.innerHTML=`<div class="grid"><label class="f" style="grid-column:1/-1">Equipo<select name="item">${S.items.map(i=>`<option value="${esc(i.id)}" ${i.id===pre.itemId?'selected':''}>${esc(i.name)} (${esc(i.unit)})</option>`).join('')}</select></label>
    <label class="f">Cantidad<input name="qty" type="number" step="any" min="0" value="${esc(pre.qty||1)}"></label><label class="f">A quién se lo pedimos<input name="from" value="${esc(pre.prov||'')}" placeholder="Proveedor"></label>
    <label class="f">Desde<input name="d0" type="date" value="${esc(sp[0])}"></label><label class="f">Hasta<input name="d1" type="date" value="${esc(sp[1])}"></label>
    <label class="f" style="grid-column:1/-1">Nota<input name="note" value="${esc(pre.note||'')}" placeholder="Precio, quién lo busca, etc."></label></div>`;
  const r=await modal('Anotar subalquiler o compra',bx,{ok:'Guardar',cancel:'Cancelar'});if(!r)return;
  const g=n=>$(`[name=${n}]`,r).value;if(!isDay(g('d0'))||!isDay(g('d1'))||g('d1')<g('d0'))return toast('Revisá las fechas');
  await put('subs',{id:uid(),itemId:g('item'),qty:num(g('qty')),prov:g('from'),from:g('d0'),to:g('d1'),note:g('note'),quoteId:pre.quoteId||'',createdAt:Date.now()});toast('Anotado')}

/* sección Stock */
function renderStock(){const tab=S.stab||'disp';
  const tabs=`<div class="vtabs">${[['disp','Disponibilidad'],['cant','Cantidades'],['subs','Subalquileres']].map(([k,l])=>`<button class="${tab===k?'on':''}" data-stab="${k}">${l}</button>`).join('')}</div>`;
  let body='';
  if(tab==='cant'){const os=owners();
    const rows=CATS.map(c=>{const g=S.items.filter(i=>(i.cat||'Otros')===c);return g.length?`<tr class="catrow"><td colspan="${os.length+3}">${esc(c)}</td></tr>`+g.map(it=>`<tr><td>${esc(it.name)}</td><td class="muted">${esc(it.unit)}</td>${os.map(o=>`<td><input type="number" min="0" step="any" data-stk="${esc(it.id)}:${esc(o.id)}" value="${esc(num(it.stock?.[o.id])||'')}" placeholder="0" style="text-align:right;max-width:110px" aria-label="${esc(o.name)}"></td>`).join('')}<td class="num"><b data-stot="${esc(it.id)}">${fmtN(stockOf(it))}</b></td></tr>`).join(''):''}).join('');
    body=`<p class="muted" style="margin:0 0 10px">Cuánto equipo propio tiene cada uno. Las pantallas van en m², el truss en metros, el resto en unidades (como en Precios).</p>
    <div class="card sec" style="margin-bottom:12px"><h3>Dueños</h3><div class="chips">${os.map(o=>`<span class="chipx"><input data-own="${esc(o.id)}" value="${esc(o.name)}" style="border:0;background:none;padding:2px;width:${Math.max(8,o.name.length+1)}ch;font-weight:600;color:inherit" aria-label="Nombre del dueño">${os.length>1?`<button data-owndel="${esc(o.id)}" aria-label="Quitar dueño">✕</button>`:''}</span>`).join('')}<button class="btn sm" id="ownadd">+ Dueño</button></div></div>
    <div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th style="min-width:200px">Equipo</th><th>Unidad</th>${os.map(o=>`<th>${esc(o.name)}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>${rows}</tbody></table></div>`}
  else if(tab==='subs'){const ss=[...S.subs].sort((a,b)=>(b.from||'').localeCompare(a.from||''));
    body=`<div style="margin-bottom:10px"><button class="btn pri" id="subnew">+ Anotar subalquiler o compra</button></div>${ss.length?`<div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Equipo</th><th class="num">Cantidad</th><th>A quién</th><th>Fechas</th><th>Nota</th><th></th></tr></thead><tbody>${ss.map(s=>{const it=S.items.find(i=>i.id===s.itemId);return `<tr><td>${esc(it?.name||'Ítem borrado')}</td><td class="num">${fmtN(num(s.qty))} ${esc(unitLbl(it?.unit))}</td><td>${esc(s.prov||'—')}</td><td style="white-space:nowrap">${dmy(s.from)} – ${dmy(s.to)}</td><td class="muted">${esc(s.note||'')}</td><td><button class="btn ghost sm x" data-subdel="${esc(s.id)}" aria-label="Borrar">✕</button></td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">No hay subalquileres anotados. Suman al stock en las fechas que indiques.</div>'}`}
  else{const d0=isDay(S.sd0)?S.sd0:todayStr(),d1=isDay(S.sd1)&&S.sd1>=d0?S.sd1:d0,days=daysBetween(d0,d1);
    const evs=S.quotes.filter(q=>(q.status==='aceptado'||q.status==='enviado')&&quoteSpan(q)).filter(q=>{const sp=quoteSpan(q);return sp[1]>=d0&&sp[0]<=d1}).sort((a,b)=>a.date.localeCompare(b.date));
    const up=S.quotes.filter(q=>(q.status==='aceptado'||q.status==='enviado')&&isDay(q.date)&&q.date>=todayStr()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,12);
    const its=S.items.filter(it=>stockOf(it)>0||days.some(d=>useOn(it.id,d).f+useOn(it.id,d).t>0||subsOn(it.id,d)>0));
    const rows=its.map(it=>{const w=availRange(it,days);const own=owners().filter(o=>num(it.stock?.[o.id])).map(o=>`${o.name.split(' ')[0]} ${fmtN(num(it.stock[o.id]))}`).join(' · ');
      const who=[...new Set([...w.firm.map(x=>x.q.title||'Sin título'),...w.tent.map(x=>(x.q.title||'Sin título')+' (tent.)')])];
      const cls=w.free<0?'bad':w.free-w.t<0?'warn':'ok';
      return `<tr><td><b>${esc(it.name)}</b>${who.length?`<div class="muted small">${esc(who.join(', '))}</div>`:''}</td><td class="num">${fmtN(stockOf(it))} ${esc(unitLbl(it.unit))}${own?`<div class="muted small">${esc(own)}</div>`:''}</td><td class="num">${w.sub?'+'+fmtN(w.sub):'—'}</td><td class="num">${(()=>{const n=w.firm.reduce((a,x)=>a+x.n,0);return n?fmtN(n):'—'})()}</td><td class="num">${w.t?fmtN(w.t):'—'}</td><td class="num"><span class="stk ${cls}">${fmtN(w.free)}</span>${days.length>1&&cls!=='ok'?`<div class="muted small">el ${dmy(w.day)}</div>`:''}</td></tr>`}).join('');
    body=`<div class="card sec" style="margin-bottom:12px"><div class="grid" style="max-width:520px"><label class="f">Desde<input type="date" id="sd0" value="${esc(d0)}"></label><label class="f">Hasta<input type="date" id="sd1" value="${esc(d1)}"></label></div>
      ${up.length?`<p class="small muted" style="margin:10px 0 4px">Próximos eventos (tocá uno para ver ese día):</p><div class="chips">${up.map(q=>`<button class="chipx" style="padding:4px 12px;border:0;cursor:pointer;${q.status==='enviado'?'opacity:.7':''}" data-sday="${esc(q.date)}">${dmy(q.date)} · ${esc(q.title||'Sin título')}${q.status==='enviado'?' (tent.)':''}</button>`).join('')}</div>`:''}</div>
      ${evs.length?`<p class="small" style="margin:0 0 8px">En este período: ${evs.map(q=>`<a href="#presupuestos" data-open="${esc(q.id)}" style="color:var(--acc)">${esc(q.title||'Sin título')}</a> (${q.status==='aceptado'?'reservado':'tentativo'}, ${dmy(quoteSpan(q)[0])}–${dmy(quoteSpan(q)[1])})`).join(' · ')}</p>`:'<p class="small muted" style="margin:0 0 8px">No hay eventos aceptados ni enviados en este período.</p>'}
      ${its.length?`<div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th style="min-width:200px">Equipo</th><th class="num">Tenemos</th><th class="num">Subalq.</th><th class="num">Reservado</th><th class="num">Tentativo</th><th class="num">Libre</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty">Cargá las cantidades en la pestaña "Cantidades" para ver la disponibilidad.</div>'}
      <p class="muted small" style="margin:8px 0 0">Reservado = presupuestos aceptados · Tentativo = enviados · Libre = tenemos + subalquilado − reservado (peor día del período). Rojo: falta equipo. Amarillo: alcanza solo si no se cierra un tentativo.</p>`}
  app.innerHTML=`<div class="hrow"><div><h2>Stock</h2><p>Qué equipo hay, quién lo tiene y qué queda libre en cada fecha. Solo informa: nunca bloquea presupuestos ni armados.</p></div></div>${tabs}${body}`}

/* armado contra el stock total (sin fecha) */
function stockCheckHTML(L){const r=layoutSum(L),rows=[];const add=(it,need,label)=>{if(!need)return;const have=it?stockOf(it):0;rows.push(`<div class="sumrow"><span>${esc(label)}${it?'':' <span class="muted">(sin ítem en Precios)</span>'}</span><b class="${it&&have>=need?'':'stk-t'}">${fmtN(need)} / ${fmtN(have)}</b></div>`)};
  add(findItem(/pantalla/i),r.m2,'Pantalla (m²)');add(findItem(/escenario|tarima/i),r.stageM2,'Escenario (m²)');
  Object.entries(r.lights).forEach(([k,c])=>add(findItem(KINDS[k][2]),c,KINDS[k][0]));Object.entries(r.spk).forEach(([k,c])=>add(findItem(SPK[k][2]),c,SPK[k][0]+(k==='v10'?' (módulos)':'')));add(findItem(/truss/i),r.trussM,'Truss (m)');add(findItem(/layher|torre/i),r.towers,'Torres Layher');
  return rows.length?`<h3 style="margin-top:14px">Contra el stock total</h3><p class="muted small" style="margin:0 0 4px">Usa / tenemos (sin mirar fechas).</p>${rows.join('')}`:''}

/* pasar al presupuesto */
const findItem=re=>S.items.find(i=>re.test(i.name||''));
async function toQuote(){const L=S.lay,r=layoutSum(L);
  const rows=[];if(r.screens.length)rows.push(['screen','Pantallas LED',findItem(/pantalla/i)]);if(r.stages.length)rows.push(['stage','Escenarios',findItem(/escenario|tarima/i)]);
  Object.keys(r.lights).forEach(k=>rows.push(['light:'+k,KINDS[k][0],findItem(KINDS[k][2])]));Object.keys(r.spk).forEach(k=>rows.push(['spk:'+k,SPK[k][0],findItem(SPK[k][2])]));if(r.trussM)rows.push(['truss','Truss',findItem(/truss/i)]);if(r.towers)rows.push(['tower','Torres Layher',findItem(/layher|torre/i)]);if(r.booths)rows.push(['booth','Cabina DJ',findItem(/cabina/i)]);
  if(!rows.length)return toast('El armado está vacío');
  const qs=[...S.quotes].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const box_=document.createElement('div');
  const itemSel=(k,it)=>`<select data-map="${k}"><option value="">Línea libre (sin precio)</option>${S.items.map(i=>`<option value="${esc(i.id)}" ${it&&it.id===i.id?'selected':''}>${esc(i.name)}</option>`).join('')}</select>`;
  const packOpts=qid=>{const q=S.quotes.find(x=>x.id===qid);return (q?q.packs:[{name:'Pack'}]).map((p,i)=>`<option value="${i}">${esc(p.name||'Pack '+(i+1))}</option>`).join('')+(q?'<option value="new">+ Pack nuevo</option>':'')};
  box_.innerHTML=`<div class="grid"><label class="f">Presupuesto<select id="tq"><option value="new">+ Presupuesto nuevo</option>${qs.map(q=>`<option value="${esc(q.id)}" ${S.backTo===q.id?'selected':''}>${esc(q.title||'Sin título')}${q.client?' · '+esc(q.client):''}</option>`).join('')}</select></label>
    <label class="f">Pack<select id="tp"></select></label></div>
    <p class="small muted" style="margin:14px 0 6px">Cada cosa del dibujo se cotiza con este ítem del catálogo:</p>
    ${rows.map(([k,l,it])=>`<div class="sumrow" style="align-items:center"><span>${esc(l)}</span><span style="width:60%">${itemSel(k,it)}</span></div>`).join('')}
    <label class="ck" style="margin-top:12px"><input type="checkbox" id="tl" checked> Sumar el dibujo como hoja del PDF</label>`;
  const tq=$('#tq',box_),tp=$('#tp',box_);tp.innerHTML=packOpts(tq.value);tq.onchange=()=>tp.innerHTML=packOpts(tq.value);
  const res=await modal('Pasar al presupuesto',box_,{ok:'Pasar',cancel:'Cancelar'});if(!res)return;
  const map={};$$('[data-map]',res).forEach(s=>map[s.dataset.map]=S.items.find(i=>i.id===s.value)||null);
  const mk=(k,name,unit)=>{const it=map[k];const l=it?itemToLine(it):{id:uid(),itemId:null,name,unit,qty:1,w:'',h:'',price:'',cur:'USD',cost:0,note:''};return l};
  const lines=[];
  r.screens.forEach(s=>{const l=mk('screen','Pantalla LED','m²');if(l.unit==='m²'){l.w=s.w;l.h=s.h}else l.qty=1;l.note=s.label||'';lines.push(l)});
  r.stages.forEach(s=>{const l=mk('stage','Escenario','m²');if(l.unit==='m²'){l.qty=+s.m2.toFixed(2)}l.note=`${fmtN(s.w)} × ${fmtN(s.d)} m · altura ${fmtN(s.h)} m`;lines.push(l)});
  Object.entries(r.lights).forEach(([k,c])=>{const l=mk('light:'+k,KINDS[k][0],'unidad');l.qty=c;lines.push(l)});
  Object.entries(r.spk).forEach(([k,c])=>{const l=mk('spk:'+k,SPK[k][0],'unidad');l.qty=c;if(k==='v10')l.note='módulos';lines.push(l)});
  if(r.trussM){const l=mk('truss','Truss','metro');l.qty=l.unit==='metro'?r.trussM:1;lines.push(l)}
  if(r.towers){const l=mk('tower','Torre Layher','unidad');l.qty=r.towers;lines.push(l)}
  if(r.booths){const l=mk('booth','Cabina DJ','unidad');l.qty=r.booths;lines.push(l)}
  clearTimeout(laySaveT);await put('layouts',S.lay);
  let q=tq.value==='new'?newQuote():clone(S.quotes.find(x=>x.id===tq.value));q.packs??=[];q.layoutIds??=[];q.extras??=[];q.photoIds??=[];
  let pi=tp.value;if(pi==='new'||!q.packs.length){q.packs.push({id:uid(),name:L.name||'Pack',desc:'',rec:false,lines:[],adj:'none',adjVal:''});pi=q.packs.length-1}
  q.packs[+pi].lines.push(...lines);if($('#tl',res).checked&&!q.layoutIds.includes(L.id))q.layoutIds.push(L.id);q.updatedAt=Date.now();
  await put('quotes',q);S.quotes=[...S.quotes.filter(x=>x.id!==q.id),q];S.lay=null;S.backTo=null;S.editing=q.id;S.cur=clone(q);location.hash='#presupuestos';render();toast('Pasado al presupuesto: revisá los precios');scrollTo(0,0)}


/* alta de ítem en un cartel aparte */
async function newItemModal(){let photoId='';const bx=document.createElement('div');const os=owners();
  const opt=(arr,v)=>arr.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('');
  bx.innerHTML=`<div class="grid"><label class="f" style="grid-column:1/-1">Nombre<input name="name" placeholder="ej: Cabezal Wash 19x15" required></label>
   <label class="f">Categoría<select name="cat">${opt(CATS,'Iluminación')}</select></label><label class="f">Se cobra por<select name="unit">${opt(UNITS,'unidad')}</select></label>
   <label class="f">Moneda<select name="cur">${opt(['USD','ARS'],'USD')}</select></label><label class="f">Precio de venta<input name="price" type="number" min="0" step="any" placeholder="0"></label>
   <label class="f">Costo (opcional, solo interno)<input name="cost" type="number" min="0" step="any" placeholder="—"></label></div>
   <p class="small muted" style="margin:14px 0 6px">Stock propio (opcional)</p><div class="grid">${os.map(o=>`<label class="f">${esc(o.name)}<input type="number" min="0" step="any" data-nst="${esc(o.id)}" placeholder="0"></label>`).join('')}</div>
   <div style="display:flex;align-items:center;gap:10px;margin-top:14px"><span class="pt" id="niph" style="width:64px;height:48px;border-radius:6px;background:var(--bg) center/cover;border:1px dashed var(--line);display:block"></span><button type="button" class="btn sm" id="nipick">Elegir foto</button></div>
   <p class="small" id="nierr" style="color:var(--bad);margin:8px 0 0"></p>`;
  bx.addEventListener('click',async e=>{if(e.target.id!=='nipick')return;const r=await pickPhotos(photoId?[photoId]:[],{single:true});if(r){photoId=r[0]||'';const ph=S.photos.find(p=>p.id===photoId),el=$('#niph',bx);el.style.cssText+=';'+(ph?bgi(ph.assetId)+';border-style:solid':'background-image:none')}});
  setTimeout(()=>$('[name=name]',bx)?.focus(),50);
  while(true){const r=await modal('Nuevo ítem',bx,{ok:'Agregar al catálogo',cancel:'Cancelar'});if(!r)return;
    const g=n=>$(`[name=${n}]`,bx).value,name=g('name').trim();
    if(!name){$('#nierr',bx).textContent='Ponele un nombre.';continue}
    if(S.items.some(i=>(i.name||'').trim().toLowerCase()===name.toLowerCase())&&!bx.dataset.dupOk){$('#nierr',bx).textContent=`Ya hay un ítem que se llama “${name}”. Tocá "Agregar" de nuevo si igual querés otro.`;bx.dataset.dupOk='1';continue}
    const stock={};$$('[data-nst]',bx).forEach(i=>{if(num(i.value))stock[i.dataset.nst]=num(i.value)});
    const it={id:uid(),name,cat:g('cat'),unit:g('unit'),cur:g('cur'),price:num(g('price')),cost:num(g('cost')),photoId,stock,order:Date.now()};
    S.iq='';if(await put('items',it)){S.items=[...S.items,it];S.flashItem=it.id;renderCatalog();toast(`Agregado: ${name}`)}return}}
/* ---------- catálogo ---------- */
function renderCatalog(){const f=S.iq.toLowerCase();const its=S.items.filter(i=>!f||((i.name||'')+' '+(i.cat||'')).toLowerCase().includes(f));
  const sel=(id,k,opts,v)=>`<select data-it="${esc(id)}" data-k="${k}">${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  const rows=CATS.map(c=>{const g=its.filter(i=>(i.cat||'Otros')===c);return g.length?`<tr class="catrow"><td colspan="8">${esc(c)}</td></tr>`+g.map(i=>{const ph=S.photos.find(p=>p.id===i.photoId);return `<tr ${S.flashItem===i.id?'class="flash" id="flashrow"':''}>
    <td><span class="pt" data-itph="${esc(i.id)}" style="${ph?bgi(ph.assetId)+';border-style:solid':''}" title="Elegir foto del equipo"></span></td>
    <td><input data-it="${esc(i.id)}" data-k="name" value="${esc(i.name)}" aria-label="Nombre">${num(i.price)?'':'<span class="np">Falta el precio</span>'}</td>
    <td>${sel(i.id,'cat',CATS,i.cat||'Otros')}</td><td>${sel(i.id,'unit',UNITS,i.unit||'unidad')}</td><td>${sel(i.id,'cur',['USD','ARS'],i.cur||'USD')}</td>
    <td><input data-it="${esc(i.id)}" data-k="price" data-n value="${esc(i.price??'')}" aria-label="Precio" style="text-align:right"></td>
    <td><input data-it="${esc(i.id)}" data-k="cost" data-n value="${esc(i.cost||'')}" placeholder="—" aria-label="Costo" style="text-align:right"></td>
    <td><button class="btn ghost sm x" data-delit="${esc(i.id)}" aria-label="Eliminar">✕</button></td></tr>`}).join(''):''}).join('');
  app.innerHTML=`<div class="hrow"><div><h2>Precios</h2><p>Precio de venta por unidad de cada equipo o servicio. El costo es opcional y solo lo ven ustedes (para calcular la ganancia).</p></div>
   <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label class="rate">Dólar: $<input data-rate data-n value="${esc(S.settings.rate)}" aria-label="Cotización del dólar en pesos"></label><input class="search" id="iq" placeholder="Buscar" value="${esc(S.iq)}"><button class="btn pri" id="additem">+ Ítem</button></div></div>
   <div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Foto</th><th style="min-width:200px">Ítem</th><th>Categoría</th><th>Se cobra por</th><th>Moneda</th><th style="min-width:100px">Precio</th><th style="min-width:90px">Costo</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="muted" style="padding:20px">No hay ítems todavía.</td></tr>'}</tbody></table></div>`
  const fr=$('#flashrow');if(fr){fr.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>{S.flashItem=null;fr.classList.remove('flash')},2500)}}

/* ---------- fotos ---------- */
function renderPhotos(){const ks=['Todas','Armados','Equipos'];const ph=S.photos.filter(p=>S.pf==='Todas'||p.kind===S.pf).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  app.innerHTML=`<div class="hrow"><div><h2>Fotos</h2><p>Banco de fotos de montajes y equipos para sumar a los presupuestos.</p></div><div class="filters">${ks.map(k=>`<button data-pf="${k}" class="${S.pf===k?'on':''}">${k}</button>`).join('')}</div></div>
  <label class="drop" id="drop"><input type="file" id="phin" accept="image/jpeg,image/png,image/webp" multiple hidden>Arrastrá fotos acá o <b style="color:var(--acc);cursor:pointer">elegí archivos</b> · se guardan como <select id="phkind" style="width:auto;display:inline-block;padding:3px 6px"><option>Armados</option><option>Equipos</option></select></label>
  ${ph.length?`<div class="gal">${ph.map(p=>`<div class="card ph"><div class="im" style="${bgi(p.assetId)}"></div><div class="ff"><input data-ph="${esc(p.id)}" data-k="title" value="${esc(p.title||'')}" placeholder="Título" aria-label="Título">
    <div class="row"><select data-ph="${esc(p.id)}" data-k="kind">${['Armados','Equipos'].map(k=>`<option ${p.kind===k?'selected':''}>${k}</option>`).join('')}</select><button class="btn sm x" data-delph="${esc(p.id)}" aria-label="Eliminar foto">✕</button></div></div></div>`).join('')}</div>`:'<div class="empty">No hay fotos en esta categoría.</div>'}`}
async function shrink(f){try{const bm=await createImageBitmap(f);const m=2000,s=Math.min(1,m/Math.max(bm.width,bm.height));if(s===1&&f.size<1.5e6)return f;
  const cv=document.createElement('canvas');cv.width=Math.round(bm.width*s);cv.height=Math.round(bm.height*s);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);
  return await new Promise(r=>cv.toBlob(b=>r(b||f),'image/jpeg',.86))}catch(e){return f}}
async function upload(files,kind){files=[...files].filter(f=>/^image\//.test(f.type));if(!files.length)return;let ok=0;
  for(const f of files){toast(`Subiendo ${ok+1} de ${files.length}…`);try{const r=await assets.upload(await shrink(f));const id=uid();
    await put('photos',{id,assetId:r.id,title:f.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' '),kind,createdAt:Date.now()});ok++}catch(e){toast('No se pudo subir '+f.name+': '+(e.message||e))}}
  toast(`${ok} foto${ok!==1?'s':''} subida${ok!==1?'s':''}`)}
async function pickPhotos(selected,{single=false}={}){let sel=new Set(selected),flt='Todas';const bx=document.createElement('div');
  const draw=()=>{bx.innerHTML=`<div class="filters">${['Todas','Armados','Equipos'].map(k=>`<button data-f="${k}" class="${flt===k?'on':''}">${k}</button>`).join('')}${single?'<button data-none>Sin foto</button>':''}</div>
   <div class="pick">${S.photos.filter(p=>flt==='Todas'||p.kind===flt).map(p=>`<label class="${sel.has(p.id)?'on':''}" data-id="${esc(p.id)}"><div class="im" style="${bgi(p.assetId)}"></div><span>${esc(p.title||'')}</span></label>`).join('')||'<p class="muted">No hay fotos. Subilas en la sección Fotos.</p>'}</div>`};
  bx.addEventListener('click',e=>{const f=e.target.closest('[data-f]');if(f){flt=f.dataset.f;draw();return}if(e.target.closest('[data-none]')){sel=new Set();draw();return}
    const l=e.target.closest('label[data-id]');if(l){e.preventDefault();const id=l.dataset.id;if(single)sel=new Set(sel.has(id)?[]:[id]);else sel.has(id)?sel.delete(id):sel.add(id);draw()}});
  draw();const r=await modal(single?'Foto del equipo':'Elegí las fotos para este presupuesto',bx,{ok:'Listo',cancel:'Cancelar'});return r?[...sel]:null}
async function pickLayouts(selected){let sel=new Set(selected);const bx=document.createElement('div');
  const draw=()=>{bx.innerHTML=`<div class="lcards">${S.layouts.map(L=>`<label class="card lcard" data-id="${esc(L.id)}" style="${sel.has(L.id)?'border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)':''}"><div class="mini">${layoutSVG(L,{})}</div><span class="t">${esc(L.name||'')}</span></label>`).join('')||'<p class="muted">No hay armados. Creá uno en la sección Armados.</p>'}</div>`};
  bx.addEventListener('click',e=>{const l=e.target.closest('label[data-id]');if(l){e.preventDefault();const id=l.dataset.id;sel.has(id)?sel.delete(id):sel.add(id);draw()}});
  draw();const r=await modal('Elegí los armados para este presupuesto',bx,{ok:'Listo',cancel:'Cancelar'});return r?[...sel]:null}

/* ---------- marcas ---------- */
function renderBrands(){const fld=(id,k,l,v,ph='')=>`<label class="f">${l}<input data-br="${esc(id)}" data-k="${k}" value="${esc(v||'')}" placeholder="${esc(ph)}"></label>`;
  app.innerHTML=`<div class="hrow"><div><h2>Marcas</h2><p>Logo, colores y datos de contacto que aparecen en el presupuesto. Elegís la marca en cada presupuesto.</p></div><button class="btn pri" id="addbrand">+ Marca</button></div>
  <div class="brands">${S.brands.map(b=>`<div class="card sec"><div class="bprev" style="${brandVars(b)};background:var(--d-bg)"><div class="d-brand" style="font-family:Poppins">${logoHTML(b)}<div>${b.showName===false&&b.logo?'':`<div class="d-bn">${esc(b.name)}</div>`}<div class="d-bs">${esc(b.sub)}</div></div></div></div>
   <div class="grid">${fld(b.id,'name','Nombre',b.name)}${fld(b.id,'sub','Bajada',b.sub,'Sonido · Iluminación')}</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0"><label class="btn sm"><input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" data-logo="${esc(b.id)}" hidden>${b.logo?'Cambiar logo':'Subir logo'}</label>
    ${b.logo?`<button class="btn sm" data-nologo="${esc(b.id)}">Usar ícono genérico</button><label class="ck"><input type="checkbox" data-br="${esc(b.id)}" data-k="showName" ${b.showName!==false?'checked':''}> Mostrar el nombre al lado del logo</label>`:'<span class="muted small">Sin logo: se usa un ícono con los colores de la marca.</span>'}</div>
   <div class="colors"><label class="f">Fondo<input type="color" data-br="${esc(b.id)}" data-k="bg" value="${hex(b.bg,'#0b0b0f')}"></label><label class="f">Color principal<input type="color" data-br="${esc(b.id)}" data-k="c1" value="${hex(b.c1,'#8b5cf6')}"></label><label class="f">Color secundario<input type="color" data-br="${esc(b.id)}" data-k="c2" value="${hex(b.c2,'#2563eb')}"></label></div>
   <div class="grid" style="margin-top:10px">${fld(b.id,'sign','Firma',b.sign)}${fld(b.id,'role','Rol bajo la firma',b.role)}${fld(b.id,'ig','Instagram',b.ig,'@usuario')}${fld(b.id,'phone','Teléfono',b.phone)}${fld(b.id,'place','Ubicación',b.place)}</div>
   <label class="f" style="margin-top:10px">Condiciones comerciales por defecto (una por línea)<textarea data-br="${esc(b.id)}" data-k="conditions" rows="5">${esc(b.conditions||'')}</textarea></label>
   ${S.brands.length>1?`<div style="text-align:right;margin-top:8px"><button class="btn sm x" data-delbr="${esc(b.id)}">Eliminar marca</button></div>`:''}</div>`).join('')||'<div class="empty">No hay marcas todavía.</div>'}</div>`}

/* ---------- usuarios ---------- */
async function loadMembers(){const{data,error}=await sb.from('members').select('email,added_at').order('added_at');if(!error)S.members=data;if(view()==='usuarios')renderUsers()}
function renderUsers(){const me=(user?.email||'').toLowerCase();
  app.innerHTML=`<div class="hrow"><div><h2>Usuarios</h2><p>Solo estos emails pueden entrar. Para sumar a alguien: agregá su email acá y que después toque “Primera vez: crear cuenta”.</p></div></div>
  <form class="card sec" id="addm" style="max-width:560px;display:flex;gap:8px;margin-bottom:14px"><input type="email" name="email" placeholder="email@ejemplo.com" required aria-label="Email a habilitar"><button class="btn pri">Habilitar</button></form>
  <div class="ulist">${S.members.map(m=>`<div class="card urow"><span>${esc(m.email)}${m.email.toLowerCase()===me?' <span class="chip">vos</span>':''}</span>${m.email.toLowerCase()===me?'':`<button class="btn sm x" data-delm="${esc(m.email)}">Quitar</button>`}</div>`).join('')}</div>`;
  $('#addm').onsubmit=async e=>{e.preventDefault();const email=new FormData(e.target).get('email').trim().toLowerCase();const{error}=await sb.from('members').insert({email});if(error)toast(/duplicate/.test(error.message)?'Ese email ya está habilitado':'No se pudo: '+error.message);else{toast('Habilitado: '+email);loadMembers()}}}

/* ================= EVENTOS ================= */
app.addEventListener('click',async e=>{const t=e.target.closest('button,[data-open],[data-itph],[data-pf],[data-openlay],[data-opensal]');if(!t)return;const d=t.dataset;
  if(d.open){e.preventDefault();openQuote(d.open);if(view()!=='presupuestos')location.hash='#presupuestos';render();scrollTo(0,0);return}
  if(t.id==='newq'){S.cur=newQuote();S.editing=S.cur.id;await put('quotes',S.cur);render();return}
  if(t.id==='back'){clearTimeout(saveT);if(S.cur)await put('quotes',S.cur);S.editing=null;S.cur=null;render();return}
  if(t.id==='pdf')return exportQuote(t);
  if(t.id==='dup'){const n=clone(S.cur);n.id=uid();n.title=(n.title||'')+' (copia)';n.status='borrador';n.createdAt=n.updatedAt=Date.now();clearTimeout(saveT);await put('quotes',S.cur);S.cur=n;S.editing=n.id;await put('quotes',n);render();toast('Copia creada');return}
  if(t.id==='delq'){if(await confirmar('Eliminar presupuesto',`Se borra “${S.cur.title||'Sin título'}” para siempre.`)){clearTimeout(saveT);await del('quotes',S.cur.id);S.editing=null;S.cur=null;render()}return}
  if(t.id==='refresh'){let n=0;[...S.cur.packs.flatMap(p=>p.lines),...S.cur.extras].forEach(l=>{const it=S.items.find(i=>i.id===l.itemId);if(it){l.price=num(it.price);l.cur=it.cur||'USD';l.cost=num(it.cost);n++}});touch(true);toast(`${n} precio${n!==1?'s':''} actualizado${n!==1?'s':''}`);return}
  if(t.id==='addpack'){S.cur.packs.push({id:uid(),name:'Pack '+(S.cur.packs.length+1),desc:'',rec:false,lines:[],adj:'none',adjVal:''});touch(true);return}
  if(d.duppack){const p=clone(S.cur.packs[+d.duppack]);p.id=uid();p.name+=' (copia)';p.rec=false;S.cur.packs.splice(+d.duppack+1,0,p);touch(true);return}
  if(d.rmpack){S.cur.packs.splice(+d.rmpack,1);touch(true);return}
  if(d.rm){const ks=d.rm.split('.'),i=+ks.pop();getP(S.cur,ks.join('.')).splice(i,1);touch(true);return}
  if(d.free){getP(S.cur,d.free).push({id:uid(),itemId:null,name:'',unit:'unidad',qty:1,price:'',cur:S.cur.currency||'USD',cost:0,note:''});touch(true);return}
  if(t.id==='pickph'){const r=await pickPhotos(S.cur.photoIds||[]);if(r){S.cur.photoIds=r;touch(true)}return}
  if(d.unph){S.cur.photoIds=S.cur.photoIds.filter(x=>x!==d.unph);touch(true);return}
  if(t.id==='picklay'){const r=await pickLayouts(S.cur.layoutIds||[]);if(r){S.cur.layoutIds=r;touch(true)}return}
  if(d.unlay){S.cur.layoutIds=S.cur.layoutIds.filter(x=>x!==d.unlay);touch(true);return}
  if(t.id==='newlay'||d.editlay){clearTimeout(saveT);await put('quotes',S.cur);S.backTo=S.cur.id;
    if(d.editlay)openLayout(d.editlay);else{S.lay=newLayout();await put('layouts',S.lay);S.cur.layoutIds.push(S.lay.id);await put('quotes',S.cur)}
    S.editing=null;S.cur=null;location.hash='#armados';render();scrollTo(0,0);return}
  if(t.id==='resetcond'){S.cur.conditions=brandOf(S.cur.brandId).conditions||'';touch(true);return}
  /* armados */
  if(t.id==='newlay2'){S.lay=newLayout();S.backTo=null;await put('layouts',S.lay);render();return}
  if(d.openlay){if(S.sal&&view()==='salones'){clearTimeout(S.salT);await put('salones',S.sal);S.backToSal=S.sal.id;S.sal=null}else S.backToSal=null;openLayout(d.openlay);S.backTo=null;if(view()!=='armados')location.hash='#armados';render();scrollTo(0,0);return}
  /* salones */
  if(t.id==='newsal'){S.sal=newSalon();S.salSel=null;await put('salones',S.sal);render();return}
  if(d.opensal){openSalon(d.opensal);render();scrollTo(0,0);return}
  if(t.id==='salback'){clearTimeout(S.salT);await put('salones',S.sal);S.sal=null;render();return}
  if(t.id==='saldup'){clearTimeout(S.salT);await put('salones',S.sal);const n=clone(S.sal);n.id=uid();n.name+=' (copia)';n.createdAt=n.updatedAt=Date.now();
    for(const pl of n.places){const L=S.layouts.find(l=>l.id===pl.layoutId);if(L&&L.fromSalon===S.sal.id){const c=clone(L);c.id=uid();c.fromSalon=n.id;await put('layouts',c);S.layouts.push(c);pl.layoutId=c.id}}S.sal=n;await put('salones',n);render();toast('Copia creada');return}
  if(t.id==='saldel'){if(await confirmar('Eliminar salón',`Se borra “${S.sal.name}”. Los armados no se borran.`)){clearTimeout(S.salT);await del('salones',S.sal.id);S.sal=null;render()}return}
  if(t.id==='salpdf'){const Sa=S.sal,b=brandOf(Sa.brandId);return exportPdf(t,{build:h=>salonPage(h,Sa),imgs:[b.logo?blob(b.logo):''],name:'Salon '+(Sa.name||'')})}
  if(t.id==='salglb')return exportSalonGlb(t);
  if(t.id==='salshare')return share3D(t,'sal');
  if(t.id==='srec')return recordTour(t,'sal');
  if(d.sadd){const z=S.sal.zones[0]||{x:0,y:0,w:10,d:10};const k=d.sadd,id=uid();
    if(k==='zone'){S.sal.zones.push({id,name:'Zona',x:num(z.x)+num(z.w)+1,y:num(z.y),w:6,d:6,h:num(z.h)});S.salSel='zone:'+id}
    else{const dims={barra:[6,1.5,1.1],columna:[.5,.5,0],puerta:[1.6,1.5,0],otro:[2,1,1]}[k];S.sal.fixed.push({id,t:k,name:FIXK[k][0],x:num(z.x)+1,y:num(z.y)+1,w:dims[0],d:dims[1],h:dims[2]});S.salSel='fixed:'+id}
    salTouch(true);return}
  if(d.sfurn){const T=FURN[d.sfurn],z=S.sal.zones[0]||{x:0,y:0,w:10,d:10},id=uid();const f={id,t:d.sfurn,name:T.n,x:+(num(z.x)+num(z.w)/2-T.w/2).toFixed(2),y:+(num(z.y)+num(z.d)/2-T.d/2).toFixed(2),w:T.w,d:T.d,h:T.h||0,seats:T.seats||0};
    S.sal.furn.push(f);S.salSel='furn:'+id;salTouch(true);return}
  if(d.sdup){const[id,dir]=d.sdup.split(':');const f=S.sal.furn.find(x=>x.id===id);if(f){const r=fp(f),n=clone(f);n.id=uid();if(dir==='r')n.x=+(num(f.x)+(r.x1-r.x0)+.3).toFixed(2);else n.y=+(num(f.y)+(r.y1-r.y0)+.3).toFixed(2);S.sal.furn.push(n);S.salSel='furn:'+n.id;salTouch(true)}return}
  if(d.sdel){const[k,id]=d.sdel.split(':');const key={zone:'zones',fixed:'fixed',pl:'places',furn:'furn'}[k];
    if(k==='pl'){const pl=S.sal.places.find(x=>x.id===id),L=pl&&S.layouts.find(l=>l.id===pl.layoutId);if(L&&L.fromSalon===S.sal.id){del('layouts',L.id);S.layouts=S.layouts.filter(x=>x.id!==L.id)}}
    S.sal[key]=S.sal[key].filter(x=>x.id!==id);S.salSel=null;salTouch(true);return}
  if(d.slock){const[k,id]=d.slock.split(':');const key={zone:'zones',fixed:'fixed',pl:'places',furn:'furn'}[k],o=S.sal[key].find(x=>x.id===id);if(o){o.locked=!o.locked;salTouch(true)}return}
  if(d.smop){const[op,v]=d.smop.split(':');await salMultiOp(op,num(v));return}
  if(t.id==='smnone'){S.salSel=null;renderSalon();return}
  if(t.id==='smulti'){S.salMulti=!S.salMulti;renderSalon();return}
  if(d.sview){S.salView=d.sview==='3d'?'3d':null;renderSalon();return}
  if(d.piece){await newPiece(d.piece);return}
  if(t.id==='salnewlay'){const Sa=S.sal,L=newLayout();L.name='Armado · '+(Sa.name||'salón');L.brandId=Sa.brandId||L.brandId;await put('layouts',L);S.layouts=[...S.layouts,L];
    const z=Sa.zones[0]||{x:0,y:0,w:10,d:10};Sa.places.push({id:uid(),layoutId:L.id,x:+(num(z.x)+num(z.w)/2-L.w/2).toFixed(2),y:+(num(z.y)+num(z.d)/2+L.dep/2).toFixed(2),rot:0});
    clearTimeout(S.salT);await put('salones',Sa);S.backToSal=Sa.id;S.sal=null;openLayout(L.id);location.hash='#armados';render();scrollTo(0,0);return}
  if(d.srot){const[id,dl]=d.srot.split(':');const pl=S.sal.places.find(x=>x.id===id),f=pl&&plFoot(pl);if(pl&&pl.locked){toast('Está bloqueado: desbloquealo para girarlo');return}if(pl&&f){salRot(pl,dl);salTouch(true)}return}
  if(t.id==='layback'){clearTimeout(laySaveT);await put('layouts',S.lay);const L0=S.lay;S.layouts=[...S.layouts.filter(x=>x.id!==L0.id),L0];S.lay=null;const b=S.backTo,bs=S.backToSal;S.backTo=null;S.backToSal=null;
    if(b){openQuote(b);location.hash='#presupuestos'}else if(bs){openSalon(bs);location.hash='#salones'}render();return}
  if(t.id==='bigv'){S.big=!S.big;view()==='salones'?renderSalon():renderDesigner();return}
  if(d.add){if(d.add==='pa:v10')addPA();else addEl(d.add);return}
  if(d.lpick){const id=d.lpick;if(e.shiftKey||e.ctrlKey||e.metaKey||S.layMulti){const ids=layIds();setMulti('laySel','layMore',ids.includes(id)?ids.filter(i=>i!==id):[...ids,id])}else S.laySel=id;S.layHide.delete(id);renderDesigner();return}
  if(d.lhide){const id=d.lhide;S.layHide.has(id)?S.layHide.delete(id):S.layHide.add(id);if(S.layHide.has(id))setMulti('laySel','layMore',layIds().filter(i=>i!==id));renderDesigner();return}
  if(t.id==='lshowall'){S.layHide.clear();renderDesigner();return}
  if(d.spick){const id=d.spick;if(e.shiftKey||e.ctrlKey||e.metaKey||S.salMulti){const ids=salIds();setMulti('salSel','salMore',ids.includes(id)?ids.filter(i=>i!==id):[...ids,id])}else S.salSel=id;S.salHide.delete(id);renderSalon();return}
  if(d.shide){const id=d.shide;S.salHide.has(id)?S.salHide.delete(id):S.salHide.add(id);if(S.salHide.has(id))setMulti('salSel','salMore',salIds().filter(i=>i!==id));renderSalon();return}
  if(t.id==='sshowall'){S.salHide.clear();renderSalon();return}
  if(t.id==='mirel'){const el=S.lay.els.find(x=>x.id===S.laySel);if(el){const W=num(S.lay.w)||12,c=clone(el);c.id=uid();c.x=+(W-num(el.x)-box(el).w).toFixed(2);c.yaw=normDeg(-num(el.yaw));c.ang=normDeg(-num(el.ang));
    if(/izq/i.test(c.label||''))c.label=c.label.replace(/izquierda/i,'derecha').replace(/izq\./i,'der.');else if(/der/i.test(c.label||''))c.label=c.label.replace(/derecha/i,'izquierda').replace(/der\./i,'izq.');
    S.lay.els.push(c);S.laySel=c.id;layTouch(true)}return}
  if(t.id==='mfit'){const el=S.lay.els.find(x=>x.id===S.laySel),ex=el&&extOf(el);if(!el)return;const scr=S.lay.els.filter(x=>x.t==='screen').map(x=>{const r=extOf(x);return{x,dd:Math.abs(r.cx-ex.cx)+Math.abs(num(x.y)+num(x.h)/2-num(el.y)-num(el.h)/2)}}).sort((a,b)=>a.dd-b.dd)[0]?.x;
    if(!scr)return toast('No hay pantallas en el armado');Object.assign(el,{x:num(scr.x),y:num(scr.y),w:num(scr.w),h:num(scr.h),z:+Math.max(0,num(scr.z)-.06).toFixed(2),yaw:num(scr.yaw)});layTouch(true);return}
  if(d.mop){const[op,v]=d.mop.split(':');if(op==='del'&&!await confirmar('Eliminar',`Se borran los ${layIds().length} elementos seleccionados.`))return;multiOp(op,num(v));return}
  if(t.id==='mnone'){S.laySel=null;renderDesigner();return}
  if(t.id==='lmulti'){S.layMulti=!S.layMulti;renderDesigner();return}
  if(t.id==='lall'){setMulti('laySel','layMore',S.lay.els.map(x=>x.id));renderDesigner();return}
  if(t.id==='repgo'){const el=S.lay.els.find(x=>x.id===S.laySel);if(!el)return;const nx=Math.max(1,Math.min(40,Math.round(num($('#repx').value)))),nz=Math.max(1,Math.min(40,Math.round(num($('#repz').value)))),g=num($('#repg').value),b=box(el);let n=0;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){if(!i&&!j)continue;const c=clone(el);c.id=uid();c.x=+(num(el.x)+i*(b.w+g)).toFixed(2);c.z=+(num(el.z)+j*(b.d+g)).toFixed(2);S.lay.els.push(c);n++}
    layTouch(true);toast(`${n} copia${n!==1?'s':''} agregada${n!==1?'s':''}`);return}
  if(t.id==='dupel'){const el=S.lay.els.find(x=>x.id===S.laySel);if(el){const n=clone(el);n.id=uid();n.x=num(n.x)+box(el).w+.25;S.lay.els.push(n);S.laySel=n.id;layTouch(true)}return}
  if(t.id==='delel'){S.lay.els=S.lay.els.filter(x=>x.id!==S.laySel);S.laySel=null;layTouch(true);return}
  if(t.id==='laydup'){clearTimeout(laySaveT);await put('layouts',S.lay);S.lay=newLayout(S.lay);await put('layouts',S.lay);render();toast('Copia creada');return}
  if(t.id==='laydel'){if(await confirmar('Eliminar armado',`Se borra “${S.lay.name}”. Los presupuestos que lo usaban dejan de mostrarlo.`)){clearTimeout(laySaveT);await del('layouts',S.lay.id);S.lay=null;render()}return}
  if(t.id==='toquote')return toQuote();
  if(t.id==='layshare')return share3D(t,'lay');
  if(t.id==='lrec')return recordTour(t,'lay');
  if(t.id==='layglb'){clearTimeout(laySaveT);put('layouts',S.lay);return exportGlb(t)}
  if(d.lview){S.lview=d.lview==='front'?null:d.lview;renderDesigner();return}
  if(t.id==='laypdf'){clearTimeout(laySaveT);put('layouts',S.lay);return exportLayout(t)}
  if(t.id==='laysave'){clearTimeout(laySaveT);if(await put('layouts',S.lay)){const s=$('#lsaved');if(s)s.textContent='Guardado';toast('Armado guardado')}return}
  if(d.turn!==undefined){turnSel(+d.turn);return}
  if(d.yaw!==undefined){yawSel(+d.yaw);return}
  /* stock */
  if(d.stab){S.stab=d.stab;renderStock();return}
  if(d.sday){S.sd0=S.sd1=d.sday;renderStock();return}
  if(t.id==='subnew'){await subModal();return}
  if(d.subadd){const[id,q]=d.subadd.split(':');await subModal({itemId:id,qty:+q,span:quoteSpan(S.cur),quoteId:S.cur?.id,note:S.cur?.title?'Para '+S.cur.title:''});updAvail(true);return}
  if(d.subdel){const sb_=S.subs.find(x=>x.id===d.subdel);if(await confirmar('Borrar subalquiler',`Se borra el subalquiler de ${S.items.find(i=>i.id===sb_?.itemId)?.name||'este equipo'}.`,'Borrar'))del('subs',d.subdel);return}
  if(t.id==='ownadd'){const os=clone(owners());os.push({id:uid(),name:'Nuevo dueño'});S.settings.owners=os;await put('settings',{...S.settings,id:'main'});renderStock();return}
  if(d.owndel){const o=owners().find(x=>x.id===d.owndel);const n=S.items.filter(i=>num(i.stock?.[d.owndel])).length;
    if(await confirmar('Quitar dueño',n?`${o?.name} tiene equipo cargado en ${n} ítem${n>1?'s':''}: esas cantidades dejan de contar.`:`Se quita ${o?.name}.`,'Quitar')){S.settings.owners=owners().filter(x=>x.id!==d.owndel);await put('settings',{...S.settings,id:'main'});renderStock()}return}
  /* catálogo, fotos, marcas, usuarios */
  if(t.id==='additem'){await newItemModal();return}
  if(d.delit){const it=S.items.find(i=>i.id===d.delit);if(await confirmar('Eliminar ítem',`Se quita “${it?.name}” del catálogo. Los presupuestos ya armados no cambian.`))del('items',d.delit);return}
  if(d.itph){const it=S.items.find(i=>i.id===d.itph);const r=await pickPhotos(it.photoId?[it.photoId]:[],{single:true});if(r){it.photoId=r[0]||'';put('items',it);renderCatalog()}return}
  if(d.pf){S.pf=d.pf;renderPhotos();return}
  if(d.delph){const p=S.photos.find(x=>x.id===d.delph);if(await confirmar('Eliminar foto',`Se borra “${p?.title||'la foto'}” del banco de fotos para siempre.`)){try{await assets.delete(p.assetId)}catch(e){}del('photos',p.id)}return}
  if(t.id==='addbrand'){await put('brands',{id:uid(),name:'NUEVA MARCA',sub:'',c1:'#22d3ee',c2:'#3b82f6',bg:'#0e0f12',sign:'',role:'',ig:'',phone:'',place:'',conditions:S.brands[0]?.conditions||'',logo:'',showName:true,order:Date.now()});return}
  if(d.nologo){const b=S.brands.find(x=>x.id===d.nologo);b.logo='';put('brands',b);return}
  if(d.delbr){const b=S.brands.find(x=>x.id===d.delbr);if(await confirmar('Eliminar marca',`Se borra la marca “${b?.name}”. Los presupuestos que la usaban pasan a la primera marca.`))del('brands',b.id);return}
  if(d.delm){if(await confirmar('Quitar usuario',`${d.delm} ya no va a poder entrar.`,'Quitar')){const{error}=await sb.from('members').delete().eq('email',d.delm);if(error)toast(error.message);loadMembers()}return}
});
app.addEventListener('input',e=>{const t=e.target,d=t.dataset;
  if(t.id==='qs'){S.q=t.value;renderList();const n=$('#qs');n.focus();n.setSelectionRange(n.value.length,n.value.length);return}
  if(t.id==='iq'){S.iq=t.value;renderCatalog();const n=$('#iq');n.focus();n.setSelectionRange(n.value.length,n.value.length);return}
  if(d.p&&S.cur&&t.tagName!=='SELECT'&&t.type!=='checkbox'){setP(S.cur,d.p,t.value);touch(false);return}
  if(t.id==='lq'){S.lq=t.value;renderLayouts();const n=$('#lq');n.focus();n.setSelectionRange(n.value.length,n.value.length);return}
  if(d.mset&&S.lay){const els=layEls();if(d.mset==='color')els.filter(x=>x.t==='shape'||x.t==='table'||x.t==='mask').forEach(x=>x.color=t.value);else if(t.value!=='')els.forEach(x=>x[d.mset]=Math.max(0,num(t.value)));layTouch(false);return}
  if(d.lp&&S.lay&&t.tagName!=='SELECT'){const el=S.lay.els.find(x=>x.id===S.laySel);if(!el)return;if(el.t==='screen'&&(d.lp==='w'||d.lp==='h')&&num(t.value)<.5)return;if(d.lp==='label'||d.lp==='color')el[d.lp]=t.value;else if(el.t==='table'&&d.lp==='w'&&el.kind!=='tablon'){el.w=el.d=num(t.value)}else if(el.t==='shape'&&(d.lp==='diam'||d.lp==='len'))shapeSet(el,d.lp,num(t.value));else if(el.t==='speaker'&&d.lp==='n'){el.n=Math.max(1,Math.min(12,Math.round(num(t.value))||1));el.h=V10H*el.n}else el[d.lp]=num(t.value);layTouch(false);return}
  if(d.so&&S.sal){const[k,id,f]=d.so.split(':');const o=(k==='zone'?S.sal.zones:k==='fixed'?S.sal.fixed:k==='furn'?S.sal.furn:S.sal.places).find(x=>x.id===id);if(!o)return;o[f]=f==='name'?t.value:num(t.value);salTouch(false);return}
  if(d.sk&&S.sal&&t.tagName!=='SELECT'){S.sal[d.sk]=t.value;salTouch(false);return}
  if(d.pe&&S.sal){const[lid,f]=d.pe.split(':'),L=S.layouts.find(l=>l.id===lid);if(!L)return;const e=L.els[0],v=num(t.value);
    if(f==='label'||f==='color'){e[f]=t.value;pieceTouch(L);return}if(t.tagName==='SELECT'){const pd=shapeDims(e);e[f]=t.value;if(f==='shape'||f==='axis')shapeNorm(e,pd);pieceTouch(L);renderSalon();return}
    if(e.t==='screen'&&(f==='w'||f==='h')&&v<.5)return;if(e.t==='shape'&&(f==='diam'||f==='len'))shapeSet(e,f,v);else e[f]=v;pieceTouch(L);return}
  if(d.pn&&S.sal){const L=S.layouts.find(l=>l.id===d.pn);if(L){L.name=t.value;pieceTouch(L)}return}
  if(d.lk&&S.lay&&t.type!=='checkbox'&&t.tagName!=='SELECT'){S.lay[d.lk]=d.lk==='w'||d.lk==='h'||d.lk==='dep'?Math.max(2,num(t.value)):t.value;layTouch(false);return}});
app.addEventListener('change',async e=>{const t=e.target,d=t.dataset;
  if(t.id==='addpl'&&t.value&&S.sal){const L=S.layouts.find(l=>l.id===t.value);const z=S.sal.zones[0]||{x:0,y:0,w:20,d:12};const id=uid();
    S.sal.places.push({id,layoutId:L.id,x:+(num(z.x)+num(z.w)/2-(num(L.w)||12)/2).toFixed(2),y:+(num(z.y)+num(z.d)/2+(num(L.dep)||6)/2).toFixed(2),rot:0});S.salSel='pl:'+id;salTouch(true);return}
  if(t.id==='walls'){S.salWalls=t.checked;renderSalon();return}
  if(d.pe&&S.sal){const[lid,f]=d.pe.split(':'),L=S.layouts.find(l=>l.id===lid);if(L&&L.els[0].t==='screen'&&(f==='w'||f==='h')){L.els[0][f]=half(t.value);t.value=L.els[0][f];pieceTouch(L)}return}
  if(d.sk&&S.sal&&t.tagName==='SELECT'){S.sal[d.sk]=t.value;salTouch(false);return}
  if(t.closest&&t.closest('#avail')){if(d.p&&S.cur&&t.tagName==='SELECT'){setP(S.cur,d.p,t.value);touch(false)}setTimeout(()=>updAvail(true),250);return}
  if(d.stk){const[id,o]=d.stk.split(':');const it=S.items.find(i=>i.id===id);if(it){it.stock={...(it.stock||{}),[o]:num(t.value)};const b=$(`[data-stot="${id}"]`);if(b)b.textContent=fmtN(stockOf(it));await put('items',it)}return}
  if(d.own){S.settings.owners=owners().map(x=>x.id===d.own?{...x,name:t.value.trim()||x.name}:x);put('settings',{...S.settings,id:'main'});return}
  if(t.id==='sd0'||t.id==='sd1'){S[t.id]=t.value;if(t.id==='sd0'&&(!isDay(S.sd1)||S.sd1<t.value))S.sd1=t.value;renderStock();return}
  if(d.addto&&t.value){const it=S.items.find(i=>i.id===t.value);if(it){getP(S.cur,d.addto).push(itemToLine(it));touch(true)}return}
  if(d.p&&S.cur&&(t.tagName==='SELECT'||t.type==='checkbox')){const v=t.type==='checkbox'?t.checked:t.value;setP(S.cur,d.p,v);
    if(d.p==='brandId'&&!S.cur.conditions)S.cur.conditions=brandOf(v).conditions||'';touch(/adj$|currency|itemPhotos/.test(d.p));return}
  if(d.lp&&S.lay){const el=S.lay.els.find(x=>x.id===S.laySel);if(!el)return;if(t.tagName==='SELECT'){const pd=el.t==='shape'?shapeDims(el):null;el[d.lp]=t.value;if(el.t==='shape'&&(d.lp==='shape'||d.lp==='axis'))shapeNorm(el,pd);if(el.t==='table'&&d.lp==='kind'){const D=TDEF[el.kind];el.w=D.w;el.d=D.d;el.seats=D.seats;el.chairs=D.chairs||''}if(el.t==='mask'&&d.lp==='hole')el.hole=t.value==='1';if(el.t==='speaker'&&d.lp==='kind'){const D=SPK[el.kind][3];el.w=D.w;el.d=D.d;el.h=el.kind==='v10'?V10H*(Math.round(num(el.n))||4):D.h;if(el.kind==='v10'){el.n=Math.round(num(el.n))||4;el.splay=el.splay??3}}layTouch(true)}else if(el.t==='screen'&&(d.lp==='w'||d.lp==='h')){el[d.lp]=half(t.value);if(String(el[d.lp])!==t.value)t.value=el[d.lp];layTouch(false)}return}
  if(d.lk&&S.lay){if(t.type==='checkbox')S.lay[d.lk]=t.checked;else if(t.tagName==='SELECT')S.lay[d.lk]=t.value;else return;layTouch(false);return}
  if(d.it){const it=S.items.find(i=>i.id===d.it);if(!it)return;it[d.k]=d.n!==undefined?num(t.value):t.value;await put('items',it);return}
  if(d.rate!==undefined){S.settings.rate=num(t.value);put('settings',{id:'main',...S.settings});return}
  if(d.ph){const p=S.photos.find(x=>x.id===d.ph);if(p){p[d.k]=t.value;put('photos',p)}return}
  if(d.br){const b=S.brands.find(x=>x.id===d.br);if(b){b[d.k]=t.type==='checkbox'?t.checked:t.value;put('brands',b)}return}
  if(d.logo&&t.files[0]){const b=S.brands.find(x=>x.id===d.logo);try{toast('Subiendo logo…');const r=await assets.upload(t.files[0]);b.logo=r.id;await put('brands',b);toast('Logo actualizado')}catch(err){toast('No se pudo subir el logo: '+(err.message||err))}return}
  if(t.id==='phin'){upload(t.files,$('#phkind').value);t.value='';return}});
app.addEventListener('dragover',e=>{const d=e.target.closest('#drop');if(d){e.preventDefault();d.classList.add('on')}});
app.addEventListener('dragleave',e=>{const d=e.target.closest('#drop');if(d)d.classList.remove('on')});
app.addEventListener('drop',e=>{const d=e.target.closest('#drop');if(d){e.preventDefault();d.classList.remove('on');upload(e.dataTransfer.files,$('#phkind').value)}});
addEventListener('hashchange',()=>{render();scrollTo(0,0)});
app.addEventListener('focusout',()=>setTimeout(()=>{if(S.pending&&!(document.activeElement&&app.contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))rerender()},50));

function rerender(col){const v=view();
  if(S.editing&&v==='presupuestos'){if(col!=='quotes')schedulePv();updAvail();return}
  if(S.lay&&v==='armados')return;
  if(S.sal&&v==='salones'){if(col==='layouts')drawSalon();return}
  if(document.activeElement&&app.contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&document.activeElement.id!=='qs'&&document.activeElement.id!=='iq'){S.pending=1;return}
  S.pending=0;render()}

/* ================= ARRANQUE ================= */
let starting=null;const start=()=>starting??=_start().finally(()=>starting=null);
async function _start(){
  const{data}=await sb.auth.getSession();user=data.session?.user||null;
  if(!user){renderLogin();return}
  const{data:ok,error}=await sb.rpc('is_member');
  if(error||!ok){$('#top').hidden=true;app.innerHTML=`<div class="login"><div class="card" style="padding:26px;max-width:420px;display:flex;flex-direction:column;gap:12px"><h2 style="margin:0">Sin acceso</h2><p class="muted" style="margin:0">${esc(user.email)} no está habilitado. Pedile a alguien del equipo que lo agregue en Usuarios.</p><button class="btn" id="lo2">Salir</button></div></div>`;$('#lo2').onclick=()=>sb.auth.signOut();return}
  $('#top').hidden=false;$('#who').textContent=user.email;
  if(started){render();return}started=true;
  app.innerHTML='<div class="status">Cargando…</div>';
  const sub=(col,fn)=>db.collection(col).onSnapshot(s=>{fn(s.docs.map(d=>({...d.data(),id:d.data().id||d.id})));rerender(col)});
  sub('items',a=>S.items=a.sort((x,y)=>(x.order||0)-(y.order||0)||String(x.name).localeCompare(y.name)));
  sub('photos',a=>S.photos=a);
  sub('brands',a=>S.brands=a.sort((x,y)=>(x.order||0)-(y.order||0)));
  sub('quotes',a=>S.quotes=a);
  sub('layouts',a=>S.layouts=a);
  sub('salones',a=>S.salones=a);
  sub('subs',a=>S.subs=a);
  sub('settings',a=>{const m=a.find(x=>x.id==='main');if(m)S.settings=m});
  loadMembers();
  sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{const col=(p.new&&p.new.col)||(p.old&&p.old.col);if(col)refreshSoon(col);else ['items','photos','brands','quotes','layouts','salones','subs','settings'].forEach(refreshSoon)}).subscribe();
  pvRO.observe(app);render()}
$('#logout').onclick=async()=>{await sb.auth.signOut()};
if(!window.supabase){app.innerHTML='<div class="status">No se pudo cargar la conexión. Revisá internet y recargá la página.</div>'}
else{sb=window.supabase.createClient(SB_URL,SB_KEY);
  sb.auth.onAuthStateChange((ev,session)=>{if(ev==='PASSWORD_RECOVERY'){user=session?.user||null;renderLogin('newpw');return}
    const nu=session?.user||null;if(ev==='SIGNED_OUT'){user=null;started=false;location.reload();return}
    if(nu&&(!user||nu.id!==user.id)){user=nu;setTimeout(start,0)}});
  start()}
}
