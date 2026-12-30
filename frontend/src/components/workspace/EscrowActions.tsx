import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useConnection,useConnect,useConnectors,useSwitchChain,useWriteContract,usePublicClient } from 'wagmi'
import { formatUnits,type Address,type Hex } from 'viem'
import { escrowV2Abi as abi } from '../../lib/escrowV2Abi'
import { mockUsdcAbi } from '../../lib/web3Abis'
import { chainLabel,txExplorerUrl,formatWeb3Error } from '../../lib/web3Config'
import Legacy from './MilestoneOnChainPanel'

export type Escrow={chain_id:84532|80002;contract:Address;token:Address;mediator:Address;client:Address;freelancer:Address;units:string;agreement_hash:Hex;escrow_id:Hex;state:string}
type Action='fund'|'release'|'refund'|'dispute'
export async function api<T>(url:string,body?:unknown,method='POST'):Promise<T>{
 const res=await fetch(url,body===undefined?{}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Permintaan gagal.')
 return res.status===204?undefined as T:res.json()
}
export default function EscrowActions({path,status,dispute,legacy}:{path:string;status:string;dispute?:Escrow;legacy?:React.ComponentProps<typeof Legacy>}){
 const qc=useQueryClient(),connection=useConnection(),connect=useConnect(),connectors=useConnectors(),write=useWriteContract(),switcher=useSwitchChain()
 const [note,setNote]=useState(''),[chain,select]=useState(84532),[message,say]=useState('')
 const query=useQuery({queryKey:['api','escrow',path],queryFn:()=>api<{escrow:Escrow;networks:Escrow[];transactions:{tx_hash:string;action:string}[]}>(path+'/escrow'),enabled:!dispute,refetchInterval:12000,retry:false})
 const e=dispute??query.data?.escrow
 const network=e?.state?e:query.data?.networks.find(n=>n.chain_id===chain)??query.data?.networks[0]
 const id=network?.chain_id??84532
 const client=usePublicClient({chainId:id})
 const tx=useMutation({mutationFn:async(action:Action)=>{
  if(!network||!client||!connection.address)throw Error('Hubungkan wallet.')
  if(connection.chainId!==id){await switcher.mutateAsync({chainId:id});say('Jaringan sudah sesuai. Ulangi tindakan.');return}
  const terms=dispute?await api<Escrow>(path+'/crypto/prepare',{action,decision:note}):await api<Escrow>(path+'/escrow',{chain_id:id,reason:action==='dispute'?note:''})
  if(terms.chain_id!==id||connection.address.toLowerCase()!==(dispute?terms.mediator:terms.client).toLowerCase())throw Error('Gunakan wallet yang terdaftar untuk escrow ini.')
  const address=terms.contract
  const [token,mediator]=await Promise.all([client.readContract({address,abi,functionName:'token'}),client.readContract({address,abi,functionName:'mediator'})])
  if(token.toLowerCase()!==terms.token.toLowerCase()||mediator.toLowerCase()!==terms.mediator.toLowerCase())throw Error('Konfigurasi kontrak tidak cocok.')
  const amount=BigInt(terms.units)
  if(action==='fund'){
   const allowance=await client.readContract({address:token,abi:mockUsdcAbi,functionName:'allowance',args:[connection.address,address]})
   if(allowance<amount){
    say('Izinkan penggunaan token di MetaMask.')
    const hash=await write.mutateAsync({address:token,abi:mockUsdcAbi,functionName:'approve',args:[address,amount],chainId:id})
    if((await client.waitForTransactionReceipt({hash})).status!=='success')throw Error('Izin token gagal.')
   }
  }
  say('Konfirmasi transaksi di MetaMask.')
  const hash=action==='fund'?await write.mutateAsync({address,abi,functionName:'deposit',args:[terms.freelancer,amount,terms.agreement_hash],chainId:id}):await write.mutateAsync({address,abi,functionName:action,args:[terms.escrow_id],chainId:id})
  say('Menunggu dua konfirmasi. Server juga memeriksa transaksi secara berkala.')
  if((await client.waitForTransactionReceipt({hash,confirmations:2})).status!=='success')throw Error('Transaksi dibatalkan kontrak.')
  await api(path+'/crypto/verify',{action,tx_hash:hash,chain_id:id})
  say('Transaksi terverifikasi.');setNote('')
 },onSettled:()=>{void qc.invalidateQueries()}})
 if(!dispute&&query.isPending)return <p>Memeriksa escrow…</p>
 if(query.error)return <p role="alert">{query.error.message}</p>
 if(!e?.state&&legacy?.existingTxHash)return <Legacy {...legacy}/>
 if(!network||(!e?.state&&status!=='Menunggu pendanaan'))return null
 const btn='rounded-lg bg-[#095c94] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
 return <div className="my-3 grid min-w-0 gap-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-slate-900">
 <strong>Escrow testnet · {chainLabel(id)}</strong>
 {!e?.state&&<select aria-label="Jaringan" value={id} onChange={ev=>select(Number(ev.target.value))}>{query.data?.networks.map(n=><option key={n.chain_id} value={n.chain_id}>{chainLabel(n.chain_id)}</option>)}</select>}
 {e?.state&&<p className="break-all">{formatUnits(BigInt(e.units),6)} mUSDC · {e.state}<br/>Penerima {e.freelancer}</p>}
 {query.data?.transactions.map(t=><a className="underline" key={t.tx_hash} target="_blank" rel="noreferrer" href={txExplorerUrl(id,t.tx_hash)}>{t.action} · {t.tx_hash.slice(0,12)}…</a>)}
 {!connection.address?<button type="button" className={btn} onClick={()=>connect.mutate({connector:connectors[0],chainId:id})}>Hubungkan MetaMask</button>:<>
 {!e?.state&&<button type="button" className={btn} disabled={tx.isPending} onClick={async()=>{try{await api(path+'/escrow',{chain_id:id});await qc.invalidateQueries()}catch(err){say(String(err))}}}>Kunci jaringan dan periksa nominal</button>}
 {e?.state==='prepared'&&<button type="button" className={btn} disabled={tx.isPending} onClick={()=>tx.mutate('fund')}>Deposit mUSDC</button>}
 {(dispute||e?.state==='funded'&&status==='Menunggu tinjauan')&&<>
 <button type="button" disabled={tx.isPending||!!dispute&&!note.trim()} className={btn} onClick={()=>tx.mutate('release')}>Cairkan ke freelancer</button>
 <textarea className="rounded border bg-white p-2" maxLength={1000} aria-label="Alasan" placeholder={dispute?'Alasan keputusan mediator':'Alasan sengketa'} value={note} onChange={ev=>setNote(ev.target.value)}/>
 <button type="button" className={btn} disabled={tx.isPending||!note.trim()} onClick={()=>tx.mutate(dispute?'refund':'dispute')}>{dispute?'Kembalikan ke pelanggan':'Buka sengketa di MetaMask'}</button>
 </>}
 </>}
 <p role="status">{tx.error?formatWeb3Error(tx.error,'Transaksi gagal.'):message}</p>
 </div>
}
