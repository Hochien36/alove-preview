'use strict';
function eventData(event){return typeof event?.data==='string'?JSON.parse(event.data):event?.data||event||{};}
function releaseTime(data){return /^\d{4}-\d{2}-\d{2}$/.test(data.releaseDate||'')?Date.parse(data.releaseDate+'T00:00:00+07:00'):NaN;}
function automaticReleaseTime(data){return data.autoRelease===true?releaseTime(data):NaN;}
function isUpcomingMovie(event,now=Date.now()){
 if(event?.kind!=='movie')return false;
 const data=eventData(event);
 const automaticRelease=automaticReleaseTime(data);
 if(Number.isFinite(automaticRelease))return automaticRelease>now;
 return releaseTime(data)>now||!data.sourceCheckedAt&&typeof data.status==='string'&&/^sắp chiếu/i.test(data.status.trim());
}
function bookingClosed(event,now=Date.now()) {const data=eventData(event);return data.bookingMode==='reference'||data.bookingState==='closed'||event?.kind==='concert'&&(/^(đã kết thúc|đã diễn ra|hết vé|đã hủy)/i.test(data.status||'')||Number.isFinite(data.endsAt)&&data.endsAt<=now);}
function catalogState(event,now,hasShows){
 const data=eventData(event);
 if(event.kind==='movie'){
  const release=releaseTime(data);
  if(release>now)return 'upcoming';
  const releasedAutomatically=data.autoRelease===true&&Number.isFinite(release);
  if(!releasedAutomatically&&!data.sourceCheckedAt&&/^sắp chiếu/i.test(data.status||''))return Number.isFinite(release)?'unverified':'upcoming';
  return hasShows?'showing':'unscheduled';
 }
 if(Number.isFinite(data.endsAt)&&data.endsAt<=now||/^(đã kết thúc|đã diễn ra)/i.test(data.status||''))return 'ended';
 if(/^hết vé/i.test(data.status||''))return 'sold_out';
 return hasShows?'scheduled':'unscheduled';
}
module.exports={automaticReleaseTime,isUpcomingMovie,bookingClosed,catalogState};
