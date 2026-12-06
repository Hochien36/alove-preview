'use strict';
const {transaction}=require('./db.cjs'),profiles=require('./venue-layouts.json'),seasonal=require('./seasonal-events.json');
function seedVenueLayouts(db,now=Date.now()){return transaction(db,()=>{
 let metadata=0,seats=0,updatedShows=0;const skippedShows=[];
 for(const [id,profile] of Object.entries(profiles)){
  const row=db.prepare('SELECT data FROM events WHERE id=?').get(id);if(!row)continue;const data=JSON.parse(row.data),source=seasonal.find(e=>e.id===id);
  // Respect profiles/zone customizations entered by an administrator.
  if(data.venueMap&&JSON.stringify(data.venueMap)!==JSON.stringify(profile))continue;
  const booking=['real-tung-duong-hanoi','real-anh-hung-co-lau'].includes(id);
  if(!data.venueMap){if(booking&&JSON.stringify(data.concertZones)!==JSON.stringify(source.concertZones))continue;data.venueMap=profile;if(booking){data.legacyConcertZones=data.concertZones;data.concertZones=profile.zones.map(({tier,name,mode})=>({tier,name,mode}));}db.prepare('UPDATE events SET data=? WHERE id=?').run(JSON.stringify(data),id);metadata++;}
  if(!booking)continue;
  const city=id==='real-tung-duong-hanoi'?'ha-noi':'ninh-binh',venue='seasonal-'+city,room='layout-v1-'+id;
  db.prepare('INSERT OR IGNORE INTO rooms(id,venue_id,name) VALUES(?,?,?)').run(room,venue,'Mặt bằng mô phỏng · '+profile.venue);
  const units=[];for(const [index,z] of profile.zones.entries())for(let n=1;n<=(z.mode==='standing'?24:12);n++)units.push([room+'-'+z.tier+'-'+n,room,'SIM-'+String(index+1).padStart(2,'0')+'-'+String(n).padStart(2,'0'),z.tier]);
  seats+=db.prepare('INSERT OR IGNORE INTO seats(id,room_id,label,tier) VALUES '+units.map(()=>'(?,?,?,?)').join(',')).run(...units.flat()).changes;
  const prices=JSON.stringify(Object.fromEntries(profile.zones.map(z=>[z.tier,z.price])));
  for(const show of db.prepare('SELECT id,room_id FROM shows WHERE event_id=? AND is_sample=1 AND starts_at>?').all(id,now)){
   if(show.room_id!==venue+'-'+id)continue;
   if(db.prepare('SELECT id FROM orders WHERE show_id=? LIMIT 1').get(show.id)||db.prepare('SELECT seat_id FROM inventory WHERE show_id=? LIMIT 1').get(show.id)){skippedShows.push(show.id);continue;}
   updatedShows+=db.prepare('UPDATE shows SET room_id=?,prices=? WHERE id=?').run(room,prices,show.id).changes;
  }
 }
 const result={metadata,seats,updatedShows,skippedShows};if(metadata||seats||updatedShows)db.prepare('INSERT INTO audit(actor_id,action,resource,details,created_at) VALUES(NULL,?,?,?,?)').run('catalog.venue_layouts.seed','venue-layouts-v1',JSON.stringify(result),now);return result;
});}
module.exports={seedVenueLayouts};
