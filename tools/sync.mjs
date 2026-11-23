import {cp} from 'node:fs/promises'
await cp('chrome-edge','firefox/src',{recursive:true,filter:p=>!p.endsWith('manifest.json')})
