'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{randomUUID}=require('node:crypto');
const {openDb,seed}=require('../server/db.cjs'),{seedExperience}=require('../server/experience-seed.cjs'),{domain}=require('../server/domain.cjs'),{createApp}=require('../server/main.cjs'),{developmentPaymentEnabled}=require('../server/development-payment.cjs');
test('catalog filters correlate city and date of the same showing; accents and reset criteria',()=>{const ctx={window:{},Date,URL,setTimeout,clearTimeout};vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/experience.js','utf8'),ctx);const now=Date.parse('2026-12-28T12:00:00+07:00'),e={title:'Đường Về',genre:'Hành động, Tâm lý',scheduleSummary:[{city:'Hà Nội',startsAt:Date.parse('2027-01-10T10:00:00+07:00')},{city:'TP. Hồ Chí Minh',startsAt:Date.parse('2026-12-30T10:00:00+07:00')}]};assert.ok(ctx.catalogMatches(e,{query:'duong ve',genre:'Hành động',city:'TP. Hồ Chí Minh',period:'week',now}));assert.equal(ctx.catalogMatches(e,{city:'Hà Nội',period:'week',now}),false);assert.ok(ctx.catalogMatches(e,{city:'Hà Nội',period:'all',now}));assert.ok(ctx.catalogMatches(e,{now}));assert.equal(ctx.catalogMatches(e,{period:'month',city:'Hà Nội',now}),false);});
test('public catalog exposes curated event media and serves seekable trailers and food images',async t=>{
 const db=openDb(':memory:');seed(db);
 const app=createApp({db});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));db.close();});
 const base='http://127.0.0.1:'+app.server.address().port;
 const catalog=await (await fetch(base+'/api/events')).json();
 assert.ok(catalog.events.length>0);
 const projectEvents=[...require('../server/project-films.json'),...require('../server/project-concerts.json')];
 const projectIds=new Set(projectEvents.map(e=>e.id));
 assert.ok(catalog.events.filter(e=>!projectIds.has(e.id)).every(e=>!e.trailer&&!e.artwork.length&&(!e.image||e.image==='/assets/demo-film.svg')));
 for(const project of projectEvents){
  const event=catalog.events.find(e=>e.id===project.id);
  assert.equal(event.image,project.image);
  assert.deepEqual(event.artwork,project.artwork??[]);
  assert.equal(event.trailer,project.trailer??null);
  for(const asset of [event.image,...event.artwork]){
   assert.equal((await fetch(base+asset,{method:'HEAD'})).headers.get('Content-Type'),'image/png');
  }
  if(!event.trailer)continue;
  const trailer=base+event.trailer;
  const head=await fetch(trailer,{method:'HEAD'});
  const size=Number(head.headers.get('Content-Length'));
  assert.ok(size>24);
  assert.equal(head.headers.get('Accept-Ranges'),'bytes');
  assert.equal(head.headers.get('Content-Type'),'video/mp4');
  const partial=await fetch(trailer,{headers:{Range:'bytes=0-23'}});
  assert.equal(partial.status,206);
  assert.equal(partial.headers.get('Content-Range'),`bytes 0-23/${size}`);
  assert.equal(Buffer.from(await partial.arrayBuffer()).toString('ascii',4,8),'ftyp');
  const suffix=await fetch(trailer,{headers:{Range:'bytes=-10'}});
  assert.equal(suffix.headers.get('Content-Range'),`bytes ${size-10}-${size-1}/${size}`);
  assert.equal((await suffix.arrayBuffer()).byteLength,10);
  const unsatisfiable=await fetch(trailer,{headers:{Range:`bytes=${size}-`}});
  assert.equal(unsatisfiable.status,416);
  assert.equal(unsatisfiable.headers.get('Content-Range'),`bytes */${size}`);
 }
 assert.equal((await fetch(base+'/catalog.js')).status,404);
 assert.equal((await fetch(base+'/assets/food/popcorn.jpg')).status,200);
 assert.match((await fetch(base+'/')).headers.get('Content-Security-Policy'),/frame-src 'none'/);
});

