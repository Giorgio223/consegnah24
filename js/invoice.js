// Dati di fatturazione: stessa verifica nel browser e sul server.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.InvoiceData=factory()})(typeof self!=='undefined'?self:this,function(){
  const clean=(v,max)=>String(v??'').trim().replace(/\s+/g,' ').slice(0,max);
  const compact=v=>String(v??'').replace(/[\s.\-]/g,'').toUpperCase();

  function validVat(vat){
    if(!/^\d{11}$/.test(vat)||/^0+$/.test(vat))return false;
    let sum=0;
    for(let i=0;i<11;i++){let n=Number(vat[i]);if(i%2===1){n*=2;if(n>9)n-=9}sum+=n}
    return sum%10===0;
  }

  // Restituisce i dati normalizzati oppure genera un errore leggibile dal cliente.
  function parse(raw){
    const b=raw&&typeof raw==='object'?raw:{};
    const d={
      company:clean(b.company,160),
      vat_number:compact(b.vat_number).replace(/^IT/,''),
      tax_code:compact(b.tax_code)||null,
      address:clean(b.address,160),
      postal_code:clean(b.postal_code,5),
      city:clean(b.city,80),
      province:clean(b.province,2).toUpperCase(),
      sdi_code:compact(b.sdi_code)||null,
      pec:clean(b.pec,160).toLowerCase()||null
    };
    if(!d.company)throw Error('Inserisci la ragione sociale.');
    if(!validVat(d.vat_number))throw Error('Partita IVA non valida: controlla le 11 cifre.');
    if(d.tax_code&&!/^(\d{11}|[A-Z0-9]{16})$/.test(d.tax_code))throw Error('Codice fiscale non valido.');
    if(!d.address||!d.city)throw Error('Inserisci l’indirizzo completo della sede legale.');
    if(!/^\d{5}$/.test(d.postal_code))throw Error('Il CAP deve avere 5 cifre.');
    if(!/^[A-Z]{2}$/.test(d.province))throw Error('Inserisci la sigla della provincia, ad esempio MI.');
    if(!d.sdi_code&&!d.pec)throw Error('Inserisci il codice SDI oppure la PEC.');
    if(d.sdi_code&&!/^[A-Z0-9]{7}$/.test(d.sdi_code))throw Error('Il codice SDI deve avere 7 caratteri.');
    if(d.pec&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.pec))throw Error('Indirizzo PEC non valido.');
    return d;
  }

  // Righe [etichetta, valore] da mostrare in ordine, admin e Telegram.
  function rows(d){
    if(!d)return [];
    return [['Ragione sociale',d.company],['Partita IVA',d.vat_number],['Codice fiscale',d.tax_code],['Sede legale',`${d.address}, ${d.postal_code} ${d.city} (${d.province})`],['Codice SDI',d.sdi_code],['PEC',d.pec]].filter(r=>r[1]);
  }
  return {parse,rows,validVat};
});
