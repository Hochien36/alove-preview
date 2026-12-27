'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {randomUUID}=require('node:crypto');
const {openDb,seed}=require('../server/db.cjs');const {createApp}=require('../server/main.cjs');
test('Alove: API integration and transactional invariants',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alove-api-'));const filename=path.join(dir,'test.sqlite');const db=openDb(filename);seed(db);let clock=Date.now();
 const origin='http://alove.test';const a=createApp({db,origin,now:()=>clock,holdSeconds:300});const b=createApp({db:openDb(filename),origin,now:()=>clock,holdSeconds:300});
 await Promise.all([new Promise(r=>a.server.listen(0,'127.0.0.1',r)),new Promise(r=>b.server.listen(0,'127.0.0.1',r))]);
 const bases=[a,b].map(v=>'http://127.0.0.1:'+v.server.address().port);
 t.after(async()=>{await Promise.all([a,b].map(v=>new Promise(r=>v.server.close(r))));a.db.close();b.db.close();fs.rmSync(dir,{recursive:true,force:true});});
 function client(index=0){return {cookie:'',csrf:'',user:null,async req(route,method='GET',body,extra={}){const headers={Origin:origin,...(this.cookie?{Cookie:this.cookie}:{}),...(this.csrf?{'X-CSRF-Token':this.csrf}:{}),...extra};if(method!=='GET')headers['Content-Type']='application/json';const response=await fetch(bases[index]+'/api'+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});if(response.headers.get('set-cookie'))this.cookie=response.headers.get('set-cookie').split(';')[0];const json=await response.json();if(json.csrf)this.csrf=json.csrf;if(json.user)this.user=json.user;return {status:response.status,data:json,headers:response.headers};}};}
 const alice=client(),bob=client(1),admin=client(),staff=client(1),stranger=client();
 async function ok(c,route,method='GET',body,extra){const r=await c.req(route,method,body,extra);assert.equal(r.status,200,JSON.stringify(r.data));return r.data;}
 const register=(c,name)=>ok(c,'/register','POST',{name,email:name+'@example.test',password:'Test-private-12345!'});
 let order;
 const seat=n=>'sample-cinema-A'+n;
 const make=(c,seats,extra={},key=randomUUID())=>ok(c,'/orders','POST',{showId:'sample-movie',seats,...extra},{'Idempotency-Key':key});
 const approve=(id,extra={})=>ok(admin,'/admin/orders/'+id+'/review','POST',{decision:'approve',receivedAmount:65000,bankReference:randomUUID(),note:'Isolated automated fixture; no actual bank transfer.',...extra});
 await t.test('registration, persistent password hash and secure cookie',async()=>{
  const r=await alice.req('/register','POST',{name:'alice',email:'alice@example.test',password:'Test-private-12345!'});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);assert.match(db.prepare('SELECT password_hash FROM users WHERE id=?').get(alice.user.id).password_hash,/^scrypt:/);assert.equal((await ok(alice,'/session')).user.email,'alice@example.test');await register(bob,'bob');await register(admin,'admin');await register(staff,'staff');db.prepare("UPDATE users SET role='admin' WHERE id=?").run(admin.user.id);db.prepare("UPDATE users SET role='staff' WHERE id=?").run(staff.user.id);
 });
 await t.test('catalog and bank configuration come from server',async()=>{assert.equal((await ok(alice,'/events')).events.length,36);const c=await ok(alice,'/config');assert.equal(c.bank.accountNumber,'19075170299011');assert.equal(c.emailConfigured,false);assert.equal((await ok(alice,'/shows/sample-movie/seats')).seats.length,120);});
 await t.test('upcoming film cannot expose schedules or create an order via direct API',async()=>{
  const upcoming=(await ok(alice,'/events')).events.filter(e=>e.kind==='movie'&&e.status.startsWith('Sắp chiếu'));assert.equal(upcoming.length,9);assert.ok(upcoming.every(e=>e.bookable===false));
  const sample=db.prepare("SELECT * FROM shows WHERE id='sample-movie'").get();db.prepare('INSERT INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES(?,?,?,?,?,1)').run('upcoming-api-fixture',upcoming[0].id,sample.room_id,clock+86400000,sample.prices);
  assert.deepEqual((await ok(alice,'/events/'+upcoming[0].id+'/shows')).shows,[]);assert.equal((await alice.req('/shows/upcoming-api-fixture/seats')).status,409);const response=await alice.req('/orders','POST',{showId:'upcoming-api-fixture',seats:[seat(20)]},{'Idempotency-Key':randomUUID()});assert.equal(response.status,409);assert.match(response.data.error,/sắp chiếu chưa mở đặt vé/);
 });
 await t.test('auth, role and CSRF guards',async()=>{assert.equal((await stranger.req('/orders')).status,401);assert.equal((await alice.req('/admin/stats')).status,403);assert.equal((await alice.req('/staff/shows')).status,403);assert.equal((await alice.req('/profile','PATCH',{name:'bad'},{'X-CSRF-Token':'invalid'})).status,403);assert.equal((await alice.req('/profile','PATCH',{name:'bad'},{Origin:'https://attacker.invalid'})).status,403);});
 await t.test('public box odds reveal no wallet, and collection/download routes require ownership',async()=>{const info=await ok(stranger,'/box/catalog');assert.equal(info.rates.length,8);assert.equal(info.credits,undefined);assert.equal(info.unavailableRewards.length,2);assert.equal((await stranger.req('/box/collection/claim','POST',{})).status,401);assert.equal((await alice.req('/box/collection/claim','POST',{})).status,409);assert.equal((await alice.req('/gifts/not-owned/sticker')).status,404);});
 await t.test('two clients against two DB connections compete for same seat',async()=>{
  const responses=await Promise.all([alice.req('/orders','POST',{showId:'sample-movie',seats:[seat(1)],total:1},{'Idempotency-Key':randomUUID()}),bob.req('/orders','POST',{showId:'sample-movie',seats:[seat(1)]},{'Idempotency-Key':randomUUID()})]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);order=responses.find(r=>r.status===200).data;assert.equal(order.total,65000);assert.equal(db.prepare('SELECT COUNT(*) n FROM inventory WHERE show_id=? AND seat_id=?').get('sample-movie',seat(1)).n,1);
 });
 await t.test('order ownership checked on read and mutation',async()=>{const other=order.user_id===alice.user.id?bob:alice;assert.equal((await other.req('/orders/'+order.id)).status,403);assert.equal((await other.req('/orders/'+order.id+'/report-transfer','POST',{})).status,403);});
 await t.test('idempotent order creation and changed-payload rejection',async()=>{const key=randomUUID();const o=await make(alice,[seat(2)],{},key);assert.equal((await make(alice,[seat(2)],{},key)).id,o.id);assert.equal((await alice.req('/orders','POST',{showId:'sample-movie',seats:[seat(3)]},{'Idempotency-Key':key})).status,409);assert.equal(o.total,65000);});
 await t.test('concert allowance spans multiple orders and is restored on cancellation',async()=>{
  const showId='sample-concert';
  const {seats}=await ok(alice,'/shows/'+showId+'/seats');
  const units=seats.filter(s=>s.state==='available').map(s=>s.id);
  const checkout=(customer,seats,key=randomUUID())=>customer.req('/orders','POST',{showId,seats},{'Idempotency-Key':key});
  const key=randomUUID();
  const first=await checkout(alice,units.slice(0,4),key);
  const second=await checkout(alice,units.slice(4,6));
  assert.equal(first.status,200);
  assert.equal(second.status,200);
  assert.equal((await checkout(alice,units.slice(0,4),key)).data.id,first.data.id);
  assert.equal((await ok(alice,'/shows/'+showId+'/seats')).maxSelectable,0);
  assert.equal((await checkout(alice,[units[6]])).status,409);
  assert.equal((await ok(bob,'/shows/'+showId+'/seats')).maxSelectable,6);
  await ok(alice,'/orders/'+second.data.id+'/cancel','POST',{});
  assert.equal((await ok(alice,'/shows/'+showId+'/seats')).maxSelectable,2);
  assert.equal((await checkout(alice,[units[6]])).status,200);
 });
 await t.test('concurrent checkout for the last VIP ticket creates at most one sale',async()=>{
  const roomId='qa-last-vip-room',showId='qa-last-vip-show',seatId='qa-last-vip-seat';
  db.prepare("INSERT INTO rooms(id,venue_id,name) SELECT ?,venue_id,? FROM rooms WHERE id='sample-stage'").run(roomId,'VIP fixture room');
  db.prepare('INSERT INTO seats(id,room_id,label,tier) VALUES(?,?,?,?)').run(seatId,roomId,'VIP-01','vip');
  db.prepare("INSERT INTO shows(id,event_id,room_id,starts_at,prices,is_sample) SELECT ?,event_id,?,starts_at,?,1 FROM shows WHERE id='sample-concert'").run(showId,roomId,JSON.stringify({vip:125000}));
  const checkout=c=>c.req('/orders','POST',{showId,seats:[seatId]},{'Idempotency-Key':randomUUID()});
  const results=await Promise.all([checkout(alice),checkout(bob)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const winner=results.find(r=>r.status===200).data;
  const paid=await approve(winner.id,{receivedAmount:125000});
  assert.equal(paid.tickets.length,1);
  assert.equal((await ok(alice,'/shows/'+showId+'/seats')).seats[0].state,'sold');
  assert.equal((await checkout(bob)).status,409);
 });
 await t.test('U22 uses verified eligibility and the same physical seat inventory',async()=>{assert.equal((await alice.req('/orders','POST',{showId:'sample-movie',seats:[seat(10)],ticketClass:'u22'},{'Idempotency-Key':randomUUID()})).status,403);db.prepare('UPDATE users SET verified_u22=1 WHERE id=?').run(alice.user.id);const o=await make(alice,[seat(10)],{ticketClass:'u22'});assert.equal(o.total,45000);assert.equal((await bob.req('/orders','POST',{showId:'sample-movie',seats:[seat(10)]},{'Idempotency-Key':randomUUID()})).status,409);});
 await t.test('payment report does not issue tickets; repeated approval issues one ticket',async()=>{
  const owner=order.user_id===alice.user.id?alice:bob;const reported=await ok(owner,'/orders/'+order.id+'/report-transfer','POST',{});assert.equal(reported.status,'awaiting_review');assert.equal(reported.tickets.length,0);const body={decision:'approve',receivedAmount:order.total,bankReference:'BANK-UNIQUE-1',note:'Test fixture only'};const results=await Promise.all([admin.req('/admin/orders/'+order.id+'/review','POST',body),admin.req('/admin/orders/'+order.id+'/review','POST',body)]);assert.deepEqual(results.map(r=>r.status),[200,200]);assert.equal((await ok(owner,'/orders/'+order.id)).tickets.length,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM tickets WHERE order_id=?').get(order.id).n,1);assert.equal(db.prepare('SELECT state FROM inventory WHERE order_id=?').get(order.id).state,'sold');
 });
 await t.test('bank receipt cannot be reused for another order',async()=>{const o=await make(alice,[seat(3)]);assert.equal((await admin.req('/admin/orders/'+o.id+'/review','POST',{decision:'approve',receivedAmount:o.total,bankReference:'BANK-UNIQUE-1',note:'duplicate receipt'})).status,409);});
 await t.test('staff assignment, wrong show, concurrent single-use check-in',async()=>{
  const o=await ok(admin,'/admin/orders/'+order.id);assert.equal((await staff.req('/staff/checkin','POST',{showId:'sample-movie',token:o.tickets[0].token})).status,403);await ok(admin,'/admin/assignments','POST',{userId:staff.user.id,showId:'sample-movie'});await ok(admin,'/admin/assignments','POST',{userId:staff.user.id,showId:'sample-concert'});assert.equal((await staff.req('/staff/checkin','POST',{showId:'sample-concert',token:o.tickets[0].token})).status,409);const results=await Promise.all([staff.req('/staff/checkin','POST',{showId:'sample-movie',token:'ALOVE:'+o.tickets[0].token}),admin.req('/staff/checkin','POST',{showId:'sample-movie',token:o.tickets[0].token})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await staff.req('/staff/checkin','POST',{showId:'sample-movie',token:'does-not-exist'})).status,404);
 });
 await t.test('holds expire and late transfer never takes reassigned seats',async()=>{
  const expired=await make(alice,[seat(4)]);await ok(alice,'/orders/'+expired.id+'/report-transfer','POST',{});clock+=301000;const o=await ok(alice,'/orders/'+expired.id);assert.equal(o.status,'needs_reconciliation');const replacement=await make(bob,[seat(4)]);await approve(replacement.id,{bankReference:'BANK-NEW-4'});const late=await approve(expired.id,{bankReference:'BANK-LATE-4'});assert.equal(late.status,'needs_reconciliation');assert.equal(late.tickets.length,0);assert.equal(db.prepare('SELECT order_id FROM inventory WHERE seat_id=? AND show_id=?').get(seat(4),'sample-movie').order_id,replacement.id);const response=await ok(alice,'/orders/'+expired.id+'/refund','POST',{reason:'Late payment fixture',payoutDetails:'Test-only account'});assert.equal(response.refund.amount,65000);
 });
 await t.test('reporting after a mismatched receipt preserves reconciliation and the refund path',async()=>{
  const order=await make(alice,[seat(5)]);
  const received=await approve(order.id,{receivedAmount:64000});
  assert.equal(received.status,'needs_reconciliation');
  assert.equal(received.tickets.length,0);
  const reported=await ok(alice,'/orders/'+order.id+'/report-transfer','POST',{});
  assert.equal(reported.status,'needs_reconciliation');
  assert.equal(reported.payment.received_amount,64000);
  const refund=await ok(alice,'/orders/'+order.id+'/refund','POST',{reason:'Mismatched deposit fixture',payoutDetails:'Test-only account'});
  assert.equal(refund.refund.amount,64000);
 });
 await t.test('manual rejection releases hold; cancellation is idempotent',async()=>{const o=await make(alice,[seat(6)]);await ok(admin,'/admin/orders/'+o.id+'/review','POST',{decision:'reject',note:'No transfer found; isolated fixture'});assert.equal(db.prepare('SELECT COUNT(*) n FROM inventory WHERE order_id=?').get(o.id).n,0);const c=await make(bob,[seat(6)]);assert.equal((await ok(bob,'/orders/'+c.id+'/cancel','POST',{})).status,'cancelled');assert.equal((await ok(bob,'/orders/'+c.id+'/cancel','POST',{})).status,'cancelled');});
 await t.test('refund request does not claim money returned; completion cancels ticket once',async()=>{
  const o=await make(alice,[seat(7)]);const paid=await approve(o.id);const request=await ok(alice,'/orders/'+o.id+'/refund','POST',{reason:'Cannot attend test schedule',payoutDetails:'Test bank account'});assert.equal(request.status,'refund_requested');assert.equal(request.refund.status,'requested');assert.equal((await staff.req('/staff/checkin','POST',{showId:'sample-movie',token:paid.tickets[0].token})).status,409);const body={decision:'approve',amount:65000,reference:'REFUND-7',note:'Test transfer fixture'};const results=await Promise.all([admin.req('/admin/orders/'+o.id+'/refund','POST',body),admin.req('/admin/orders/'+o.id+'/refund','POST',body)]);assert.deepEqual(results.map(r=>r.status),[200,200]);assert.equal((await ok(alice,'/orders/'+o.id)).tickets[0].status,'cancelled');assert.equal((await staff.req('/staff/checkin','POST',{showId:'sample-movie',token:paid.tickets[0].token})).status,409);
 });
 await t.test('cannot change used show or sold seat; admin data editing validated',async()=>{assert.equal((await admin.req('/admin/shows/sample-movie','PATCH',{prices:{standard:1,vip:1,vvip:1}})).status,409);assert.equal((await admin.req('/admin/seats/'+seat(1),'PATCH',{label:'NEW'})).status,409);assert.equal((await admin.req('/admin/users/'+admin.user.id,'PATCH',{role:'customer'})).status,409);const r=await ok(admin,'/admin/events');assert.ok(r.items[0].data);});
 await t.test('blind box: valid grants, repeated opens, ownership and single redemption',async()=>{
  db.prepare('UPDATE gifts SET active=0').run();db.prepare("INSERT INTO gifts(id,name,description,stock,weight,active,is_demo) VALUES('physical-fixture','Fixture physical gift','Test handover only',100,100,1,1)").run();const initialCredits=(await ok(alice,'/box')).credits;const key=randomUUID(),grant={userId:alice.user.id,quantity:2,reason:'Demo allocation, no sale'};await ok(admin,'/admin/credits','POST',grant,{'Idempotency-Key':key});await ok(admin,'/admin/credits','POST',grant,{'Idempotency-Key':key});assert.equal((await ok(alice,'/box')).credits,initialCredits+2);const openKey=randomUUID();const results=await Promise.all([alice.req('/box/open','POST',{}, {'Idempotency-Key':openKey}),alice.req('/box/open','POST',{}, {'Idempotency-Key':openKey})]);assert.deepEqual(results.map(r=>r.status),[200,200]);assert.equal(results[0].data.openId,results[1].data.openId);const data=await ok(alice,'/box');assert.equal(data.credits,initialCredits+1);assert.equal(data.history.length,1);assert.equal(db.prepare("SELECT stock FROM gifts WHERE id='physical-fixture'").get().stock,99);const gift=data.history[0].user_gift_id;assert.equal((await bob.req('/gifts/'+gift+'/redeem','POST',{})).status,403);await ok(alice,'/gifts/'+gift+'/redeem','POST',{});await ok(alice,'/gifts/'+gift+'/redeem','POST',{});const deliver={note:'Test handover only'};await Promise.all([ok(admin,'/admin/gifts/'+gift+'/deliver','POST',deliver),ok(admin,'/admin/gifts/'+gift+'/deliver','POST',deliver)]);assert.equal(db.prepare("SELECT COUNT(*) n FROM audit WHERE action='gift.deliver' AND resource=?").get(gift).n,1);
 });
 await t.test('out-of-stock does not consume credit',async()=>{const before=(await ok(alice,'/box')).credits;db.prepare('UPDATE gifts SET stock=0').run();assert.equal((await alice.req('/box/open','POST',{}, {'Idempotency-Key':randomUUID()})).status,409);assert.equal((await ok(alice,'/box')).credits,before);});
 await t.test('two different requests on two connections cannot spend one remaining box credit twice',async()=>{
  db.prepare("UPDATE gifts SET stock=10,active=1 WHERE id='physical-fixture'").run();const racer=client(),second=client(1);await register(racer,'box-racer');second.cookie=racer.cookie;second.csrf=racer.csrf;await ok(admin,'/admin/credits','POST',{userId:racer.user.id,quantity:1,reason:'Single-credit concurrency fixture'},{'Idempotency-Key':randomUUID()});const responses=await Promise.all([racer.req('/box/open','POST',{}, {'Idempotency-Key':randomUUID()}),second.req('/box/open','POST',{}, {'Idempotency-Key':randomUUID()})]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal((await ok(racer,'/box')).credits,0);assert.equal(db.prepare('SELECT COUNT(*) n FROM box_opens WHERE user_id=?').get(racer.user.id).n,1);assert.equal(db.prepare("SELECT stock FROM gifts WHERE id='physical-fixture'").get().stock,9);
 });
 await t.test('legacy import archives only own demo records, never real tickets',async()=>{const count=db.prepare('SELECT COUNT(*) n FROM tickets').get().n;assert.equal((await bob.req('/legacy-import','POST',{orders:[{id:'demo',eventId:'dune',email:alice.user.email,status:'success'}]})).status,400);await ok(alice,'/legacy-import','POST',{orders:[{id:'demo',eventId:'dune',email:alice.user.email,status:'success',total:123,seats:['A1']}]});assert.equal(db.prepare('SELECT COUNT(*) n FROM tickets').get().n,count);});
 await t.test('catalog creation, filtering, pagination and audit',async()=>{const v=await ok(admin,'/admin/venues','POST',{name:'Test-only venue',city:'Test City',address:'Test Address',active:1});assert.ok(v.id);const list=await ok(admin,'/admin/venues?q=Test-only&limit=1&page=1');assert.equal(list.items.length,1);assert.equal(list.total,1);const audit=await ok(admin,'/admin/audit?limit=100');assert.ok(audit.items.some(a=>a.action==='payment.confirm'));});
 await t.test('sessions invalidate on logout; login is limited',async()=>{await ok(bob,'/logout','POST',{});assert.equal((await bob.req('/orders')).status,401);for(let i=0;i<12;i++)assert.equal((await stranger.req('/login','POST',{email:'unknown@example.test',password:'Test-wrong-password'})).status,401);assert.equal((await stranger.req('/login','POST',{email:'unknown@example.test',password:'Test-wrong-password'})).status,429);});
 await t.test('U22 HTTP flow protects private proof and approval controls, including session eligibility refresh',async()=>{
  const young=client();await register(young,'young-fixture');await ok(young,'/profile','PATCH',{name:'Young fixture',verified_u22:1});assert.equal((await ok(young,'/session')).user.verifiedU22,false);const proof=fs.readFileSync(path.join(__dirname,'../dist/assets/bank-qr-cropped.png')).toString('base64');const r=await ok(young,'/u22/requests','POST',{fullName:'Isolated fixture',birthDate:(new Date(clock).getUTCFullYear()-20)+'-01-01',proofBase64:proof,note:'Not an actual identity document',consent:true},{'Idempotency-Key':randomUUID()});assert.equal(r.status,'pending');assert.equal(r.proof,undefined);
  const own=await fetch(bases[0]+'/api/u22/requests/'+r.id+'/proof',{headers:{Cookie:young.cookie}});assert.equal(own.status,200);assert.equal(own.headers.get('content-type'),'image/png');assert.equal((await alice.req('/u22/requests/'+r.id+'/proof')).status,403);assert.equal((await staff.req('/u22/requests/'+r.id+'/proof')).status,403);assert.equal((await young.req('/admin/u22/'+r.id+'/review','POST',{decision:'approve',documentChecked:true,note:'Self approve'})).status,403);const list=await ok(admin,'/admin/u22');assert.equal(list.items[0].proof,undefined);assert.equal(list.items[0].proof_hash,undefined);assert.equal((await admin.req('/admin/u22/'+r.id+'/review','POST',{decision:'approve',note:'Test'})).status,400);await ok(admin,'/admin/u22/'+r.id+'/review','POST',{decision:'approve',documentChecked:true,note:'Fixture only; not real proof'});assert.equal((await ok(young,'/session')).user.verifiedU22,true);assert.equal((await young.req('/u22/requests/'+r.id+'/proof')).status,410);
 });
 await t.test('two clients cannot buy final food stock or collect same pickup twice',async()=>{
  const food=(await ok(alice,'/shows/sample-movie/seats')).concessions.find(p=>p.id.endsWith('-water'));db.prepare('UPDATE concessions SET stock=1 WHERE id=?').run(food.id);const buyer=client(1);await register(buyer,'food-racer');const body=seat=>({showId:'sample-movie',seats:[seat],concessions:[{productId:food.id,quantity:1}]});const replies=await Promise.all([alice.req('/orders','POST',body('sample-cinema-B1'),{'Idempotency-Key':randomUUID()}),buyer.req('/orders','POST',body('sample-cinema-B2'),{'Idempotency-Key':randomUUID()})]);assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);const o=replies.find(r=>r.status===200).data;assert.equal(o.addons_total,20000);const paid=await approve(o.id,{receivedAmount:o.total});assert.ok(paid.concessions.claim);const token='ALOVE-FOOD:'+paid.concessions.claim.token;assert.equal((await staff.req('/staff/concessions/lookup','POST',{token})).status,200);const picked=await Promise.all([staff.req('/staff/concessions/collect','POST',{token,confirmDelivered:true}),admin.req('/staff/concessions/collect','POST',{token,confirmDelivered:true})]);assert.deepEqual(picked.map(r=>r.status).sort(),[200,409]);assert.equal(db.prepare('SELECT stock FROM concessions WHERE id=?').get(food.id).stock,0);
 });
 await t.test('database integrity and persistence on reopen',async()=>{assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);const reopened=openDb(filename);assert.ok(reopened.prepare('SELECT COUNT(*) n FROM orders').get().n>0);assert.equal(reopened.prepare("SELECT COUNT(*) n FROM tickets WHERE status='used'").get().n,1);reopened.close();});
});

