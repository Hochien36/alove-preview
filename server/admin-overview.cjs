'use strict';
// All SQL identifiers/expressions are internal; request values are bound parameters.
function overview(d,entity,table,columns,q){
 const clock=Number(d.now());let state="'recorded'";
 if(columns.includes('active'))state="CASE WHEN active=0 THEN 'inactive' ELSE 'active' END";
 if(['gifts','concessions'].includes(entity))state="CASE WHEN active=0 THEN 'inactive' WHEN stock=0 THEN 'out_of_stock' ELSE 'in_stock' END";
 if(entity==='gifts')state="CASE WHEN active=0 THEN 'inactive' WHEN stock=0 THEN 'out_of_stock' WHEN weight=0 THEN 'not_in_draw' ELSE 'in_stock' END";
 if(columns.includes('status'))state='status';
 if(entity==='shows')state=`CASE WHEN active=0 THEN 'inactive' WHEN starts_at<=${clock} THEN 'past' ELSE 'upcoming' END`;
 const giftBlocked=id=>`EXISTS(SELECT 1 FROM user_gifts g LEFT JOIN box_opens b ON b.id=g.open_id LEFT JOIN box_credits c ON c.id=b.credit_id WHERE g.id=${id} AND (g.revoked_at IS NOT NULL OR c.revoked_at IS NOT NULL OR (c.source_order_id IS NOT NULL AND COALESCE((SELECT status FROM orders WHERE id=c.source_order_id),'')!='paid')))`;
 if(entity==='credits')state="CASE WHEN revoked_at IS NOT NULL THEN 'revoked' WHEN remaining=0 THEN 'exhausted' WHEN source_order_id IS NOT NULL AND COALESCE((SELECT status FROM orders WHERE id=box_credits.source_order_id),'')!='paid' THEN 'blocked' ELSE 'available' END";
 if(entity==='vouchers')state=`CASE WHEN status IN ('used','revoked') THEN status WHEN expires_at<=${clock} THEN 'expired' WHEN ${giftBlocked('vouchers.user_gift_id')} OR EXISTS(SELECT 1 FROM collection_awards a,json_each(a.source_gifts) x WHERE a.id=vouchers.collection_award_id AND ${giftBlocked('x.value')}) THEN 'blocked' ELSE status END`;
 if(entity==='redemptions')state=`CASE WHEN revoked_at IS NOT NULL THEN 'revoked' WHEN status='redeemed' THEN status WHEN expires_at IS NOT NULL AND expires_at<=${clock} THEN 'expired' WHEN ${giftBlocked('user_gifts.id')} THEN 'blocked' ELSE status END`;
 if(entity==='recovery')state=`CASE WHEN status IN ('pending','link_issued') AND expires_at<=${clock} THEN 'expired' ELSE status END`;
 if(entity==='u22')state=`CASE WHEN status='approved' AND valid_until<=${clock} THEN 'expired' ELSE status END`;
 if(entity==='bankevents')state='outcome';
 if(entity==='assignments')state="'assigned'";
 if(entity==='imports')state="'archived'";
 if(entity==='collections')state="'awarded'";
 if(entity==='rewardreviews')state="'recorded'";
 if(entity==='pickups')state=`CASE WHEN status='ready' AND (SELECT status FROM orders WHERE id=${table}.order_id)!='paid' THEN 'blocked' ELSE status END`;
 if(entity==='tickets')state="CASE WHEN status='valid' AND (SELECT status FROM orders WHERE id=tickets.order_id)!='paid' THEN 'blocked' ELSE status END";
 if(entity==='payments')state="CASE WHEN status='confirmed' THEN status WHEN (SELECT status FROM orders WHERE id=payments.order_id) IN ('expired','cancelled','rejected','needs_reconciliation') THEN (SELECT status FROM orders WHERE id=payments.order_id) ELSE status END";
 const extras=[];
 const related=(key,source,col,label)=>{if(columns.includes(key))extras.push(`(SELECT ${col} FROM ${source} WHERE id=${table}.${key}) AS ${label}`);};
 related('user_id','users','email','user_label');related('actor_id','users','name','actor_label');related('gift_id','gifts','name','gift_label');related('event_id','events','title','event_label');related('room_id','rooms','name','room_label');related('venue_id','venues','name','venue_label');
 if(columns.includes('show_id'))extras.push(`(SELECT e.title FROM shows s JOIN events e ON e.id=s.event_id WHERE s.id=${table}.show_id) AS event_label`);
 if(columns.includes('order_id'))extras.push(`(SELECT json_extract(snapshot,'$.title') FROM orders WHERE id=${table}.order_id) AS event_label`);
 if(entity==='users')extras.push(`CASE WHEN verified_u22=1 AND (u22_valid_until IS NULL OR u22_valid_until>${clock}) THEN 1 ELSE 0 END AS u22_effective`);
 const selected=[...columns,`${state} AS view_state`,...extras];
 const base=`SELECT rowid AS overview_row,${selected.join(',')} FROM ${table}`;
 const search=(q.get('q')||'').slice(0,200),escaped=search.replace(/[!%_]/g,c=>'!'+c);
 const searchable=[...columns,...extras.map(s=>s.split(' AS ').at(-1))];
 let where=search?` WHERE (${searchable.map(c=>`CAST(${c} AS TEXT) LIKE ? ESCAPE '!'`).join(' OR ')})`:'';
 const params=search?searchable.map(()=>'%'+escaped+'%'):[];
 const stateCounts=d.all(`SELECT view_state status,COUNT(*) count FROM (${base})${where} GROUP BY view_state`,...params);
 const view=q.get('view');if(view){where+=(where?' AND ':' WHERE ')+'view_state=?';params.push(view);}
 const page=Math.max(1,Math.min(100000,parseInt(q.get('page'))||1)),limit=Math.max(1,Math.min(100,parseInt(q.get('limit'))||20));
 const items=d.all(`SELECT * FROM (${base})${where} ORDER BY overview_row DESC LIMIT ? OFFSET ?`,...params,limit,(page-1)*limit).map(({overview_row,...row})=>row);
 return {items,total:d.one(`SELECT COUNT(*) n FROM (${base})${where}`,...params).n,page,limit,stateCounts};
}
module.exports={overview};
