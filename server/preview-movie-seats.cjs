'use strict';

const couplePrice=160000;
const managedCinema=/^(?:sample-cinema$|sample-film-|preview-room-|real-city-(?:ha-noi|ninh-binh)-|demo-week-room-)/;

function seedPreviewMovieSeats(db,now){
 const shows=db.prepare(`SELECT s.id,s.room_id,s.prices FROM shows s JOIN events e ON e.id=s.event_id
  WHERE s.is_sample=1 AND s.active=1 AND s.starts_at>? AND e.kind='movie'`).all(now)
  .filter(show=>managedCinema.test(show.room_id));
 const rowD=db.prepare("SELECT label,tier FROM seats WHERE room_id=? AND active=1 AND label LIKE 'D%'");
 const addSeat=db.prepare('INSERT OR IGNORE INTO seats(id,room_id,label,tier) VALUES(?,?,?,?)');
 const legacyF=db.prepare(`SELECT 1 FROM inventory i JOIN seats seat ON seat.id=i.seat_id
  WHERE i.show_id=? AND seat.label LIKE 'F%' AND seat.tier<>'couple'
  AND (i.state='sold' OR i.expires_at>?) LIMIT 1`);
 const setPrice=db.prepare('UPDATE shows SET prices=? WHERE id=?');
 const configuredRooms=new Set();
 for(const show of shows){
  const room=show.room_id;
  if(!configuredRooms.has(room)){
   const singleSeats=rowD.all(room).filter(seat=>/^D\d+$/i.test(seat.label));
   if(!singleSeats.length)continue;
   for(const seat of singleSeats){
    const label='E'+seat.label.slice(1);
    addSeat.run(room+'-'+label,room,label,seat.tier);
   }
   for(let first=1;first<=7;first+=2){
    const label='F'+first+'–F'+(first+1);
    addSeat.run(room+'-couple-'+first,room,label,'couple');
   }
   configuredRooms.add(room);
  }
  const prices=JSON.parse(show.prices);
  if(prices.couple===undefined&&!legacyF.get(show.id,now)){
   setPrice.run(JSON.stringify({...prices,couple:couplePrice}),show.id);
  }
 }
}

module.exports={seedPreviewMovieSeats};
