'use strict';
const {transaction}=require('./db.cjs'),events=require('./seasonal-events.json');
// Reviewed December snapshot, not a rolling generator of purported official concerts.
function seedSeasonal(db,now=Date.now()){return transaction(db,()=>{
 let added=0,shows=0,closedLegacy=0;
 for(const e of events)added+=db.prepare('INSERT OR IGNORE INTO events(id,title,kind,data) VALUES(?,?,?,?)').run(e.id,e.title,e.kind,JSON.stringify(e)).changes;
 // Retain legacy dates, schedules, orders and tickets. Close only managed legacy sample catalog.
 const legacy=require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/catalog.js'),'utf8')+';window.ALOVE_CATALOG',{window:{}});
 for(const source of legacy.filter(e=>e.kind==='concert')){const row=db.prepare('SELECT data FROM events WHERE id=?').get(source.id);if(!row)continue;const data=JSON.parse(row.data);if(data.date!==source.date||data.status!==source.status)continue;const date=source.date||(/^Tháng (\d+)\/(\d+)$/.exec(source.dateText||'')?.slice(1).reverse().map((x,i)=>i?x.padStart(2,'0'):x).join('-')+'-01');const stamp=Date.parse(date+'T23:59:59+07:00');if(Number.isFinite(stamp)&&stamp<now&&data.bookingState!=='closed'){data.bookingState='closed';data.endsAt=stamp;db.prepare('UPDATE events SET data=? WHERE id=?').run(JSON.stringify(data),source.id);closedLegacy++;}}
 for(const id of ['real-tung-duong-hanoi','real-anh-hung-co-lau']){const e=events.find(e=>e.id===id),key=id==='real-anh-hung-co-lau'?'ninh-binh':'ha-noi',venue='seasonal-'+key,room=venue+'-'+id;db.prepare('INSERT OR IGNORE INTO venues(id,name,city,address) VALUES(?,?,?,?)').run(venue,'Alove '+e.city+' · Sân khấu trải nghiệm',e.city,'Sơ đồ và vé thử nghiệm; không dùng để vào cửa sự kiện thật.');db.prepare('INSERT OR IGNORE INTO rooms(id,venue_id,name) VALUES(?,?,?)').run(room,venue,'Sân khấu mô phỏng · '+e.title);const units=[];for(let i=1;i<=80;i++)units.push([room+'-'+i,room,(i<=60?'GA-':'VIP-')+i,i<=60?'standard':'vip']);db.prepare('INSERT OR IGNORE INTO seats(id,room_id,label,tier) VALUES '+units.map(()=>'(?,?,?,?)').join(',')).run(...units.flat());
 const dates=id==='real-tung-duong-hanoi'?['2026-12-19']:Array.from({length:31},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0')).filter(day=>[0,4,5,6].includes(new Date(day+'T12:00:00+07:00').getUTCDay()));
 for(const day of dates){const clock=id==='real-tung-duong-hanoi'||['2026-12-19','2026-12-31'].includes(day)?'19:30':'20:45',start=Date.parse(day+'T'+clock+':00+07:00');if(start<=now)continue;shows+=db.prepare('INSERT OR IGNORE INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES(?,?,?,?,?,1)').run(room+'-'+day,id,room,start,JSON.stringify(id==='real-tung-duong-hanoi'?{standard:1300000,vip:2800000}:{standard:350000,vip:650000})).changes;}
 }
 const result={events:added,shows,closedLegacy};if(added||shows||closedLegacy)db.prepare('INSERT INTO audit(actor_id,action,resource,details,created_at) VALUES(NULL,?,?,?,?)').run('catalog.seasonal.seed','december-2026',JSON.stringify(result),now);return result;
});}
module.exports={seedSeasonal};
