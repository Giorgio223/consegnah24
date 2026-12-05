from pathlib import Path
from html import escape as e
import json, re, unicodedata
from xml.etree.ElementTree import Element, SubElement, tostring
ROOT=Path(__file__).resolve().parent.parent
BASE='https://www.consegnah24.it'
def slug(s):
    return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()).strip('-')
groups={}
for block in (ROOT/'seo/topics.txt').read_text().strip().split('\n\n'):
    name,*lines=block.splitlines()
    groups[name]=[]
    for line in lines:
        title,intro,step,risk=line.split('|')
        heading='Consegne a Milano: '+title if name=='Zone di Milano' else title+(' a Milano' if 'Milano' not in title and name in ['Tipi di consegna','Aziende e professionisti'] else '')
        path='/guide/'+slug(heading)+'.html'
        groups[name].append(dict(title=title,heading=heading,path=path,intro=intro,step=step,risk=risk,group=name))
rows=[r for g in groups.values() for r in g]
assert len(rows)==len({r['path'] for r in rows})==100
def link(r):return f'<a href="{r["path"]}">{e(r["title"])}</a>'
footer='<footer class="seo-footer" id="guide"><div class="shell"><h2>Guide alle consegne a Milano</h2><p>Scopri come organizzare un ritiro e una consegna: quartieri, esigenze, prezzi e istruzioni pratiche. La copertura e la disponibilità si verificano nel preventivo.</p><nav aria-label="Guide alle consegne" class="seo-footer-grid">'+''.join(f'<details><summary>{e(g)} <span>20 guide</span></summary><ul>'+''.join(f'<li>{link(r)}</li>' for r in rs)+'</ul></details>' for g,rs in groups.items())+'</nav><p class="seo-footer-end"><a href="/">Consegna24</a> · <a href="/#calcola">Calcola la tua consegna</a></p></div></footer>'
(ROOT/'guide').mkdir(exist_ok=True)
for r in rows:
    path=ROOT/r['path'].lstrip('/')
    group=groups[r['group']]; idx=group.index(r)
    related=[group[(idx+j)%len(group)] for j in (1,2,3)]
    cross=[rs[(idx*3)%len(rs)] for g,rs in groups.items() if g!=r['group']]
    title=r['heading']+' | Consegna24'
    desc=r['intro']
    url=BASE+r['path']
    schema={'@context':'https://schema.org','@type':'WebPage','name':r['heading'],'description':desc,'url':url,'inLanguage':'it','isPartOf':{'@type':'WebSite','name':'Consegna24','url':BASE+'/'},'breadcrumb':{'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':1,'name':'Home','item':BASE+'/'},{'@type':'ListItem','position':2,'name':r['heading'],'item':url}]}}
    html=f'''<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(desc,quote=True)}"><meta name="robots" content="index, follow"><link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:locale" content="it_IT"><meta property="og:title" content="{e(title,quote=True)}"><meta property="og:description" content="{e(desc,quote=True)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}/assets/duomo-h24.jpg">
<link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/css/style.css"><link rel="stylesheet" href="/css/seo.css">
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script></head><body>
<header class="topbar"><div class="shell"><a class="brand" href="/"><span class="logo">h24</span>Consegna24</a><nav class="nav" aria-label="Navigazione"><a href="/#guide">Guide</a><a class="primary" href="/#calcola">Preventivo</a></nav></div></header>
<main class="shell seo-main"><nav class="seo-breadcrumb" aria-label="Percorso"><a href="/">Home</a> / <a href="/#guide">Guide</a> / {e(r['title'])}</nav>
<article class="seo-article"><div class="seo-hero"><div><span class="eyebrow">{e(r['group'])} · Milano</span><h1>{e(r['heading'])}</h1><p>{e(r['intro'])}</p><a class="seo-cta" href="/#calcola">Calcola il preventivo <span aria-hidden="true">→</span></a></div><div class="seo-hero-image" aria-hidden="true"></div></div>
<section class="seo-panel"><h2>Come organizzare il ritiro e la consegna</h2><ul><li>{e(r['step'])}</li><li>{e(r['risk'])}</li><li>Inserisci i due indirizzi reali, controlla il riepilogo e scegli una data e una fascia oraria.</li></ul></section>
<section class="seo-panel"><h2>Prezzo, disponibilità e conferma</h2><p>Consegna24 propone consegne urbane in auto. Il calcolatore mostra una stima in base al percorso e alla tariffa applicabile; l'importo va verificato nel riepilogo dopo l'accesso. La guida non costituisce una conferma di copertura, accettazione di un oggetto o tempo garantito.</p><p>Per completare la richiesta servono i recapiti di mittente e destinatario, una descrizione dell'oggetto e la fascia oraria. Dopo la conferma puoi consultare gli aggiornamenti dell'ordine dal profilo.</p><a href="/#calcola">Apri il calcolatore di consegna</a></section>
<section class="seo-panel"><h2>Guide correlate</h2><ul class="seo-related">{"".join(f'<li>{link(x)}</li>' for x in related+cross)}</ul></section></article></main>
<footer class="seo-footer"><div class="shell"><p><a href="/">Consegna24</a> · <a href="/#guide">Tutte le 100 guide alle consegne a Milano</a> · <a href="/#calcola">Preventivo</a></p></div></footer></body></html>'''
    path.write_text(html,encoding='utf-8')
home=ROOT/'index.html'
html=home.read_text()
html=re.sub(r'<!-- SEO-GUIDES-START -->.*?<!-- SEO-GUIDES-END -->','',html,flags=re.S)
if '<link rel="stylesheet" href="/css/seo.css">' not in html:
    html=html.replace('</head>','<link rel="canonical" href="'+BASE+'/"><meta name="robots" content="index, follow"><link rel="stylesheet" href="/css/seo.css"></head>',1)
html=html.replace('</main>','</main><!-- SEO-GUIDES-START -->'+footer+'<!-- SEO-GUIDES-END -->',1)
home.write_text(html)
xml=Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
for loc in [BASE+'/']+[BASE+r['path'] for r in rows]:
    SubElement(SubElement(xml,'url'),'loc').text=loc
(ROOT/'sitemap.xml').write_bytes(b'<?xml version="1.0" encoding="UTF-8"?>\n'+tostring(xml,encoding='utf-8')+b'\n')
print(f'Generated {len(rows)} guides, {len(rows)+1} sitemap URLs')
