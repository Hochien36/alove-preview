'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const {spawnSync,fork}=require('node:child_process');const {once}=require('node:events');
const {openDb,seed}=require('../server/db.cjs');
test('migrations, seed, live backup and offline restore preserve data',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alove-storage-')),filename=path.join(dir,'live.sqlite'),snapshot=path.join(dir,'snapshot.sqlite');const env={...process.env,DB_PATH:filename};let db=openDb(filename);
 try{seed(db);db.prepare("UPDATE events SET title='Preserved title' WHERE id='trai-buon-nguoi'").run();db.close();db=openDb(filename);assert.equal(seed(db),false);assert.equal(db.prepare("SELECT title FROM events WHERE id='trai-buon-nguoi'").get().title,'Preserved title');
  const backup=spawnSync(process.execPath,['scripts/manage.cjs','backup',snapshot],{env,encoding:'utf8'});assert.equal(backup.status,0,backup.stderr);assert.ok(fs.existsSync(snapshot));
  db.prepare("UPDATE events SET title='Changed after backup' WHERE id='trai-buon-nguoi'").run();db.close();db=null;
  const refused=spawnSync(process.execPath,['scripts/manage.cjs','restore',snapshot],{env,encoding:'utf8'});assert.equal(refused.status,1);const restored=spawnSync(process.execPath,['scripts/manage.cjs','restore',snapshot],{env:{...env,ALOVE_SERVER_STOPPED:'yes'},encoding:'utf8'});assert.equal(restored.status,0,restored.stderr);
  db=openDb(filename);assert.equal(db.prepare("SELECT title FROM events WHERE id='trai-buon-nguoi'").get().title,'Preserved title');assert.ok(fs.readdirSync(dir).some(f=>f.includes('before-restore')));assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{db?.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test('independent Node processes cannot acquire the same seat',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alove-process-')),filename=path.join(dir,'race.sqlite'),db=openDb(filename);seed(db);
 for(const id of ['p1','p2'])db.prepare('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)').run(id,id+'@test.local',id,'test fixture; cannot log in',Date.now());db.close();
 const workers=['p1','p2'].map(id=>fork(path.join(__dirname,'race-worker.cjs'),[filename,id],{stdio:['ignore','ignore','pipe','ipc']}));
 try{await Promise.all(workers.map(w=>once(w,'message')));const results=workers.map(w=>once(w,'message'));workers.forEach(w=>w.send('go'));const received=(await Promise.all(results)).map(([m])=>m);assert.deepEqual(received.map(m=>m.status).sort(),[200,409]);await Promise.all(workers.map(w=>w.exitCode===null?once(w,'exit'):Promise.resolve()));const check=openDb(filename);assert.equal(check.prepare('SELECT COUNT(*) n FROM inventory').get().n,1);assert.equal(check.prepare('SELECT COUNT(*) n FROM orders').get().n,1);check.close();
 }finally{for(const w of workers)if(w.exitCode===null)w.kill();fs.rmSync(dir,{recursive:true,force:true});}
});
