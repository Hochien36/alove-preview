'use strict';
const {transaction}=require('./db.cjs');
// Explicit, additive demo seed. Stable IDs; never update existing records.
function seedExperience(db,now=Date.now()){return transaction(db,()=>{
 const movies=[['demo-sao-dem','Chuyến Tàu Sao Đêm','Hoạt hình, Phiêu lưu',98],['demo-mat-ma','Mật Mã Thành Phố','Hành động, Tâm lý',112],['demo-he-xanh','Mùa Hè Xanh','Hài, Gia đình',105]];let events=0,shows=0;
 db.prepare('INSERT OR IGNORE INTO venues(id,name,city,address) VALUES(?,?,?,?)').run('demo-week-venue','ALOVE Lab — rạp mẫu','Hà Nội','Địa điểm giả lập, không phải rạp thật');
 const midnight=Date.parse(new Date(now+7*3600000).toISOString().slice(0,10)+'T00:00:00+07:00');
 for(const [id,title,genre,duration] of movies){const data={id,title,kind:'movie',genre,duration,age:'P',status:'Đang chiếu · DỮ LIỆU MẪU',city:'Hà Nội',description:'Phim hư cấu phục vụ kiểm thử đặt vé và ưu đãi Alove. Không phải phim/suất chiếu thương mại.',isDemo:true,price:70000,priceMax:100000,releaseDate:new Date(now+7*3600000).toISOString().slice(0,10),image:'/assets/demo-film.svg'};
 events+=db.prepare('INSERT OR IGNORE INTO events(id,title,kind,data) VALUES(?,?,?,?)').run(id,title,'movie',JSON.stringify(data)).changes;
 const room='demo-week-room-'+id;db.prepare('INSERT OR IGNORE INTO rooms(id,venue_id,name) VALUES(?,?,?)').run(room,'demo-week-venue','Phòng mẫu · '+title);
 for(const row of 'ABCD')for(let col=1;col<=10;col++)db.prepare('INSERT OR IGNORE INTO seats(id,room_id,label,tier) VALUES(?,?,?,?)').run(room+'-'+row+col,room,row+col,row==='D'?'vip':'standard');
 // Two full weeks including today; past slots remain invisible through listShows.
 for(let day=0;day<14;day++)for(const hour of [10,14,19]){const starts=midnight+day*86400000+hour*3600000;if(starts<=now)continue;const sid=room+'-'+new Date(starts).toISOString().slice(0,13);shows+=db.prepare('INSERT OR IGNORE INTO shows(id,event_id,room_id,starts_at,prices,is_sample) VALUES(?,?,?,?,?,1)').run(sid,id,room,starts,JSON.stringify({standard:70000,vip:100000,u22:50000})).changes;}
 }
 return {events,shows,days:14,note:'Chỉ thêm dữ liệu hư cấu; giữ nguyên phim, suất, đơn và vé có sẵn.'};
});}
module.exports={seedExperience};
