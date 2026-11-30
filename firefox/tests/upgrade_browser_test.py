from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]; out=[]
def check(name,ok):
 out.append({'test':name,'pass':bool(ok)});assert ok,name
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/lib/chromium/chromium',headless=True,args=['--no-sandbox']);p=b.new_page();p.set_content('''<form><fieldset><legend>Skills</legend><label><input type="checkbox">Python</label><label><input type="checkbox">React</label></fieldset><label><input type="checkbox">Newsletter subscription</label><div role="combobox" aria-label="City" aria-controls="cities">Choose city</div><div role="listbox" id="cities"><div role="option" aria-selected="false">Delhi</div><div role="option" aria-selected="false">Mumbai</div></div><button type="submit">Submit</button></form><script>window.submits=0;document.querySelector('form').onsubmit=e=>{e.preventDefault();window.submits++};document.querySelectorAll('[role=option]').forEach(x=>x.onclick=()=>document.querySelectorAll('[role=option]').forEach(y=>y.setAttribute('aria-selected',String(x===y))));</script>''');p.evaluate((root/'src/content.js').read_text());s=p.evaluate('()=>__formPilot.scan()');d={x['label']:x for x in s['fields']};
 def fill(f,v):return p.evaluate('([doc,i])=>__formPilot.fill(doc,[i])',[s['doc'],{'id':f['id'],'value':v}])['items'][0]['status']
 check('ordinary group classified as low risk',not d['Skills']['review']);check('subscription stays review-only',d['Newsletter subscription']['review']);check('subscription not auto-filled',fill(d['Newsletter subscription'],True)=='failed');check('ordinary choices auto-fill',fill(d['Skills'],[x['id'] for x in d['Skills']['options']])=='filled');check('linked visible ARIA listbox discovered',len(d['City']['options'])==2);check('ARIA option clicked and verified',fill(d['City'],d['City']['options'][1]['id'])=='filled');check('no submit triggered',p.evaluate('window.submits')==0);b.close()
(root.parent/'docs/upgrade-browser-results.json').write_text(json.dumps(out,indent=2));print(json.dumps(out))
