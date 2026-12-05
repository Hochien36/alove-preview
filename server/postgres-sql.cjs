'use strict';
// Compatibility for the small, fixed SQL vocabulary used by the shared domain.
// Values remain bound parameters. No application data is interpolated into SQL.
function translate(sql){
 const info=sql.match(/^\s*PRAGMA table_info\((\w+)\)\s*;?$/i);
 if(info)return {sql:"SELECT column_name AS name,data_type AS type FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1 AND column_name!='rowid' ORDER BY ordinal_position",metadata:[info[1]]};
 const ignore=/\bINSERT OR IGNORE\b/i.test(sql);
 sql=sql.replace(/\bINSERT OR IGNORE\b/gi,'INSERT').replace(/\bLIKE\b/gi,'ILIKE');
 sql=sql.replace(/json_extract\(([^,]+),\s*'\$\.(\w+)'\)/g,"($1::jsonb ->> '$2')");
 sql=sql.replace(/json_each\(([^)]+)\)\s+(\w+)/g,'jsonb_array_elements_text($1::jsonb) AS $2(value)');
 // Convert placeholders only outside quoted literals/identifiers and comments.
 let out='',index=0,quote=null,comment=null;
 for(let i=0;i<sql.length;i++){const c=sql[i],next=sql[i+1];
  if(comment){out+=c;if(comment==='line'&&c==='\n')comment=null;else if(comment==='block'&&c==='*'&&next==='/'){out+=next;i++;comment=null;}continue;}
  if(quote){out+=c;if(c===quote){if(next===quote){out+=next;i++;}else quote=null;}continue;}
  if(c==='-'&&next==='-'){out+=c+next;i++;comment='line';continue;}if(c==='/'&&next==='*'){out+=c+next;i++;comment='block';continue;}
  if(c==="'"||c==='"'){quote=c;out+=c;}else out+=c==='?'?'$'+(++index):c;
 }
 if(ignore)out=out.trim().replace(/;$/,'')+' ON CONFLICT DO NOTHING';
 return {sql:out};
}
module.exports={translate};
