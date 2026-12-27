'use strict';
const http=require('node:http');const fs=require('node:fs');const path=require('node:path');const {randomUUID}=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const {openDb,transaction}=require('./db.cjs');const {domain}=require('./domain.cjs');const {adminService}=require('./admin.cjs');
const {ensure,text,hashPassword,verifyPassword,digest,token}=require('./security.cjs');
const {paymentConfig,bankWebhook}=require('./bank-webhook.cjs');
const {developmentPaymentEnabled,simulatePayment}=require('./development-payment.cjs');
const {passwordRecovery}=require('./password-recovery.cjs');
const {announcements}=require('./announcements.cjs');
const {adminBoxPreview}=require('./admin-box-preview.cjs');
const {manualBankProvider}=require('./payment-provider.cjs');
const {refundEmailConfig,refundEmails}=require('./refund-emails.cjs');
const {startPreviewSchedules}=require('./preview-schedules.cjs');
const {insertProjectEvents}=require('./project-catalog.cjs');

async function serveTrailer(req,res,filename){
 const {size}=await fs.promises.stat(filename);
 let start=0,end=size-1;
 res.setHeader('Content-Type','video/mp4');
 res.setHeader('Accept-Ranges','bytes');
 res.setHeader('Cache-Control','no-cache');
 if(req.headers.range){
  const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  if(range?.[1]){
   start=Number(range[1]);
   if(range[2])end=Math.min(end,Number(range[2]));
  }else if(range?.[2]){
   start=Math.max(0,size-Number(range[2]));
  }
  if(!range||(!range[1]&&!range[2])||start>end){
   res.writeHead(416,{'Content-Range':'bytes */'+size});
   res.end();
   return;
  }
  res.statusCode=206;
  res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
 }
 res.setHeader('Content-Length',end-start+1);
 if(req.method==='HEAD'){res.end();return;}
 await pipeline(fs.createReadStream(filename,{start,end}),res);
}

