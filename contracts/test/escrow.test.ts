import {test} from 'node:test'
import assert from 'node:assert/strict'
import {network} from 'hardhat'
import {createPublicClient,createWalletClient,custom,parseEventLogs,keccak256,toHex,zeroAddress} from 'viem'
import {baseSepolia} from 'viem/chains'
import asset from '../dist/MockUSDC.json' with {type:'json'}
import v2 from '../dist/TrustBridgeEscrowV2.json' with {type:'json'}

test('Two independent milestones, client release, disputed release and refund',async t=>{
 const connection=await network.connect('local')
 t.after(()=>connection.close())
 const config={chain:baseSepolia,transport:custom(connection.provider,{retryCount:0})}
 const api=createPublicClient(config)
 const wallet=createWalletClient(config)
 const [client,worker,admin,other]=await wallet.getAddresses()
 async function mine(hash){const r=await api.waitForTransactionReceipt({hash});assert.equal(r.status,'success');return r}
 const token=(await mine(await wallet.deployContract({...asset,account:client}))).contractAddress
 const address=(await mine(await wallet.deployContract({...v2,account:client,args:[token,admin]}))).contractAddress
 const balance=(who)=>api.readContract({address:token,abi:asset.abi,functionName:'balanceOf',args:[who]})
 const send=async(account,functionName,...args)=>mine(await wallet.writeContract({address,abi:v2.abi,account,functionName,args}))
 const check=(receipt,name)=>{const logs=parseEventLogs({abi:v2.abi,eventName:name,logs:receipt.logs});assert.equal(logs.length,1);return logs[0].args.id}
 const start=await balance(client)
 await mine(await wallet.writeContract({account:client,address:token,abi:asset.abi,functionName:'approve',args:[address,1000n]}))
 const h=keccak256(toHex('milestone A'))
 for(const args of [[worker,0n,h],[zeroAddress,10n,h],[client,10n,h],[admin,10n,h]])await assert.rejects(send(client,'deposit',...args))
 const a=check(await send(client,'deposit',worker,100n,h),'EscrowDeposited')
 const b=check(await send(client,'deposit',other,200n,keccak256(toHex('B'))),'EscrowDeposited')
 const c=check(await send(client,'deposit',worker,300n,keccak256(toHex('C'))),'EscrowDeposited')
 await assert.rejects(send(client,'deposit',worker,100n,h))
 for(const actor of [worker,admin,other]){await assert.rejects(send(actor,'release',a));await assert.rejects(send(actor,'dispute',a))}
 await assert.rejects(send(admin,'refund',a))
 assert.equal(check(await send(client,'release',a),'EscrowReleased'),a)
 await assert.rejects(send(client,'release',a))
 for(const id of [b,c]){
  assert.equal(check(await send(client,'dispute',id),'EscrowDisputed'),id)
  await assert.rejects(send(client,'release',id))
  await assert.rejects(send(client,'refund',id))
 }
 assert.equal(check(await send(admin,'refund',b),'EscrowRefunded'),b)
 assert.equal(check(await send(admin,'release',c),'EscrowReleased'),c)
 for(const id of [a,b,c])for(const op of ['release','refund'])await assert.rejects(send(admin,op,id))
 assert.equal(await balance(client),start-400n)
 assert.equal(await balance(worker),400n)
 assert.equal(await balance(other),0n)
 assert.equal(await balance(address),0n)
})
