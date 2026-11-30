import pathlib,json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]; EXT=ROOT/'src'; results=[]
def check(name,cond):
 results.append({'test':name,'pass':bool(cond)});assert cond,name
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/lib/chromium/chromium',headless=True,args=['--no-sandbox']); c=b.new_context();p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script('''window.browser={runtime:{getManifest:()=>({browser_specific_settings:{gecko:{}}}),getURL:p=>location.origin+'/'+p,sendMessage:async()=>({ok:true,frames:[{frameId:0,doc:'d',url:'https://example.org/form',fields:[{id:'x',label:'Full name',kind:'text',options:[],review:false,occupied:false,required:true}],skipped:[]}],errors:[]})},storage:{local:{get:async()=>({}),set:async()=>{},remove:async()=>{},clear:async()=>{}}},permissions:{contains:async()=>false,request:async()=>true,remove:async()=>true},tabs:{query:async()=>[{id:1,url:'https://example.org/form'}],create:async()=>{}}};''')
 def route(r):
  name=r.request.url.split('?')[0].rsplit('/',1)[-1];f=EXT/name
  if f.is_file():r.fulfill(path=str(f),content_type={'html':'text/html','js':'application/javascript','css':'text/css'}.get(f.suffix[1:],'application/octet-stream'))
  else:r.fulfill(status=404,body='not found')
 p.route('http://localhost:8765/**',route)
 p.goto('http://localhost:8765/workspace.html?tab=1');p.locator('#activeProfile option').first.wait_for(state='attached',timeout=5000)
 check('workspace starts with Firefox API mock',not errors);p.locator('[data-page=profiles]').click();p.locator('#facts').fill('Full name: Sample Person');p.locator('#saveProfile').click();p.get_by_text('Profile saved locally.').wait_for();check('profile save',True);p.locator('[data-page=review]').click();p.locator('#scan').click();p.get_by_text('Full name',exact=True).wait_for();p.locator('#generate').click();p.get_by_text('Processed 1/1. 0 provider request(s).',exact=False).wait_for();check('local exact draft without consent',p.locator('.answer').input_value()=='Sample Person');p.locator('[data-page=settings]').click();check('Firefox consent controls visible',p.locator('#firefoxConsent').is_visible());p.locator('#grantData').click();p.get_by_text('AI data permissions enabled. Per-run approval still required.').wait_for();check('consent interaction',True);p.locator('#theme').click();check('dark mode',p.locator('html').get_attribute('data-theme')=='dark');check('support link visible',p.locator('.support a').is_visible());check('no JS errors',not errors);b.close()
print(json.dumps(results,indent=2));(ROOT.parent/'docs/ui-test-results.json').write_text(json.dumps(results,indent=2))
