'use strict';
// Fictional browser-only preview; no server account, device, database or network API.
const {createServer}=require('node:http'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
const port=Number(process.env.DONEFIRST_PREVIEW_PORT||55346);
createServer((req,res)=>{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)||req.method!=='GET'){res.writeHead(403);return res.end();}
 if(req.url==='/'){res.writeHead(302,{Location:'/preview'});return res.end();}
 if(req.url!=='/preview'){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(html);
}).listen(port,'127.0.0.1',()=>console.log('Fictional DoneFirst preview ready on loopback.'));
