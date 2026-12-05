'use strict';
const {Worker}=require('node:worker_threads'),v8=require('node:v8'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {translate}=require('./postgres-sql.cjs');
// The existing domain is synchronous. A dedicated pg worker owns one connection,
// so a transaction never changes connection. This intentionally serializes the
// preview backend; not a pool or a design for high traffic.
class PostgresDatabase{
 constructor(url){this.kind='postgres';this.closed=false;this.buffer=new SharedArrayBuffer(16*1024*1024);this.control=new Int32Array(this.buffer,0,2);this.bytes=new Uint8Array(this.buffer,8);this.worker=new Worker(path.join(__dirname,'postgres-worker.cjs'),{workerData:{url,buffer:this.buffer}});this.worker.on('error',()=>{});this.worker.unref();this.wait();}
 wait(){if(Atomics.wait(this.control,0,0,30000)==='timed-out'){this.closed=true;void this.worker.terminate();throw Error('Database timeout; kết nối đã đóng để tránh tiếp tục transaction không rõ trạng thái.');}const value=v8.deserialize(Buffer.from(this.bytes.subarray(0,Atomics.load(this.control,1))));if(!value.ok){const e=Error(value.error.message);e.code=/^23/.test(value.error.code)?'ALOVE_CONSTRAINT_'+value.error.code:value.error.code;throw e;}return value.result;}
 query(sql,params=[]){if(this.closed)throw Error('Database connection is closed');const compiled=translate(sql);Atomics.store(this.control,0,0);this.worker.postMessage({sql:compiled.sql,params:compiled.metadata||params});return this.wait();}
 prepare(sql){return {get:(...v)=>this.query(sql,v).rows[0],all:(...v)=>this.query(sql,v).rows,run:(...v)=>({changes:this.query(sql,v).changes})};}
 exec(sql){this.query(sql);}
 close(){if(this.closed)return;try{Atomics.store(this.control,0,0);this.worker.postMessage({op:'close'});this.wait();}finally{this.closed=true;void this.worker.terminate();}}
}
function openPostgres(url){const db=new PostgresDatabase(url);try{db.exec('BEGIN IMMEDIATE');db.exec('CREATE TABLE IF NOT EXISTS _alove_pg_migrations(name TEXT PRIMARY KEY,applied_at BIGINT NOT NULL,checksum TEXT)');db.exec('ALTER TABLE _alove_pg_migrations ADD COLUMN IF NOT EXISTS checksum TEXT');for(const file of fs.readdirSync(path.join(__dirname,'postgres-migrations')).filter(f=>f.endsWith('.sql')).sort()){const sql=fs.readFileSync(path.join(__dirname,'postgres-migrations',file),'utf8').replaceAll('\r\n','\n'),checksum=createHash('sha256').update(sql).digest('hex'),old=db.prepare('SELECT name,checksum FROM _alove_pg_migrations WHERE name=?').get(file);if(!old){db.exec(sql);db.prepare('INSERT INTO _alove_pg_migrations(name,applied_at,checksum) VALUES(?,?,?)').run(file,Date.now(),checksum);}else if(old.checksum&&old.checksum!==checksum)throw Error('Migration đã áp dụng bị sửa: '+file);else if(!old.checksum)db.prepare('UPDATE _alove_pg_migrations SET checksum=? WHERE name=?').run(checksum,file);}db.exec('COMMIT');return db;}catch(e){try{db.exec('ROLLBACK');}catch{}db.close();throw e;}}
module.exports={PostgresDatabase,openPostgres};
