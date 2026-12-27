'use strict';

const {transaction}=require('./db.cjs');
const {automaticReleaseTime,isUpcomingMovie,bookingClosed}=require('./event-policy.cjs');
const {digest}=require('./security.cjs');
const upcomingMovies=require('./upcoming-movies.json');
const {insertProjectEvents}=require('./project-catalog.cjs');
const {seedPreviewMovieSeats}=require('./preview-movie-seats.cjs');
const {seedConcessions}=require('./concessions.cjs');

const dayLength=86400000;
const vnOffset=7*3600000;
const horizon=14;
const movieTimes=[10*60+15,14*60+10,19*60+20];
const concertTimes=[14*60,17*60+30,20*60+45];
const moviePrices={standard:65000,vip:90000,vvip:120000,u22:45000};
const concertPrices={standard:150000,vip:250000,vvip:350000};
const demoConcerts=[
 {id:'alove-preview-night',title:'Đêm Nhạc Alove',kind:'concert',genre:'Âm nhạc',city:'Hà Nội',status:'Lịch thử nghiệm',isDemo:true,description:'Concert hư cấu của Alove dành cho thao tác đặt vé trong bài tập lớn.'},
 {id:'alove-preview-stage',title:'Sân Khấu Ánh Đèn',kind:'concert',genre:'Âm nhạc',city:'Ninh Bình',status:'Lịch thử nghiệm',isDemo:true,description:'Chương trình sân khấu hư cấu để trải nghiệm chọn hạng và đặt vé trên Alove.'}
];
const cities=new Map([['Hà Nội','ha-noi'],['Ninh Bình','ninh-binh'],['TP. Hồ Chí Minh','tp-hcm']]);
const localDay=stamp=>new Date(stamp+vnOffset).toISOString().slice(0,10);

function insertRows(db,table,columns,rows){
 let inserted=0;
 const tuple='('+columns.map(()=>'?').join(',')+')';
 for(let offset=0;offset<rows.length;offset+=100){
  const batch=rows.slice(offset,offset+100);
  inserted+=db.prepare('INSERT OR IGNORE INTO '+table+'('+columns.join(',')+') VALUES '+batch.map(()=>tuple).join(',')).run(...batch.flat()).changes;
 }
 return inserted;
}

function managedRoomPriority(event,roomId){
 if(event.kind==='movie'){
  if(['real-city-ha-noi-','real-city-ninh-binh-'].some(prefix=>roomId===prefix+event.id))return 1;
  if(roomId==='sample-film-'+event.id)return 2;
 }else{
  if(roomId==='layout-v1-'+event.id)return 1;
  if(['seasonal-ha-noi-','seasonal-ninh-binh-','sample-live-'].some(prefix=>roomId===prefix+event.id))return 2;
 }
 return 0;
}

