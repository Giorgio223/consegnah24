const test=require('node:test'),assert=require('node:assert/strict'),inv=require('../js/invoice');
const ok={company:'Rossi Srl',vat_number:'IT 12345678903',address:'Via Torino 1',postal_code:'20123',city:'Milano',province:'mi',sdi_code:'abc1234'};
test('normalizza dati validi',()=>{const d=inv.parse(ok);assert.equal(d.vat_number,'12345678903');assert.equal(d.province,'MI');assert.equal(d.sdi_code,'ABC1234');assert.equal(d.pec,null);assert.equal(inv.parse({...ok,sdi_code:'',pec:'A@pec.it'}).pec,'a@pec.it')});
test('rifiuta dati errati',()=>{for(const bad of [{vat_number:'12345678904'},{vat_number:'00000000000'},{vat_number:'123'},{company:' '},{postal_code:'201'},{province:'M'},{sdi_code:''},{sdi_code:'123'},{pec:'x'},{tax_code:'ABC'},{address:''}])assert.throws(()=>inv.parse({...ok,...bad}),undefined,JSON.stringify(bad));assert.throws(()=>inv.parse(null))});
test('righe leggibili',()=>{assert.deepEqual(inv.rows(null),[]);assert.equal(inv.rows(inv.parse(ok)).length,4)});

// Creazione ordine sul server, con Supabase simulato.
const helpers=require('../lib/api-helpers');let inserted;
helpers.authUser=async()=>({id:'u',email:'a@b.it',created_at:'2026-11-01T00:00:00Z'});
helpers.getSingle=async()=>null;
helpers.rest=async(t,o)=>{inserted=o.body;return [{id:7}]};
const create=require('../lib/create-order');
const day=new Date(Date.now()+3*864e5).toISOString().slice(0,10);
const body={method:'card',km:5,expected_price:11.99,pickup_address:'a',delivery_address:'b',sender_name:'c',sender_phone:'1',receiver_name:'d',receiver_phone:'2',package_description:'e',weight_kg:1,date:day,from:'10:00',to:'14:00'};
async function call(extra){inserted=null;let out;const res={status(s){return{json(j){out={s,j};return out}}}};await create({method:'POST',body:{...body,...extra}},res);return out}
test('ordine senza fattura non usa la nuova colonna',async()=>{assert.equal((await call({})).s,201);assert.equal('invoice_data' in inserted,false)});
test('ordine con fattura',async()=>{for(const method of ['card','cash']){assert.equal((await call({method,invoice:ok})).s,201);assert.equal(inserted.invoice_data.vat_number,'12345678903')}});
test('fattura errata blocca l’ordine',async()=>{const r=await call({invoice:{...ok,vat_number:'1'}});assert.equal(r.s,400);assert.equal(inserted,null)});
