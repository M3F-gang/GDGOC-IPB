import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {api} from '../workspace/EscrowActions'
type Run={id:number;agent:string;project_id:number;state:string;model:string;created_at:string}
type Step={id:number;name:string;state:string;duration_ms:number;attempt:number;ref:string}
function Steps({id}:{id:number}){
 const q=useQuery({queryKey:['steps',id],queryFn:()=>api<Step[]>('/api/admin/ai/runs/'+id+'/steps'),refetchInterval:5000})
 return <ol>{q.data?.map(s=><li key={s.id} className="border-t py-2">Percobaan {s.attempt} · {s.name} · {s.state} · {s.duration_ms} ms · {s.ref}</li>)}</ol>
}
export function RunLog(){
 const [page,setPage]=useState(1),[filter,set]=useState<Record<string,string>>({}),[id,open]=useState(0)
 const metrics=useQuery({queryKey:['metrics'],queryFn:()=>api<{total:number;completed:number;failed:number;avg_ms:number}>('/api/admin/ai/metrics'),refetchInterval:8000})
 const runs=useQuery({queryKey:['runs',filter,page],queryFn:()=>api<Run[]>('/api/admin/ai/runs?'+new URLSearchParams({...filter,page:String(page)})),refetchInterval:5000})
 const m=metrics.data
 return <section className="rounded-xl border bg-white p-5 text-slate-900">
 <h1 className="text-xl font-bold">Log AI</h1>
 {m&&<p className="my-3">{m.total} proses · {m.completed} selesai · {m.failed} gagal · rata-rata {m.avg_ms} ms</p>}
 <div className="flex flex-wrap gap-2">{Object.entries({agent:'Agen',project:'ID proyek',date:'Tanggal',state:'Status'}).map(([k,v])=><input key={k} type={k==='date'?'date':'text'} placeholder={v} aria-label={v} className="w-40 rounded border p-2" onChange={e=>{setPage(1);set({...filter,[k]:e.target.value})}}/>)}</div>
 {runs.error&&<p role="alert">{runs.error.message}</p>}
 {!runs.data?.length&&<p className="my-4">{runs.isPending?'Memuat log…':'Belum ada proses yang sesuai.'}</p>}
 {runs.data?.map(r=><div key={r.id} className="my-3 rounded-lg border p-3"><button className="w-full text-left" onClick={()=>open(id===r.id?0:r.id)} aria-expanded={id===r.id}><strong>#{r.id} · {r.agent} · {r.state}</strong><br/>Proyek #{r.project_id} · {r.model} · {new Date(r.created_at).toLocaleString('id-ID')}</button>{id===r.id&&<Steps id={id}/>}</div>)}
 <button disabled={page===1} onClick={()=>setPage(page-1)}>Sebelumnya</button> · {page} · <button disabled={runs.data?.length!==25} onClick={()=>setPage(page+1)}>Berikutnya</button>
 </section>
}
