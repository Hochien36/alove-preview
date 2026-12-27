'use strict';
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const test=require('node:test');
const {openDb,seed}=require('../server/db.cjs');
const {createApp}=require('../server/main.cjs');
const {hashPassword}=require('../server/security.cjs');

for(const engine of ['sqlite',...(process.env.ALOVE_PG_TEST_URL?['postgres']:[])]){
 test(engine+': admin sample reconciliation issues QR tickets without receipts, refunds or loyalty',async t=>{
  const fixture=engine==='postgres'?require('./postgres-fixture.cjs').postgresFixture():null;
  const db=fixture?.db||openDb(':memory:');
  seed(db);
  const password='Sample-Review-Fixture-2026!';
  const hash=await hashPassword(password);
  for(const role of ['admin','customer','staff']){
   db.prepare('INSERT INTO users(id,email,name,password_hash,role,created_at) VALUES(?,?,?,?,?,?)')
    .run(role,role+'@sample-review.example.test',role,hash,role,Date.now());
  }
  const origin='https://alove-review.test';
  const app=createApp({db,origin});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+app.server.address().port+'/api';
  t.after(async()=>{
   await new Promise(resolve=>app.server.close(resolve));
   db.close();
   fixture?.cleanup();
  });

  async function login(role){
   const response=await fetch(url+'/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({email:role+'@sample-review.example.test',password})});
   assert.equal(response.status,200);
   const {csrf}=await response.json();
   const cookie=response.headers.get('set-cookie').split(';')[0];
   return async(path,body)=>{
    const headers={Cookie:cookie};
    if(body!==undefined)Object.assign(headers,{Origin:origin,'Content-Type':'application/json','X-CSRF-Token':csrf,'Idempotency-Key':randomUUID()});
    const res=await fetch(url+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
    return {status:res.status,data:await res.json()};
   };
  }
  const [admin,customer,staff]=await Promise.all(['admin','customer','staff'].map(login));
  const revenueBefore=(await admin('/admin/stats')).data.confirmedReceived;
  const orders=[['sample-movie','sample-cinema-A1'],['sample-concert','sample-stage-A1']];
  for(const [showId,seat] of orders){
   const held=await customer('/orders',{showId,seats:[seat]});
   assert.equal(held.status,200);
   const id=held.data.id;
   const review='/admin/orders/'+id+'/review-sample';
   assert.equal((await customer(review,{})).status,403);
   assert.equal((await staff(review,{})).status,403);
   assert.equal((await admin('/admin/orders/'+id)).data.canReviewSamplePayment,true);
   assert.equal((await customer('/orders/'+id)).data.canReviewSamplePayment,false);

   const results=await Promise.all([admin(review,{}),admin(review,{})]);
   for(const result of results){
    assert.equal(result.status,200);
    assert.equal(result.data.payment.status,'simulated');
    assert.equal(result.data.payment.received_amount,0);
    assert.equal(result.data.payment.bank_reference,null);
    assert.equal(result.data.tickets.length,1);
   }
   const paid=(await customer('/orders/'+id)).data;
   assert.equal(paid.status,'paid');
   assert.equal(paid.tickets[0].status,'valid');
   assert.ok(paid.tickets[0].token);
   assert.equal(results[0].data.tickets[0].id,results[1].data.tickets[0].id);
   assert.equal(app.domain.one("SELECT COUNT(*) n FROM audit WHERE action='payment.sample_review' AND resource=?",id).n,1);
   assert.equal((await customer('/orders/'+id+'/refund',{reason:'QA',payoutDetails:'QA'})).status,409);
   assert.equal((await admin('/admin/orders/'+id+'/review',{decision:'approve',receivedAmount:paid.total,bankReference:'QA-REAL',note:'Isolated fixture'})).status,409);
   assert.equal((await admin('/staff/checkin',{showId,token:paid.tickets[0].token})).status,200);
  }

  assert.equal(app.domain.loyalty.sync().created,0);
  const box=(await customer('/box')).data;
  assert.equal(box.purchaseCount,0);
  assert.equal(box.credits,0);
  const stats=(await admin('/admin/stats')).data;
  assert.equal(stats.confirmedReceived,revenueBefore);
  assert.equal(stats.ordersByStatus.find(row=>row.status==='simulated').count,2);
  assert.equal((await admin('/admin/orders?status=simulated')).data.total,2);
  assert.equal((await admin('/admin/orders?status=paid')).data.total,0);

  const reported=await customer('/orders',{showId:'sample-movie',seats:['sample-cinema-A2']});
  assert.equal(reported.status,200);
  assert.equal((await customer('/orders/'+reported.data.id+'/report-transfer',{})).status,200);
  assert.equal((await admin('/admin/orders/'+reported.data.id+'/review-sample',{})).status,409);
  db.prepare("UPDATE shows SET is_sample=0 WHERE id='sample-movie'").run();
  const ordinary=await customer('/orders',{showId:'sample-movie',seats:['sample-cinema-A3']});
  assert.equal(ordinary.status,200);
  assert.equal((await admin('/admin/orders/'+ordinary.data.id+'/review-sample',{})).status,409);
  assert.equal((await customer('/orders/'+ordinary.data.id)).data.tickets.length,0);
 });
}
