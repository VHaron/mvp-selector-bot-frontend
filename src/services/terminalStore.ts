import {useSyncExternalStore} from 'react'
import {apiCall} from './api'
import {demo} from './preview'

type Status='ready'|'saving'|'failed'
type Pending={key:string,value:unknown}
const listeners=new Set<()=>void>()
let status:Status='ready'
let profile:Record<string,unknown>={}
let keyToken=''
let generation=0
let pending=new Map<string,Pending>()
let running=false

function publish(next:Status){
  status=next
  listeners.forEach(notify=>notify())
}
export function useSaving(){
 return useSyncExternalStore(fn=>{listeners.add(fn);return ()=>{listeners.delete(fn)}},()=>status)
}
export function restoreTerminal(token:string,values:Record<string,unknown>={}){
 if(demo)return
 generation++
 profile=values
 keyToken=token
 pending=new Map()
 running=false
 publish('ready')
}
export function readTerminal(key:string){
 if(demo)return localStorage.getItem(key)
 const value=profile[key]
 return key==='density'?String(value??'normal'):value==null?null:JSON.stringify(value)
}
export function writeTerminal(key:string,raw:string){
 if(demo){localStorage.setItem(key,raw);return}
 if(!keyToken)return
 const value=key==='density'?raw:JSON.parse(raw)
 profile[key]=value
 pending.set(key,{key,value})
 void flush()
}
export async function flush(){
 if(running||!pending.size)return
 running=true
 const gen=generation
 publish('saving')
 try{
 while(pending.size&&gen===generation){
   const entry=pending.values().next().value!
   const result=await apiCall('save_terminal',{session_token:keyToken,...entry})
   if(gen!==generation)return
   if(result.status!=='success')throw Error()
   if(pending.get(entry.key)===entry)pending.delete(entry.key)
 }
 if(gen===generation)publish('ready')
 }catch{if(gen===generation)publish('failed')}
 finally{if(gen===generation)running=false}
}
if(!demo)window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=true}})
