const {authUser,getSingle,rest,randomToken,sendError}=require('./api-helpers');
const {breakdown,weightFee}=require('../js/urgent-pricing');
const {parse:parseInvoice}=require('../js/invoice');
module.exports=async(req,res)=>{
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 try{
  const user=await authUser(req);
  if(!user?.email)return res.status(401).json({error:'Accesso richiesto'});
  const b=req.body||{};
  const fields=['pickup_address','delivery_address','sender_name','sender_phone','receiver_name','receiver_phone','package_description'];
  if(fields.some(k=>typeof b[k]!=='string'||!b[k].trim())||!['cash','card'].includes(b.method))return res.status(400).json({error:'Completa tutti i dati.'});
  const km=Number(b.km);
  if(!Number.isFinite(km)||km<=0)return res.status(400).json({error:'Distanza non valida.'});
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.to)||b.to===b.from)return res.status(400).json({error:'Fascia oraria non valida.'});
  const tariff=await getSingle('client_tariffs',{select:'tariff_mode',user_id:'eq.'+user.id},{maybe:true});
  const legacy=['info@bull.bo.it','info@flowermarket.it'].includes(user.email.toLowerCase())||(tariff?.tariff_mode|| (Date.parse(user.created_at)<Date.parse('2026-07-12T14:57:29Z')?'storico':'piena'))==='storico';
  let fees;
  try{fees=breakdown(b.date,b.from,b.to);fees.weight=weightFee(b.weight_kg);fees.total+=fees.weight}catch(e){return res.status(400).json({error:e.message})}
  let invoice=null;
  if(b.invoice){try{invoice=parseInvoice(b.invoice)}catch(e){return res.status(400).json({error:e.message})}}
  const base=legacy?Math.max(8.99,km*.9):11.99+Math.max(0,km-10);
  const price=Number((base+fees.total).toFixed(2));
  if(Math.round(Number(b.expected_price)*100)!==Math.round(price*100))return res.status(409).json({error:'Il prezzo è cambiato. Controlla il totale e conferma nuovamente.',price,fees});
  const data=await rest('orders',{method:'POST',prefer:'return=representation',body:{...Object.fromEntries(fields.map(k=>[k,b[k].trim()])),package_description:'Peso totale: '+Number(b.weight_kg)+' kg | '+b.package_description.trim(),user_email:user.email,customer_reference:String(b.customer_reference||'').trim().slice(0,80)||null,delivery_slot:b.date+' | '+b.from+' - '+b.to+(b.to<b.from?' (+1 giorno)':''),price,status:'Il corriere non è ancora partito',payment_status:b.method==='cash'?'cash_on_delivery':'pending',tracking_token:randomToken(),...(invoice?{invoice_data:invoice}:{})}});
  return res.status(201).json({id:data[0].id});
 }catch(e){return sendError(res,e)}
};
