'use strict';
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const {isUpcomingMovie,bookingClosed}=require('./event-policy.cjs');
const {seedConcessions}=require('./concessions.cjs');
function openDb(filename=process.env.DB_PATH||'./data/alove.sqlite'){
 if(arguments.length===0&&process.env.DATABASE_URL)return require('./postgres.cjs').openPostgres(process.env.DATABASE_URL);
 if(filename!==':memory:')fs.mkdirSync(path.dirname(path.resolve(filename)),{recursive:true});
 const db=new DatabaseSync(filename);db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 db.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
 for(const name of fs.readdirSync(path.join(__dirname,'migrations')).sort())if(!db.prepare('SELECT name FROM migrations WHERE name=?').get(name)){
  db.exec('BEGIN IMMEDIATE');try{db.exec(fs.readFileSync(path.join(__dirname,'migrations',name),'utf8'));db.prepare('INSERT INTO migrations VALUES(?,?)').run(name,Date.now());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
 }
 return db;
}
function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
function populateSchedules(db,now=Date.now(),kind='movie'){
 const isMovie=kind==='movie';
 const events=db.prepare('SELECT id,title,kind,data FROM events WHERE kind=? AND active=1 ORDER BY id').all(kind).filter(event=>!isUpcomingMovie(event,now)&&!bookingClosed(event,now));
 const venueId=isMovie?'sample-movies-venue':'sample-concerts-venue';
 db.prepare('INSERT OR IGNORE INTO venues(id,name,city,address) VALUES(?,?,?,?)').run(venueId,isMovie?'ALOVE Cinema — rạp giả lập':'ALOVE Live — địa điểm concert/show giả lập','TP. Hồ Chí Minh','Địa điểm thử nghiệm, không phải địa điểm kinh doanh thực tế');
 const localDay=new Date(now+7*3600000).toISOString().slice(0,10);
 const midnight=Date.parse(localDay+'T00:00:00+07:00');
 let created=0;
 for(const [index,event] of events.entries()){
  const roomId=(isMovie?'sample-film-':'sample-live-')+event.id;
  db.prepare('INSERT OR IGNORE INTO rooms(id,venue_id,name) VALUES(?,?,?)').run(roomId,venueId,(isMovie?'Phòng giả lập ':'Sân khấu giả lập ')+String(index+1).padStart(2,'0'));
  for(const row of 'ABCDEF')for(let n=1;n<=20;n++)db.prepare('INSERT OR IGNORE INTO seats(id,room_id,label,tier) VALUES(?,?,?,?)').run(`${roomId}-${row}${n}`,roomId,row+n,row==='F'?'vvip':row==='E'?'vip':'standard');
  for(let day=1;day<=(isMovie?7:3);day++)for(const [hour,minute] of [[10,0],[14,0],[19,30]]){
   const startsAt=midnight+day*86400000+(hour*60+minute)*60000;
   const date=new Date(startsAt+7*3600000).toISOString().slice(0,10);
   const id=`${roomId}-${date}-${String(hour).padStart(2,'0')}${String(minute).padStart(2,'0')}`;
   created+=db.prepare('INSERT OR IGNORE INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES(?,?,?,?,?,1)').run(id,event.id,roomId,startsAt,JSON.stringify(isMovie?{standard:65000,vip:90000,vvip:120000,u22:45000}:{standard:500000,vip:2000000,vvip:5000000})).changes;
  }
 }
 return {[isMovie?'movies':'concerts']:events.length,created,days:isMovie?7:3,times:['10:00','14:00','19:30'],timezone:'Asia/Bangkok'};
}
function populateMovieSchedules(db,now=Date.now()){return populateSchedules(db,now,'movie');}
function populateConcertSchedules(db,now=Date.now()){return populateSchedules(db,now,'concert');}
function seedMovieSchedules(db,now=Date.now()){return transaction(db,()=>populateMovieSchedules(db,now));}
function seedConcertSchedules(db,now=Date.now()){return transaction(db,()=>populateConcertSchedules(db,now));}
function seed(db){return transaction(db,()=>{
 if(db.prepare("SELECT value FROM settings WHERE key='seed_v1'").get())return false;
 if(db.kind==='postgres'){for(const gift of require('./postgres-catalog.json')){const keys=Object.keys(gift);db.prepare('INSERT OR IGNORE INTO gifts('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')').run(...keys.map(k=>gift[k]));}}
 const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dist/catalog.js'),'utf8'),context);
 for(const e of context.window.ALOVE_CATALOG)db.prepare('INSERT OR IGNORE INTO events(id,title,kind,data) VALUES(?,?,?,?)').run(e.id,e.title,e.kind,JSON.stringify(e));
 db.prepare('INSERT INTO settings VALUES(?,?)').run('reference_prices',JSON.stringify(context.window.ALOVE_PRICES));
 db.prepare('INSERT INTO settings VALUES(?,?)').run('box_config',JSON.stringify({enabled:true,label:'AloVé — Mua vé, nhận bất ngờ',rules:{base:1,spendStep:200000,maxPerOrder:5,firstCheckin:1}}));
 db.prepare('INSERT INTO venues(id,name,city,address) VALUES(?,?,?,?)').run('sample-venue','ALOVE — địa điểm thử nghiệm','TP. Hồ Chí Minh','Chưa phải địa điểm kinh doanh thực tế');
 for(const [room,kind] of [['sample-cinema','movie'],['sample-stage','concert']]){
  db.prepare('INSERT INTO rooms(id,venue_id,name) VALUES(?,?,?)').run(room,'sample-venue',kind==='movie'?'Phòng chiếu thử nghiệm':'Sân khấu thử nghiệm');
  for(const row of 'ABCDEF')for(let n=1;n<=20;n++)db.prepare('INSERT INTO seats(id,room_id,label,tier) VALUES(?,?,?,?)').run(`${room}-${row}${n}`,room,row+n,row==='F'?'vvip':row==='E'?'vip':'standard');
  const event=db.prepare('SELECT id FROM events WHERE kind=? LIMIT 1').get(kind);
  // Sample schedules are separate from source event dates, never claimed as official.
  db.prepare('INSERT INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES(?,?,?,?,?,1)').run('sample-'+kind,event.id,room,Date.now()+3*86400000,JSON.stringify(kind==='movie'?{standard:65000,vip:90000,vvip:120000,u22:45000}:{standard:500000,vip:2000000,vvip:5000000}));
 }
 db.prepare('INSERT INTO gifts(id,name,description,stock,weight,is_demo,active) VALUES(?,?,?,?,?,1,0)').run(randomUUID(),'Quà mẫu AloVé','Quà thử nghiệm trong hệ thống; chưa quy đổi thành quà có giá trị thực.',100,100);
 populateMovieSchedules(db);
 populateConcertSchedules(db);seedConcessions(db);
 db.prepare('INSERT INTO settings VALUES(?,?)').run('seed_v1','true');return true;
});}
module.exports={openDb,transaction,seed,seedMovieSchedules,seedConcertSchedules};
