import { compile } from "svelte/compiler";
import { build } from "esbuild";
import fs from "node:fs";
const app = compile(
  '<script>let name=$state("")</script><label>Full name<input bind:value={name}/></label><output>{name}</output>',
  { generate: "client" },
).js.code;
fs.mkdirSync(".qa", { recursive: true });
fs.writeFileSync(".qa/sv.js", app);
const code = `
import React from 'react'
import {createRoot} from 'react-dom/client'
import {createApp,h,ref} from 'vue'
import {mount} from 'svelte'
import App from './sv.js'
import '@angular/compiler'
import {Component,signal} from '@angular/core'
import {bootstrapApplication} from '@angular/platform-browser'
function Form(){const [name,set]=React.useState('');return <label>Full name<input value={name} onChange={e=>set(e.target.value)}/><output>{name}</output></label>}
createRoot(document.querySelector('#react')).render(<Form/>)
createApp({setup(){const name=ref('');return ()=>h('label',['Full name',h('input',{value:name.value,onInput:e=>name.value=e.target.value}),h('output',name.value)])}}).mount('#vue')
mount(App,{target:document.querySelector('#sv')})
class Demo{name=signal('')}
Component({selector:'ng-app',template:'<label>Full name<input [value]="name()" (input)="name.set($event.target.value)"><output>{{name()}}</output></label>'})(Demo)
bootstrapApplication(Demo)
`;
await build({
  nodePaths: [process.cwd() + "/tools/qa/node_modules"],
  stdin: { contents: code, loader: "jsx", resolveDir: process.cwd() + "/.qa" },
  bundle: true,
  platform: "browser",
  conditions: ["browser"],
  minify: true,
  outfile: ".qa/apps.js",
});
