from pathlib import Path
from html import escape as e
import json,re,xml.etree.ElementTree as E
root=Path(__file__).resolve().parent.parent
base='https://www.consegnah24.it'
rows=[]
for ln in (root/'seo/seasonal.tsv').read_text().splitlines():
 g,slug,title,intro,prep,limit,q,a=ln.split('|');rows.append(dict(g=g,slug=slug,title=title,intro=intro,prep=prep,limit=limit,q=q,a=a))
groups=list(dict.fromkeys(r['g'] for r in rows))
def u(r):return '/guide/'+r['slug']+'.html'
def link(r):return f'<a href="{u(r)}">{e(r["title"])}</a>'
contact='<section class="business-info" aria-label="Informazioni aziendali"><h2>Consegna24 · Contatti e dati aziendali</h2><p><strong>Titolare:</strong> Trotski Yahor<br><strong>Indirizzo:</strong> Via Arcivescovo Romilli, 13, 20139 Milano (MI), Italia<br><strong>P.IVA:</strong> IT14815430963 · <strong>Codice Fiscale:</strong> TRTYHR04D30Z139M<br><strong>Telefono:</strong> <a href="tel:+393806543765">+39 380 654 3765</a><br><strong>Email:</strong> <a href="mailto:amministrazione@consegnah24.it">amministrazione@consegnah24.it</a><br><strong>PEC (da verificare):</strong> <a href="mailto:amministrazione@consegnah24.it">amministrazione@consegnah24.it</a></p><p><a href="/contatti.html">Contatti e informazioni aziendali</a> · <a href="/faq.html">Domande frequenti</a></p></section>'
org={'@context':'https://schema.org','@type':'LocalBusiness','@id':base+'/#business','name':'Consegna24','url':base+'/','telephone':'+393806543765','email':'amministrazione@consegnah24.it','vatID':'IT14815430963','address':{'@type':'PostalAddress','streetAddress':'Via Arcivescovo Romilli, 13','postalCode':'20139','addressLocality':'Milano','addressRegion':'MI','addressCountry':'IT'},'areaServed':{'@type':'City','name':'Milano'},'description':'Consegne urbane in auto a Milano per aziende e privati; collaborazioni con fioristi e pasticcerie dal 2023.'}
def template(path,title,desc,body,structured):
 return f'<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)} | Consegna24</title><meta name="description" content="{e(desc,quote=True)}"><meta name="robots" content="index, follow"><link rel="canonical" href="{base+path}"><meta property="og:title" content="{e(title,quote=True)}"><meta property="og:description" content="{e(desc,quote=True)}"><meta property="og:url" content="{base+path}"><meta property="og:image" content="{base}/assets/duomo-h24.jpg"><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/css/style.css"><link rel="stylesheet" href="/css/seo.css"><script type="application/ld+json">{json.dumps(structured,ensure_ascii=False)}</script></head><body><header class="topbar"><div class="shell"><a class="brand" href="/"><span class="logo">h24</span>Consegna24</a><nav class="nav"><a href="/#guide">Guide</a><a class="primary" href="/#calcola">Preventivo</a></nav></div></header><main class="shell seo-main"><nav class="seo-breadcrumb"><a href="/">Home</a> / {e(title)}</nav>{body}</main><footer class="seo-footer"><div class="shell">{contact}</div></footer></body></html>'
faq=[]
for r in rows:
 faq.append((r['q'],r['a']))
 related=[x for x in rows if x['g']==r['g'] and x!=r][:5]
 sources=''
 if r['g']=='Mobilità urbana':
  sources='<p>Fonti ufficiali: <a href="https://www.comune.milano.it/argomenti/mobilita/area-c">Comune di Milano — Area C</a> · <a href="https://servizicrm.comune.milano.it/centro-supporto/KA-01615/Accesso-libero-Area-B-per-veicoli-ibridielettrici">Comune di Milano — Area B</a> · <a href="https://servizicrm.comune.milano.it/centro-supporto/KA-01161/Esenzione-ticket-Area-C-veicoli-elettrici-ibridi-e-disabili">Esenzioni Area C</a>.</p>'
 body=f'<article class="seo-article"><section class="seo-hero"><div><span class="eyebrow">{e(r["g"])} · Milano</span><h1>{e(r["title"])}</h1><p>{e(r["intro"])}</p><a class="seo-cta" href="/#calcola">Calcola il preventivo →</a></div><div class="seo-hero-image" aria-hidden="true"></div></section><section class="seo-panel"><h2>Preparare il ritiro</h2><p>{e(r["prep"])}</p><h2>Verificare compatibilità e disponibilità</h2><p>{e(r["limit"])}</p>{sources}<p>Indica partenza e destinazione nel calcolatore, controlla il prezzo applicabile e seleziona una fascia oraria. Gli ordini confermati sono consultabili dal profilo.</p></section><section class="seo-panel"><h2>Domanda frequente</h2><h3>{e(r["q"])}</h3><p>{e(r["a"])}</p><a href="/faq.html">Tutte le FAQ</a></section><section class="seo-panel"><h2>Guide correlate</h2><ul class="seo-related">{"".join("<li>"+link(x)+"</li>" for x in related)}</ul></section></article>'
 schema={'@context':'https://schema.org','@type':'WebPage','name':r['title'],'description':r['intro'],'url':base+u(r),'inLanguage':'it','publisher':{'@id':base+'/#business'}}
 (root/u(r)[1:]).write_text(template(u(r),r['title'],r['intro'],body,schema))
