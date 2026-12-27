'use strict';
const {randomUUID}=require('node:crypto');const {ensure,text,integer}=require('./security.cjs');
const {projectEventsById}=require('./project-catalog.cjs');
const adminOrderStatus="CASE WHEN EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id AND status='simulated') THEN 'simulated' ELSE orders.status END";
const schemas={
 events:{title:'text',kind:'kind',data:'event',active:'bool'},
 venues:{name:'text',city:'text',address:'text',active:'bool'},
 rooms:{venue_id:'id',name:'text',active:'bool'},
 seats:{room_id:'id',label:'text',tier:'tier',active:'bool'},
 shows:{event_id:'id',room_id:'id',starts_at:'time',prices:'prices',active:'bool',is_sample:'bool'},
 gifts:{name:'text',description:'text',stock:'stock',weight:'weight',active:'bool',is_demo:'bool',kind:'giftkind',rules:'rewardrules',asset_path:'asset',sticker_key:'sticker'},
 users:{name:'text',role:'role',active:'bool'},
 concessions:{venue_id:'id',name:'text',description:'text',kind:'foodkind',price:'foodprice',stock:'stock',active:'bool',is_sample:'bool'}
};
function adminService(d){
 function validate(kind,value,id){
  if(kind==='foodkind'){ensure(['popcorn','drink','combo'].includes(value),400,'Loại bắp nước không hợp lệ.');return value;}
  if(kind==='foodprice')return integer(value,'Giá bắp nước',1,10000000);
  if(kind==='giftkind'){ensure(['physical','sticker','voucher'].includes(value),400,'Loại quà không hợp lệ.');return value;}
  if(kind==='asset'){if(!value)return null;ensure(typeof value==='string'&&/^\/assets\/[\w.-]+\.(svg|png|webp)$/.test(value),400,'Sticker phải dùng ảnh cục bộ trong /assets/.');return value;}
  if(kind==='sticker'){if(!value)return null;ensure(['chill','popcorn','music','heart','star','ticket'].includes(value),400,'Mã sticker không thuộc bộ sưu tập.');return value;}
  if(kind==='rewardrules'){ensure(value&&typeof value==='object'&&!Array.isArray(value)&&JSON.stringify(value).length<2000,400,'Điều kiện quà không hợp lệ.');return JSON.stringify(value);}
  if(['text','id','tier'].includes(kind))return text(value,'Giá trị',kind==='text'?2000:120);
  if(kind==='bool')return integer(value,'Bật/tắt',0,1);
  if(kind==='time')return integer(value,'Thời gian',1,8640000000000000);
  if(kind==='stock'||kind==='weight')return integer(value,'Số lượng',0,1000000);
  if(kind==='kind'){ensure(['movie','concert'].includes(value),400,'Loại sự kiện không hợp lệ.');return value;}
  if(kind==='role'){ensure(['customer','staff','admin'].includes(value),400,'Vai trò không hợp lệ.');return value;}
  if(kind==='prices'){ensure(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length>0&&Object.keys(value).length<=20,400,'Bảng giá không hợp lệ.');for(const [k,v] of Object.entries(value)){text(k,'Hạng vé',60);integer(v,'Giá',1);}return JSON.stringify(value);}
  if(kind==='event'){
   ensure(value&&typeof value==='object'&&!Array.isArray(value),400,'Thông tin sự kiện không hợp lệ.');
   const project=projectEventsById.get(id);
   for(const key of ['image','trailer','posterSource'])if(value[key]){
    ensure(value[key]===project?.[key]||/^https?:\/\//.test(value[key]),400,'Đường dẫn ảnh/trailer phải là http hoặc https.');
   }
   ensure(JSON.stringify(value).length<30000,400,'Thông tin sự kiện quá dài.');
   return JSON.stringify(value);
  }
 }
 function save(actor,entity,id,b){ensure(schemas[entity],404,'Danh mục không hợp lệ.');return d.tx(()=>{
  ensure(!(entity==='users'&&id==='system-bank-webhook'),403,'Tài khoản hệ thống không được sửa hoặc bật đăng nhập.');const schema=schemas[entity];const old=id?d.one(`SELECT * FROM ${entity} WHERE id=?`,id):null;if(id)ensure(old,404,'Không tìm thấy bản ghi.');ensure(entity!=='users'||id,400,'Tạo tài khoản qua đăng ký hoặc công cụ quản trị cục bộ.');
  const keys=Object.keys(b);ensure(keys.length&&keys.every(k=>Object.hasOwn(schema,k)),400,'Trường dữ liệu không hợp lệ.');
  if(old){let frozen=false;if(entity==='shows')frozen=!!d.one('SELECT id FROM orders WHERE show_id=? LIMIT 1',id);if(entity==='seats')frozen=!!d.one('SELECT seat_id FROM order_items WHERE seat_id=? LIMIT 1',id);if(entity==='rooms')frozen=!!d.one('SELECT o.id FROM orders o JOIN shows s ON s.id=o.show_id WHERE s.room_id=? LIMIT 1',id);if(entity==='venues')frozen=!!d.one('SELECT o.id FROM orders o JOIN shows s ON s.id=o.show_id JOIN rooms r ON r.id=s.room_id WHERE r.venue_id=? LIMIT 1',id);if(frozen)ensure(keys.every(k=>k==='active'),409,'Đã có đơn: chỉ được ngừng/mở hoạt động, không thay đổi dữ liệu lịch sử.');}
  const values=keys.map(k=>validate(schema[k],b[k],id));const result={...old,...Object.fromEntries(keys.map((k,i)=>[k,values[i]]))};
  if(entity==='concessions'&&old&&d.one('SELECT order_id FROM order_concessions WHERE product_id=? LIMIT 1',id))ensure(['venue_id','is_sample','kind'].every(k=>b[k]===undefined||result[k]===old[k]),409,'Sản phẩm đã có đơn: không đổi địa điểm, loại lịch hoặc loại sản phẩm; tạo sản phẩm mới.');
  if(entity==='gifts'){
   const r=JSON.parse(result.rules||'{}');
   if(result.kind==='voucher'){integer(r.percent??0,'Phần trăm giảm',0,100);integer(r.flatDiscount??0,'Giảm cố định',0,1000000);integer(r.maxDiscount,'Giảm tối đa',1,1000000);integer(r.minSpend,'Đơn tối thiểu',0);integer(r.validDays,'Hạn dùng (ngày)',1,365);ensure(['any','movie','concert'].includes(r.eventKind),400,'Loại sự kiện áp dụng không hợp lệ.');ensure((r.percent||0)>0||(r.flatDiscount||0)>0,400,'Cần mức giảm lớn hơn 0.');}
   if(result.kind==='sticker')ensure(result.asset_path&&result.sticker_key,400,'Sticker cần ảnh cục bộ và mã bộ sưu tập.');
   if(r.validDays!==undefined)integer(r.validDays,'Hạn dùng (ngày)',1,365);
   if(old&&d.one('SELECT id FROM box_opens WHERE gift_id=? LIMIT 1',id))ensure(keys.every(k=>!['kind','sticker_key'].includes(k)||values[keys.indexOf(k)]===old[k]),409,'Quà đã phát không được đổi loại hoặc mã sticker; tạo loại quà mới.');
  }
  if(entity==='users'&&old){if(old.id===actor.id)ensure((b.role===undefined||b.role==='admin')&&(b.active===undefined||b.active===1),409,'Không được tự vô hiệu hóa hoặc hạ quyền quản trị.');if(old.role==='admin'&&(result.role!=='admin'||result.active===0))ensure(d.one("SELECT COUNT(*) n FROM users WHERE role='admin' AND active=1").n>1,409,'Phải giữ ít nhất một quản trị viên hoạt động.');}
  if(entity==='shows'){
   const room=d.one('SELECT id FROM rooms WHERE id=?',result.room_id);ensure(room,400,'Phòng chưa tồn tại.');
   const tiers=d.all('SELECT DISTINCT tier FROM seats WHERE room_id=? AND active=1',result.room_id);const prices=typeof result.prices==='string'?JSON.parse(result.prices):result.prices;ensure(tiers.length&&tiers.every(t=>Number.isSafeInteger(prices?.[t.tier])&&prices[t.tier]>0),400,'Cần sơ đồ ghế và giá cho mọi hạng ghế.');
  }
  if(!id){const required=entity==='gifts'?['name','description','stock','weight','kind']:Object.keys(schema).filter(k=>!['active','is_sample','is_demo'].includes(k));ensure(required.every(k=>Object.hasOwn(b,k)),400,'Thiếu trường bắt buộc.');id=randomUUID();d.run(`INSERT INTO ${entity}(id,${keys.join(',')}) VALUES(${Array(keys.length+1).fill('?').join(',')})`,id,...values);}else d.run(`UPDATE ${entity} SET ${keys.map(k=>k+'=?').join(',')} WHERE id=?`,...values,id);
  if(entity==='users'&&(b.role!==undefined||b.active!==undefined))d.run('DELETE FROM sessions WHERE user_id=?',id);
  d.audit(actor.id,`${entity}.${old?'update':'create'}`,id,{fields:keys});const row=d.one(`SELECT * FROM ${entity} WHERE id=?`,id);if(row.password_hash)delete row.password_hash;return row;
 });}
 const lists={events:'events',venues:'venues',rooms:'rooms',seats:'seats',shows:'shows',gifts:'gifts',users:'users',orders:'orders',payments:'payments',tickets:'tickets',audit:'audit',refunds:'refund_requests',redemptions:'user_gifts',credits:'box_credits',assignments:'staff_shows',imports:'legacy_imports',vouchers:'vouchers',collections:'collection_awards',rewardreviews:'loyalty_refund_reviews',concessions:'concessions',bankevents:'bank_events',recovery:'password_recovery_requests',pickups:'concession_claims',u22:'u22_requests'};
 function list(entity,q){ensure(lists[entity],404,'Danh mục không hợp lệ.');const table=lists[entity];const columns=d.all(`PRAGMA table_info(${table})`).map(c=>c.name).filter(c=>!['password_hash','token','payout_details','proof','proof_hash','request_hash','idempotency_key'].includes(c));
  if(q.get('overview')==='1')return require('./admin-overview.cjs').overview(d,entity,table,columns,q);
  const page=Math.max(1,Math.min(100000,Number.parseInt(q.get('page'))||1));const limit=Math.max(1,Math.min(100,Number.parseInt(q.get('limit'))||20));const search=(q.get('q')||'').slice(0,200);let where=search?` WHERE (${columns.map(c=>`CAST(${c} AS TEXT) LIKE ? ESCAPE '!'`).join(' OR ')})`:'';const escaped=search.replace(/[!%_]/g,c=>'!'+c);const params=search?columns.map(()=>'%'+escaped+'%'):[];
  const status=q.get('status');if(status&&columns.includes('status')){where+=(where?' AND ':' WHERE ')+(entity==='orders'?adminOrderStatus:'status')+'=?';params.push(status);}
  const selected=entity==='orders'?[...columns,`${adminOrderStatus} AS display_status`]:columns;
  return {items:d.all(`SELECT ${selected.join(',')} FROM ${table}${where} ORDER BY rowid DESC LIMIT ? OFFSET ?`,...params,limit,(page-1)*limit),total:d.one(`SELECT COUNT(*) n FROM ${table}${where}`,...params).n,page,limit};
 }
 function grant(actor,b,key){return d.tx(()=>{text(key,'Mã yêu cầu',120,8);const existing=d.one('SELECT * FROM box_credits WHERE idempotency_key=?',key);if(existing){ensure(existing.user_id===b.userId&&existing.quantity===b.quantity,409,'Mã yêu cầu đã dùng.');return existing;}ensure(d.one('SELECT id FROM users WHERE id=? AND active=1',b.userId),400,'Tài khoản không tồn tại.');const id=randomUUID(),quantity=integer(b.quantity,'Lượt cấp',1,1000);d.run('INSERT INTO box_credits(id,user_id,quantity,remaining,reason,granted_by,created_at,idempotency_key,is_demo) VALUES(?,?,?,?,?,?,?,?,?)',id,b.userId,quantity,quantity,text(b.reason,'Lý do cấp lượt',1000),actor.id,d.now(),key,b.isDemo===false?0:1);d.audit(actor.id,'box.grant',b.userId,{quantity,reason:b.reason});return d.one('SELECT * FROM box_credits WHERE id=?',id);});}
 function assignment(actor,b){return d.tx(()=>{const user=d.one("SELECT id FROM users WHERE id=? AND role='staff' AND active=1",b.userId);ensure(user&&d.show(b.showId),400,'Cần nhân viên và suất tồn tại.');if(b.active===false)d.run('DELETE FROM staff_shows WHERE user_id=? AND show_id=?',b.userId,b.showId);else d.run('INSERT OR IGNORE INTO staff_shows VALUES(?,?)',b.userId,b.showId);d.audit(actor.id,'staff.assign',b.userId,{showId:b.showId,active:b.active!==false});return {ok:true};});}
 function updateSettings(actor,key,b){return d.tx(()=>{
  ensure(['bank','refund','box_config'].includes(key),400,'Cấu hình không hợp lệ.');let value;
  if(key==='bank'){const current=d.settings().bank;value={name:text(b.name,'Ngân hàng',100),accountName:text(b.accountName,'Chủ tài khoản',100),accountNumber:text(b.accountNumber,'Số tài khoản',40),bin:text(b.bin??(b.name===current.name?current.bin:''),'BIN ngân hàng',6,6),qrPath:text(b.qrPath,'Đường dẫn ảnh QR cục bộ',200)};ensure(/^\d{6}$/.test(value.bin)&&/^\d{6,19}$/.test(value.accountNumber)&&/^\/assets\/[\w.-]+\.(png|jpg|jpeg|webp)$/.test(value.qrPath),400,'BIN, số tài khoản hoặc ảnh QR không hợp lệ.');}
  if(key==='refund')value={cutoffHours:integer(b.cutoffHours,'Giờ trước suất',0,720),percent:integer(b.percent,'Phần trăm hoàn',0,100)};
  if(key==='box_config'){ensure(typeof b.enabled==='boolean',400,'Trạng thái không hợp lệ.');const r={...d.loyalty.rules(),...b.rules};integer(r.base,'Lượt cơ bản',0,5);integer(r.spendStep,'Mốc chi tiêu',1,10000000);integer(r.maxPerOrder,'Lượt tối đa mỗi đơn',1,5);integer(r.firstCheckin,'Thưởng soát vé đầu tiên',0,5);ensure(r.base<=r.maxPerOrder,400,'Lượt cơ bản vượt giới hạn mỗi đơn.');value={enabled:b.enabled,label:text(b.label,'Tên chương trình',200),rules:r};}
  d.run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value));d.audit(actor.id,'settings.update',key,{value});return value;
 });}
 function stats(){return {users:d.one('SELECT COUNT(*) n FROM users').n,orders:d.one('SELECT COUNT(*) n FROM orders').n,confirmedReceived:d.one("SELECT COALESCE(SUM(received_amount),0) n FROM payments WHERE status!='simulated'").n,refunded:d.one("SELECT COALESCE(SUM(amount),0) n FROM refund_requests WHERE status='completed'").n,tickets:d.one('SELECT COUNT(*) n FROM tickets').n,usedTickets:d.one("SELECT COUNT(*) n FROM tickets WHERE status='used'").n,ordersByStatus:d.all(`SELECT ${adminOrderStatus} AS status,COUNT(*) count FROM orders GROUP BY 1`),note:'Dữ liệu thật của database này; gồm đơn trên lịch thử nghiệm nếu có.'};}
 return {schemas,save,list,grant,assignment,updateSettings,stats};
}
module.exports={adminService,schemas};
