from pathlib import Path
import json, re, html, xml.etree.ElementTree as E
root=Path(__file__).resolve().parent.parent
base='https://www.consegnah24.it'
esc=lambda s:html.escape(s,quote=True)
langs=json.loads((root/'seo/i18n.json').read_text())
data={}
for line in (root/'seo/international.tsv').read_text().splitlines():
 key,lang,title,intro,step,risk=line.split('|')
 data.setdefault(key,{})[lang]=(title,intro,step,risk)
assert all(set(v)==set(langs) for v in data.values())
italian={'urgent':'consegna-urgente-milano','documents':'consegna-documenti-a-milano','shops':'corriere-per-negozi-a-milano','flowers':'consegna-fiori-a-milano','scheduled':'consegna-programmata-milano','price':'quanto-costa-un-corriere-a-milano','tracking':'tracking-consegna-milano','coverage':'verificare-copertura-consegna-milano'}
def url(lang,key=None):
 if lang=='it' and key is None:return '/'
 if lang=='it' and key in italian:return '/guide/'+italian[key]+'.html'
 return '/'+lang+'/'+(key+'.html' if key else '')
def alt(key):return ''.join(f'<link rel="alternate" hreflang="{l}" href="{base+url(l,key)}">' for l in langs)+f'<link rel="alternate" hreflang="x-default" href="{base+url("it",key)}">'
def switch(lang,key):return '<nav class="language-switch" aria-label="'+esc(langs[lang]['lang'])+'">'+''.join(f'<a lang="{l}" hreflang="{l}" href="{url(l,key)}"'+(' aria-current="page"' if l==lang else '')+'>'+esc(t['name'])+'</a>' for l,t in langs.items())+'</nav>'
def cards(lang,exclude=None):
 return '<ul class="intl-cards">'+''.join(f'<li><a href="{url(lang,k)}"><strong>{esc(v[lang][0])}</strong><span>{esc(v[lang][1])}</span></a></li>' for k,v in data.items() if k!=exclude)+'</ul>'
def cta(t):return f'<a class="seo-cta" href="/#calcola">{esc(t["cta"])} →</a><p class="intl-note">{esc(t["booking"])}</p>'
for lang,t in langs.items():
 for key in [None,*data]:
  if lang=='it' and key is None:continue
  path=url(lang,key);p=root/(path[1:]+('index.html' if path.endswith('/') else ''));p.parent.mkdir(exist_ok=True)
  if lang=='it' and key in italian:
   old=root/'it'/(key+'.html')
   if old.exists():old.unlink()
   h=p.read_text();h=re.sub(r'<!-- I18N-ALT -->.*?<!-- /I18N-ALT -->','',h,flags=re.S);h=re.sub(r'<!-- I18N-SWITCH -->.*?<!-- /I18N-SWITCH -->','',h,flags=re.S)
   h=h.replace('</head>','<!-- I18N-ALT -->'+alt(key)+'<!-- /I18N-ALT --></head>',1).replace('<article class="seo-article">','<!-- I18N-SWITCH -->'+switch(lang,key)+'<!-- /I18N-SWITCH --><article class="seo-article">',1)
   p.write_text(h);continue
  title,intro,step,risk=data[key][lang] if key else (t['title'],t['intro'],'','')
  schema={'@context':'https://schema.org','@type':'WebPage','name':title,'description':intro,'inLanguage':lang,'url':base+path}
  body=f'<section class="seo-hero"><div><span class="eyebrow">Consegna24 · Milano</span><h1>{esc(title)}</h1><p>{esc(intro)}</p>{cta(t)}</div><div class="seo-hero-image" aria-hidden="true"></div></section>'
  body+=f'<section class="seo-panel"><h2>{esc(t["how"])}</h2><ul>'+''.join('<li>'+esc(x)+'</li>' for x in ([step,risk] if key else [t['step1'],t['step2'],t['step3']]))+'</ul></section>'
  body+=f'<section class="seo-panel"><h2>{esc(t["price"])}</h2><p>{esc(t["check"])}</p></section><section class="seo-panel"><h2>{esc(t["related"] if key else t["services"])}</h2>{cards(lang,key)}</section>'
  p.write_text(f'<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)} | Consegna24</title><meta name="description" content="{esc(intro)}"><meta name="robots" content="index, follow"><link rel="canonical" href="{base+path}">{alt(key)}<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(intro)}"><meta property="og:url" content="{base+path}"><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/css/style.css"><link rel="stylesheet" href="/css/seo.css"><script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script></head><body><header class="topbar"><div class="shell"><a class="brand" href="{url(lang)}"><span class="logo">h24</span>Consegna24</a><nav class="nav"><a class="primary" href="/#calcola">{esc(t["cta"])}</a></nav></div></header><main class="shell seo-main">{switch(lang,key)}{body}</main><footer class="seo-footer"><div class="shell">{switch(lang,key)}<p><a href="{url(lang)}">{esc(t["home"])}</a> · <a href="/#guide">{esc(t["more"])}</a></p></div></footer></body></html>')
home=root/'index.html';s=home.read_text();s=re.sub(r'<!-- INTERNATIONAL-HEAD -->.*?<!-- /INTERNATIONAL-HEAD -->','',s,flags=re.S);s=s.replace('</head>','<!-- INTERNATIONAL-HEAD -->'+alt(None)+'<!-- /INTERNATIONAL-HEAD --></head>',1)
s=re.sub(r'<!-- INTERNATIONAL-NAV -->.*?<!-- /INTERNATIONAL-NAV -->','',s,flags=re.S)
s=s.replace('</header>','</header><!-- INTERNATIONAL-NAV --><div class="shell intl-home-nav">'+switch('it',None)+'</div><!-- /INTERNATIONAL-NAV -->',1)
s=re.sub(r'<!-- INTERNATIONAL-FOOTER -->.*?<!-- /INTERNATIONAL-FOOTER -->','',s,flags=re.S)
s=s.replace('<nav aria-label="Guide alle consegne"','<!-- INTERNATIONAL-FOOTER --><section class="intl-footer-services"><h3>Servizi per aziende e privati</h3>'+cards('it')+switch('it',None)+'</section><!-- /INTERNATIONAL-FOOTER --><nav aria-label="Guide alle consegne"',1)
home.write_text(s)
ns='http://www.sitemaps.org/schemas/sitemap/0.9';E.register_namespace('',ns);E.register_namespace('xhtml','http://www.w3.org/1999/xhtml')
previous=E.parse(root/'sitemap.xml').getroot()
xml=E.Element('{'+ns+'}urlset')
def add(path,key=None,alternate=False):
 el=E.SubElement(xml,'{'+ns+'}url');E.SubElement(el,'{'+ns+'}loc').text=base+path
 if alternate:
  for l in [*langs,'x-default']:E.SubElement(el,'{http://www.w3.org/1999/xhtml}link',{'rel':'alternate','hreflang':l,'href':base+url('it' if l=='x-default' else l,key)})
for p in sorted((root/'guide').glob('*.html')):
 if p.stem not in italian.values():add('/guide/'+p.name)
for l in langs:
 add(url(l),alternate=True)
 for k in data:add(url(l,k),k,True)
existing={x.text for x in xml.findall('.//{*}loc')}
for el in previous:
 if el.find('{*}loc').text not in existing:xml.append(el)
(root/'sitemap.xml').write_bytes(E.tostring(xml,encoding='utf-8',xml_declaration=True))
print('URLs:',len(xml),'localized service pages:',len(data)*len(langs),'language landing pages:',len(langs))
