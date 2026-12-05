'use strict';
function isUpcomingMovie(event){
 if(event?.kind!=='movie')return false;
 const data=typeof event.data==='string'?JSON.parse(event.data):event.data||event;
 return typeof data.status==='string'&&/^sắp chiếu/i.test(data.status.trim());
}
module.exports={isUpcomingMovie};
