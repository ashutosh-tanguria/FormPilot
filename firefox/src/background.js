// Privileged dispatcher; never accept commands from content scripts or web pages.
const api=globalThis.browser??globalThis.chrome;
const isFirefox=!!api.runtime.getManifest().browser_specific_settings?.gecko;
const trusted = async () => {if(api.storage.local.setAccessLevel) await api.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});};
api.runtime.onInstalled.addListener(details=>{trusted().catch(()=>{});if(details?.reason==='install')api.tabs.create({url:api.runtime.getURL('welcome.html')}).catch(()=>{});});
trusted().catch(()=>{});
const allowed = new Set(['scan','fill','undo','panel']);
api.runtime.onMessage.addListener((msg,sender,respond)=>{
 if(sender.id!==api.runtime.id || ![api.runtime.getURL('popup.html'),api.runtime.getURL('workspace.html')].includes((sender.url||'').split(/[?#]/)[0]) || !allowed.has(msg?.op) || !Number.isInteger(msg.tabId)) return;
 const task=(async()=>{
  const tab=await api.tabs.get(msg.tabId);
  if (!/^https?:\/\//.test(tab.url||'')) throw Error('Open an ordinary HTTP(S) form page and launch FormPilot from its toolbar icon.');
  if(msg.op==='scan'||msg.op==='panel') {
   let injected;
   try {injected=await api.scripting.executeScript({target:{tabId:msg.tabId,allFrames:true},files:['content.js']});}
   catch {injected=await api.scripting.executeScript({target:{tabId:msg.tabId},files:['content.js']});}
   if(msg.op==='panel') {await api.scripting.executeScript({target:{tabId:msg.tabId},func:()=>globalThis.__formPilot.panel()});return {ok:true};}
   const results=[]; const errors=[];
   for(const frame of injected){try {const [r]=await api.scripting.executeScript({target:{tabId:msg.tabId,frameIds:[frame.frameId]},func:()=>globalThis.__formPilot.scan()});results.push({frameId:frame.frameId,...r.result});}catch(e){errors.push(String(e.message));}}
   return {ok:true,frames:results,errors};
  }
  if (!Array.isArray(msg.groups)||msg.groups.length>100||msg.groups.some(g=>!Number.isInteger(g.frameId)||!Array.isArray(g.items)||g.items.length>500)) throw Error('Invalid fill request');
  const results=[];
  for(const g of msg.groups){try {const [r]=await api.scripting.executeScript({target:{tabId:msg.tabId,frameIds:[g.frameId]},func:(op,doc,items)=>globalThis.__formPilot[op](doc,items),args:[msg.op,g.doc,g.items]});results.push({frameId:g.frameId,...r.result});}catch(e){results.push({frameId:g.frameId,error:String(e.message)});}}
  return {ok:true,results};
 })().catch(e=>({ok:false,error:e.message||String(e)}));if(isFirefox)return task;task.then(respond);return true;
});
