#!/usr/bin/env python3
# Builds frontend/assets/js/milan-app.js: every deferred script app.html used to load one by one,
# in the same order. Each source still runs as its own script (same globals, errors stay isolated).
# After editing any source listed in tools/app-bundle.list, run:  python3 tools/build-app-bundle.py
import re,json,hashlib,os,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FE=os.path.join(ROOT,'frontend'); JS=os.path.join(FE,'assets','js')
APP=os.path.join(FE,'app.html'); LST=os.path.join(ROOT,'tools','app-bundle.list'); OUT=os.path.join(JS,'milan-app.js')
h=open(APP,encoding='utf-8').read()
TAG=re.compile(r'<script\b[^>]*\bsrc="/assets/js/([A-Za-z0-9._-]+\.js)(?:\?[^"]*)?"[^>]*>\s*</script>[ \t]*\n?')
if os.path.exists(LST):
  files=[l.strip() for l in open(LST) if l.strip()]
else:
  files=[]
  for m in TAG.finditer(h):
    tag,name=m.group(0),m.group(1)
    if name=='milan-app.js' or not re.search(r'\bdefer\b',tag) or re.search(r'\basync\b',tag): continue
    src=open(os.path.join(JS,name),encoding='utf-8').read()
    if 'currentScript' in src: print('  kept separate (uses currentScript):',name); continue
    if name not in files: files.append(name)
  open(LST,'w').write('\n'.join(files)+'\n')
parts=[{'n':n,'c':open(os.path.join(JS,n),encoding='utf-8').read()} for n in files]
code=('/* MILAN-APP bundle - built by tools/build-app-bundle.py. Do not edit here: edit the source file and rebuild. */\n'
 '(function(){var S='+json.dumps(parts,ensure_ascii=False).replace('</','<\\/')+';'
 'var h=document.head||document.documentElement;for(var i=0;i<S.length;i++){var s=document.createElement("script");'
 's.text=S[i].c+"\\n//# sourceURL=/assets/js/"+S[i].n;h.appendChild(s)}})();\n')
open(OUT,'w',encoding='utf-8').write(code)
v=hashlib.sha1(code.encode()).hexdigest()[:8]
state={'first':True}
def drop(m):
  if m.group(1) in files:
    if state['first']:
      state['first']=False
      return '<script src="/assets/js/milan-app.js?v=%s" defer></script>\n' % v
    return ''
  return m.group(0)
h=TAG.sub(drop,h)
h=re.sub(r'(/assets/js/milan-app\.js\?v=)[0-9a-f]+',lambda m:m.group(1)+v,h)
open(APP,'w',encoding='utf-8').write(h)
print('  bundled %d files into milan-app.js (%d KB), v=%s' % (len(files),len(code)//1024,v))
