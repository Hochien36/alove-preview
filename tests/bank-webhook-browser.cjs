'use strict';
const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto');
const {openDb,seed}=require('../server/db.cjs'),{createApp}=require('../server/main.cjs');
module.exports=async function({browser,log}){
 const pgFixture=process.env.ALOVE_PG_TEST_URL?require('./postgres-fixture.cjs').postgresFixture():null,db=pgFixture?.db||openDb(':memory:');seed(db);
 const origin='http://127.0.0.1:4188',key=randomBytes(32).toString('hex');
 const app=createApp({db,origin,payment:{provider:'sepay',apiKey:key,accountNumber:'19075170299011',gateway:'Techcombank',allowInsecureLoopbackForTests:true}});
 await new Promise(r=>app.server.listen(4188,'127.0.0.1',r));
 const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('.event-card').first().waitFor();
  await page.locator('#register-button').click();await page.locator('#auth-form [name=name]').fill('Auto payment fixture');
  await page.locator('#auth-form [name=email]').fill('auto-pay-fixture@example.test');await page.locator('#auth-form [name=password]').fill('Auto-Payment-Fixture-Only!');
  await page.locator('#auth-form button.btn.primary').click();await page.waitForFunction(()=>!document.querySelector('#modal').open);
  await page.locator('.buy-ticket[data-detail="trai-buon-nguoi"]').click();await page.locator('[data-date="'+new Date(db.prepare("SELECT starts_at FROM shows WHERE id='sample-movie'").get().starts_at+7*3600000).toISOString().slice(0,10)+'"]').click();await page.locator('[data-show="sample-movie"]').click();
  await page.locator('[data-seat="sample-cinema-A1"]').click();await page.locator('#create-order-btn').click();
  await page.locator('#refresh-auto-payment').waitFor();assert.equal(await page.locator('#report-transfer').count(),0);
  await page.locator('#refresh-auto-payment').click();await page.locator('#refresh-auto-payment').waitFor();
  const order=db.prepare('SELECT o.*,p.reference FROM orders o JOIN payments p ON p.order_id=o.id LIMIT 1').get();assert.equal(order.status,'held');assert.equal(db.prepare('SELECT COUNT(*) n FROM tickets').get().n,0);
  await page.screenshot({path:'test-results/automatic-payment-waiting.png'});
  const response=await context.request.post(origin+'/api/webhooks/sepay',{headers:{Authorization:'Apikey '+key},data:{id:123456,gateway:'Techcombank',accountNumber:'19075170299011',content:'FIXTURE '+order.reference,transferType:'in',transferAmount:order.total,referenceCode:'BROWSER-AUTO-FIXTURE'}});
  assert.equal(response.status(),201);await page.locator('[data-download]').first().waitFor({timeout:12000});
  assert.equal(db.prepare('SELECT status FROM orders WHERE id=?').get(order.id).status,'paid');assert.equal(db.prepare('SELECT COUNT(*) n FROM tickets').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM bank_events').get().n,1);
  await page.screenshot({path:'test-results/automatic-payment-confirmed.png'});assert.deepEqual(errors,[]);
  log('Automatic mode displays tickets after authenticated webhook without customer report or admin approval; refresh alone never pays');
 }finally{await context.close();await new Promise(r=>app.server.close(r));db.close();pgFixture?.cleanup();}
};