function createApp(options={}){
 const db=options.db||openDb();const origin=options.origin||process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||'http://127.0.0.1:4173';const auto=paymentConfig(options,origin);const devPayments=developmentPaymentEnabled(options,origin,db);const mailConfig=refundEmailConfig();const d=domain(db,{...options,refundEmailFrom:mailConfig?.from,developmentPayments:devPayments,paymentProvider:auto.provider,autoConfirmationConfigured:auto.enabled});const webhook=bankWebhook(d,auto);const recovery=passwordRecovery(d,origin);const news=announcements(d);const preview=adminBoxPreview(d);const admin=adminService(d);const payments=manualBankProvider(d);const secure=auto.enabled&&!options.payment?.allowInsecureLoopbackForTests?true:options.secure??(process.env.COOKIE_SECURE==='true'||process.env.RENDER==='true');
 const ttl=Number(process.env.SESSION_HOURS||12)*3600000;ensure(Number.isFinite(ttl)&&ttl>0&&ttl<=7*86400000,500,'SESSION_HOURS không hợp lệ.');
 const publicUser=u=>u?{id:u.id,name:u.name,email:u.email,role:u.role,verifiedU22:d.u22.eligible(u.id),u22ValidUntil:d.one('SELECT u22_valid_until FROM users WHERE id=?',u.id)?.u22_valid_until||null}:null;
 const cookie=(value,age)=>`alove_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure?'; Secure':''}`;
 function session(req){const raw=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('alove_session='))?.slice(14);if(!raw)return null;return d.one('SELECT s.*,u.name,u.email,u.role,u.active,u.verified_u22,u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1',digest(raw),d.now());}
 function login(res,u){const raw=token(),csrf=token();d.run('INSERT INTO sessions VALUES(?,?,?,?)',digest(raw),u.id,csrf,d.now()+ttl);res.setHeader('Set-Cookie',cookie(raw,Math.floor(ttl/1000)));return {user:publicUser(u),csrf};}
 async function body(req,limit=262144){let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;ensure(size<=limit,413,'Yêu cầu quá lớn.');chunks.push(chunk);}try{return chunks.length?JSON.parse(Buffer.concat(chunks).toString()):{};}catch{ensure(false,400,'JSON không hợp lệ.');}}
 function rate(key,limit,window=900000){d.tx(()=>{let v=d.one('SELECT * FROM login_limits WHERE key=?',key);if(!v||v.reset_at<=d.now()){d.run('INSERT INTO login_limits VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET attempts=1,reset_at=excluded.reset_at',key,1,d.now()+window);return;}ensure(v.attempts<limit,429,'Thử quá nhiều lần. Vui lòng thử lại sau.');d.run('UPDATE login_limits SET attempts=attempts+1 WHERE key=?',key);});}
 function auth(u,role){ensure(u,401,'Vui lòng đăng nhập.');if(role==='admin')ensure(u.role==='admin',403,'Chỉ quản trị viên được thao tác.');if(role==='staff')ensure(['admin','staff'].includes(u.role),403,'Chỉ nhân viên soát vé được thao tác.');}
 async function api(req,res,url){
  const method=req.method,p=url.pathname;const unsafe=!['GET','HEAD'].includes(method);
  if(p==='/api/webhooks/sepay'){ensure(method==='POST',405,'Webhook chỉ nhận POST.');webhook.authenticate(req.headers.authorization);rate('webhook:'+req.socket.remoteAddress,600,60000);ensure((req.headers['content-type']||'').startsWith('application/json'),415,'Webhook cần JSON.');const result=webhook.receive(await body(req,32768));res.statusCode=result.duplicate?200:201;return result;}
  if(unsafe){ensure(req.headers.origin===origin,403,'Nguồn yêu cầu không hợp lệ. Kiểm tra PUBLIC_ORIGIN.');ensure((req.headers['content-type']||'').startsWith('application/json'),415,'Yêu cầu cần JSON.');}
  const b=unsafe?await body(req,p==='/api/u22/requests'?3*1024*1024:262144):{};ensure(b&&typeof b==='object'&&!Array.isArray(b),400,'Nội dung yêu cầu phải là đối tượng JSON.');
  const u=session(req);
  if(unsafe&&u)ensure(req.headers['x-csrf-token']===u.csrf,403,'Phiên bảo vệ đã thay đổi. Hãy tải lại trang.');
  let m;
  if(method==='POST'&&p==='/api/password-recovery'){const email=text(b.email,'Email',120).toLowerCase();ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),400,'Email không hợp lệ.');rate('recovery-ip:'+req.socket.remoteAddress,30,3600000);rate('recovery-email:'+digest(email),6,3600000);return recovery.request(email);}
  if(method==='POST'&&p==='/api/password-reset/inspect'){rate('reset-inspect:'+req.socket.remoteAddress,60,900000);return recovery.inspect(b.token);}
  if(method==='POST'&&p==='/api/password-reset'){rate('password-reset:'+req.socket.remoteAddress,20,900000);const result=await recovery.reset(b);if(u)d.run('DELETE FROM sessions WHERE token_hash=?',u.token_hash);res.setHeader('Set-Cookie',cookie('',0));return result;}
  if(method==='GET'&&p==='/api/session')return {user:publicUser(u),csrf:u?.csrf||null};
  if(method==='GET'&&p==='/api/health')return {ok:true,database:db.kind||'sqlite',paymentProvider:auto.provider,autoConfirmationConfigured:auto.enabled};
  if(method==='GET'&&p==='/api/config')return d.settings();
  if(method==='GET'&&p==='/api/box/catalog')return d.loyalty.publicInfo();
  if(method==='GET'&&p==='/api/events'){
   const catalog=d.catalog();
   const events=options.previewSchedules?catalog.filter(event=>event.image):catalog;
   return {events,serverTime:d.now()};
  }
  if(method==='GET'&&(m=p.match(/^\/api\/events\/([^/]+)\/shows$/)))return {shows:d.listShows(decodeURIComponent(m[1]))};
  if(method==='GET'&&(m=p.match(/^\/api\/shows\/([^/]+)\/seats$/)))return d.seats(decodeURIComponent(m[1]),u?.id);
  if(method==='POST'&&['/api/register','/api/login'].includes(p)){
   const email=text(b.email,'Email',120).toLowerCase();ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),400,'Email không hợp lệ.');ensure(typeof b.password==='string'&&b.password.length>=10&&b.password.length<=128,400,'Mật khẩu cần từ 10 đến 128 ký tự.');
   rate('auth-ip:'+req.socket.remoteAddress,80);rate('auth-email:'+digest(email),12);
   if(p==='/api/register'){const name=text(b.name,'Họ tên',60);ensure(!d.one('SELECT id FROM users WHERE email=?',email),409,'Không thể đăng ký email này.');const hash=await hashPassword(b.password),id=randomUUID();d.tx(()=>{d.run('INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)',id,email,name,hash,d.now());d.audit(id,'account.register',id);});return login(res,d.one('SELECT * FROM users WHERE id=?',id));}
   const account=d.one('SELECT * FROM users WHERE email=?',email);const valid=account?await verifyPassword(b.password,account.password_hash):(await hashPassword(b.password),false);ensure(account,401,'Email này chưa đăng ký tài khoản Alove. Vui lòng kiểm tra lại hoặc đăng ký tài khoản mới.');ensure(valid,401,'Mật khẩu chưa đúng. Vui lòng thử lại hoặc chọn Quên mật khẩu.');ensure(account.active,401,'Tài khoản này đang bị khóa. Vui lòng liên hệ quản trị để được hỗ trợ.');return d.tx(()=>{const current=d.one('SELECT * FROM users WHERE id=?',account.id);ensure(current?.active&&current.password_hash===account.password_hash,401,'Thông tin đăng nhập đã thay đổi. Vui lòng đăng nhập lại.');d.run('DELETE FROM login_limits WHERE key=?','auth-email:'+digest(email));return login(res,current);});
  }
  auth(u,p.startsWith('/api/admin/')?'admin':p.startsWith('/api/staff/')?'staff':undefined);
  if(method==='POST'&&p==='/api/logout'){d.run('DELETE FROM sessions WHERE token_hash=?',u.token_hash);res.setHeader('Set-Cookie',cookie('',0));return {ok:true};}
  if(method==='GET'&&p==='/api/notifications')return news.inbox(u,url.searchParams);
  if(method==='POST'&&p==='/api/notifications/read-all')return news.readAll(u);
  if(method==='POST'&&(m=p.match(/^\/api\/notifications\/([^/]+)\/read$/)))return news.read(u,m[1]);
  if(method==='GET'&&p==='/api/u22')return d.u22.status(u);
  if(method==='POST'&&p==='/api/u22/requests'){rate('u22-submit:'+u.id,8,86400000);return d.u22.submit(u,b,req.headers['idempotency-key']);}
  if(method==='GET'&&(m=p.match(/^\/api\/u22\/requests\/([^/]+)\/proof$/))){const proof=d.u22.proof(u,m[1]);res.setHeader('Content-Type',proof.mime);res.setHeader('Cache-Control','no-store');res.end(proof.bytes);return;}
  if(method==='PATCH'&&p==='/api/profile'){const name=text(b.name,'Họ tên',60);d.tx(()=>{d.run('UPDATE users SET name=? WHERE id=?',name,u.id);d.audit(u.id,'profile.update',u.id);});return {user:publicUser({...u,name})};}
  if(method==='POST'&&p==='/api/account/password'){
   ensure(typeof b.currentPassword==='string'&&b.currentPassword.length<=128,400,'Mật khẩu hiện tại không hợp lệ.');ensure(typeof b.newPassword==='string'&&b.newPassword.length>=10&&b.newPassword.length<=128,400,'Mật khẩu mới cần 10–128 ký tự.');rate('password:'+u.id,8);const acc=d.one('SELECT * FROM users WHERE id=?',u.id);ensure(await verifyPassword(b.currentPassword,acc.password_hash),401,'Mật khẩu hiện tại chưa đúng.');const hash=await hashPassword(b.newPassword);return d.tx(()=>{ensure(d.run('UPDATE users SET password_hash=? WHERE id=? AND active=1 AND password_hash=?',hash,u.id,acc.password_hash).changes===1,409,'Mật khẩu hiện tại đã thay đổi. Vui lòng đăng nhập lại.');recovery.revokeForPasswordChange(u.id);d.run('DELETE FROM sessions WHERE user_id=?',u.id);d.audit(u.id,'password.change',u.id);return login(res,{...acc,role:d.one('SELECT role FROM users WHERE id=?',u.id).role});});
  }
  if(method==='GET'&&p==='/api/orders')return d.tx(()=>{d.expire();return {orders:d.all('SELECT id FROM orders WHERE user_id=? ORDER BY created_at DESC',u.id).map(o=>d.order(o.id,u))};});
  if(method==='POST'&&(m=p.match(/^\/api\/development\/orders\/([^/]+)\/pay$/))){ensure(devPayments&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress),404,'Không có API này.');rate('dev-payment:'+u.id,30);return simulatePayment(d,u,m[1]);}
  if(method==='POST'&&p==='/api/orders')return d.createOrder(u,b,req.headers['idempotency-key']);
  if((m=p.match(/^\/api\/orders\/([^/]+)(?:\/(report-transfer|cancel|refund))?$/))){const id=m[1];if(method==='GET'&&!m[2])return d.tx(()=>{d.expire();return d.order(id,u);});if(method==='POST'&&m[2]==='report-transfer')return payments.report(u,id);if(method==='POST'&&m[2]==='cancel')return d.cancel(u,id);if(method==='POST'&&m[2]==='refund')return d.requestRefund(u,id,b);}
  if(method==='GET'&&p==='/api/box')return d.tx(()=>d.box(u));
  if(method==='POST'&&p==='/api/box/collection/claim')return d.loyalty.claimCollection(u);
  if(method==='GET'&&(m=p.match(/^\/api\/gifts\/([^/]+)\/sticker$/)))return d.loyalty.downloadSticker(u,m[1]);
  if(method==='POST'&&p==='/api/box/open')return d.openBox(u,req.headers['idempotency-key']);
  if(method==='POST'&&(m=p.match(/^\/api\/gifts\/([^/]+)\/redeem$/)))return d.redeem(u,m[1]);
  if(method==='POST'&&p==='/api/legacy-import'){
   ensure(b&&Array.isArray(b.orders)&&b.orders.length<=500,400,'Cần danh sách tối đa 500 đơn demo.');const safe=b.orders.map(o=>{ensure(o&&typeof o==='object'&&o.email===u.email,400,'Chỉ nhập đơn demo có email trùng tài khoản đang đăng nhập.');return {id:text(o.id,'Mã đơn demo',120),eventId:text(o.eventId,'Sự kiện demo',120),status:text(o.status,'Trạng thái demo',60),total:Number.isSafeInteger(o.total)&&o.total>=0?o.total:0,seats:Array.isArray(o.seats)?o.seats.slice(0,6).map(s=>text(s,'Ghế',20)):[]};});
   const data=JSON.stringify(safe),hash=digest(data);return d.tx(()=>{const old=d.one('SELECT id FROM legacy_imports WHERE user_id=? AND source_hash=?',u.id,hash);if(old)return {id:old.id,alreadyImported:true};const id=randomUUID();d.run('INSERT INTO legacy_imports VALUES(?,?,?,?,?)',id,u.id,hash,data,d.now());d.audit(u.id,'legacy.archive',id,{count:safe.length});return {id,count:safe.length,note:'Chỉ lưu bản lưu trữ demo; không tạo vé, khoản thu hay quyền vào cửa.'};});
  }
  if(method==='GET'&&p==='/api/staff/shows')return {shows:d.all(`SELECT s.id,s.starts_at,s.is_sample,e.title FROM shows s JOIN events e ON e.id=s.event_id ${u.role==='admin'?'':'JOIN staff_shows a ON a.show_id=s.id WHERE a.user_id=?'} ORDER BY s.starts_at`,...(u.role==='admin'?[]:[u.id]))};
  if(method==='POST'&&p==='/api/staff/checkin'){rate('scan:'+u.id,300,60000);return d.checkin(u,b);}
  if(method==='POST'&&p==='/api/staff/concessions/collect'){rate('pickup:'+u.id,100,60000);return d.concessions.collect(u,b);}
  if(method==='POST'&&p==='/api/staff/concessions/lookup')return d.concessions.lookup(u,b);
  if(method==='GET'&&p==='/api/admin/announcements')return news.list(u,url.searchParams);
  if(method==='POST'&&p==='/api/admin/announcements'){rate('announcement-write:'+u.id,60);return news.save(u,null,b,req.headers['idempotency-key']);}
  if(method==='PATCH'&&(m=p.match(/^\/api\/admin\/announcements\/([^/]+)$/)))return news.save(u,m[1],b);
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/announcements\/([^/]+)\/(publish|archive)$/))){rate('announcement-write:'+u.id,60);return m[2]==='publish'?news.publish(u,m[1],b):news.archive(u,m[1]);}
  if(method==='GET'&&p==='/api/admin/box-preview')return preview.state(u);
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/box-preview\/(grant|open)$/))){rate('box-preview:'+u.id,60);return preview.action(u,m[1],req.headers['idempotency-key']);}
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/box-preview\/([^/]+)\/(claim|quote)$/))){rate('box-preview:'+u.id,60);return m[2]==='claim'?preview.claim(u,m[1]):preview.quote(u,m[1],b);}
  if(method==='GET'&&(m=p.match(/^\/api\/admin\/recovery\/([^/]+)$/)))return recovery.details(u,m[1]);
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/recovery\/([^/]+)\/review$/))){rate('recovery-review:'+u.id,12,900000);return recovery.review(u,m[1],b);}
  if(method==='GET'&&p==='/api/admin/stats')return d.tx(()=>{d.expire();return admin.stats();});
  if(method==='GET'&&p==='/api/admin/schema')return {schemas:admin.schemas};
  if(method==='GET'&&(m=p.match(/^\/api\/admin\/u22\/([^/]+)$/))){const request=d.one('SELECT * FROM u22_requests WHERE id=?',m[1]);ensure(request,404,'Không tìm thấy yêu cầu.');return d.u22.publicRequest(request);}
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/u22\/([^/]+)\/review$/)))return d.u22.review(u,m[1],b);
  if(method==='GET'&&(m=p.match(/^\/api\/admin\/orders\/([^/]+)$/)))return d.tx(()=>{d.expire();return d.order(m[1],u);});
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/orders\/([^/]+)\/review-sample$/)))return d.reviewSamplePayment(u,m[1]);
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/orders\/([^/]+)\/(review|refund)$/)))return m[2]==='review'?payments.review(u,m[1],b):d.resolveRefund(u,m[1],b);
  if(method==='POST'&&(m=p.match(/^\/api\/admin\/gifts\/([^/]+)\/deliver$/)))return d.deliver(u,m[1],b.note);
  if(method==='POST'&&p==='/api/admin/credits')return admin.grant(u,b,req.headers['idempotency-key']);
  if(method==='POST'&&p==='/api/admin/assignments')return admin.assignment(u,b);
  if(method==='POST'&&p==='/api/admin/seatmap')return d.tx(()=>{
   const roomId=text(b.roomId,'Phòng',120),rows=text(b.rows,'Hàng ghế',20),tier=text(b.tier,'Hạng vé',60);
   ensure(/^[A-Z]+$/.test(rows)&&new Set(rows).size===rows.length&&Number.isInteger(b.columns)&&b.columns>=1&&b.columns<=50,400,'Hàng/cột không hợp lệ.');
   ensure(d.one('SELECT id FROM rooms WHERE id=?',roomId),400,'Phòng không tồn tại.');
   ensure(!d.one('SELECT o.id FROM orders o JOIN shows s ON s.id=o.show_id WHERE s.room_id=? LIMIT 1',roomId),409,'Phòng đã có đơn, không thay đổi sơ đồ.');
   for(const row of rows)for(let col=1;col<=b.columns;col++)d.run('INSERT INTO seats(id,room_id,label,tier) VALUES(?,?,?,?)',randomUUID(),roomId,row+col,tier);
   d.audit(u.id,'seatmap.create',roomId,{rows,columns:b.columns,tier});return {created:rows.length*b.columns};
  });
  if(method==='PUT'&&(m=p.match(/^\/api\/admin\/settings\/([^/]+)$/)))return admin.updateSettings(u,m[1],b);
  if((m=p.match(/^\/api\/admin\/([a-z][a-z0-9]*)(?:\/([^/]+))?$/))){if(method==='GET'&&!m[2])return d.tx(()=>{if(url.searchParams.get('overview')==='1')d.expire();return admin.list(m[1],url.searchParams);});if(['POST','PATCH'].includes(method))return admin.save(u,m[1],m[2]||null,b);}
  ensure(false,404,'Không có API này.');
 }
 const root=path.resolve(__dirname,'../dist');
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; frame-src 'none'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  try{const url=new URL(req.url,'http://localhost');if(url.pathname.startsWith('/api/')){res.setHeader('Cache-Control','no-store');const result=await api(req,res,url);if(res.writableEnded)return;res.setHeader('X-Alove-Time',String(d.now()));res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(result));return;}
   ensure(['GET','HEAD'].includes(req.method),405,'Phương thức không hợp lệ.');const pathname=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);const filename=path.resolve(root,'.'+pathname);ensure(filename.startsWith(root+path.sep),403,'Không được truy cập.');ensure(path.relative(root,filename).toLowerCase()!=='catalog.js',404,'Không tìm thấy file.');const ext=path.extname(filename);
   if(ext==='.mp4'&&filename.startsWith(path.join(root,'assets','project-films')+path.sep)){await serveTrailer(req,res,filename);return;}
   ensure(['.html','.js','.css','.png','.jpg','.jpeg','.webp','.svg','.ico'].includes(ext),404,'Không tìm thấy file.');const contents=await fs.promises.readFile(filename);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp'})[ext]||'application/octet-stream');res.setHeader('Cache-Control','no-cache');res.end(req.method==='HEAD'?undefined:contents);
  }catch(e){if(res.destroyed||res.headersSent){res.destroy();return;}const conflict=String(e.code||'').includes('CONSTRAINT')||/UNIQUE constraint|FOREIGN KEY constraint|CHECK constraint/.test(e.message);res.statusCode=e.status||(e.code==='ENOENT'?404:conflict?409:500);res.setHeader('Content-Type','application/json; charset=utf-8');if(res.statusCode===500)console.error('Request failed:',e.message);res.end(JSON.stringify({error:res.statusCode===500?'Lỗi máy chủ. Vui lòng thử lại.':conflict?'Dữ liệu trùng hoặc vi phạm ràng buộc.':e.message}));}
 });
 if(options.previewSchedules)server.on('close',startPreviewSchedules(db,d.now));
 else transaction(db,()=>insertProjectEvents(db));
 const mail=mailConfig&&refundEmails(d,mailConfig,origin);
 if(mail){const mailTimer=setInterval(()=>void mail.poll().catch(()=>console.error('Không xử lý được hàng đợi email hoàn tiền.')),5000);mailTimer.unref();server.on('close',()=>{mail.stop();clearInterval(mailTimer);});}
 const timer=setInterval(()=>{try{d.tx(()=>d.expire());}catch(e){console.error('Expiry:',e.message);}},5000);timer.unref();server.on('close',()=>clearInterval(timer));return {server,db,domain:d,admin};
}
if(require.main===module){const app=createApp();const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4173);app.server.listen(port,host,()=>console.log(`Alove: http://${host}:${port} (SQLite; manual bank transfer)`));for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>app.server.close(()=>{app.db.close();process.exit(0);}));}
module.exports={createApp};
