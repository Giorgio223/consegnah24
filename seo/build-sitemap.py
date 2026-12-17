from pathlib import Path
import re,xml.etree.ElementTree as E
root=Path(__file__).resolve().parent.parent
base='https://www.consegnah24.it'
ns='http://www.sitemaps.org/schemas/sitemap/0.9'; x='http://www.w3.org/1999/xhtml'
E.register_namespace('',ns);E.register_namespace('xhtml',x)
tree=E.Element('{'+ns+'}urlset')
seen=set()
for p in sorted(root.rglob('*.html')):
 rel=p.relative_to(root)
 if rel.parts[0] not in ('it','en','fr','es','de','ru','guide','blog') and rel.as_posix() not in ('index.html','faq.html','contatti.html'):continue
 s=p.read_text()
 if re.search(r'<meta\s+name="robots"\s+content="[^"]*noindex',s,re.I):continue
 m=re.search(r'<link rel="canonical" href="([^"]+)"',s)
 if not m:continue
 url=m[1];expected=base+'/'+(rel.as_posix()[:-10] if rel.name=='index.html' else rel.as_posix())
 if url!=expected or url in seen:raise ValueError((p,url,expected))
 seen.add(url);el=E.SubElement(tree,'{'+ns+'}url');E.SubElement(el,'{'+ns+'}loc').text=url
 for lang,href in re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"',s):
  E.SubElement(el,'{'+x+'}link',{'rel':'alternate','hreflang':lang,'href':href})
(root/'sitemap.xml').write_bytes(E.tostring(tree,encoding='utf-8',xml_declaration=True))
print('Sitemap URLs:',len(seen))
