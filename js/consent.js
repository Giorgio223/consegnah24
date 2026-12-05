(() => {
  'use strict';
  const ID='G-TMEREECGZ7',KEY='consegna_consent_v1',MAX=180*86400000;
  const strings={
    it:['Preferenze cookie','Utilizziamo strumenti necessari al servizio e, solo con il tuo consenso, Google Analytics per misurare le visite. Nessuna pubblicità personalizzata.','Solo necessari','Accetta analytics','Cookie Policy','Impostazioni cookie'],
    en:['Cookie preferences','We use essential storage for the service and, only with your consent, Google Analytics to measure visits. No personalised advertising.','Essential only','Accept analytics','Cookie policy','Cookie settings'],
    ru:['Настройки cookies','Мы используем необходимое хранение для работы сайта и, только с вашего согласия, Google Analytics для статистики посещений. Без персонализированной рекламы.','Только необходимые','Принять аналитику','Политика cookies','Настройки cookies'],
    fr:['Préférences cookies','Nous utilisons des outils nécessaires au service et, avec votre consentement uniquement, Google Analytics pour mesurer les visites. Aucune publicité personnalisée.','Essentiels uniquement','Accepter les statistiques','Politique cookies','Paramètres cookies'],
    es:['Preferencias de cookies','Usamos almacenamiento necesario y, solo con tu consentimiento, Google Analytics para medir visitas. Sin publicidad personalizada.','Solo necesarios','Aceptar analítica','Política de cookies','Ajustes de cookies'],
    de:['Cookie-Einstellungen','Wir verwenden notwendige Speichertechnologien und nur mit Ihrer Einwilligung Google Analytics zur Besuchsmessung. Keine personalisierte Werbung.','Nur notwendige','Analyse akzeptieren','Cookie-Richtlinie','Cookie-Einstellungen']
  };
  const t=strings[document.documentElement.lang]||strings.it;
  let choice=null,loaded=false;
  try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&Date.now()-v.time<MAX&&['yes','no'].includes(v.value))choice=v.value}catch{}
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){window.dataLayer.push(arguments)};
  const denied={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  window.gtag('consent','default',denied);
  // Do not load on routes containing order/session tokens or any query string.
  const eligible=!location.search&&!/^\/(admin|profilo|ordine|tracking|api)(?:[./]|$)/i.test(location.pathname);
  function enable(){
    if(!eligible||loaded)return;
    loaded=true;window['ga-disable-'+ID]=false;
    window.gtag('consent','update',{...denied,analytics_storage:'granted'});
    window.gtag('js',new Date());
    let ref='';try{const u=new URL(document.referrer);ref=u.origin+(u.origin===location.origin&&!/^\/(admin|profilo|ordine|tracking|api)(?:[./]|$)/i.test(u.pathname)?u.pathname:'/')}catch{}
    window.gtag('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:ref,cookie_expires:15552000,cookie_update:false});
    window.gtag('event','page_view',{page_location:location.origin+location.pathname,page_referrer:ref,page_title:document.title});
    const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.append(script);
  }
  function disable(){
    window['ga-disable-'+ID]=true;
    if(loaded)window.gtag('consent','update',denied);
    for(const row of document.cookie.split(';')){const k=row.split('=')[0].trim();if(/^_ga(?:_|$)/.test(k)){for(const domain of ['', ';domain='+location.hostname,';domain=.consegnah24.it'])document.cookie=k+'=; Max-Age=0; path=/'+domain}}
  }
  window.consegnaAnalytics=(event,params={})=>{if(choice==='yes'&&loaded&&['quote_calculated','order_created','contact_click'].includes(event))window.gtag('event',event,params)};
  function decide(value){choice=value;try{localStorage.setItem(KEY,JSON.stringify({value,time:Date.now()}))}catch{};if(value==='yes'){if(loaded){window['ga-disable-'+ID]=false;window.gtag('consent','update',{...denied,analytics_storage:'granted'})}else enable()}else disable();document.getElementById('cookie-consent-panel')?.remove()}
  function show(){
    if(document.getElementById('cookie-consent-panel'))return;
    const box=document.createElement('section');box.id='cookie-consent-panel';box.className='cookie-panel';box.setAttribute('role','region');box.setAttribute('aria-label',t[0]);
    const title=document.createElement('h2');title.textContent=t[0];const body=document.createElement('p');body.textContent=t[1];const links=document.createElement('a');links.href='/cookie-policy.html';links.textContent=t[4];
    const actions=document.createElement('div');actions.className='cookie-actions';for(const [label,value] of [[t[2],'no'],[t[3],'yes']]){const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>decide(value);actions.append(button)}
    box.append(title,body,links,actions);document.body.append(box);
  }
  function init(){
    const settings=document.createElement('button');settings.type='button';settings.className='cookie-settings';settings.textContent=t[5];settings.onclick=show;
    const target=document.querySelector('footer')||document.body;target.append(settings);
    document.querySelectorAll('[data-cookie-settings]').forEach(b=>b.addEventListener('click',show));
    if(choice==='yes')enable();else{disable();if(choice===null)show()}
    document.addEventListener('click',e=>{const link=e.target.closest?.('a[href]');if(!link)return;const h=link.getAttribute('href');if(h.startsWith('tel:')||h.startsWith('https://wa.me/'))window.consegnaAnalytics('contact_click',{channel:h.startsWith('tel:')?'phone':'whatsapp'})});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
