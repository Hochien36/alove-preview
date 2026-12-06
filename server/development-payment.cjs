'use strict';
const {ensure}=require('./security.cjs');
// Requires explicit opt-in, loopback HTTP, a development/test process and SQLite.
// Render, cloud databases and public origins always disable the simulator.
function developmentPaymentEnabled(options,origin,db){let url;try{url=new URL(origin);}catch{return false;}return ['development','test'].includes(process.env.NODE_ENV)&&!process.env.RENDER&&!process.env.DATABASE_URL&&db.kind!=='postgres'&&url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&(options.developmentPayments===true||process.env.ALOVE_DEV_PAYMENTS==='true');}
function simulatePayment(d,user,id){return d.tx(()=>{const o=d.order(id,user);ensure(o.user_id===user.id,403,'Chỉ thử thanh toán đơn của bạn.');ensure(o.snapshot.isSample,403,'Chỉ giả lập trên lịch thử nghiệm.');ensure(o.payment.bank_reference===null||o.payment.bank_reference==='DEV-SIMULATED:'+id,409,'Đơn đã có giao dịch khác; không giả lập.');const result=d.settlePayment({id:user.id,role:'admin'},id,{decision:'approve',receivedAmount:o.total,bankReference:'DEV-SIMULATED:'+id,note:'GIẢ LẬP PHÁT TRIỂN — không nhận tiền ngân hàng.'});d.audit(user.id,'payment.development_simulation',id,{noRealMoney:true});return result;});}
module.exports={developmentPaymentEnabled,simulatePayment};
