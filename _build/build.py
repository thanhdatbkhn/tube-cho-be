# Ghép các phần thành ../index.html:  python build.py
import os
d=os.path.dirname(os.path.abspath(__file__))
t=open(os.path.join(d,'tpl2.html'),encoding='utf-8').read()
for k,f in [('/*AUTH*/','part_auth.js'),('/*LOAD*/','part_load.js'),('/*PARENT*/','part_parent.js'),('/*INSTALL*/','part_install.js')]:
    t=t.replace(k,open(os.path.join(d,f),encoding='utf-8').read())
t=t.replace('__ICON__',open(os.path.join(d,'icon.b64')).read().strip())
open(os.path.join(d,'..','index.html'),'w',encoding='utf-8').write(t)
print('OK')
