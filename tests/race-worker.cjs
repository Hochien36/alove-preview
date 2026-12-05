'use strict';
const {openDb}=require('../server/db.cjs');const {domain}=require('../server/domain.cjs');const {randomUUID}=require('node:crypto');
const db=openDb(process.argv[2]),d=domain(db);process.send('ready');process.once('message',()=>{let result;try{const o=d.createOrder({id:process.argv[3],role:'customer'},{showId:'sample-movie',seats:['sample-cinema-A1']},randomUUID());result={status:200,id:o.id};}catch(e){result={status:e.status||500,error:e.message};}db.close();process.send(result,()=>process.disconnect());});
