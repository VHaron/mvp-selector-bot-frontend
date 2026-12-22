import type {Tournament} from '../types'
import {getLocalTimeDate,parseNum} from '../utils'
export function LoadCurve({grid}:{grid:Tournament[]}){
 const spans=grid.map(t=>{
 const start=getLocalTimeDate(t.time_start,t.day_week,t.room).getTime()
 return {start,end:start+parseNum(t.duration)*3600000,name:t.name}
 }).filter(t=>Number.isFinite(t.end)&&t.end>t.start)
 if(!spans.length)return null
 const step=1800000,first=Math.floor(Math.min(...spans.map(t=>t.start))/step)*step
 const last=Math.max(...spans.map(t=>t.end))
 const stamp=(v:number)=>new Date(v).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'})
 const slots=Array.from({length:Math.min(336,Math.ceil((last-first)/step))},(_,i)=>{
 const at=first+i*step
 const times=[at,...spans.filter(t=>t.start>=at&&t.start<at+step).map(t=>t.start)]
 const active=times.map(v=>spans.filter(t=>t.start<=v&&v<t.end)).sort((a,b)=>b.length-a.length)[0]
 return {at,active}
 })
 const peak=Math.max(1,...slots.map(s=>s.active.length))
 return <details className="curve"><summary>Нагрузка по полчаса · пик {peak} · {spans.length} из {grid.length} с прогнозом</summary>
 <div>{slots.map(({at,active})=><div key={at} title={stamp(at)+' · '+active.map(t=>t.name).join(', ')}><small>{active.length}</small><i style={{height:Math.max(1,active.length/peak*48)}}/><small>{stamp(at)}</small></div>)}</div></details>
}
