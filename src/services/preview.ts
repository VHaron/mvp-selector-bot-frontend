import { ROOMS } from '../constants'
import type { Tournament } from '../types'
export const demo = !import.meta.env.VITE_TERMINAL_API
const names=['Evening Classic','Daily Big PKO','Deep Stack','Mystery Drop','Sunset Knockout','Mini Main','Prime Time','Lucky Sevens','Night Sprint','Daily Special','High Five','Late Edition','Midnight Rush','Bounty Hunters','Night Owl','Last Call']
const key='terminal-v1'
const previous=Number(localStorage.getItem(key+'-start'))
const start=previous && previous>Date.now()-3600000 ? previous : Math.ceil(Date.now()/900000)*900000
if(demo)localStorage.setItem(key+'-start',String(start))
export const sample:Tournament[]=names.map((name,i)=>{
 const d=new Date(start+10800000+(i*20+10)*60000)
 const price=[11,5.5,16.5,8.8,22,15,11,7.7][i%8]
 return {id:String(i+1),name,room:ROOMS[['247','246','252','244'][i%4]],time_start:d.toISOString().slice(11,16),day_week:['вс','пн','вт','ср','чт','пт','сб'][d.getUTCDay()],duration:String([3,2,3.5,2.5][i%4]),buyin:String(price),ev_mtt:(price*[.16,.22,.12,.28,.19][i%5]).toFixed(2),priority:String(i%3+1),roi_str:'',afs:'580',gtd:String([5000,2000,10000,3000][i%4])}
})
export function previewCall(endpoint:string,body:unknown){
 const b=body as Record<string,unknown>
 const db=JSON.parse(localStorage.getItem(key)||'{}')
 const ok={status:'success'}
 if(endpoint==='tournaments'){
 const priorities=b.priorities as Record<string,string>
 return {...ok,data:sample.filter(t=>priorities['priority'+t.priority]!=='0')}
 }
 if(endpoint.startsWith('get_'))return {...ok,...db,grid:db.grid??sample.filter((_,i)=>[0,2,5,6,9].includes(i))}
 if(endpoint==='save_named_grid')db.saved_grids={...db.saved_grids,[String(b.name)]:b.grid}
 else if(endpoint==='save_session_history')db.history=[...(db.history||[]),b.session_data]
 else if(endpoint==='clear_sessions_history')db.history=[]
 else if(endpoint.startsWith('save_'))for(const [field,v] of Object.entries(b))if(field!=='session_token')db[field]=v
 localStorage.setItem(key,JSON.stringify(db))
 return ok
}