def qa_list(items):return ''.join(f'<details class="faq-item"><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q,a in items)
faqbody='<article class="seo-article seo-panel"><h1>Domande frequenti sulle consegne a Milano</h1><p>Risposte pratiche per aziende, fioristi, pasticcerie e clienti privati.</p>'+qa_list(faq)+'</article>'
faq_schema={'@context':'https://schema.org','@type':'FAQPage','mainEntity':[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in faq]}
(root/'faq.html').write_text(template('/faq.html','FAQ corriere e consegne a Milano','Risposte su consegne, prezzi, fiori, panettoni, Area B e Area C.',faqbody,faq_schema))
(root/'contatti.html').write_text(template('/contatti.html','Contatti Consegna24 Milano','Contatti e dati aziendali del servizio di consegne urbane Consegna24 a Milano.','<article class="seo-article seo-panel"><h1>Contatti e informazioni aziendali</h1><p>Collaboriamo con fioristi e pasticcerie dal 2023. Operiamo anche in centro, Area B, Area C, Duomo e Quadrilatero della Moda, con auto elettriche e nel rispetto delle regole di accesso.</p>'+contact+'</article>',org))
home=root/'index.html';s=home.read_text();s=re.sub(r'<!-- SEASONAL-HEAD -->.*?<!-- /SEASONAL-HEAD -->','',s,flags=re.S);s=s.replace('</head>','<!-- SEASONAL-HEAD --><script type="application/ld+json">'+json.dumps(org,ensure_ascii=False)+'</script><!-- /SEASONAL-HEAD --></head>',1)
s=re.sub(r'<!-- SEASONAL-HOME -->.*?<!-- /SEASONAL-HOME -->','',s,flags=re.S)
intro='<section class="shell seasonal-intro seo-panel"><h2>Corriere per aziende, fioristi e pasticcerie a Milano</h2><p>Dal 2023 collaboriamo con fioristi e pasticcerie per consegne urbane. Lavoriamo anche in Area B, Area C, centro, Duomo e Quadrilatero della Moda con auto elettriche, nel rispetto delle regole di accesso e delle condizioni del servizio.</p><p>Per San Valentino, Natale, consegne di fiori, panettoni, pandori, abbigliamento e piccoli colli: verifica disponibilità, formato e prezzo nel preventivo.</p><a class="seo-cta" href="/#calcola">Calcola il preventivo →</a> <a href="/contatti.html">Contattaci</a></section>'
s=s.replace('</main>', '<!-- SEASONAL-HOME -->'+intro+'<!-- /SEASONAL-HOME --></main>',1)
s=re.sub(r'<!-- SEASONAL-FOOTER -->.*?<!-- /SEASONAL-FOOTER -->','',s,flags=re.S)
section='<section class="seasonal-footer"><h2>Consegne speciali, festività e logistica urbana</h2><div class="seo-footer-grid">'+''.join(f'<details><summary>{e(g)}</summary><ul>'+''.join('<li>'+link(x)+'</li>' for x in rows if x['g']==g)+'</ul></details>' for g in groups)+'</div><h2>Domande frequenti</h2>'+qa_list(faq[:6])+'<p><a href="/faq.html">Tutte le domande frequenti</a></p>'+contact+'</section>'
s=s.replace('<p class="seo-footer-end">','<!-- SEASONAL-FOOTER -->'+section+'<!-- /SEASONAL-FOOTER --><p class="seo-footer-end">',1)
home.write_text(s)
ns='http://www.sitemaps.org/schemas/sitemap/0.9';E.register_namespace('',ns);E.register_namespace('xhtml','http://www.w3.org/1999/xhtml')
xml=E.parse(root/'sitemap.xml').getroot();existing={x.text for x in xml.findall('.//{*}loc')}
for path in [u(r) for r in rows]+['/faq.html','/contatti.html']:
 if base+path not in existing:E.SubElement(E.SubElement(xml,'{'+ns+'}url'),'{'+ns+'}loc').text=base+path
(root/'sitemap.xml').write_bytes(E.tostring(xml,encoding='utf-8',xml_declaration=True))
print('Total sitemap:',len(xml))
