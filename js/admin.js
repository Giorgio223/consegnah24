async function parseApiJson(response){const text=await response.text();try{return text?JSON.parse(text):{}}catch{return{error:text||`Errore server (${response.status})`}}}
let orders=[];
let pendingId=null;
let editingId=null;
let billingResult=null;

(async()=>{
  const u=await requireUser();
  if(!u)return;
  if(u.email!==ADMIN_EMAIL){location.href='/profilo.html';return}

  el('logoutBtn').onclick=logout;
  el('airPreview').onclick=previewAirReprice;
  el('airExport').onclick=exportAirReprice;
  el('airApply').onclick=applyAirReprice;
  el('search').oninput=render;
  el('filter').onchange=render;
  el('deliveredForm').onsubmit=saveDelivered;
  el('editOrderForm').onsubmit=saveOrderChanges;
  el('billingApply').onclick=calculateBilling;
  el('billingClient').onchange=calculateBilling;
  el('billingFrom').onchange=calculateBilling;
  el('billingTo').onchange=calculateBilling;
  el('downloadExcel').onclick=downloadBillingExcel;
  el('printReport').onclick=printBillingReport;
  el('clientAccountSelect').onchange=handleClientSelection;
  el('openClientEdit').onclick=openClientEditor;
  el('loadClientTariff').onclick=loadClientTariff;
  el('saveClientTariff').onclick=saveClientTariff;
  el('editClientForm').onsubmit=saveClientCredentials;
  el('openTodoDeliveries').onclick=openTodoDeliveries;
  el('todoDeliveryDate').onchange=renderTodoDeliveries;
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>el(b.dataset.close).classList.remove('show'));
  setDefaultBillingPeriod();
  await load();
})();

function localISODate(date){
  const y=date.getFullYear();
  const m=String(date.getMonth()+1).padStart(2,'0');
  const d=String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}

function setDefaultBillingPeriod(){
  const now=new Date();
  el('billingFrom').value=localISODate(new Date(now.getFullYear(),now.getMonth(),1));
  el('billingTo').value=localISODate(new Date(now.getFullYear(),now.getMonth()+1,0));
}

// Data operativa: giorno previsto di consegna ricavato da delivery_slot (YYYY-MM-DD | ...).
// Gli ordini storici privi di una fascia valida usano created_at solo come fallback.
function orderDeliveryDateISO(order){
  const match=String(order?.delivery_slot||'').match(/^(\d{4}-\d{2}-\d{2})/);
  if(match)return match[1];
  if(order?.created_at){
    const d=new Date(order.created_at);
    if(!Number.isNaN(d.getTime()))return localISODate(d);
  }
  return '';
}
function orderDeliveryDate(order){
  const iso=orderDeliveryDateISO(order);
  if(!iso)return null;
  const d=new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime())?null:d;
}
function orderDeliveryTime(order){
  const parts=String(order?.delivery_slot||'').split('|');
  return parts.length>1?parts.slice(1).join('|').trim():'';
}
function formatPlannedDate(order){
  const d=orderDeliveryDate(order);
  return d?d.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'}):'—';
}
function isActiveOrder(order){
  return !['consegnato!','annullato'].includes(normalizeStatus(order.status));
}
function openTodoDeliveries(){
  if(!el('todoDeliveryDate').value)el('todoDeliveryDate').value=localISODate(new Date());
  renderTodoDeliveries();
  el('todoDeliveriesModal').classList.add('show');
}
function renderTodoDeliveries(){
  const day=el('todoDeliveryDate').value;
  const rows=orders.filter(o=>isActiveOrder(o)&&orderDeliveryDateISO(o)===day).sort((a,b)=>orderDeliveryTime(a).localeCompare(orderDeliveryTime(b)));
  el('todoDeliveryCount').textContent=rows.length;
  el('todoDeliveryOrders').innerHTML=rows.length?rows.map(o=>`<article class="orderCard"><div class="orderTop"><div>${o.customer_reference?`<div class="customerRef">Numero ordine: ${esc(o.customer_reference)}</div>`:''}<div class="route">${esc(o.pickup_address||'-')} → ${esc(o.delivery_address||'-')}</div><div class="orderMeta"><span class="plannedDate">${esc(formatPlannedDate(o))}</span>${orderDeliveryTime(o)?` · <span class="plannedTime">${esc(orderDeliveryTime(o))}</span>`:''} · ${esc(o.user_email||'-')} · ${esc(euro(o.price))}</div></div>${statusBadge(o.status)}</div><div class="orderActions"><a class="btn ghost" href="/ordine.html?id=${encodeURIComponent(o.id)}">Dettagli</a><button class="btn yellow" type="button" data-todo-edit="${esc(o.id)}">Modifica</button></div></article>`).join(''):'<div class="card empty">Nessuna consegna attiva prevista per questo giorno.</div>';
  document.querySelectorAll('[data-todo-edit]').forEach(b=>b.onclick=()=>openEditOrder(b.dataset.todoEdit));
}

