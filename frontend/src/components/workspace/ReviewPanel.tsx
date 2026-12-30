import { useEffect } from 'react'
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query'
import {api} from './EscrowActions'

type Report={items:{criterion_id?:string;category?:string;status?:string;text:string;refs:string[]}[];criteria:Record<string,string>;supported:number}
type Data={agreement_id:number;consents:string[];enabled:boolean;runs:{id:number;state:string;progress:number;current_source:boolean;report?:Report}[]}
const labels:Record<string,string>={supported:'Bukti mendukung',partial:'Sebagian',insufficient:'Bukti belum cukup',conflicting:'Bukti bertentangan',timeline:'Kronologi',customer_claim:'Keterangan pelanggan',freelancer_claim:'Keterangan freelancer',question:'Pertanyaan',missing:'Informasi yang kurang',waiting_consent:'Menunggu izin kedua pihak',running:'Menganalisis',queued:'Dalam antrean',failed:'Analisis gagal',completed:'Selesai',cancelled:'Dibatalkan'}
export function ReviewPanel({path,admin=false,upload=false}:{path:string;admin?:boolean;upload?:boolean}){
 const cache=useQueryClient()
 const q=useQuery({queryKey:['api','report',path],queryFn:()=>api<Data>(path+(admin?'/summary':'/evidence-reports')),retry:false,refetchInterval:8000})
 const d=q.data,r=d?.runs[0],base=path.split('/milestones/')[0]
 const action=useMutation({mutationFn:async(op:string|FormData)=>{
 if(typeof op!=='string'){const res=await fetch(path+'/proof/upload',{method:'POST',body:op});if(!res.ok)throw Error((await res.json()).error);return}
 if(op==='retry')return api(path+(admin?'/summary/retry':'/evidence-analysis'),{})
 return api(base+'/ai-consent',{purpose:op,agreement_id:d?.agreement_id,accepted:!d?.consents.includes(op)},'PUT')
 },onSuccess:()=>{void cache.invalidateQueries()}})
 useEffect(()=>{
 if(admin||!r||!['queued','running'].includes(r.state))return
 const stream=new EventSource(base+'/ai-runs/'+r.id+'/events')
 stream.addEventListener('progress',event=>{const next=JSON.parse(event.data);if(!['queued','running'].includes(next.state))stream.close();void cache.invalidateQueries({queryKey:['api','report',path]})})
 return ()=>stream.close()
 },[admin,r?.id,r?.state,base,cache,path])
 if(!d||(!admin&&!d.agreement_id))return null
 return <section className="my-3 grid min-w-0 gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900">
 <strong>{admin?'Ringkasan sengketa':'Pemeriksaan bukti'} · Gemini</strong>
 {upload&&<form className="grid gap-2" onSubmit={ev=>{ev.preventDefault();action.mutate(new FormData(ev.currentTarget))}}>
 <input className="min-w-0 w-full" required aria-label="Bukti kerja" name="file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"/>
 <input name="evidence_note" placeholder="Catatan bukti" className="rounded border p-2"/>
 <button disabled={action.isPending} className="rounded-lg bg-sky-800 p-2 text-white">Unggah bukti · maks. 10 MB</button></form>}
 {!admin&&['evidence_mapper','dispute_summarizer'].map(k=><label key={k}><input type="checkbox" disabled={action.isPending} checked={d.consents.includes(k)} onChange={()=>action.mutate(k)}/> {k==='evidence_mapper'?'Izinkan Gemini memeriksa bukti dan kriteria':'Izinkan Gemini merangkum chat, klausul dan bukti saat sengketa'} · versi #{d.agreement_id}</label>)}
 {!d.enabled&&<p>AI belum aktif. Tinjauan manual tetap tersedia.</p>}
 {d.runs.map((x,i)=><details key={x.id} open={i===0}><summary className="cursor-pointer">#{x.id} · {labels[x.state]} {x.state==='running'&&x.progress+'%'} {!x.current_source&&'· Arsip'}</summary>
 {x.report&&<>{!admin&&<p>{x.report.supported} dari {Object.keys(x.report.criteria).length} kriteria didukung bukti.</p>}
 {x.report.items.map((item,n)=><p key={n} className="my-2 break-words"><b>{item.criterion_id&&x.report?.criteria[item.criterion_id]} {labels[item.status??item.category??'']}</b><br/>{item.text} <small>{item.refs.join(', ')}</small></p>)}</>}</details>)}
 {r?.current_source&&d.enabled&&['completed','failed','cancelled'].includes(r.state)&&<button type="button" className="text-left font-semibold text-sky-800" disabled={action.isPending} onClick={()=>action.mutate('retry')}>Analisis ulang</button>}
 {action.error&&<p role="alert">{action.error.message}</p>}
 </section>
}
