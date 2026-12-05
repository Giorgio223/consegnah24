from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
for p in root.rglob('*.html'):
 rel=p.relative_to(root)
 if rel.parts[0] not in ('it','en','fr','es','de','ru','guide') and rel.as_posix() not in ('index.html','faq.html','contatti.html','cookie-policy.html','privacy-policy.html','termini-e-condizioni.html'):continue
 s=p.read_text()
 if '/js/consent.js' not in s:
  s=s.replace('</head>','<link rel="stylesheet" href="/css/consent.css"><script defer src="/js/consent.js"></script></head>',1)
  p.write_text(s)
