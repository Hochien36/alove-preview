'use strict';
const {randomUUID,randomInt}=require('node:crypto');
const {transaction}=require('./db.cjs');const {ensure,text,integer,digest,token}=require('./security.cjs');
const {isUpcomingMovie,bookingClosed,catalogState}=require('./event-policy.cjs');
const {loyalty}=require('./loyalty.cjs');
const {paymentInstructions}=require('./bank-qr.cjs');
const {concessions}=require('./concessions.cjs');
const {u22}=require('./u22.cjs');
const {concertLayout}=require('./concert-layout.cjs');
const {projectEventsById}=require('./project-catalog.cjs');
function domain(db,options={}){
 const now=options.now||Date.now;const holdSeconds=Number(options.holdSeconds||process.env.HOLD_SECONDS||300);
 ensure(Number.isInteger(holdSeconds)&&holdSeconds>=1&&holdSeconds<=3600,500,'HOLD_SECONDS không hợp lệ.');
 const one=(sql,...v)=>db.prepare(sql).get(...v);const all=(sql,...v)=>db.prepare(sql).all(...v);const run=(sql,...v)=>db.prepare(sql).run(...v);
 const tx=fn=>transaction(db,fn);
 const audit=(actor,action,resource,details={})=>run('INSERT INTO audit(actor_id,action,resource,details,created_at) VALUES(?,?,?,?,?)',actor,action,resource,JSON.stringify(details),now());
 const rewards=loyalty({one,all,run,now,audit,tx,settings});
 const snacks=concessions({one,all,run,now,audit,tx});
 const eligibility=u22({one,all,run,now,audit,tx});
 function expire(){
  run("UPDATE orders SET status=CASE WHEN status='awaiting_review' THEN 'needs_reconciliation' ELSE 'expired' END WHERE status IN ('held','awaiting_review') AND expires_at<=?",now());
  run("DELETE FROM inventory WHERE state='held' AND expires_at<=?",now());
  rewards.expireVouchers();snacks.expire();
  run('DELETE FROM sessions WHERE expires_at<=?',now());
 }
 function settings(){const stored=Object.fromEntries(all('SELECT * FROM settings').map(s=>[s.key,JSON.parse(s.value)]));const bank=stored.bank||{name:process.env.BANK_NAME||'Techcombank',accountName:process.env.BANK_ACCOUNT_NAME||'HO HUU CHIEN',accountNumber:process.env.BANK_ACCOUNT_NUMBER||'19075170299011',bin:process.env.BANK_BIN||null,qrPath:process.env.BANK_QR_PATH||'/assets/bank-qr-cropped.png'};if(!bank.bin&&bank.name.toLowerCase()==='techcombank'&&bank.accountNumber==='19075170299011')bank.bin='970407';if(bank.qrPath==='/assets/bank-qr-original.png')bank.qrPath='/assets/bank-qr-cropped.png';return {
  bank,
  refund:stored.refund||{cutoffHours:Number(process.env.REFUND_CUTOFF_HOURS||24),percent:Number(process.env.REFUND_PERCENT||100)},box:stored.box_config,referencePrices:stored.reference_prices||[],emailConfigured:!!options.refundEmailFrom,paymentProvider:options.paymentProvider||'manual_bank_transfer',autoConfirmationConfigured:!!options.autoConfirmationConfigured,holdSeconds,developmentPayments:!!options.developmentPayments};}
 function show(id){return one('SELECT s.*,e.title,e.kind,e.data,v.name venue,v.id venue_id,v.city,v.address,r.name room FROM shows s JOIN events e ON e.id=s.event_id JOIN rooms r ON r.id=s.room_id JOIN venues v ON v.id=r.venue_id WHERE s.id=?',id);}
 function catalog(){return all('SELECT * FROM events WHERE active=1').map(e=>{
  const {image,trailer,artwork,posterSource,posterSourceUrl,posterCaption,...data}=JSON.parse(e.data),shows=listShows(e.id),standardPrices=shows.flatMap(s=>e.kind==='concert'?Object.entries(s.prices).filter(([tier])=>tier!=='u22').map(([,price])=>price):[s.prices.standard]).filter(Number.isSafeInteger);
  const project=projectEventsById.get(e.id);
  const media=project?.kind===e.kind?project:null;
  const state=catalogState(e,now(),shows.length>0);
  const status=data.autoRelease===true&&state==='showing'&&/^sắp chiếu/i.test(data.status||'')?'Đang chiếu thử nghiệm':data.status;
  return {...data,image:media?.image??(image==='/assets/demo-film.svg'?image:null),artwork:media?.artwork??[],trailer:e.kind==='movie'?media?.trailer??null:null,id:e.id,title:e.title,kind:e.kind,genre:typeof data.genre==='string'?data.genre:'Chưa phân loại',status:typeof status==='string'?status:'Chưa mở lịch',bookable:shows.length>0,catalogState:state,catalogStatus:state==='unverified'?'Chưa có lịch cập nhật':state==='ended'?'Đã kết thúc':state==='sold_out'?'Hết vé':shows.length?'Đang mở lịch trên Alove':'Chưa mở lịch',
   scheduleSummary:shows.map(s=>({startsAt:s.starts_at,city:s.city})),
   city:shows.length?[...new Set(shows.map(s=>s.city))].join(' & '):data.city,venue:shows.length?[...new Set(shows.map(s=>s.venue))].join(' · '):data.venue,
   date:shows.length?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(shows[0].starts_at):data.date,
   price:standardPrices.length?Math.min(...standardPrices):data.price,priceMax:standardPrices.length?Math.max(...standardPrices):data.priceMax};
 });}
 function listShows(eventId){const event=one('SELECT kind,data FROM events WHERE id=?',eventId);if(!event||isUpcomingMovie(event,now())||bookingClosed(event,now()))return [];return all('SELECT s.*,r.name room,v.name venue,v.city FROM shows s JOIN rooms r ON r.id=s.room_id JOIN venues v ON v.id=r.venue_id JOIN events e ON e.id=s.event_id WHERE s.event_id=? AND s.active=1 AND r.active=1 AND v.active=1 AND e.active=1 AND s.starts_at>? ORDER BY s.starts_at',eventId,now()).map(s=>({...s,prices:JSON.parse(s.prices)}));}
 function requireBookableShow(s){
  ensure(!isUpcomingMovie(s,now()),409,'Phim sắp chiếu chưa mở đặt vé.');
  ensure(!bookingClosed(s,now()),409,'Sự kiện đã kết thúc, hết vé hoặc chưa mở bán trên Alove.');
  ensure(s.active&&s.starts_at>now(),409,'Suất không mở bán.');
  const room=one('SELECT r.active,v.active venue_active,e.active event_active FROM rooms r JOIN venues v ON v.id=r.venue_id JOIN events e ON e.id=? WHERE r.id=?',s.event_id,s.room_id);
  ensure(room?.active&&room.venue_active&&room.event_active,409,'Địa điểm hoặc sự kiện đã ngừng bán.');
 }
 function remainingSeats(s,userId){
  if(s.kind!=='concert'||!userId)return 6;
  const {n}=one('SELECT COUNT(*) n FROM inventory i JOIN orders o ON o.id=i.order_id WHERE i.show_id=? AND o.user_id=?',s.id,userId);
  return Math.max(0,6-n);
 }
 function movieSeatInLayout(seat,prices){
  const pairsAvailable=Number.isSafeInteger(prices.couple)&&prices.couple>0;
  if(seat.tier==='couple')return pairsAvailable;
  return !pairsAvailable||!/^F\d+$/i.test(seat.label);
 }
 function seats(showId,userId){return tx(()=>{expire();const s=show(showId);ensure(s,404,'Không tìm thấy suất.');requireBookableShow(s);const prices=JSON.parse(s.prices);const units=all('SELECT s.id,s.label,s.tier,i.state,i.order_id,i.expires_at,o.user_id FROM seats s LEFT JOIN inventory i ON i.seat_id=s.id AND i.show_id=? LEFT JOIN orders o ON o.id=i.order_id WHERE s.room_id=? AND s.active=1',showId,s.room_id).filter(seat=>s.kind!=='movie'||movieSeatInLayout(seat,prices)).map(s=>({id:s.id,label:s.label,tier:s.tier,state:s.state||'available',mine:s.user_id===userId,expiresAt:s.expires_at})).sort((a,b)=>a.label.localeCompare(b.label,'vi',{numeric:true}));const {data,...publicShow}=s;return {show:{...publicShow,prices},concertLayout:concertLayout(s,units),maxSelectable:remainingSeats(s,userId),serverTime:now(),concessions:snacks.catalog(s),seats:units};});}
 function order(id,user){
  const o=one('SELECT * FROM orders WHERE id=?',id);ensure(o,404,'Không tìm thấy đơn.');ensure(user&&(user.role==='admin'||o.user_id===user.id),403,'Không có quyền truy cập đơn này.');
  const snapshot=JSON.parse(o.snapshot),payment=one('SELECT * FROM payments WHERE order_id=?',id);
  const orderData={...o,snapshot,payment};
  const canReviewSamplePayment=user.role==='admin'&&samplePaymentEligible(orderData)&&!!one('SELECT is_sample FROM shows WHERE id=?',o.show_id)?.is_sample;
  return {...orderData,canReviewSamplePayment,concessions:snacks.details(id),paymentInstructions:{...paymentInstructions(snapshot.paymentBank||settings().bank,o.total,payment.reference),autoConfirmationConfigured:!!options.autoConfirmationConfigured},items:all('SELECT * FROM order_items WHERE order_id=?',id),tickets:all('SELECT * FROM tickets WHERE order_id=?',id),refund:one("SELECT r.*,CASE WHEN q.sent_at IS NOT NULL THEN 'sent' WHEN q.stopped_at IS NOT NULL THEN 'unavailable' WHEN q.refund_id IS NOT NULL THEN 'queued' END confirmation_email FROM refund_requests r LEFT JOIN refund_email_outbox q ON q.refund_id=r.id WHERE r.order_id=?",id),loyalty:{earned:one('SELECT COALESCE(SUM(quantity),0) n FROM box_credits WHERE source_order_id=?',id).n,refundImpact:one('SELECT id FROM refund_requests WHERE order_id=?',id)?rewards.refundImpact(id):null}};
 }
 function createOrder(user,b,key){return tx(()=>{
  expire();text(key,'Mã yêu cầu',120,8);ensure(Array.isArray(b.seats)&&b.seats.length>=1&&b.seats.length<=6&&new Set(b.seats).size===b.seats.length&&b.seats.every(s=>typeof s==='string'&&s.length<=120),400,'Chọn từ 1 đến 6 ghế khác nhau.');
  const showId=text(b.showId,'Suất',120),promo=typeof b.promo==='string'?b.promo.trim().toUpperCase():'',ticketClass=b.ticketClass||'regular';ensure(['regular','u22'].includes(ticketClass),400,'Hạng ưu đãi không hợp lệ.');
  const addonSelection=snacks.selection(b.concessions);const hash=digest(JSON.stringify([showId,[...b.seats].sort(),promo,ticketClass,addonSelection]));const previous=one('SELECT * FROM orders WHERE user_id=? AND idempotency_key=?',user.id,key);
  if(previous){ensure(previous.request_hash===hash||(!addonSelection.length&&!previous.addons_total&&previous.request_hash===digest(JSON.stringify([showId,[...b.seats].sort(),promo,ticketClass]))),409,'Mã yêu cầu đã dùng cho nội dung khác.');return order(previous.id,user);}
  const s=show(showId);ensure(s,409,'Suất không mở bán.');requireBookableShow(s);
  ensure(b.seats.length<=remainingSeats(s,user.id),409,'Mỗi tài khoản được đặt tối đa 6 vé cho một suất concert.');
  const prices=JSON.parse(s.prices);if(ticketClass==='u22')ensure(s.kind==='movie'&&eligibility.eligible(user.id,s.starts_at)&&Number.isSafeInteger(prices.u22),403,'Ưu đãi U22 cần được quản trị xác minh và suất có giá U22.');const selected=b.seats.map(id=>{const seat=one('SELECT * FROM seats WHERE id=? AND room_id=? AND active=1',id,s.room_id);ensure(seat&&(s.kind!=='movie'||movieSeatInLayout(seat,prices)),400,'Ghế không thuộc sơ đồ của suất này.');ensure(!one('SELECT 1 FROM inventory WHERE show_id=? AND seat_id=?',s.id,id),409,'Ghế vừa được người khác giữ hoặc đã bán.');if(ticketClass==='u22')ensure(seat.tier==='standard',400,'U22 chỉ dùng ghế Standard.');const price=prices[ticketClass==='u22'?'u22':seat.tier];integer(price,'Giá vé',1);return {...seat,tier:ticketClass==='u22'?'u22':seat.tier,price};});
  if(s.kind==='movie')ensure(selected.reduce((count,seat)=>count+(seat.tier==='couple'?2:1),0)<=6,400,'Tối đa 6 chỗ mỗi đơn. Một ghế đôi tính 2 chỗ.');
  const subtotal=selected.reduce((a,s)=>a+s.price,0);ensure(promo.length<=80,400,'Mã ưu đãi quá dài.');let voucherQuote=null,discount=0;if(promo==='ALOVE10'){ensure(subtotal>=100000,400,'ALOVE10 áp dụng từ 100.000đ.');discount=Math.min(Math.round(subtotal*.1),50000);}else if(promo){voucherQuote=rewards.quoteVoucher(user,s,subtotal,promo);discount=voucherQuote.discount;}
  const addonItems=snacks.quote(s,addonSelection),addonsTotal=addonItems.reduce((n,p)=>n+p.price*p.quantity,0);
  const id='ALV-'+randomUUID().replaceAll('-','').slice(0,16).toUpperCase(),expiry=Math.min(s.starts_at,now()+holdSeconds*1000);
  const snapshot={title:s.title,kind:s.kind,venue:s.venue,city:s.city,room:s.room,startsAt:s.starts_at,isSample:!!s.is_sample,refundPolicy:settings().refund,paymentBank:settings().bank,...(s.kind==='concert'?{concertZones:concertLayout(s,selected).zones.map(({tier,name,mode})=>({tier,name,mode}))}:{})};
  run('INSERT INTO orders(id,user_id,show_id,status,subtotal,discount,total,promo,expires_at,created_at,idempotency_key,request_hash,snapshot,voucher_id,addons_total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,user.id,s.id,'held',subtotal,discount,subtotal-discount+addonsTotal,promo,expiry,now(),key,hash,JSON.stringify(snapshot),voucherQuote?.voucher.id||null,addonsTotal);
  for(const seat of selected){run('INSERT INTO order_items VALUES(?,?,?,?,?)',id,seat.id,seat.label,seat.tier,seat.price);run('INSERT INTO inventory VALUES(?,?,?,?,?)',s.id,seat.id,id,'held',expiry);}
  snacks.reserve(id,addonItems,expiry);
  run('INSERT INTO payments(id,order_id,status,amount,reference) VALUES(?,?,?,?,?)',randomUUID(),id,'pending',subtotal-discount+addonsTotal,id.replaceAll('-',''));
  if(voucherQuote)rewards.reserveVoucher(voucherQuote.voucher,id,discount);
  if(subtotal-discount+addonsTotal===0&&voucherQuote){
   const complimentary=one('SELECT * FROM orders WHERE id=?',id);rewards.finalizeVoucher(complimentary);run("UPDATE orders SET status='paid' WHERE id=?",id);run("UPDATE inventory SET state='sold',expires_at=NULL WHERE order_id=?",id);run("UPDATE payments SET status='confirmed',review_note='Đơn 0đ được thanh toán bằng voucher hợp lệ; không có chuyển khoản ngân hàng.',reviewed_at=? WHERE order_id=?",now(),id);
   for(const seat of selected)run('INSERT INTO tickets(id,order_id,seat_id,token) VALUES(?,?,?,?)',randomUUID(),id,seat.id,token());audit(user.id,'order.complimentary',id,{voucherId:voucherQuote.voucher.id});
  }
  audit(user.id,'order.create',id,{seats:selected.map(s=>s.label),total:subtotal-discount+addonsTotal,addonsTotal});return order(id,user);
 });}
 function reportPayment(user,id){return tx(()=>{expire();const o=order(id,user);ensure(o.user_id===user.id,403,'Chỉ chủ đơn được báo chuyển khoản.');if(['paid','refund_requested','refunded'].includes(o.status))return o;ensure(!['cancelled','rejected'].includes(o.status),409,'Đơn đã hủy hoặc bị từ chối.');
  if(!['held','expired'].includes(o.status)||o.payment.status!=='pending'||o.payment.reported_at!==null)return o;
  run("UPDATE orders SET status=? WHERE id=?",o.expires_at<=now()?'needs_reconciliation':'awaiting_review',id);run("UPDATE payments SET status='reported',reported_at=COALESCE(reported_at,?) WHERE order_id=? AND status IN ('pending','reported')",now(),id);audit(user.id,'payment.report',id);return order(id,user);});}
 function reviewPayment(admin,id,b){return tx(()=>settlePayment(admin,id,b));}
 function hasHeldSeats(o){
  const held=all("SELECT show_id,seat_id FROM inventory WHERE order_id=? AND state='held' AND expires_at>?",o.id,now());
  return held.length===o.items.length&&held.every(h=>h.show_id===o.show_id&&o.items.some(i=>i.seat_id===h.seat_id));
 }
 function issueTickets(o){
  run("UPDATE orders SET status='paid' WHERE id=?",o.id);
  run("UPDATE inventory SET state='sold',expires_at=NULL WHERE order_id=?",o.id);
  for(const item of o.items)run('INSERT INTO tickets(id,order_id,seat_id,token) VALUES(?,?,?,?)',randomUUID(),o.id,item.seat_id,token());
 }
 function samplePaymentEligible(o){
  return o.snapshot.isSample===true&&o.status==='held'&&o.expires_at>now()&&o.payment.status==='pending'&&
   o.payment.received_amount===0&&!o.payment.bank_reference&&o.payment.reported_at===null&&!o.voucher_id&&!o.addons_total;
 }
 function reviewSamplePayment(admin,id){return tx(()=>{
  ensure(admin?.role==='admin',403,'Chỉ quản trị viên được đối soát thử.');
  expire();
  const o=order(id,admin);
  const s=show(o.show_id);
  ensure(o.snapshot.isSample===true&&s?.is_sample,409,'Chỉ đối soát thử cho suất có nhãn Lịch thử nghiệm.');
  if(o.payment.status==='simulated')return o;
  ensure(samplePaymentEligible(o),409,'Cần đơn thử còn giữ chỗ, chưa báo chuyển khoản, không dùng voucher hoặc mua kèm bắp nước.');
  requireBookableShow(s);
  ensure(hasHeldSeats(o),409,'Ghế thử không còn được giữ.');
  run("UPDATE payments SET status='simulated',review_note=?,reviewed_by=?,reviewed_at=? WHERE order_id=?",
   'Đối soát thử · 0đ thực nhận.',admin.id,now(),id);
  issueTickets(o);
  audit(admin.id,'payment.sample_review',id,{receivedAmount:0,ticketCount:o.items.length});
  return order(id,admin);
 });}
 // Shared settlement core: caller must hold a database transaction. Not an API route.
 function settlePayment(admin,id,b){expire();const o=order(id,admin);const note=text(b.note,'Ghi chú đối soát',1000);ensure(['approve','reject'].includes(b.decision),400,'Quyết định không hợp lệ.');
  if(o.payment.status==='confirmed'||o.payment.received_amount>0)return o;
  ensure(!['paid','refund_requested','refunded'].includes(o.status),409,'Đơn không còn chờ đối soát.');
  if(b.decision==='reject'&&o.status==='rejected')return o;
  if(b.decision==='reject'){ensure(o.status!=='cancelled',409,'Đơn đã hủy.');run("UPDATE orders SET status='rejected' WHERE id=?",id);run("DELETE FROM inventory WHERE order_id=? AND state='held'",id);run("UPDATE payments SET status='rejected',review_note=?,reviewed_by=?,reviewed_at=? WHERE order_id=?",note,admin.id,now(),id);rewards.releaseVoucher(id);snacks.release(id);audit(admin.id,'payment.reject',id,{note});return order(id,admin);}
  const ref=text(b.bankReference,'Tham chiếu giao dịch ngân hàng',160);const amount=integer(b.receivedAmount,'Tiền thực nhận',1);
  ensure(!one('SELECT id FROM payments WHERE bank_reference=? AND order_id<>?',ref,id),409,'Giao dịch ngân hàng này đã gắn với đơn khác.');
  const canIssue=['held','awaiting_review'].includes(o.status)&&o.expires_at>now()&&hasHeldSeats(o)&&amount===o.total&&rewards.canFinalizeVoucher(o)&&snacks.valid(o);
  run('UPDATE payments SET status=?,received_amount=?,bank_reference=?,review_note=?,reviewed_by=?,reviewed_at=? WHERE order_id=?',canIssue?'confirmed':'needs_reconciliation',amount,ref,note,admin.id,now(),id);
  if(!canIssue){run("UPDATE orders SET status='needs_reconciliation' WHERE id=?",id);run("DELETE FROM inventory WHERE order_id=? AND state='held'",id);rewards.releaseVoucher(id);snacks.release(id);audit(admin.id,'payment.reconcile_required',id,{amount,ref,note});return order(id,admin);}
  issueTickets(o);
  snacks.finalize(o);rewards.finalizeVoucher(o);rewards.purchase(one('SELECT * FROM orders WHERE id=?',id),admin.id);
  audit(admin.id,'payment.confirm',id,{amount,ref,note});return order(id,admin);
 }
 function cancel(user,id){return tx(()=>{expire();const o=order(id,user);if(o.status==='cancelled')return o;ensure(o.user_id===user.id,403,'Không có quyền hủy.');ensure(['held','expired'].includes(o.status)&&!o.payment.reported_at,409,'Đã báo chuyển khoản: cần quản trị đối soát hoặc yêu cầu hoàn.');run("UPDATE orders SET status='cancelled' WHERE id=?",id);run("DELETE FROM inventory WHERE order_id=? AND state='held'",id);rewards.releaseVoucher(id);snacks.release(id);audit(user.id,'order.cancel',id);return order(id,user);});}
 function requestRefund(user,id,b){return tx(()=>{expire();const o=order(id,user);ensure(o.user_id===user.id,403,'Không có quyền.');if(o.refund)return o;
  ensure(['paid','needs_reconciliation'].includes(o.status)&&o.payment.received_amount>0,409,'Chưa có khoản thu được quản trị xác nhận để yêu cầu hoàn.');
  const policy=o.snapshot.refundPolicy;const late=o.status==='needs_reconciliation';ensure(late||o.snapshot.startsAt-now()>=policy.cutoffHours*3600000,409,'Đã quá hạn yêu cầu hoàn theo chính sách.');ensure(!o.tickets.some(t=>t.status==='used'),409,'Vé đã sử dụng không thể hoàn.');
  snacks.canRefund(id);
  const amount=late?o.payment.received_amount:Math.floor(o.total*policy.percent/100);ensure(amount>0,409,'Chính sách không cho hoàn tiền.');
  run('INSERT INTO refund_requests(id,order_id,status,reason,payout_details,amount,created_at) VALUES(?,?,?,?,?,?,?)',randomUUID(),id,'requested',text(b.reason,'Lý do',1000),text(b.payoutDetails,'Thông tin tài khoản nhận hoàn',500),amount,now());run("UPDATE orders SET status='refund_requested' WHERE id=?",id);audit(user.id,'refund.request',id,{amount});return order(id,user);});}
 function resolveRefund(admin,id,b){return tx(()=>{const o=order(id,admin);ensure(o.refund,404,'Chưa có yêu cầu hoàn.');if(o.refund.status!=='requested')return o;const note=text(b.note,'Ghi chú',1000);ensure(['approve','reject'].includes(b.decision),400,'Quyết định không hợp lệ.');
  if(b.decision==='reject'){run("UPDATE refund_requests SET status='rejected',note=?,resolved_by=?,resolved_at=? WHERE order_id=?",note,admin.id,now(),id);run('UPDATE orders SET status=? WHERE id=?',o.payment.status==='confirmed'?'paid':'needs_reconciliation',id);audit(admin.id,'refund.reject',id,{note});return order(id,admin);}
  ensure(!o.tickets.some(t=>t.status==='used'),409,'Vé đã dùng không thể hoàn.');const ref=text(b.reference,'Tham chiếu chuyển khoản hoàn',160);const amount=integer(b.amount,'Số tiền hoàn',1);ensure(amount===o.refund.amount,400,'Số tiền khác yêu cầu hoàn.');ensure(!one('SELECT id FROM refund_requests WHERE reference=? AND order_id<>?',ref,id),409,'Tham chiếu hoàn đã sử dụng.');
  snacks.refund(id);rewards.refundOrder(o,admin.id,b.rewardReviewNote);
  run("UPDATE refund_requests SET status='completed',reference=?,note=?,resolved_by=?,resolved_at=? WHERE order_id=?",ref,note,admin.id,now(),id);run("UPDATE orders SET status='refunded' WHERE id=?",id);run("UPDATE tickets SET status='cancelled' WHERE order_id=?",id);run('DELETE FROM inventory WHERE order_id=?',id);
  if(options.refundEmailFrom&&!o.snapshot.isSample){const recipient=one('SELECT email FROM users WHERE id=?',o.user_id);run('INSERT INTO refund_email_outbox(refund_id,to_email,from_email,created_at,next_attempt_at) VALUES(?,?,?,?,?)',o.refund.id,recipient.email,options.refundEmailFrom,now(),now());}
  audit(admin.id,'refund.complete',id,{amount,ref,note});return order(id,admin);});}
 function checkin(staff,b){return tx(()=>{const showId=text(b.showId,'Suất',120);ensure(staff.role==='admin'||one('SELECT 1 FROM staff_shows WHERE user_id=? AND show_id=?',staff.id,showId),403,'Nhân viên chưa được phân công suất này.');
  const raw=text(b.token,'Mã vé',200);const t=one('SELECT t.*,o.user_id,o.show_id,o.status order_status,o.snapshot,i.label,i.tier FROM tickets t JOIN orders o ON o.id=t.order_id JOIN order_items i ON i.order_id=t.order_id AND i.seat_id=t.seat_id WHERE t.token=? OR t.id=?',raw.replace(/^ALOVE:/,''),raw);ensure(t,404,'Vé không tồn tại.');ensure(t.show_id===showId,409,'Vé không thuộc suất đang soát.');ensure(t.status!=='cancelled'&&t.order_status!=='refunded',409,'Vé đã bị hủy.');ensure(t.status!=='used',409,'Vé đã được sử dụng.');ensure(t.order_status==='paid',409,'Đơn đang yêu cầu hoàn hoặc chưa đủ điều kiện vào cửa.');const changed=run("UPDATE tickets SET status='used',checked_at=?,checked_by=? WHERE id=? AND status='valid'",now(),staff.id,t.id);ensure(changed.changes===1,409,'Vé đã được sử dụng.');rewards.firstCheckin(t.user_id,t.order_id,staff.id);audit(staff.id,'ticket.checkin',t.id,{showId,seat:t.label});return {status:'accepted',message:t.tier==='couple'?'Vé ghế đôi hợp lệ · 2 người vào cùng lượt':'Vé hợp lệ — đã ghi nhận vào cửa',seat:t.label,title:JSON.parse(t.snapshot).title,ticketId:t.id};});}
 return {db,now,one,all,run,tx,audit,expire,settings,show,catalog,listShows,seats,order,createOrder,reportPayment,reviewPayment,reviewSamplePayment,settlePayment,cancel,requestRefund,resolveRefund,checkin,box:rewards.box,openBox:rewards.openBox,redeem:rewards.redeem,deliver:rewards.deliver,loyalty:rewards,concessions:snacks,u22:eligibility};
}
module.exports={domain};
