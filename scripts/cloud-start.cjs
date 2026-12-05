'use strict';
const {openDb,seed}=require('../server/db.cjs'),{createApp}=require('../server/main.cjs');
if(!process.env.DATABASE_URL)throw Error('Cloud deployment requires DATABASE_URL. Refusing ephemeral SQLite storage.');
const db=openDb();if(process.env.SEED_DEMO==='true')seed(db);
const app=createApp({db}),port=Number(process.env.PORT||10000);app.server.listen(port,'0.0.0.0',()=>console.log('Alove cloud listening on port '+port+' (PostgreSQL; payment remains manual unless explicitly configured)'));
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>app.server.close(()=>{db.close();process.exit(0);}));
