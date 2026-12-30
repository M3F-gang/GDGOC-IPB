import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const asset=JSON.parse(readFileSync('dist/MockUSDC.json'))
const escrow=JSON.parse(readFileSync('dist/TrustBridgeEscrowV2.json'))
const page=readFileSync('deploy.html')
createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:8745'){res.writeHead(403);res.end();return}
 res.setHeader('X-Frame-Options','DENY')
 if(req.url==='/bytecode'){
  res.setHeader('Content-Type','application/json')
  res.end(JSON.stringify({asset:asset.bytecode,escrow:escrow.bytecode}))
 }else{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page)}
}).listen(8745,'127.0.0.1',()=>console.log('Buka http://127.0.0.1:8745 di browser MetaMask'))