async function load(){
  el('orders').innerHTML='<div class="card empty">Caricamento...</div>';
  const{data,error}=await db.from('orders').select('*').order('created_at',{ascending:false});
  if(error){el('orders').innerHTML=`<p class="error">${esc(error.message)}</p>`;return}
  orders=data||[];
  const validOrders=orders.filter(o=>normalizeStatus(o.status)!=='annullato');
  el('total').textContent=validOrders.length;
  el('active').textContent=orders.filter(o=>!['consegnato!','annullato'].includes(normalizeStatus(o.status))).length;
  el('delivered').textContent=orders.filter(o=>normalizeStatus(o.status)==='consegnato!').length;
  el('revenue').textContent=euro(validOrders.reduce((sum,o)=>sum+Number(o.price||0),0));
  populateBillingClients();
  populateClientAccounts();
  calculateBilling();
  render();
  if(el('todoDeliveriesModal')?.classList.contains('show'))renderTodoDeliveries();
}

function populateBillingClients(){
  const select=el('billingClient');
  const current=select.value;
  const clients=[...new Set(orders.map(o=>(o.user_email||'').trim().toLowerCase()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  select.innerHTML='<option value="">Seleziona cliente…</option>'+clients.map(email=>`<option value="${esc(email)}">${esc(email)}</option>`).join('');
  if(clients.includes(current))select.value=current;
}


function populateClientAccounts(){
  const select=el('clientAccountSelect');
  const current=select.value;
  const clients=[...new Set(orders.map(o=>(o.user_email||'').trim().toLowerCase()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  select.innerHTML='<option value="">Seleziona cliente…</option>'+clients.map(email=>`<option value="${esc(email)}">${esc(email)}</option>`).join('');
  if(clients.includes(current))select.value=current;
  el('openClientEdit').disabled=!select.value;
}

async function handleClientSelection(){
  const email=el('clientAccountSelect').value.trim().toLowerCase();
  el('openClientEdit').disabled=!email;el('clientTariffStatus').textContent='';
  if(email){el('clientTariffEmail').value=email;await loadClientTariff()}
}
async function loadClientTariff(){
  const email=el('clientTariffEmail').value.trim().toLowerCase(),status=el('clientTariffStatus');
  if(!email){status.textContent='Inserisci l’email del cliente.';return}
  status.textContent='Verifica tariffa...';
  try{const{data:s}=await db.auth.getSession(),r=await fetch('/api/get-client-tariff?email='+encodeURIComponent(email),{headers:{'Authorization':'Bearer '+s.session?.access_token}}),j=await parseApiJson(r);if(!r.ok)throw Error(j.error||'Errore tariffa');el('clientTariffSelect').value=j.mode;status.textContent=j.mode==='storico'?'Tariffa attuale: storico (€8,99).':'Tariffa attuale: piena (€11,99).'}catch(err){status.textContent=err.message}
}
async function saveClientTariff(){
  const email=el('clientTariffEmail').value.trim().toLowerCase(),mode=el('clientTariffSelect').value,status=el('clientTariffStatus');if(!email){status.textContent='Inserisci l’email del cliente.';return}status.textContent='Salvataggio...';
  try{const{data:s}=await db.auth.getSession(),r=await fetch('/api/set-client-tariff',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.session?.access_token},body:JSON.stringify({email,mode})}),j=await parseApiJson(r);if(!r.ok)throw Error(j.error||'Errore salvataggio');status.textContent='Tariffa salvata correttamente.'}catch(err){status.textContent=err.message}
}

function openClientEditor(){
  const email=el('clientAccountSelect').value.trim().toLowerCase();
  if(!email)return;
  el('currentClientNotice').innerHTML=`Account attuale: <strong>${esc(email)}</strong><br><small>Lo stesso User ID e tutti gli ordini verranno mantenuti.</small>`;
  el('newClientEmail').value=email;
  el('newClientPassword').value='';
  el('confirmClientPassword').value='';
  el('forceClientLogout').checked=true;
  el('confirmClientChange').checked=false;
  el('editClientStatus').textContent='';
  el('editClientStatus').className='';
  el('editClientModal').classList.add('show');
}

async function saveClientCredentials(event){
  event.preventDefault();
  const oldEmail=el('clientAccountSelect').value.trim().toLowerCase();
  const newEmail=el('newClientEmail').value.trim().toLowerCase();
  const password=el('newClientPassword').value;
  const confirmPassword=el('confirmClientPassword').value;
  const forceLogout=el('forceClientLogout').checked;
  const status=el('editClientStatus');

  if(!oldEmail){status.textContent='Seleziona prima un cliente.';status.className='error';return}
  if(!newEmail){status.textContent='Inserisci il nuovo indirizzo email.';status.className='error';return}
  if(password!==confirmPassword){status.textContent='Le due password non coincidono.';status.className='error';return}
  if(password&&password.length<8){status.textContent='La password deve contenere almeno 8 caratteri.';status.className='error';return}
  if(forceLogout&&!password){status.textContent='Per disconnettere tutti i dispositivi devi impostare una nuova password.';status.className='error';return}
  if(newEmail===oldEmail&&!password){status.textContent='Modifica l’email oppure inserisci una nuova password.';status.className='error';return}
  if(!el('confirmClientChange').checked){status.textContent='Conferma la modifica delle credenziali.';status.className='error';return}

  const button=el('saveClientBtn');
  button.disabled=true;
  status.textContent='Aggiornamento account e storico ordini...';
  status.className='muted';

  try{
    const {data:sessionData}=await db.auth.getSession();
    const token=sessionData.session?.access_token;
    if(!token)throw new Error('Sessione amministratore scaduta. Esegui nuovamente il login.');
    const response=await fetch('/api/update-client-credentials',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
      body:JSON.stringify({old_email:oldEmail,new_email:newEmail,new_password:password,force_logout:forceLogout})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||'Errore durante la modifica del cliente.');
    status.textContent=`Cliente aggiornato. ${result.orders_updated||0} ordini collegati al nuovo email.${result.password_changed?' Password modificata.':''}${result.sessions_revoked?' Tutte le sessioni del cliente sono state terminate: dovrà accedere nuovamente con le nuove credenziali.':''}`;
    status.className='success';
    el('clientAccountSelect').value='';
    setTimeout(()=>el('editClientModal').classList.remove('show'),1000);
    await load();
    if(newEmail){el('clientAccountSelect').value=newEmail;el('openClientEdit').disabled=false}
  }catch(error){
    status.textContent=error.message||'Errore durante la modifica del cliente.';
    status.className='error';
  }finally{
    button.disabled=false;
  }
}

function dateBounds(fromValue,toValue){
  if(!fromValue||!toValue)return null;
  const from=new Date(`${fromValue}T00:00:00`);
  const to=new Date(`${toValue}T23:59:59.999`);
  if(Number.isNaN(from.getTime())||Number.isNaN(to.getTime())||from>to)return null;
  return {from,to};
}

function calculateBilling(){
  const client=el('billingClient').value.trim().toLowerCase();
  const bounds=dateBounds(el('billingFrom').value,el('billingTo').value);
  const enabled=Boolean(client&&bounds);
  el('downloadExcel').disabled=!enabled;
  el('printReport').disabled=!enabled;

  if(!enabled){
    billingResult=null;
    el('billingCount').textContent='—';
    el('billingTotal').textContent='—';
    el('billingCancelled').textContent='—';
    el('billingBreakdown').innerHTML='<p class="muted">Seleziona un cliente e un periodo valido.</p>';
    return;
  }

  const selected=orders.filter(o=>{
    if((o.user_email||'').trim().toLowerCase()!==client)return false;
    const planned=orderDeliveryDate(o);
    return planned&&planned>=bounds.from&&planned<=bounds.to;
  });
  const valid=selected.filter(o=>normalizeStatus(o.status)!=='annullato');
  const cancelled=selected.filter(o=>normalizeStatus(o.status)==='annullato');
  const total=valid.reduce((sum,o)=>sum+Number(o.price||0),0);
  const groups=new Map();
  valid.forEach(o=>{
    const price=Number(Number(o.price||0).toFixed(2));
    const city=destinationCity(o.delivery_address);
    const key=`${price.toFixed(2)}|${city.toLocaleLowerCase('it-IT')}`;
    if(!groups.has(key))groups.set(key,{price,city,count:0,subtotal:0});
    const row=groups.get(key);
    row.count+=1;
    row.subtotal=Number((row.subtotal+price).toFixed(2));
  });
  const breakdown=[...groups.values()].sort((a,b)=>a.price-b.price||a.city.localeCompare(b.city,'it'));
  billingResult={client,bounds,selected,valid,cancelled,total:Number(total.toFixed(2)),breakdown};

  el('billingCount').textContent=valid.length;
  el('billingTotal').textContent=euro(total);
  el('billingCancelled').textContent=cancelled.length;
  el('billingBreakdown').innerHTML=breakdown.length?breakdown.map(row=>`<div class="billingRow"><div><strong>${row.count} ${row.count===1?'ordine':'ordini'} · ${esc(row.city)}</strong><span>× ${esc(euro(row.price))}</span></div><strong>${esc(euro(row.subtotal))}</strong></div>`).join(''):'<p class="muted">Nessun ordine contabilizzabile nel periodo selezionato.</p>';
}


function destinationCity(address){
  const raw=String(address||'').trim();
  if(!raw)return 'Città non disponibile';
  const parts=raw.split(',').map(part=>part.trim()).filter(Boolean);
  const capIndex=parts.findIndex(part=>/^\d{5}$/.test(part));
  if(capIndex>=0&&parts[capIndex+1])return parts[capIndex+1];
  if(parts.length>=2){
    const last=parts[parts.length-1].replace(/\b(?:MI|MB|BG|BS|CO|CR|LC|LO|MN|PV|SO|VA)\b/gi,'').trim();
    if(last&&!/^\d{5}$/.test(last))return last;
  }
  const capMatch=raw.match(/\b\d{5}\s+([^,]+)/);
  if(capMatch&&capMatch[1])return capMatch[1].trim();
  return 'Città non disponibile';
}

function excelDate(value){
  if(!value)return '';
  const d=new Date(value);
  return Number.isNaN(d.getTime())?'':d.toLocaleString('it-IT');
}

function safeFilePart(value){return String(value||'cliente').replace(/[^a-z0-9._-]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,80)||'cliente'}

function downloadBillingExcel(){
  calculateBilling();
  if(!billingResult)return;
  if(!window.XLSX){alert('Modulo Excel non disponibile. Ricarica la pagina e riprova.');return}
  const r=billingResult;
  const period=`${el('billingFrom').value} - ${el('billingTo').value}`;
  const generated=new Date().toLocaleString('it-IT');

  const summaryRows=[
    ['CONSEGNA24 - RIEPILOGO ECONOMICO CLIENTE'],
    [],
    ['Cliente',r.client],
    ['Periodo',period],
    ['Generato il',generated],
    [],
    ['Ordini contabilizzati',r.valid.length],
    ['Ordini annullati esclusi',r.cancelled.length],
    ['Totale dovuto',r.total],
    [],
    ['RIEPILOGO PER PREZZO E CITTÀ'],
    ['Quantità','Città destinazione','Prezzo unitario (€)','Subtotale (€)'],
    ...r.breakdown.map(x=>[x.count,x.city,x.price,x.subtotal])
  ];
  const detailRows=[['ID ordine','Riferimento cliente','Data consegna','Partenza','Destinazione','Città destinazione','Mittente','Telefono mittente','Destinatario','Telefono destinatario','Data / fascia consegna','Prezzo (€)','Pagamento','Stato','Consegnato a','Consegnato il']];
  r.valid.forEach(o=>detailRows.push([
    o.id,o.customer_reference||'',formatPlannedDate(o),o.pickup_address||'',o.delivery_address||'',destinationCity(o.delivery_address),o.sender_name||'',o.sender_phone||'',o.receiver_name||'',o.receiver_phone||'',formatDeliverySlot(o.delivery_slot),Number(o.price||0),paymentText(o.payment_status),statusInfo(o.status).text,o.delivered_to||'',excelDate(o.delivered_at)
  ]));
  const cancelledRows=[['ID ordine','Riferimento cliente','Data consegna','Partenza','Destinazione','Città destinazione','Prezzo (€)','Stato']];
  r.cancelled.forEach(o=>cancelledRows.push([o.id,o.customer_reference||'',formatPlannedDate(o),o.pickup_address||'',o.delivery_address||'',destinationCity(o.delivery_address),Number(o.price||0),'Annullato']));

  const wb=XLSX.utils.book_new();
  const wsSummary=XLSX.utils.aoa_to_sheet(summaryRows);
  const wsDetail=XLSX.utils.aoa_to_sheet(detailRows);
  const wsCancelled=XLSX.utils.aoa_to_sheet(cancelledRows);
  wsSummary['!cols']=[{wch:31},{wch:28},{wch:20},{wch:20}];
  wsDetail['!cols']=[{wch:12},{wch:20},{wch:22},{wch:34},{wch:34},{wch:20},{wch:22},{wch:18},{wch:22},{wch:18},{wch:22},{wch:13},{wch:20},{wch:30},{wch:20},{wch:20}];
  wsCancelled['!cols']=[{wch:12},{wch:20},{wch:22},{wch:34},{wch:34},{wch:20},{wch:13},{wch:14}];
  if(wsSummary['B9'])wsSummary['B9'].z='#,##0.00 [$€-it-IT]';
  r.breakdown.forEach((_,i)=>{
    const row=13+i;
    if(wsSummary[`C${row}`])wsSummary[`C${row}`].z='#,##0.00 [$€-it-IT]';
    if(wsSummary[`D${row}`])wsSummary[`D${row}`].z='#,##0.00 [$€-it-IT]';
  });
  for(let i=2;i<=detailRows.length;i++)if(wsDetail[`L${i}`])wsDetail[`L${i}`].z='#,##0.00 [$€-it-IT]';
  for(let i=2;i<=cancelledRows.length;i++)if(wsCancelled[`G${i}`])wsCancelled[`G${i}`].z='#,##0.00 [$€-it-IT]';
  XLSX.utils.book_append_sheet(wb,wsSummary,'Riepilogo');
  XLSX.utils.book_append_sheet(wb,wsDetail,'Dettaglio ordini');
  XLSX.utils.book_append_sheet(wb,wsCancelled,'Ordini annullati');
  XLSX.writeFile(wb,`Consegna24_${safeFilePart(r.client)}_${el('billingFrom').value}_${el('billingTo').value}.xlsx`);
}

function printBillingReport(){
  calculateBilling();
  if(!billingResult)return;
  const r=billingResult;
  const period=`${new Date(r.bounds.from).toLocaleDateString('it-IT')} – ${new Date(r.bounds.to).toLocaleDateString('it-IT')}`;
  const breakdown=r.breakdown.length?r.breakdown.map(x=>`<tr><td>${x.count}</td><td>${esc(x.city)}</td><td>${euro(x.price)}</td><td>${euro(x.subtotal)}</td></tr>`).join(''):'<tr><td colspan="4">Nessun ordine contabilizzabile</td></tr>';
  const details=r.valid.map(o=>`<tr><td>#${esc(o.id)}</td><td>${esc(formatPlannedDate(o))}</td><td>${esc(destinationCity(o.delivery_address))}</td><td>${esc(o.pickup_address||'-')} → ${esc(o.delivery_address||'-')}</td><td>${esc(euro(o.price))}</td></tr>`).join('');
  const popup=window.open('','_blank','noopener,noreferrer,width=1000,height=800');
  if(!popup){alert('Il browser ha bloccato la finestra di stampa. Consenti i popup e riprova.');return}
  popup.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Riepilogo ${esc(r.client)}</title><style>body{font-family:Arial,sans-serif;color:#111827;margin:36px}h1{margin:0;font-size:28px}.brand{font-weight:900;color:#f0b400}.meta{margin:18px 0 28px;line-height:1.7}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:20px 0}.kpi{border:1px solid #ddd;border-radius:12px;padding:15px}.kpi span{font-size:12px;color:#666}.kpi strong{display:block;font-size:24px;margin-top:6px}table{width:100%;border-collapse:collapse;margin:14px 0 28px}th,td{border-bottom:1px solid #ddd;padding:10px;text-align:left;font-size:13px}th{background:#f7f8fb}.note{font-size:11px;color:#666;margin-top:30px}@media print{button{display:none}body{margin:15mm}}</style></head><body><div class="brand">Consegna24</div><h1>Riepilogo economico cliente</h1><div class="meta"><b>Cliente:</b> ${esc(r.client)}<br><b>Periodo:</b> ${esc(period)}<br><b>Generato il:</b> ${esc(new Date().toLocaleString('it-IT'))}</div><div class="kpis"><div class="kpi"><span>Ordini contabilizzati</span><strong>${r.valid.length}</strong></div><div class="kpi"><span>Totale dovuto</span><strong>${esc(euro(r.total))}</strong></div><div class="kpi"><span>Annullati esclusi</span><strong>${r.cancelled.length}</strong></div></div><h2>Riepilogo per prezzo e città</h2><table><thead><tr><th>Quantità</th><th>Città destinazione</th><th>Prezzo unitario</th><th>Subtotale</th></tr></thead><tbody>${breakdown}</tbody></table><h2>Dettaglio ordini</h2><table><thead><tr><th>ID</th><th>Data</th><th>Città destinazione</th><th>Tratta</th><th>Prezzo</th></tr></thead><tbody>${details||'<tr><td colspan="5">Nessun ordine</td></tr>'}</tbody></table><p class="note">Documento gestionale di riepilogo. Non sostituisce la fattura fiscale.</p><script>window.onload=()=>window.print()<\/script></body></html>`);
  popup.document.close();
}

function render(){
  const q=el('search').value.toLowerCase();
  const f=el('filter').value;
  const rows=orders.filter(o=>{
    const n=normalizeStatus(o.status);
    return(!f||n===f)&&(!q||JSON.stringify(o).toLowerCase().includes(q));
  });

  el('orders').innerHTML=rows.length?rows.map(o=>`<article class="orderCard">
    <div class="orderTop">
      <div>${o.customer_reference?`<div class="customerRef">Numero ordine: ${esc(o.customer_reference)}</div>`:''}<div class="route">${esc(o.pickup_address||'-')} → ${esc(o.delivery_address||'-')}</div><div class="orderMeta"><span class="plannedDate">Consegna ${esc(formatPlannedDate(o))}</span>${orderDeliveryTime(o)?` · <span class="plannedTime">${esc(orderDeliveryTime(o))}</span>`:''} · ${esc(o.user_email||'-')} · ${esc(euro(o.price))}</div>${o.invoice_data?`<div class="invoiceTag">🧾 Fattura richiesta · P.IVA ${esc(o.invoice_data.vat_number)} · ${esc(o.invoice_data.company)}</div>`:''}</div>
      ${statusBadge(o.status)}
    </div>
    <div class="orderActions">
      <a class="btn ghost" href="/ordine.html?id=${encodeURIComponent(o.id)}">Dettagli</a>
      <button class="btn yellow" type="button" data-edit="${esc(o.id)}">Modifica</button>
      <select class="btn ghost" data-status="${esc(o.id)}">
        <option value="Il corriere non è ancora partito" ${normalizeStatus(o.status)==='Il corriere non è ancora partito'?'selected':''}>Il corriere non è ancora partito</option>
        <option value="Il corriere ha visto l'ordine e sta arrivando" ${normalizeStatus(o.status).includes('ha visto')?'selected':''}>Il corriere ha visto l'ordine e sta arrivando</option>
        <option value="in consegna" ${normalizeStatus(o.status)==='in consegna'?'selected':''}>In consegna</option>
        <option value="consegnato!" ${normalizeStatus(o.status)==='consegnato!'?'selected':''}>Consegnato</option>
        <option value="annullato" ${normalizeStatus(o.status)==='annullato'?'selected':''}>Annullato</option>
      </select>
    </div>
  </article>`).join(''):'<div class="card empty">Nessun ordine trovato.</div>';

  document.querySelectorAll('[data-status]').forEach(s=>s.onchange=()=>changeStatus(s));
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEditOrder(b.dataset.edit));
}

function openEditOrder(id){
  const order=orders.find(o=>String(o.id)===String(id));
  if(!order)return;
  editingId=id;
  el('editOrderId').textContent=`Ordine #${order.id}`;
  el('editCustomerReference').value=order.customer_reference||'';
  el('editPickup').value=order.pickup_address||'';
  el('editDelivery').value=order.delivery_address||'';
  el('editSenderName').value=order.sender_name||'';
  el('editSenderPhone').value=order.sender_phone||'';
  el('editReceiverName').value=order.receiver_name||'';
  el('editReceiverPhone').value=order.receiver_phone||'';
  el('editSlot').value=order.delivery_slot||'';
  el('editPrice').value=Number(order.price||0).toFixed(2);
  el('editPayment').value=order.payment_status||'pending';
  el('editPackage').value=order.package_description||'';
  el('editOrderStatus').textContent='';
  el('editOrderStatus').className='';
  el('editOrderModal').classList.add('show');
}

async function saveOrderChanges(e){
  e.preventDefault();
  if(!editingId)return;
  const price=Number(String(el('editPrice').value).replace(',','.'));
  if(!Number.isFinite(price)||price<0){el('editOrderStatus').textContent='Inserisci un prezzo valido.';el('editOrderStatus').className='error';return}
  const payload={customer_reference:el('editCustomerReference').value.trim()||null,pickup_address:el('editPickup').value.trim(),delivery_address:el('editDelivery').value.trim(),sender_name:el('editSenderName').value.trim(),sender_phone:el('editSenderPhone').value.trim(),receiver_name:el('editReceiverName').value.trim(),receiver_phone:el('editReceiverPhone').value.trim(),delivery_slot:el('editSlot').value.trim(),price:Number(price.toFixed(2)),payment_status:el('editPayment').value,package_description:el('editPackage').value.trim()};
  if(!payload.pickup_address||!payload.delivery_address){el('editOrderStatus').textContent='Gli indirizzi di partenza e destinazione sono obbligatori.';el('editOrderStatus').className='error';return}
  const saveBtn=el('saveOrderBtn');saveBtn.disabled=true;el('editOrderStatus').textContent='Salvataggio...';el('editOrderStatus').className='muted';
  const{error}=await db.from('orders').update(payload).eq('id',editingId);saveBtn.disabled=false;
  if(error){el('editOrderStatus').textContent=error.message||'Errore durante il salvataggio.';el('editOrderStatus').className='error';return}
  el('editOrderStatus').textContent='Modifiche salvate.';el('editOrderStatus').className='success';setTimeout(()=>el('editOrderModal').classList.remove('show'),350);editingId=null;await load();
}

async function changeStatus(sel){
  const id=sel.dataset.status,old=orders.find(o=>String(o.id)===String(id))?.status;
  if(sel.value==='consegnato!'){pendingId=id;el('deliveredToInput').value='';el('deliveredModal').classList.add('show');return}
  try{const{data:s}=await db.auth.getSession(),r=await fetch('/api/update-order-status',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.session?.access_token},body:JSON.stringify({order_id:id,status:sel.value})}),j=await parseApiJson(r);if(!r.ok)throw Error(j.error||'Errore cambio stato');await load()}catch(err){alert(err.message);sel.value=old}
}

async function saveDelivered(e){
  e.preventDefault();const note=el('deliveredToInput').value.trim();if(!note)return;
  try{const{data:s}=await db.auth.getSession(),r=await fetch('/api/update-order-status',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.session?.access_token},body:JSON.stringify({order_id:pendingId,status:'consegnato!',delivered_to:note})}),j=await parseApiJson(r);if(!r.ok)throw Error(j.error||'Errore consegna');el('deliveredModal').classList.remove('show');pendingId=null;await load()}catch(err){el('deliveredStatus').textContent=err.message}
}

