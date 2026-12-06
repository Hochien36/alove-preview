'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const {openDb,seed,seedConcertSchedules}=require('../server/db.cjs');const {domain}=require('../server/domain.cjs');
test('closed concerts cannot book; open sample schedules retain source status and existing orders',()=>{
 const db=openDb(':memory:');try{
  seed(db);const d=domain(db);const user={id:'concert-test',role:'customer'};db.prepare('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)').run(user.id,'concert@test.local','Test fixture','Not a login password',Date.now());
  const source=db.prepare("SELECT id,data FROM events WHERE kind='concert' ORDER BY id").all();assert.ok(source.some(e=>['Đã diễn ra','Đã kết thúc','Hết vé'].includes(JSON.parse(e.data).status)));
  const original=db.prepare("SELECT * FROM shows WHERE id='sample-concert'").get();const old=d.createOrder(user,{showId:original.id,seats:['sample-stage-A1']},randomUUID());const count=db.prepare('SELECT COUNT(*) n FROM shows').get().n;
  assert.equal(seedConcertSchedules(db).created,0);assert.equal(db.prepare('SELECT COUNT(*) n FROM shows').get().n,count);assert.deepEqual(db.prepare("SELECT * FROM shows WHERE id='sample-concert'").get(),original);
  const concerts=d.catalog().filter(e=>e.kind==='concert');assert.equal(concerts.length,10);
  const slots=[];
  for(const event of concerts){if(/^(Đã diễn ra|Đã kết thúc|Hết vé)/.test(event.status)){assert.equal(event.bookable,false);assert.deepEqual(d.listShows(event.id),[]);continue;}assert.equal(event.bookable,true,event.title);const shows=d.listShows(event.id).filter(s=>s.room_id==='sample-live-'+event.id);assert.equal(shows.length,9);assert.ok(shows.every(s=>s.is_sample===1&&s.starts_at>Date.now()));assert.equal(new Set(shows.map(s=>new Date(s.starts_at+7*3600000).toISOString().slice(0,10))).size,3);
   for(const show of shows){assert.ok(['10:00','14:00','19:30'].includes(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'}).format(show.starts_at)));assert.equal(show.prices.u22,undefined);slots.push(show);}
   const seats=d.seats(shows[0].id,user.id).seats;assert.equal(seats.length,120);const selected=['standard','vip','vvip'].map(tier=>seats.find(s=>s.tier===tier).id);const o=d.createOrder(user,{showId:shows[0].id,seats:selected},randomUUID());assert.equal(o.total,7500000);assert.equal(o.status,'held');assert.equal(o.snapshot.isSample,true);assert.equal(o.snapshot.kind,'concert');assert.equal(o.snapshot.title,event.title);
  }
  assert.equal(new Set(slots.map(s=>s.room_id+'|'+s.starts_at)).size,45);assert.equal(seedConcertSchedules(db,Date.now()+86400000).created,15);assert.equal(d.order(old.id,user).status,'held');assert.deepEqual(db.prepare("SELECT id,data FROM events WHERE kind='concert' ORDER BY id").all(),source);assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{db.close();}
});
