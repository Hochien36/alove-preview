'use strict';
const fs=require('node:fs');const path=require('node:path');const readline=require('node:readline');const {randomUUID,randomBytes}=require('node:crypto');const {backup,DatabaseSync}=require('node:sqlite');
const {openDb,seed,transaction,seedMovieSchedules,seedConcertSchedules}=require('../server/db.cjs');const {hashPassword}=require('../server/security.cjs');
async function ask(label,hidden=false){const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:!!process.stdin.isTTY});if(hidden&&process.stdin.isTTY){rl._writeToOutput=function(s){if(!this.hidden)process.stdout.write(s);};process.stdout.write(label);rl.hidden=true;}return new Promise(resolve=>rl.question(hidden&&process.stdin.isTTY?'':label,v=>{rl.close();if(hidden)process.stdout.write('\n');resolve(v);}));}
async function main(){
 const cmd=process.argv[2],dbPath=process.env.DB_PATH||'./data/alove.sqlite';
 if(cmd==='webhook-key'){const file=path.resolve('data/sepay-webhook.key');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});console.log('Đã tạo khóa trong '+file+'. Chỉ chép vào .env và cấu hình xác thực webhook của dịch vụ; không gửi vào chat/git. Không ghi đè khóa cũ.');return;}
 if(cmd==='restore'){
  if(process.env.DATABASE_URL)throw Error('Lệnh restore này chỉ dành cho SQLite. Cloud: nhập backup vào database PostgreSQL trống.');
  if(process.env.ALOVE_SERVER_STOPPED!=='yes')throw Error('Dừng server, đặt ALOVE_SERVER_STOPPED=yes rồi chạy lại.');
  const source=path.resolve(process.argv[3]||'');if(!fs.existsSync(source)||!fs.statSync(source).isFile())throw Error('Cần file backup hợp lệ.');
  if(source===path.resolve(dbPath))throw Error('File nguồn trùng database hiện tại.');
  const check=new DatabaseSync(source,{readOnly:true});const result=check.prepare('PRAGMA integrity_check').get();check.close();if(Object.values(result)[0]!=='ok')throw Error('Backup hỏng.');
  fs.mkdirSync(path.dirname(path.resolve(dbPath)),{recursive:true});const stamp=Date.now();for(const suffix of ['','-wal','-shm'])if(fs.existsSync(dbPath+suffix))fs.renameSync(dbPath+suffix,dbPath+suffix+'.before-restore-'+stamp);fs.copyFileSync(source,dbPath);console.log('Khôi phục xong; database cũ được giữ với hậu tố before-restore.');return;
 }
 const db=process.env.DATABASE_URL?openDb():openDb(dbPath);try{
  if(cmd==='seed-venue-layouts')console.log(JSON.stringify(require('../server/venue-layout-seed.cjs').seedVenueLayouts(db)));
  else if(cmd==='seed-seasonal')console.log(JSON.stringify(require('../server/seasonal-seed.cjs').seedSeasonal(db)));
  else if(cmd==='seed-real-cities')console.log(JSON.stringify(require('../server/real-city-seed.cjs').seedRealCities(db)));
  else if(cmd==='seed-experience'){console.log(JSON.stringify({existingMovieSchedules:seedMovieSchedules(db),additional:require('../server/real-city-seed.cjs').seedRealCities(db)}));}
  else if(cmd==='migrate')console.log('Migration hoàn tất.');
  else if(cmd==='seed')console.log(seed(db)?'Đã nhập danh mục gốc và lịch/quà thử nghiệm.':'Dữ liệu mẫu đã có; không ghi đè.');
  else if(cmd==='sample-movies'){const result=seedMovieSchedules(db);console.log(`Đã thêm ${result.created} suất giả lập cho ${result.movies} phim: 7 ngày tới, 10:00 / 14:00 / 19:30 (giờ Việt Nam). Giữ nguyên lịch và đơn cũ.`);}
  else if(cmd==='sample-concerts'){const result=seedConcertSchedules(db);console.log(`Đã thêm ${result.created} suất giả lập cho ${result.concerts} concert/show: 3 ngày tới, 10:00 / 14:00 / 19:30 (giờ Việt Nam). Giữ nguyên lịch và đơn cũ.`);}
  else if(cmd==='seed-food'){const {seedConcessions}=require('../server/concessions.cjs');console.log(JSON.stringify(transaction(db,()=>seedConcessions(db))));}
  else if(cmd==='loyalty-sync'){const {domain}=require('../server/domain.cjs');console.log(JSON.stringify(domain(db).loyalty.sync()));}
  else if(cmd==='admin'){
   const email=(process.argv[3]||await ask('Email quản trị: ')).trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Email không hợp lệ.');
   const password=await ask('Mật khẩu mới (ít nhất 12 ký tự, ẩn khi gõ): ',true);if(password.length<12||password.length>128)throw Error('Mật khẩu cần 12–128 ký tự.');if(password!==await ask('Nhập lại mật khẩu: ',true))throw Error('Mật khẩu không khớp.');
   const hash=await hashPassword(password);transaction(db,()=>{const old=db.prepare('SELECT id FROM users WHERE email=?').get(email);const id=old?.id||randomUUID();if(old){db.prepare("UPDATE users SET role='admin',active=1,password_hash=? WHERE id=?").run(hash,id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);}else db.prepare("INSERT INTO users(id,email,name,password_hash,role,created_at) VALUES(?,?,?,?,'admin',?)").run(id,email,'Quản trị Alove',hash,Date.now());db.prepare('INSERT INTO audit(actor_id,action,resource,details,created_at) VALUES(?,?,?,?,?)').run(id,'admin.bootstrap',id,'{"source":"local CLI"}',Date.now());});console.log('Đã tạo/cập nhật quản trị viên; không có mật khẩu mặc định.');
  }else if(cmd==='backup'){
   if(db.kind==='postgres')throw Error('Dùng scripts/cloud-data.cjs backup <file.jsonl> để sao lưu PostgreSQL.');
   const output=process.argv[3]||path.join('backups','alove-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});if(fs.existsSync(output))throw Error('Không ghi đè file backup đã có.');await backup(db,output);console.log(path.resolve(output));
  }else throw Error('Lệnh: webhook-key | migrate | seed | seed-experience | seed-real-cities | seed-seasonal | seed-venue-layouts | sample-movies | sample-concerts | seed-food | loyalty-sync | admin [email] | backup [file] | restore <file>');
 }finally{db.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
