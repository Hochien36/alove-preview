'use strict';
const {ensure}=require('./security.cjs');

const retryWindow=23*60*60*1000;
const leaseDuration=30000;
const maxAttempts=8;

function refundEmailConfig(env=process.env){
 if(env.EMAIL_PROVIDER!=='resend')return null;
 const apiKey=env.RESEND_API_KEY||'',from=env.REFUND_EMAIL_FROM||'';
 ensure(/^\S+$/.test(apiKey)&&from.includes('@')&&!/[\r\n]/.test(from),500,'Cần cấu hình RESEND_API_KEY và REFUND_EMAIL_FROM.');
 return {apiKey,from};
}

function refundEmails(d,config,origin,send=fetch){
 let stopped=false,running=false;
 const ticketPage=new URL('/#tickets',origin).href;
 function claim(){
  return d.tx(()=>{
   const now=d.now();
   d.run('UPDATE refund_email_outbox SET stopped_at=? WHERE sent_at IS NULL AND stopped_at IS NULL AND lease_until<=? AND (created_at<=? OR attempts>=?)',now,now,now-retryWindow,maxAttempts);
   const item=d.one("SELECT q.*,r.order_id,r.amount FROM refund_email_outbox q JOIN refund_requests r ON r.id=q.refund_id WHERE q.sent_at IS NULL AND q.stopped_at IS NULL AND q.next_attempt_at<=? AND q.lease_until<=? AND r.status='completed' ORDER BY q.next_attempt_at,q.refund_id LIMIT 1",now,now);
   if(!item)return null;
   const leaseUntil=now+leaseDuration;
   d.run('UPDATE refund_email_outbox SET attempts=attempts+1,lease_until=? WHERE refund_id=?',leaseUntil,item.refund_id);
   return {...item,attempts:item.attempts+1,lease_until:leaseUntil};
  });
 }
 async function poll(){
  if(stopped||running)return;
  running=true;
  try{
   const item=claim();
   if(!item)return;
   let delivered=false,permanentFailure=false;
   try{
    const amount=new Intl.NumberFormat('vi-VN').format(item.amount);
    const response=await send('https://api.resend.com/emails',{
     method:'POST',signal:AbortSignal.timeout(8000),
     headers:{Authorization:'Bearer '+config.apiKey,'Content-Type':'application/json','Idempotency-Key':'alove-refund/'+item.refund_id},
     body:JSON.stringify({from:item.from_email,to:[item.to_email],subject:'Alove đã ghi nhận hoàn tiền cho đơn '+item.order_id,text:'Alove đã ghi nhận hoàn '+amount+' đ cho đơn '+item.order_id+'. Xem chi tiết trong Vé của tôi: '+ticketPage})
    });
    delivered=response.ok;
    permanentFailure=response.status>=400&&response.status<500&&![408,409,429].includes(response.status);
    await response.body?.cancel();
   }catch{ /* Retry network interruptions using the original delivery key. */ }
   if(stopped)return;
   const now=d.now(),next=now+Math.min(3600000,30000*2**(item.attempts-1));
   const stop=!delivered&&(permanentFailure||item.attempts>=maxAttempts||next>=item.created_at+retryWindow);
   d.run('UPDATE refund_email_outbox SET sent_at=?,stopped_at=?,lease_until=0,next_attempt_at=? WHERE refund_id=? AND lease_until=?',delivered?now:null,stop?now:null,next,item.refund_id,item.lease_until);
  }finally{running=false;}
 }
 return {poll,stop:()=>{stopped=true;}};
}
module.exports={refundEmailConfig,refundEmails};
