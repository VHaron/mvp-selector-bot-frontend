import {useState} from 'react'
import {Check,Plus,Search,RotateCcw,X} from 'lucide-react'
import type {Tournament} from './types'
import {ROOMS} from './constants'
import {parseNum} from './utils'
import './studio.css'

const modes=['terminal','paper','track']
const names=['Терминал','Журнал','Таймлайн']
const rooms=[ROOMS[247],ROOMS[246],ROOMS[252],ROOMS[244]]
const namesMTT=['Evening Classic','Daily Big','Deep Stack','Mystery Drop','Sunset Knockout','Mini Main','Prime Time','Lucky Sevens','Night Sprint','Daily Special','High Five','Late Edition','Midnight Rush','Bounty Hunters','Night Owl','Last Call']
const clock=(m:number)=>String((18+Math.floor(m/60))%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const data:Tournament[]=namesMTT.map((name,i)=>{
 const price=[11,5.5,16.5,8.8,22,15,11,7.7][i%8]
 return {name,id:String(i),room:rooms[i%4],buyin:String(price),time_start:clock(i*20),duration:String([3,2,3.5,2.5,1.5][i%5]),ev_mtt:(price*[.16,.22,.12,.28,.19][i%5]).toFixed(2),day_week:'Пт',priority:'1',afs:'500',roi_str:'',gtd:String([5000,2000,10000,3000][i%4])}
})
const initial=['0','2','5','6','9']
const money=(x:number)=>'$'+x.toFixed(2)
export default function Studio(){
 const [mode,setMode]=useState(Math.max(0,modes.indexOf(location.hash.slice(1))))
 const [ids,set]=useState(initial),[room,filter]=useState(''),[q,search]=useState(''),[only,show]=useState(false)
 const grid=data.filter(t=>ids.includes(t.id))
 const total=(key:'buyin'|'ev_mtt')=>grid.reduce((s,t)=>s+parseNum(t[key]),0)
 const visible=data.filter(t=>(!only||ids.includes(t.id))&&(!room||t.room===room)&&t.name.toLowerCase().includes(q.toLowerCase().trim()))
 function toggle(id:string){set(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id])}
 const end=Math.max(0,...grid.map(t=>Number(t.id)*20+Number(t.duration)*60))
 return <div className={'studio '+modes[mode]}>
 <nav><strong>MVP<span> / selector</span></strong><div>{names.map((v,i)=><button key={v} aria-pressed={i===mode} onClick={()=>{setMode(i);location.hash=modes[i]}}>{v}</button>)}</div><small>Демо · Пт / МСК</small></nav>
 <main><header><h1>{['Расписание','Вечерняя сессия','План сессии'][mode]}</h1><button onClick={()=>{set(initial);search('');filter('');show(false)}}><RotateCcw size={15}/>Сбросить</button></header>
 <article><aside><h2>Моя сетка <em>{grid.length}</em></h2>
 <section>{[['Бай-ины',money(total('buyin'))],['Ожидание',money(total('ev_mtt'))],['ABI',grid.length?money(total('buyin')/grid.length):'—'],['Финиш ≈',end?clock(end):'—']].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</section>
 {mode!==2&&<div className="slip">{grid.map(t=><button key={t.id} onClick={()=>toggle(t.id)} title="Убрать из сетки"><time>{t.time_start}</time>{t.name}<X size={14}/></button>)}{!grid.length&&'Выберите турнир в расписании'}</div>}
 </aside>
 <div className="workspace"><div className="tools"><label><Search size={16}/><input type="search" placeholder="Поиск турнира" value={q} onChange={e=>search(e.target.value)}/></label><select aria-label="Рум" value={room} onChange={e=>filter(e.target.value)}><option value="">Все румы</option>{rooms.map(r=><option key={r}>{r}</option>)}</select>
 <button aria-pressed={only} onClick={()=>show(!only)}>В сетке · {ids.length}</button></div>
 <div className="scroll"><div className="sheet">
 <div className="row labels"><span>Старт</span><span>Рум</span><span>Турнир · {visible.length}</span>{mode===2?<div className="ticks">{Array.from({length:9},(_,i)=><small key={i}>{clock(i*60).slice(0,2)}</small>)}</div>:<span>GTD</span>}<span>Бай-ин</span><span>EV</span></div>
 {visible.map(t=>{const picked=ids.includes(t.id);return <button className="row" key={t.id} aria-pressed={picked} onClick={()=>toggle(t.id)}>
 <time>{t.time_start}</time><small>{t.room}</small><b>{t.name}</b>{mode===2?<div className="lane"><i style={{left:Number(t.id)*20/540*100+'%',width:Number(t.duration)/9*100+'%'}}/></div>:<span>${Number(t.gtd).toLocaleString('en-US')}</span>}<span>{money(Number(t.buyin))}</span><span>+${t.ev_mtt}</span>{picked?<Check size={17}/>:<Plus size={17}/>}</button>})}
 </div></div>{!visible.length&&<p>По выбранным условиям турниров нет.</p>}
 </div></article><footer>Демонстрационное расписание · Нажмите на строку, чтобы добавить или убрать турнир. Данные сбрасываются при обновлении страницы.</footer></main></div>
}
