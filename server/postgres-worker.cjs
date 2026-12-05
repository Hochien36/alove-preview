'use strict';
const {parentPort,workerData}=require('node:worker_threads');const v8=require('node:v8');
const {Pool,types}=require('pg');
const control=new Int32Array(workerData.buffer,0,2),bytes=new Uint8Array(workerData.buffer,8);
for(const oid of [20,1700])types.setTypeParser(oid,v=>{const n=Number(v);if(!Number.isSafeInteger(n))throw Error('Database number exceeds safe integer range');return n;});
function reply(value){let payload=v8.serialize(value);if(payload.length>bytes.length)payload=v8.serialize({ok:false,error:{code:'RESULT_TOO_LARGE',message:'Kết quả database quá lớn. Dùng phân trang hoặc xuất theo lô nhỏ.'}});bytes.set(payload);Atomics.store(control,1,payload.length);Atomics.store(control,0,1);Atomics.notify(control,0);}
function error(e){reply({ok:false,error:{code:e.code||'DATABASE_ERROR',message:String(e.message).replace(/postgres(?:ql)?:\/\/\S+/gi,'[database URL redacted]')}});}
let pool,pinned;
(async()=>{try{
 const url=new URL(workerData.url);if(!['postgres:','postgresql:'].includes(url.protocol))throw Error('DATABASE_URL phải là PostgreSQL URL.');
 const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 // Never downgrade remote TLS certificate verification, including sslmode=require URLs.
 for(const key of ['sslmode','sslcert','sslkey','sslrootcert','uselibpqcompat'])url.searchParams.delete(key);
 pool=new Pool({connectionString:url.href,ssl:local?false:{rejectUnauthorized:true},max:1,idleTimeoutMillis:10000,connectionTimeoutMillis:15000,query_timeout:20000,statement_timeout:20000,application_name:'alove'});
 pool.on('error',()=>{});pool.on('connect',client=>client.on('error',()=>{}));await pool.query('SELECT 1');reply({ok:true,result:true});
 parentPort.on('message',async request=>{try{
  if(request.op==='close'){if(pinned){pinned.release(true);pinned=null;}await pool.end();reply({ok:true,result:true});parentPort.close();return;}
  let result;
  if(/^\s*BEGIN IMMEDIATE\s*;?$/i.test(request.sql)){if(pinned)throw Error('Nested transactions are not supported');pinned=await pool.connect();try{await pinned.query('BEGIN');await pinned.query('SELECT pg_advisory_xact_lock($1)',[714061203]);}catch(e){pinned.release(true);pinned=null;throw e;}result={rows:[],rowCount:0};}
  else{const ending=/^\s*(COMMIT|ROLLBACK)\s*;?$/i.test(request.sql);try{result=await (pinned||pool).query(request.sql,(request.params||[]).map(p=>ArrayBuffer.isView(p)?Buffer.from(p.buffer,p.byteOffset,p.byteLength):p));}catch(e){if(ending&&pinned){pinned.release(true);pinned=null;}throw e;}if(ending&&pinned){pinned.release();pinned=null;}}
  if(Array.isArray(result))result=result.at(-1)||{rows:[],rowCount:0};
  reply({ok:true,result:{rows:result.rows||[],changes:result.rowCount||0}});
 }catch(e){error(e);}});
}catch(e){error(e);parentPort.close();}})();