// Historical repricing: explicit admin preview and confirmation; no automatic mutation.
let airRepriceRows=[];
const airAllowed=new Set(['info@bull.bo.it','info@flowermarket.it']);
function airDistanceKm(a,b){const r=x=>x*Math.PI/180,lat1=r(a.lat),lat2=r(b.lat),dl=r(b.lng-a.lng),h=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dl/2)**2;return 12742*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)))}
function geocodeForAir(address){return new Promise((resolve,reject)=>{new google.maps.Geocoder().geocode({address,componentRestrictions:{country:'IT'}},(results,status)=>{if(status==='OK'&&results?.[0]?.geometry?.location){const l=results[0].geometry.location;resolve({lat:l.lat(),lng:l.lng()})}else reject(Error('Geocodifica: '+status))})})}
const airWait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function previewAirReprice(){
 const status=el('airStatus');airRepriceRows=[];el('airApply').disabled=true;el('airExport').disabled=true;el('airResults').textContent='';
 try{
  if(!window.google?.maps?.Geocoder)throw Error('Google Geocoder non disponibile');
  // Fetch every page: do not silently skip records when more than 1000 orders exist.
  const found=[];
  for(const email of airAllowed){for(let from=0;from<100000;from+=500){const {data,error}=await db.from('orders').select('id,user_email,created_at,pickup_address,delivery_address,price,payment_status,status').eq('user_email',email).gte('created_at','2026-10-08T00:00:00+02:00').order('created_at',{ascending:true}).range(from,from+499);if(error)throw error;found.push(...(data||[]));if((data||[]).length<500)break;}}
  status.textContent=`Calcolo ${found.length} ordini…`;
  const cache=new Map();async function coords(address){if(!cache.has(address)){cache.set(address,await geocodeForAir(address));await airWait(90)}return cache.get(address)}
  for(const [i,o] of found.entries()){
   const row={id:o.id,email:o.user_email,created_at:o.created_at,old:Number(o.price),payment:o.payment_status,status:o.status,km:null,price:null,error:''};
   try{if(!o.pickup_address||!o.delivery_address)throw Error('Indirizzo mancante');const a=await coords(o.pickup_address),b=await coords(o.delivery_address);row.km=airDistanceKm(a,b);row.price=Number(Math.max(8.99,row.km*.9).toFixed(2));}catch(e){row.error=e.message}
   airRepriceRows.push(row);status.textContent=`Elaborati ${i+1}/${found.length}`;
  }
  const valid=airRepriceRows.filter(r=>r.price!==null),failed=airRepriceRows.length-valid.length;
  const total=valid.reduce((n,r)=>n+r.price-r.old,0);
  status.textContent=`${valid.length} calcolati, ${failed} errori. Differenza totale: ${euro(total)}. Controlla CSV prima di confermare.`;
  el('airResults').innerHTML='<table style="width:100%"><thead><tr><th>Cliente</th><th>Ordine</th><th>Vecchio</th><th>Nuovo</th><th>Km aria</th><th>Esito</th></tr></thead><tbody>'+airRepriceRows.map(r=>`<tr><td>${esc(r.email)}</td><td>${esc(r.id)}</td><td>${euro(r.old)}</td><td>${r.price===null?'—':euro(r.price)}</td><td>${r.km===null?'—':r.km.toFixed(2)}</td><td>${esc(r.error||'OK')}</td></tr>`).join('')+'</tbody></table>';
  el('airExport').disabled=!airRepriceRows.length;el('airApply').disabled=!valid.length;
 }catch(e){status.textContent='Errore: '+e.message}
}
function exportAirReprice(){const lines=[['id','email','created_at','old_price','new_price','km_air','error'],...airRepriceRows.map(r=>[r.id,r.email,r.created_at,r.old,r.price??'',r.km??'',r.error])];const csv=lines.map(a=>a.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='controllo_ricalcolo_aria_2026-10-08.csv';a.click();URL.revokeObjectURL(url)}
async function applyAirReprice(){
 const valid=airRepriceRows.filter(r=>r.price!==null);
 if(!valid.length||!confirm(`Confermi la modifica del prezzo di ${valid.length} ordini? Prima scarica il CSV per archivio.`))return;
 el('airApply').disabled=true;let updated=0,failed=[];
 for(const row of valid){
  // Compare old price and account to prevent overwriting concurrent changes.
  const {data,error}=await db.from('orders').update({price:row.price}).eq('id',row.id).eq('user_email',row.email).eq('price',row.old).gte('created_at','2026-10-08T00:00:00+02:00').select('id');
  if(error||!data?.length)failed.push(row.id+': '+(error?.message||'prezzo modificato nel frattempo'));else updated++;
  el('airStatus').textContent=`Aggiornati ${updated}/${valid.length}, errori ${failed.length}`;
 }
 el('airStatus').textContent=`Completato: ${updated} aggiornati. ${failed.length} non aggiornati. ${failed.slice(0,8).join('; ')}`;
 airRepriceRows=[];await load();
}
