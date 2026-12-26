'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const {openDb,seed,seedMovieSchedules}=require('../server/db.cjs');const {domain}=require('../server/domain.cjs');
test('released films can book while upcoming films remain closed, preserving historical schedules and orders',()=>{
 const db=openDb(':memory:');try{
  seed(db);const d=domain(db);db.prepare('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)').run('movie-test','movie@test.local','Test fixture','Not a login password',Date.now());const user={id:'movie-test',role:'customer'};
  const originalShow=db.prepare("SELECT * FROM shows WHERE id='sample-movie'").get();const first=d.createOrder(user,{showId:'sample-movie',seats:['sample-cinema-A1']},randomUUID());
  const before=db.prepare('SELECT COUNT(*) n FROM shows').get().n;assert.equal(seedMovieSchedules(db).created,0);assert.equal(db.prepare('SELECT COUNT(*) n FROM shows').get().n,before);assert.deepEqual(db.prepare("SELECT * FROM shows WHERE id='sample-movie'").get(),originalShow);assert.equal(d.order(first.id,user).items[0].label,'A1');
  const movies=d.catalog().filter(e=>e.kind==='movie');assert.equal(movies.length,11);assert.equal(movies.filter(e=>e.status.startsWith('Sắp chiếu')).length,4);
  const scheduled=[];
  for(const movie of movies){if(movie.status.startsWith('Sắp chiếu')){assert.equal(movie.bookable,false);assert.deepEqual(d.listShows(movie.id),[]);continue;}assert.equal(movie.bookable,true,movie.title);const shows=d.listShows(movie.id).filter(s=>s.room_id==='sample-film-'+movie.id);assert.equal(shows.length,21,movie.title);assert.ok(shows.every(s=>s.is_sample===1));assert.equal(new Set(shows.map(s=>new Date(s.starts_at+7*3600000).toISOString().slice(0,10))).size,7);
   for(const show of shows){const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'}).format(show.starts_at);assert.ok(['10:00','14:00','19:30'].includes(time));scheduled.push(show);}
   const seat=d.seats(shows[0].id,user.id).seats.find(s=>s.state==='available');const order=d.createOrder(user,{showId:shows[0].id,seats:[seat.id]},randomUUID());assert.equal(order.status,'held');assert.equal(order.snapshot.isSample,true);assert.equal(order.total,65000);assert.equal(order.snapshot.title,movie.title);
  }
  assert.equal(new Set(scheduled.map(s=>s.room_id+'|'+s.starts_at)).size,147);
  const upcoming=movies.find(e=>e.status.startsWith('Sắp chiếu'));
  db.prepare('INSERT INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES(?,?,?,?,?,1)').run('legacy-upcoming',upcoming.id,'sample-cinema',Date.now()+86400000,originalShow.prices);
  assert.deepEqual(d.listShows(upcoming.id),[]);assert.throws(()=>d.seats('legacy-upcoming',user.id),/sắp chiếu chưa mở đặt vé/);assert.throws(()=>d.createOrder(user,{showId:'legacy-upcoming',seats:['sample-cinema-A2']},randomUUID()),/sắp chiếu chưa mở đặt vé/);
  assert.ok(db.prepare("SELECT id FROM shows WHERE id='legacy-upcoming'").get());
  assert.equal(seedMovieSchedules(db,Date.now()+86400000).created,21);assert.equal(d.order(first.id,user).status,'held');
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{db.close();}
});

test('preview adds sourced upcoming films and opens sample schedules on the local release date',()=>{
 const {seedPreviewSchedules}=require('../server/preview-schedules.cjs');
 const movies=require('../server/upcoming-movies.json');
 const projects=require('../server/project-films.json');
 const db=openDb(':memory:');
 let now=Date.parse('2026-12-30T23:59:59+07:00');
 try{
  assert.equal(seedPreviewSchedules(db,now).events,movies.length+projects.length+2);
  assert.equal(seedPreviewSchedules(db,now).events,0);
  const d=domain(db,{now:()=>now});
  for(const project of projects){
   const event=d.catalog().find(event=>event.id===project.id);
   assert.equal(event.catalogState,'showing');
   assert.equal(event.image,project.image);
   assert.equal(event.trailer,null);
   assert.equal(event.metadataDraft,true);
   assert.ok(event.duration>0&&event.description&&event.age&&event.genre);
   const shows=d.listShows(project.id);
   assert.ok(shows.length>1&&shows.every(show=>show.is_sample===1));
   assert.deepEqual(new Set(shows.map(show=>show.city)),new Set(['Hà Nội','Ninh Bình','TP. Hồ Chí Minh']));
  }
  for(const movie of movies){
   const event=d.catalog().find(event=>event.id===movie.id);
   assert.equal(event.catalogState,'upcoming');
   assert.equal(event.bookable,false);
   assert.equal(event.releaseDate,movie.releaseDate);
   assert.equal(event.image,null);
   assert.equal(event.trailer,null);
   assert.match(event.sourceUrl,/^https:/);
   assert.deepEqual(d.listShows(movie.id),[]);
  }
  now+=1000;
  seedPreviewSchedules(db,now);
  const released=d.catalog().find(event=>event.id==='real-nguoi-me-xau');
  assert.equal(released.catalogState,'showing');
  const shows=d.listShows(released.id);
  assert.ok(shows.length>1&&shows.every(show=>show.is_sample===1&&show.starts_at>=now));
  assert.deepEqual(d.listShows('real-tren-con-duong-moi'),[]);
 }finally{db.close();}
});
