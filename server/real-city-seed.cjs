'use strict';
const {transaction}=require('./db.cjs'),films=require('./real-city-films.json');
// Official film metadata is a reviewed snapshot. Shows/prices belong to Alove's test inventory.
// Keep all existing orders/tickets and never overwrite an admin-edited film/room/show.
function seedRealCities(db,now=Date.now()){return transaction(db,()=>{
 let events=0,shows=0,seats=0,archivedFiction=0;const cities=[{key:'ha-noi',name:'Hà Nội'},{key:'ninh-binh',name:'Ninh Bình'}],midnight=Date.parse(new Date(now+7*3600000).toISOString().slice(0,10)+'T00:00:00+07:00');
 for(const film of films)events+=db.prepare('INSERT OR IGNORE INTO events(id,title,kind,data) VALUES(?,?,?,?)').run(film.id,film.title,'movie',JSON.stringify(film)).changes;
 for(const city of cities){const venue='real-city-'+city.key;db.prepare('INSERT OR IGNORE INTO venues(id,name,city,address) VALUES(?,?,?,?)').run(venue,'Alove '+city.name+' · Phòng trải nghiệm',city.name,'Địa điểm trải nghiệm trên Alove; không phải lịch bán vé chính thức của hệ thống rạp nguồn.');
  for(const [index,film] of films.entries()){const room=venue+'-'+film.id;db.prepare('INSERT OR IGNORE INTO rooms(id,venue_id,name) VALUES(?,?,?)').run(room,venue,'Phòng '+String(index+1).padStart(2,'0')+' · 2D');const units=[];for(const row of 'ABCDEF')for(let col=1;col<=20;col++)units.push([room+'-'+row+col,room,row+col,row==='F'?'vvip':row==='E'?'vip':'standard']);seats+=db.prepare('INSERT OR IGNORE INTO seats(id,room_id,label,tier) VALUES '+units.map(()=>'(?,?,?,?)').join(',')).run(...units.flat()).changes;
   const schedule=[];for(let day=0;day<14;day++)for(const [hour,minute] of [[10,15],[14,10],[19,20]]){const starts=midnight+day*86400000+(hour*60+minute)*60000;if(starts<=now+15*60000||starts<Date.parse(film.releaseDate+'T00:00:00+07:00'))continue;const date=new Date(starts+7*3600000).toISOString().slice(0,10),id=room+'-'+date+'-'+hour+minute;const weekend=[0,6].includes(new Date(starts+7*3600000).getUTCDay());schedule.push([id,film.id,room,starts,JSON.stringify({standard:weekend?75000:65000,vip:weekend?100000:90000,vvip:weekend?130000:120000,u22:45000}),1]);}if(schedule.length)shows+=db.prepare('INSERT OR IGNORE INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES '+schedule.map(()=>'(?,?,?,?,?,?)').join(',')).run(...schedule.flat()).changes;
  }
 }
 for(const id of ['demo-sao-dem','demo-mat-ma','demo-he-xanh']){const old=db.prepare('SELECT data,active FROM events WHERE id=?').get(id);if(old?.active&&JSON.parse(old.data).isDemo===true)archivedFiction+=db.prepare('UPDATE events SET active=0 WHERE id=?').run(id).changes;}
 const food=require('./concessions.cjs').seedConcessions(db,cities.map(c=>'real-city-'+c.key));const result={events,shows,seats,archivedFiction,concessions:food.created,filmsPerCity:films.length,cities:cities.map(c=>c.name),days:14};if(events||shows||archivedFiction)db.prepare('INSERT INTO audit(actor_id,action,resource,details,created_at) VALUES(NULL,?,?,?,?)').run('catalog.real_cities.seed','real-city-films-v1',JSON.stringify(result),now);return result;
});}
module.exports={seedRealCities};