test('preview catalog requires posters for current films, upcoming films and concerts',async t=>{
 const db=openDb(':memory:');
 seed(db);
 const concertsWithPosters=require('../server/project-concerts.json');
 const existing=concertsWithPosters[0];
 db.prepare('INSERT INTO events(id,title,kind,data) VALUES(?,?,?,?)').run(existing.id,existing.title,existing.kind,
  JSON.stringify({...existing,bookingState:'closed',status:undefined,isDemo:undefined}));
 const app=createApp({db,previewSchedules:true,now:()=>Date.parse('2026-12-27T09:00:00+07:00')});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));db.close();});
 const {events}=await (await fetch('http://127.0.0.1:'+app.server.address().port+'/api/events')).json();
 const films=events.filter(event=>event.kind==='movie'&&!['upcoming','unverified'].includes(event.catalogState));
 assert.equal(films.length,6);
 assert.ok(films.every(event=>event.image&&event.bookable));
 const upcoming=events.filter(event=>event.kind==='movie'&&event.catalogState==='upcoming');
 assert.equal(upcoming.length,5);
 assert.ok(upcoming.every(event=>event.image&&event.trailer&&event.genre&&[120,180].includes(event.duration)&&!event.bookable));
 const originals=upcoming.filter(event=>event.id!=='project-the-golden-reverie');
 assert.ok(originals.every(event=>event.description&&event.genre&&event.releaseDate&&[120,180].includes(event.duration)));
 const concerts=events.filter(event=>event.kind==='concert');
 assert.equal(concerts.length,4);
 assert.ok(concerts.every(event=>event.image&&event.bookable&&event.isDemo));
 const customer={id:'project-concert-customer',role:'customer'};
 app.domain.run('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)',customer.id,'concert-preview@example.test','Preview fixture','Unused',app.domain.now());
 for(const event of concerts){
  const show=app.domain.listShows(event.id)[0];
  assert.equal(show.is_sample,1);
  const inventory=app.domain.seats(show.id,customer.id);
  const seat=inventory.seats.find(unit=>unit.tier==='vip'&&unit.state==='available');
  assert.equal(inventory.concertLayout.zones.find(zone=>zone.tier==='standard').mode,'standing');
  const order=app.domain.createOrder(customer,{showId:show.id,seats:[seat.id]},randomUUID());
  assert.equal(order.status,'held');
  assert.equal(order.snapshot.isSample,true);
 }
 assert.equal(concerts.find(event=>event.id===existing.id).dateText,existing.dateText);
 assert.ok(db.prepare("SELECT active FROM events WHERE id='trai-buon-nguoi'").get().active);
 assert.ok(db.prepare("SELECT active FROM events WHERE id='alove-preview-night'").get().active);
});
for(const kind of ['sqlite',...(process.env.ALOVE_PG_TEST_URL?['postgres']:[])])test(kind+': additive movie seed and concert inventory zones preserve orders',()=>{const f=kind==='postgres'?require('./postgres-fixture.cjs').postgresFixture():null,db=f?.db||openDb(':memory:');try{seed(db);const d=domain(db),user={id:'experience-fixture',role:'customer'};d.run('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)',user.id,'experience@example.test','Fixture','Not a password',Date.now());const held=d.createOrder(user,{showId:'sample-movie',seats:['sample-cinema-A1']},randomUUID()),snapshot=JSON.stringify(d.order(held.id,user));const result=seedExperience(db);assert.equal(result.events,3);assert.ok(result.shows>=117);assert.equal(seedExperience(db).events,0);assert.equal(seedExperience(db).shows,0);assert.equal(JSON.stringify(d.order(held.id,user)),snapshot);assert.equal(d.listShows('demo-sao-dem').length,db.prepare("SELECT COUNT(*) n FROM shows WHERE event_id='demo-sao-dem'").get().n);assert.ok(new Set(d.listShows('demo-sao-dem').map(s=>new Date(s.starts_at+7*3600000).toISOString().slice(0,10))).size>=13);const concert=d.seats('sample-concert',user.id);assert.equal(concert.concertLayout.zones.find(z=>z.tier==='standard').mode,'standing');assert.equal(concert.concertLayout.zones.find(z=>z.tier==='vip').mode,'seated');const ga=concert.seats.find(s=>s.tier==='standard'),o=d.createOrder(user,{showId:'sample-concert',seats:[ga.id]},randomUUID());assert.equal(d.seats('sample-concert',user.id).concertLayout.zones.find(z=>z.tier==='standard').held,1);d.reviewPayment({...user,role:'admin'},o.id,{decision:'approve',receivedAmount:o.total,bankReference:'EXPERIENCE-ONLY',note:'Fixture only no money'});assert.equal(d.seats('sample-concert',user.id).concertLayout.zones.find(z=>z.tier==='standard').sold,1);}finally{db.close();f?.cleanup();}});
test('development simulation is disabled by default, production, Render, public origins and PostgreSQL',()=>{const old={...process.env};try{process.env.NODE_ENV='development';delete process.env.RENDER;delete process.env.DATABASE_URL;delete process.env.ALOVE_DEV_PAYMENTS;assert.equal(developmentPaymentEnabled({},'http://127.0.0.1',{}),false);assert.equal(developmentPaymentEnabled({developmentPayments:true},'http://127.0.0.1',{}),true);for(const origin of ['https://alove.test','http://192.168.1.10','https://alove.onrender.com'])assert.equal(developmentPaymentEnabled({developmentPayments:true},origin,{}),false);assert.equal(developmentPaymentEnabled({developmentPayments:true},'http://127.0.0.1',{kind:'postgres'}),false);process.env.NODE_ENV='production';assert.equal(developmentPaymentEnabled({developmentPayments:true},'http://127.0.0.1',{}),false);process.env.NODE_ENV='test';process.env.RENDER='true';assert.equal(developmentPaymentEnabled({developmentPayments:true},'http://localhost',{}),false);delete process.env.RENDER;process.env.DATABASE_URL='fixture';assert.equal(developmentPaymentEnabled({developmentPayments:true},'http://localhost',{}),false);}finally{for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old);}});
test('HTTP simulation: paid-only purchases, repeat confirmation, coupons and production rejection',async()=>{const prior=process.env.NODE_ENV;process.env.NODE_ENV='test';const db=openDb(':memory:');seed(db);const origin='http://127.0.0.1',app=createApp({db,origin,developmentPayments:true}),prod=createApp({db,origin});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));await new Promise(r=>prod.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;let cookie='',csrf='';async function req(path,body,baseUrl=base){const res=await fetch(baseUrl+'/api'+path,{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie,'X-CSRF-Token':csrf,'Idempotency-Key':randomUUID()},body:body?JSON.stringify(body):undefined});if(res.headers.get('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];const data=await res.json();if(data.csrf)csrf=data.csrf;return {status:res.status,data};}try{await req('/register',{name:'Fixture',email:'simulation@example.test',password:'Fixture-Payment-2026!'});assert.equal((await req('/config')).data.developmentPayments,true);const o=(await req('/orders',{showId:'sample-movie',seats:['sample-cinema-A1','sample-cinema-A2']})).data;assert.equal((await req('/box')).data.purchaseCount,0);await req('/orders/'+o.id+'/report-transfer',{});assert.equal((await req('/box')).data.purchaseCount,0);assert.equal((await req('/development/orders/'+o.id+'/pay',{},'http://127.0.0.1:'+prod.server.address().port)).status,404);const results=await Promise.all([req('/development/orders/'+o.id+'/pay',{}),req('/development/orders/'+o.id+'/pay',{})]);assert.deepEqual(results.map(r=>r.status),[200,200]);const box=(await req('/box')).data;assert.equal(box.purchaseCount,1);assert.equal(box.creditHistory.filter(c=>c.source_type==='purchase').length,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM tickets WHERE order_id=?').get(o.id).n,2);db.prepare('UPDATE gifts SET active=0').run();db.prepare("UPDATE gifts SET active=1 WHERE id='alove-voucher-10'").run();const opened=await req('/box/open',{});assert.equal(opened.status,200);const voucher=opened.data.vouchers[0];assert.ok(voucher);const second=await req('/orders',{showId:'sample-movie',seats:['sample-cinema-A3','sample-cinema-A4','sample-cinema-A5'],promo:voucher.code});assert.equal(second.status,200,JSON.stringify(second.data));assert.equal(second.data.discount,19500);assert.equal((await req('/box')).data.purchaseCount,1);assert.equal((await req('/development/orders/'+second.data.id+'/pay',{})).status,200);assert.equal((await req('/box')).data.purchaseCount,2);assert.equal((await req('/box')).data.vouchers[0].status,'used');db.prepare("UPDATE shows SET is_sample=0 WHERE id='sample-concert'").run();const real=(await req('/orders',{showId:'sample-concert',seats:['sample-stage-A1']})).data;assert.equal((await req('/development/orders/'+real.id+'/pay',{})).status,403);assert.equal((await req('/orders/'+real.id)).data.status,'held');const headers=await fetch(base);assert.equal(headers.headers.get('referrer-policy'),'strict-origin-when-cross-origin');}finally{await Promise.all([app,prod].map(a=>new Promise(r=>a.server.close(r))));db.close();if(prior===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=prior;}});

test('rolling preview fills future movie and concert calendars without reopening past shows',()=>{
 const {seedPreviewSchedules}=require('../server/preview-schedules.cjs');
 const {seedSeasonal}=require('../server/seasonal-seed.cjs');
 const db=openDb(':memory:');
 const now=Date.parse('2026-12-26T22:00:00+07:00'),day=86400000;
 try{
  seed(db);seedSeasonal(db,now);
  const d=domain(db,{now:()=>now});
  const original=d.one("SELECT * FROM shows WHERE id='sample-movie'");
  const first=seedPreviewSchedules(db,now);
  assert.equal(first.through,'2027-01-09');
  assert.ok(first.shows>=84);
  assert.deepEqual({...d.one("SELECT * FROM shows WHERE id='sample-movie'")},original.starts_at>now?{...original,prices:JSON.stringify({...JSON.parse(original.prices),couple:160000})}:{...original});
  assert.deepEqual(seedPreviewSchedules(db,now),{events:0,shows:0,through:first.through});
  for(const eventId of ['trai-buon-nguoi','alove-preview-night','alove-preview-stage']){
   const shows=d.listShows(eventId);
   for(let offset=1;offset<=14;offset++){
    const date=new Date(now+7*3600000+offset*day).toISOString().slice(0,10);
    const daily=shows.filter(s=>new Date(s.starts_at+7*3600000).toISOString().slice(0,10)===date);
    assert.ok(new Set(daily.map(s=>s.starts_at)).size>=3,eventId+' '+date);
    assert.ok(daily.every(s=>s.is_sample===1));
   }
   const bookable=d.seats(shows[0].id);
   assert.ok(bookable.seats.length&&bookable.seats.every(s=>bookable.show.prices[s.tier]>0));
  }
  for(const id of ['real-tung-duong-hanoi','real-kosmik-hanoi','real-khuc-hat-thien-nhien']){
   assert.deepEqual(d.listShows(id),[]);
   assert.equal(d.one("SELECT COUNT(*) n FROM shows WHERE event_id=? AND id LIKE 'preview-slot-%'",id).n,0);
  }
  const endsAt=JSON.parse(d.one("SELECT data FROM events WHERE id='real-anh-hung-co-lau'").data).endsAt;
  assert.ok(d.listShows('real-anh-hung-co-lau').every(s=>s.starts_at<=endsAt));
  const next=seedPreviewSchedules(db,now+day);
  assert.ok(next.shows>=9);
  assert.equal(next.through,'2027-01-10');
 }finally{db.close();}
});

test('preview cinema adds row E and exactly four atomic pairs, preserving legacy F bookings',()=>{
 const {seedPreviewSchedules}=require('../server/preview-schedules.cjs');
 const {randomUUID}=require('node:crypto');
 const db=openDb(':memory:');
 const now=Date.now();
 try{
  seed(db);
  const d=domain(db,{now:()=>now});
  const a={id:'pair-customer-a',role:'customer'},b={id:'pair-customer-b',role:'customer'};
  for(const user of [a,b])db.prepare('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)').run(user.id,user.id+'@example.test',user.id,'fixture',now);
  const legacy=d.createOrder(a,{showId:'sample-movie',seats:['sample-cinema-F1']},randomUUID());
  seedPreviewSchedules(db,now);
  seedPreviewSchedules(db,now);
  const original=d.seats('sample-movie',a.id);
  assert.equal(original.seats.find(seat=>seat.label==='F1').state,'held');
  assert.equal(original.seats.filter(seat=>seat.tier==='couple').length,0);
  assert.equal(d.order(legacy.id,a).items[0].label,'F1');

  const show=d.listShows('trai-buon-nguoi').find(show=>show.room_id.startsWith('sample-film-'));
  const {seats}=d.seats(show.id,a.id);
  const pairs=seats.filter(seat=>seat.tier==='couple');
  assert.equal(seats.filter(seat=>seat.label.startsWith('E')).length,20);
  assert.equal(seats.filter(seat=>seat.label.startsWith('F')).length,4);
  assert.deepEqual(pairs.map(seat=>seat.label),['F1–F2','F3–F4','F5–F6','F7–F8']);
  assert.throws(()=>d.createOrder(a,{showId:show.id,seats:[show.room_id+'-F1']},randomUUID()),/không thuộc sơ đồ/);
  assert.throws(()=>d.createOrder(a,{showId:show.id,seats:pairs.map(seat=>seat.id)},randomUUID()),/Tối đa 6 chỗ/);
  const order=d.createOrder(a,{showId:show.id,seats:[pairs[0].id]},randomUUID());
  assert.equal(order.total,160000);
  assert.equal(order.items[0].tier,'couple');
  assert.throws(()=>d.createOrder(b,{showId:show.id,seats:[pairs[0].id]},randomUUID()),/vừa được người khác giữ/);
 }finally{db.close();}
});
