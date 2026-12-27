'use strict';
const {randomUUID,randomBytes,timingSafeEqual}=require('node:crypto');
const {ensure,text,integer,digest}=require('./security.cjs');
const SYSTEM_ID='system-bank-webhook';
function paymentConfig(options={},origin){
 const supplied=options.payment||{},provider=supplied.provider||process.env.PAYMENT_PROVIDER||'manual_bank_transfer';
 ensure(['manual_bank_transfer','sepay'].includes(provider),500,'PAYMENT_PROVIDER chưa được hỗ trợ.');
 const config={provider,enabled:provider==='sepay',apiKey:supplied.apiKey||process.env.SEPAY_WEBHOOK_API_KEY||'',accountNumber:supplied.accountNumber||process.env.SEPAY_ACCOUNT_NUMBER||'',gateway:supplied.gateway||process.env.SEPAY_BANK_GATEWAY||''};
 if(config.enabled){ensure(config.apiKey.length>=32&&config.apiKey.length<=256,500,'Cần cấu hình SEPAY_WEBHOOK_API_KEY 32–256 ký tự.');ensure(/^\d{6,19}$/.test(config.accountNumber)&&/^[A-Za-z0-9 ._-]{2,50}$/.test(config.gateway),500,'Cần SEPAY_ACCOUNT_NUMBER và SEPAY_BANK_GATEWAY.');ensure(new URL(origin).protocol==='https:'||supplied.allowInsecureLoopbackForTests===true&&/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin),500,'Thanh toán tự động cần PUBLIC_ORIGIN HTTPS; chưa thể nhận webhook từ localhost.');}
 return config;
}
function bankWebhook(d,config){
 const normalize=v=>v.replace(/[^a-z0-9]/gi,'').toUpperCase();
 function authenticate(header){ensure(config.enabled,503,'Chưa cấu hình thanh toán tự động.');const supplied=typeof header==='string'?header.match(/^Apikey (\S+)$/i)?.[1]:null;ensure(supplied&&timingSafeEqual(Buffer.from(digest(supplied)),Buffer.from(digest(config.apiKey))),401,'Webhook không được xác thực.');}
 function actor(){if(!d.one('SELECT id FROM users WHERE id=?',SYSTEM_ID)){const hash='scrypt:32768:8:1:'+randomBytes(16).toString('hex')+':'+randomBytes(64).toString('hex');d.run("INSERT INTO users(id,email,name,password_hash,role,active,created_at) VALUES(?,?,?,?, 'staff',0,?)",SYSTEM_ID,'bank-webhook@alove.invalid','Hệ thống thanh toán tự động',hash,d.now());}return {id:SYSTEM_ID,role:'admin'};}
 function receive(b){
  ensure(config.enabled,503,'Chưa cấu hình thanh toán tự động.');ensure(b&&typeof b==='object'&&!Array.isArray(b),400,'Payload không hợp lệ.');
  const eventId=String(integer(b.id,'ID giao dịch SePay',1,Number.MAX_SAFE_INTEGER));
  const gateway=text(b.gateway,'Ngân hàng giao dịch',50),account=text(b.accountNumber,'Tài khoản nhận',30),reference=text(b.referenceCode,'Tham chiếu ngân hàng',100),content=text(b.content,'Nội dung chuyển khoản',2000,0),amount=integer(b.transferAmount,'Số tiền giao dịch',1,1000000000);
  ensure(['in','out'].includes(b.transferType),400,'Chiều giao dịch không hợp lệ.');
  const hash=digest(JSON.stringify([gateway,account,reference,content,amount,b.transferType]));
  const receiptKey=digest(JSON.stringify([normalize(gateway),account,reference]));
  return d.tx(()=>{
   const old=d.one('SELECT * FROM bank_events WHERE provider=? AND provider_event_id=?','sepay',eventId);
   if(old){ensure(old.payload_hash===hash,409,'ID webhook đã dùng cho dữ liệu khác.');return {success:true,outcome:old.outcome,duplicate:true};}
   const duplicate=d.one('SELECT * FROM bank_events WHERE receipt_key=?',receiptKey);
   let outcome='unmatched',note='Không tìm thấy duy nhất một mã đơn hợp lệ.',orderId=null;
   if(duplicate){ensure(duplicate.gateway===gateway&&duplicate.account_number===account&&duplicate.direction===b.transferType&&duplicate.amount===amount&&duplicate.content===content,409,'Tham chiếu ngân hàng đã có dữ liệu khác.');outcome='duplicate';note='Giao dịch ngân hàng đã được tiếp nhận.';orderId=duplicate.order_id;}
   else if(b.transferType!=='in'||account!==config.accountNumber||normalize(gateway)!==normalize(config.gateway)){outcome='ignored';note='Không phải tiền vào đúng tài khoản/ngân hàng cấu hình.';}
   else{
    // Match only complete payment references from the original bank memo. No amount-only guessing.
    const codes=[...new Set(content.toUpperCase().match(/(?<![A-Z0-9])ALV[0-9A-F]{16}(?![A-Z0-9])/g)||[])];
    const p=codes.length===1?d.one('SELECT p.*,o.snapshot,o.status order_status FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.reference=?',codes[0]):null;
    if(p){orderId=p.order_id;const bank=JSON.parse(p.snapshot).paymentBank;outcome='needs_reconciliation';
     if(!bank||bank.accountNumber!==account||normalize(bank.name||'')!==normalize(gateway)){note='Ngân hàng/tài khoản nhận không khớp thông tin chụp trong đơn.';}
     else if(p.bank_reference===reference&&p.received_amount===amount){outcome='duplicate';note='Giao dịch đã được đối soát trước đó.';}
     else if(p.status==='simulated'){note='Đơn đã được đối soát thử; cần kiểm tra khoản chuyển đến riêng.';}
     else if(p.status==='confirmed'||p.received_amount>0||['paid','refunded','refund_requested'].includes(p.order_status)){note='Đơn đã có khoản thu hoặc đang/đã hoàn; cần kiểm tra giao dịch bổ sung.';}
     else if(d.one('SELECT id FROM payments WHERE bank_reference=? AND order_id<>?',reference,p.order_id)){note='Tham chiếu đã được gắn với đơn khác.';}
     else{const result=d.settlePayment(actor(),p.order_id,{decision:'approve',receivedAmount:amount,bankReference:reference,note:'Tự động nhận giao dịch SePay #'+eventId});outcome=result.status==='paid'?'confirmed':'needs_reconciliation';note=outcome==='confirmed'?'Đã tự động xác nhận và phát vé.':'Sai số tiền, hết hạn hoặc ghế/ưu đãi không còn hợp lệ; chưa phát vé.';}
    }
   }
   const id=randomUUID();d.run('INSERT INTO bank_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,'sepay',eventId,duplicate?null:receiptKey,reference,gateway,account,b.transferType,amount,content,hash,orderId,outcome,note,d.now());
   d.audit(null,'webhook.'+outcome,id,{provider:'sepay',eventId,orderId,amount});
   return {success:true,outcome};
  });
 }
 return {authenticate,receive};
}
module.exports={paymentConfig,bankWebhook,SYSTEM_ID};
