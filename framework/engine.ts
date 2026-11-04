/** Experimental dependency-backed workflow. Requires npm install and a successful browser build.
 * The dependency-free release does NOT import this file. */
import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { Document } from '@langchain/core/documents';
import { z } from 'zod';
import { classify, retrieve, exactFact, validate, promptFor } from '../extension/engine.js';
export * from '../extension/engine.js';
const schema = z.object({value:z.union([z.string(),z.boolean(),z.array(z.string()),z.null()]),sources:z.array(z.string()).max(8),reason:z.string().optional()});
const GraphState = Annotation.Root({field:Annotation<any>(),profile:Annotation<any>(),settings:Annotation<any>(),category:Annotation<string>(),context:Annotation<any[]>(),answer:Annotation<any>(),feedback:Annotation<string>(),attempt:Annotation<number>()});
const noAnswer=(reason:string)=>({value:null,sources:[],reason,verified:false});
export async function runWorkflow(fields:any[],profile:any,settings:any,generate:any,{signal,onResult=()=>{},maxCalls=80}:any={}){
 let calls=0;
 const graph=new StateGraph(GraphState)
 .addNode('classify',s=>{const exact=exactFact(s.profile,s.field);return {category:classify(s.field),answer:exact||(s.field.review?noAnswer('Manual review required'):null)};})
 .addNode('retrieve',s=>{const docs=retrieve(s.profile,s.field).map((x:any)=>new Document({pageContent:x.text,metadata:{id:x.id}}));return {context:docs.map(d=>({id:d.metadata.id,text:d.pageContent})),answer:docs.length?null:noAnswer('No context available')};})
 .addNode('generate',async s=>{if(signal?.aborted)throw Error('Cancelled');if(calls>=maxCalls)throw Error('Request budget reached');calls++;const [sys,user]=promptFor(s.field,s.context,s.settings,s.feedback);const template=ChatPromptTemplate.fromMessages([['system','{system}'],['human','{payload}']]);const messages=await template.formatMessages({system:sys.content,payload:user.content});const raw=await generate(messages.map((m:any,i:number)=>({role:i?'user':'system',content:String(m.content)})),signal);let answer=null,feedback='';try{if(typeof raw!=='string'||raw.length>150000)throw Error('Invalid provider response');answer=schema.parse(JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')));}catch(e:any){feedback=String(e.message).slice(0,300);}return {answer,feedback,attempt:s.attempt+1};})
 .addNode('validate',s=>{if(!s.answer)return {feedback:s.feedback||'Malformed response'};if(s.answer.value===null)return {feedback:''};const issue=validate(s.field,s.answer.value)||(!s.answer.sources.length||s.answer.sources.some((id:string)=>!s.context.some(c=>c.id===id))?'Invalid source attribution':'');return {feedback:issue};})
 .addNode('review',s=>({answer:s.feedback?noAnswer('Validation failed: '+s.feedback):s.answer||noAnswer('No answer')}))
 .addEdge(START,'classify').addConditionalEdges('classify',s=>s.answer?'review':'retrieve',['review','retrieve'])
 .addConditionalEdges('retrieve',s=>s.answer?'review':'generate',['review','generate']).addEdge('generate','validate')
 .addConditionalEdges('validate',s=>s.feedback&&s.attempt<2&&calls<maxCalls?'generate':'review',['generate','review']).addEdge('review',END).compile();
 for(const field of fields){if(signal?.aborted||calls>=maxCalls)break;let answer;try{const result=await graph.invoke({field,profile,settings,context:[],answer:null,feedback:'',attempt:0,category:''},{recursionLimit:12});answer=result.answer;}catch(e:any){answer=noAnswer(e.message||String(e));}await onResult(field,answer);}
 return {calls};
}