function seedPreviewSchedules(db,now=Date.now()){
 return transaction(db,()=>{
  const midnight=Date.parse(localDay(now)+'T00:00:00+07:00');
  const lastDay=midnight+horizon*dayLength;
  const lastSlot=lastDay+dayLength;
  const newEvents=insertProjectEvents(db)+insertRows(db,'events',['id','title','kind','data'],[...upcomingMovies,...demoConcerts].map(e=>[e.id,e.title,e.kind,JSON.stringify(e)]));
  const events=db.prepare('SELECT id,title,kind,data FROM events WHERE active=1 ORDER BY id').all();
  const occupancy=db.prepare('SELECT s.room_id,s.starts_at,s.active,e.data,e.kind,v.city,s.event_id FROM shows s JOIN events e ON e.id=s.event_id JOIN rooms r ON r.id=s.room_id JOIN venues v ON v.id=r.venue_id WHERE s.starts_at BETWEEN ? AND ?').all(midnight-dayLength,lastSlot+dayLength);
  const roomWindows=new Map(),eventTimes=new Set();
  const block=(room,starts,duration)=>{
   if(!roomWindows.has(room))roomWindows.set(room,[]);
   roomWindows.get(room).push([starts,starts+duration*60000]);
  };
  const duration=(kind,data)=>Math.max(60,Math.min(300,Number(data.duration)|| (kind==='movie'?120:90)))+15;
  const slotKey=(event,city,start)=>JSON.stringify([event,city,start]);
  for(const s of occupancy){
   if(s.active)block(s.room_id,s.starts_at,duration(s.kind,JSON.parse(s.data)));
   eventTimes.add(slotKey(s.event_id,s.city,s.starts_at));
  }

  const templates=new Map();
  const historical=db.prepare('SELECT s.event_id,s.room_id,s.prices,r.active room_active,v.active venue_active,v.city FROM shows s JOIN rooms r ON r.id=s.room_id JOIN venues v ON v.id=r.venue_id WHERE s.is_sample=1 ORDER BY s.starts_at DESC,s.id').all();
  for(const row of historical){
   if(!templates.has(row.event_id))templates.set(row.event_id,new Map());
   const rooms=templates.get(row.event_id);
   if(!rooms.has(row.room_id))rooms.set(row.room_id,row);
  }
  const tiersByRoom=new Map();
  for(const row of db.prepare('SELECT room_id,tier FROM seats WHERE active=1 GROUP BY room_id,tier').all()){
   if(!tiersByRoom.has(row.room_id))tiersByRoom.set(row.room_id,[]);
   tiersByRoom.get(row.room_id).push(row.tier);
  }
  const previewRooms=new Map(db.prepare("SELECT r.id,r.active,v.active venue_active FROM rooms r JOIN venues v ON v.id=r.venue_id WHERE r.id LIKE 'preview-room-%'").all().map(r=>[r.id,r]));
  const previewVenues=new Map(db.prepare("SELECT id,active FROM venues WHERE id LIKE 'alove-preview-%'").all().map(v=>[v.id,v]));
  const pendingVenues=new Map(),pendingRooms=[],pendingSeats=[],pendingShows=[];
  for(const event of events){
   const data=JSON.parse(event.data);
   const release=event.kind==='movie'?automaticReleaseTime(data):NaN;
   const firstDay=Number.isFinite(release)?Math.max(midnight,release):midnight;
   if(firstDay>lastDay||bookingClosed(event,now)||(!Number.isFinite(release)&&isUpcomingMovie(event,now)))continue;
   const byCity=new Map(),disabledCities=new Set();
   for(const template of templates.get(event.id)?.values()||[]){
    const priority=managedRoomPriority(event,template.room_id);
    if(!priority)continue;
    const prices=JSON.parse(template.prices),tiers=tiersByRoom.get(template.room_id);
    if(!template.room_active||!template.venue_active||!tiers?.length||!tiers.every(t=>t==='couple'||Number.isSafeInteger(prices[t])&&prices[t]>0)){
     disabledCities.add(template.city);
     continue;
    }
    if(!byCity.has(template.city)||priority<byCity.get(template.city).priority)byCity.set(template.city,{...template,priority});
   }
   if(!byCity.size){
    const known=[...cities.keys()].filter(city=>String(data.city||'').includes(city));
    for(const city of known.length?known:['TP. Hồ Chí Minh']){
     if(disabledCities.has(city))continue;
     const venue='alove-preview-'+cities.get(city),room='preview-room-'+digest(event.id+'|'+city).slice(0,24);
     const existing=previewRooms.get(room),location=previewVenues.get(venue);
     if(location&&!location.active||existing&&(!existing.active||!existing.venue_active||!tiersByRoom.get(room)?.length))continue;
     if(!location)pendingVenues.set(venue,[venue,'Alove '+city+' · Địa điểm mô phỏng',city,'Địa điểm thử nghiệm cho bài tập Alove']);
     if(!existing){
      pendingRooms.push([room,venue,(event.kind==='movie'?'Phòng mô phỏng · ':'Sân khấu mô phỏng · ')+event.title]);
      for(const [row,tier] of [['A','standard'],['B','standard'],['C','vip'],['D','vvip']]){
       for(let n=1;n<=12;n++){const label=row+n;pendingSeats.push([room+'-'+label,room,label,tier]);}
      }
     }
     byCity.set(city,{room_id:room,prices:JSON.stringify(event.kind==='movie'?moviePrices:concertPrices)});
    }
   }
   const times=event.kind==='movie'?movieTimes:concertTimes;
   const length=duration(event.kind,data),ends=event.kind==='concert'?data.endsAt:null;
   for(const [city,room] of byCity){
    for(let day=firstDay;day<=lastDay;day+=dayLength)for(const minute of times){
     const start=day+minute*60000;
     if(start<=now||Number.isFinite(ends)&&start>ends)continue;
     const key=slotKey(event.id,city,start),finish=start+length*60000;
     if(eventTimes.has(key)||roomWindows.get(room.room_id)?.some(([a,b])=>start<b&&a<finish))continue;
     const id='preview-slot-'+digest(room.room_id).slice(0,20)+'-'+start;
     pendingShows.push([id,event.id,room.room_id,start,room.prices,1]);
     eventTimes.add(key);block(room.room_id,start,length);
    }
   }
  }
  insertRows(db,'venues',['id','name','city','address'],[...pendingVenues.values()]);
  insertRows(db,'rooms',['id','venue_id','name'],pendingRooms);
  insertRows(db,'seats',['id','room_id','label','tier'],pendingSeats);
  const shows=insertRows(db,'shows',['id','event_id','room_id','starts_at','prices','is_sample'],pendingShows);
  seedPreviewMovieSeats(db,now);
  const foodVenues=db.prepare(`SELECT DISTINCT r.venue_id FROM shows s JOIN rooms r ON r.id=s.room_id
   JOIN events e ON e.id=s.event_id WHERE r.venue_id LIKE 'alove-preview-%'
   AND e.kind='movie' AND s.is_sample=1 AND s.active=1 AND s.starts_at>?`).all(now).map(row=>row.venue_id);
  if(foodVenues.length)seedConcessions(db,foodVenues);
  return {events:newEvents,shows,through:localDay(lastDay)};
 });
}

function startPreviewSchedules(db,now=Date.now){
 let coveredDay;
 const refresh=()=>{
  const stamp=now(),day=localDay(stamp);
  if(day===coveredDay)return;
  const result=seedPreviewSchedules(db,stamp);
  coveredDay=day;
  if(result.shows||result.events)console.log('Alove preview schedules: '+result.shows+' sample shows through '+result.through);
 };
 refresh();
 const timer=setInterval(()=>{try{refresh();}catch(e){console.error('Preview schedules:',e.message);}},15*60000);
 timer.unref();
 return ()=>clearInterval(timer);
}

module.exports={seedPreviewSchedules,startPreviewSchedules};
