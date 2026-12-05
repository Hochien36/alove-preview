'use strict';
const assert=require('node:assert/strict');
module.exports=async function({db,admin,browser,origin,log}){
 await admin.locator('[data-admin-section=orders]').click();
 const paid=db.prepare("SELECT COUNT(*) n FROM orders WHERE status='paid'").get().n;
 const expired=db.prepare("SELECT COUNT(*) n FROM orders WHERE status='expired'").get().n;
 assert.ok(paid>0&&expired>0);
 assert.equal(await admin.locator('[data-order-status=paid] b').textContent(),String(paid));
 await admin.locator('[data-order-status=paid]').click();
 await admin.waitForFunction(()=>document.querySelector('#admin-filter').value==='paid'&&[...document.querySelectorAll('[data-order-row]')].every(e=>e.dataset.orderState==='paid'));
 assert.equal(await admin.locator('[data-order-row]').count(),paid);
 assert.equal(await admin.locator('.admin-order-badge').first().textContent(),'Thành công · Đã thanh toán');
 await admin.screenshot({path:'test-results/admin-orders-paid.png',fullPage:true});
 await admin.locator('[data-order-status=expired]').click();
 await admin.waitForFunction(()=>document.querySelector('#admin-filter').value==='expired'&&[...document.querySelectorAll('[data-order-row]')].length>0&&[...document.querySelectorAll('[data-order-row]')].every(e=>e.dataset.orderState==='expired'));
 assert.equal(await admin.locator('[data-order-row]').count(),expired);
 assert.equal(await admin.locator('.tone-success.admin-order-badge').count(),0);
 await admin.locator('#admin-search').fill('NONEXISTENT-ORDER-FIXTURE');await admin.locator('#admin-find').click();await admin.locator('#admin-table .notice').filter({hasText:'Không có đơn phù hợp'}).waitFor();
 await admin.locator('#admin-search').fill('');await admin.locator('[data-order-status=""]').click();await admin.locator('#admin-orders-refresh').click();
 log('Admin order badges distinguish paid and expired orders; status counts, quick filters, search and refresh use real database');
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,storageState:await admin.context().storageState()});
 try{const mobile=await context.newPage();await mobile.goto(origin+'/#admin',{waitUntil:'domcontentloaded'});await mobile.locator('.admin-order-list').waitFor();await mobile.locator('[data-order-status=paid]').click();await mobile.locator('[data-order-status=paid].selected').waitFor();await mobile.locator('.admin-order-badge.tone-success').first().waitFor();await mobile.locator('[data-order-row]').first().scrollIntoViewIfNeeded();assert.ok(await mobile.locator('[data-order-row]').first().evaluate(e=>e.scrollWidth<=e.clientWidth+1));await mobile.screenshot({path:'test-results/admin-orders-mobile.png'});log('Mobile admin shows complete order status and amount without horizontal card scrolling');}finally{await context.close();}
};