test('refund confirmation is queued atomically, skips demo orders and retries without sending twice',async()=>{
 const {domain}=require('../server/domain.cjs');
 const {refundEmails}=require('../server/refund-emails.cjs');
 const db=openDb(':memory:');seed(db);
 try{
  let clock=Date.now();
  const from='Alove <qa@example.test>',user={id:'email-qa',role:'customer'},actor={id:'email-admin',role:'admin'};
  const d=domain(db,{now:()=>clock,refundEmailFrom:from});
  for(const u of [user,actor])d.run('INSERT INTO users(id,email,name,password_hash,created_at,role) VALUES(?,?,?,?,?,?)',u.id,u.id+'@example.test','Fixture','Fixture only',clock,u.role);
  function complete(seat){
   const o=d.createOrder(user,{showId:'sample-movie',seats:[seat]},randomUUID());
   d.reviewPayment(actor,o.id,{decision:'approve',receivedAmount:o.total,bankReference:randomUUID(),note:'Test payment only'});
   d.requestRefund(user,o.id,{reason:'Test refund only',payoutDetails:'Test details only'});
   return d.resolveRefund(actor,o.id,{decision:'approve',amount:o.total,reference:randomUUID(),note:'Test refund completed'});
  }
  assert.equal(complete('sample-cinema-A1').refund.confirmation_email,null);
  d.run("UPDATE shows SET is_sample=0 WHERE id='sample-movie'");
  const order=complete('sample-cinema-A1');
  assert.equal(order.refund.confirmation_email,'queued');
  d.resolveRefund(actor,order.id,{decision:'approve'});
  const requests=[];
  const mail=refundEmails(d,{apiKey:'fixture-only',from},'https://alove.example.test',async(url,options)=>{
   requests.push({url,key:options.headers['Idempotency-Key'],payload:JSON.parse(options.body)});
   return new Response(null,{status:requests.length===1?503:200});
  });
  await mail.poll();
  assert.equal(d.order(order.id,user).refund.confirmation_email,'queued');
  clock+=31000;
  await Promise.all([mail.poll(),mail.poll()]);
  assert.equal(d.order(order.id,user).refund.confirmation_email,'sent');
  await mail.poll();
  assert.equal(requests.length,2);
  assert.deepEqual(requests[0],requests[1]);
  assert.deepEqual(requests[1].payload.to,[user.id+'@example.test']);
  assert.match(requests[1].payload.text,/Vé của tôi/);
 }finally{db.close();}
});
