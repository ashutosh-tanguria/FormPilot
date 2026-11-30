import { build } from 'esbuild';
import {cp,mkdir,rm} from 'node:fs/promises';
const out='dist-langgraph';await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});await cp('../chrome-edge',out,{recursive:true});
try{await build({entryPoints:['engine.ts'],outfile:out+'/engine.js',bundle:true,platform:'browser',format:'esm',target:'chrome120',minify:true,define:{'process.env.NODE_ENV':'"production"'}});}catch(e){await rm(out,{recursive:true,force:true});throw e;}
console.log('Experimental LangGraph build created. Test MV3 CSP and runtime behavior before distributing.');
