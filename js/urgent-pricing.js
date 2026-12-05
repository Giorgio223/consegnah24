(function(root){
  const zone='Europe/Rome', formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function parts(t){return Object.fromEntries(formatter.formatToParts(new Date(t)).map(p=>[p.type,p.value]))}
  function local(t){const p=parts(t);return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute}
  function start(date,time,now=Date.now()){
    const target=date+'T'+time;
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(target))throw Error('Data o ora non valida.');
    const utc=Date.parse(target+'Z');
    if(!Number.isFinite(utc))throw Error('Data o ora non valida.');
    const matches=[utc-3600000,utc-7200000].filter(t=>local(t)===target);
    if(!matches.length)throw Error('Orario non valido a Milano.');
    const t=matches.find(t=>t>=now)??matches[0];
    if(t<now)throw Error('L’orario iniziale non può essere nel passato.');
    return t;
  }
  function fee(date,time,now=Date.now()){return start(date,time,now)-now<=3600000?20:0}
  function breakdown(date,from,to,now=Date.now()){
    const t=start(date,from,now);
    const mins=v=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('Orario non valido.');return Number(v.slice(0,2))*60+Number(v.slice(3))};
    const duration=(mins(to)-mins(from)+1440)%1440;
    if(!duration)throw Error('Scegli due orari diversi.');
    const urgent=t-now<=3600000?20:0,window=duration<=30?10:duration<=60?5:0;
    return {urgent,window,duration,total:urgent+window};
  }
  function weightFee(kg){
    if(kg===null||kg===undefined||String(kg).trim()==='')throw Error('Indica il peso totale dei colli.');
    const n=Number(kg);
    if(!Number.isFinite(n)||n<=0||n>30)throw Error('Il peso totale deve essere maggiore di 0 e non superare 30 kg.');
    return Math.round(Math.max(0,n-10)*300)/100;
  }
  const api={local,start,fee,breakdown,weightFee};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UrgentPricing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
