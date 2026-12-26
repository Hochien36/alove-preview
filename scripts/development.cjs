'use strict';
// Dedicated local test database. Do not load .env/.env.cloud.local here.
if(process.env.RENDER||process.env.DATABASE_URL||process.env.NODE_ENV==='production')throw Error('Không mở chế độ thử trên cloud/production. Dùng cửa sổ terminal cục bộ không có DATABASE_URL.');
process.env.NODE_ENV='development';process.env.ALOVE_DEV_PAYMENTS='true';
const path=require('node:path'),{openDb,seed,seedMovieSchedules}=require('../server/db.cjs'),{createApp}=require('../server/main.cjs');
const db=openDb(path.join(__dirname,'../data/alove-development.sqlite'));seed(db);seedMovieSchedules(db);require('../server/real-city-seed.cjs').seedRealCities(db);require('../server/seasonal-seed.cjs').seedSeasonal(db);require('../server/venue-layout-seed.cjs').seedVenueLayouts(db);
const port=Number(process.env.ALOVE_DEV_PORT||4174);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('ALOVE_DEV_PORT phải từ 1024 đến 65535.');
const app=createApp({db,origin:'http://127.0.0.1:'+port,developmentPayments:true,previewSchedules:true,secure:false});
app.server.listen(port,'127.0.0.1',()=>console.log('ALOVE DEVELOPMENT — KHÔNG CHUYỂN TIỀN THẬT: http://127.0.0.1:'+port+' (database riêng: data/alove-development.sqlite)'));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>app.server.close(()=>{db.close();process.exit(0);}));
