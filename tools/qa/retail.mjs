import { chromium } from "playwright";
import {execFileSync} from "node:child_process";
import path from "node:path";
import assert from "node:assert/strict";
const ctx=await chromium.launchPersistentContext("",{executablePath:"/usr/bin/google-chrome",headless:false,ignoreDefaultArgs:["--disable-extensions"],args:["--ozone-platform=x11","--no-first-run","--disable-default-apps"]});
const key=(...a)=>execFileSync("xdotool",a);
try{
 const p=ctx.pages()[0];p.setDefaultTimeout(8000);
 await p.goto("chrome://extensions/");
 await p.locator("#devMode").first().click();
 await p.locator("#loadUnpacked").click({noWaitAfter:true});
 await p.waitForTimeout(1700);console.log(execFileSync("xwininfo",["-root","-tree"]).toString().slice(0,720));
 key("search","--onlyvisible","--name","Select.*[Ff]older|[Ee]xtension [Dd]irectory|[Oo]pen [Ff]older","windowfocus");key("key","ctrl+l");key("type","--delay","5",path.resolve("chrome-edge")+"/");key("key","Return");
 await p.waitForTimeout(900);key("key","Return");await p.waitForTimeout(1800);
 const item=p.locator("extensions-item").filter({hasText:"FormPilot"}).first();await item.waitFor();
 const id=await item.getAttribute("id");assert(id);console.log("Installed",await item.locator("#name").innerText());
 await p.goto("chrome-extension://"+id+"/settings.html");
 await p.getByLabel("Full name",{exact:true}).fill("Test Name");await p.getByText("Save changes",{exact:true}).click();await p.waitForTimeout(400);
 await p.route("https://demo.test/**",r=>r.fulfill({contentType:"text/html",body:"<form><label>Full name<input></label></form>"}));await p.goto("https://demo.test/");
 key("key","alt+shift+f");await p.waitForTimeout(900);key("key","Tab","Tab","Return");await p.waitForTimeout(1400);
 assert.equal(await p.locator("input").inputValue(),"Test Name");console.log("Native local fill passed");
}finally{await ctx.close()}
