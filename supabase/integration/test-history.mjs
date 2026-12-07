/* Offline regression test. PGLITE_MODULE may point to a temporary @electric-sql/pglite installation. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {chart} from '../../mandi/server/history.mjs';
import {marketIdentity} from '../../mandi/server/pricing.mjs';
const {PGlite}=createRequire(import.meta.url)(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db=new PGlite(),read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const source='../imports/agmarknet-2026-12-04/';
try {
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create table mandi_live_records(id bigint, price_date date,commodity_key text,commodity_name text,commodity_group text,market_name text,variety text,grade text,min_quintal numeric,max_quintal numeric,modal_quintal numeric,last_fetched_at timestamptz,state_name text,district_name text);
 create table mandi_records(price_date date,commodity_key text,market_name text,modal_quintal numeric);`);
await db.exec(read(source+'01-create-history.sql'));
for(const f of readdirSync(new URL(source+'batches/',import.meta.url)).sort())await db.exec(read(source+'batches/'+f));
const sample=`select * from agmarknet_market_history where price_date='2026-12-04' and commodity_key='tomato' and market_name='Farukh Nagar APMC'`;
await db.exec(`insert into mandi_live_records select 1,price_date,commodity_key,commodity_name,commodity_group,market_name,variety,grade,min_quintal,max_quintal,modal_quintal+1,now(),state,district from (${sample}) h;
insert into mandi_live_records select 2,price_date,commodity_key,commodity_name,commodity_group,market_name,variety,grade,min_quintal,max_quintal,999999,now(),state_name,'Another district' from mandi_live_records where id=1;`);
await db.exec(read('market-history.sql'));
await db.exec(read('market-history.sql'));
const query=async sql=>(await db.query(sql)).rows;
assert.equal((await query('select count(*) n from lb_market_history_v1'))[0].n,5695);
const [match]=await query('select * from lb_market_history_v1 where conflict');
assert.equal(match.source,'data.gov.in');assert.equal(+match.modal_quintal,2201);assert.equal(+match.historical_modal,2200);
assert.equal(marketIdentity(match),'["tomato","Farukh Nagar APMC","Other","Medium"]');
const preview=await query('select count(*) n,max(rn) last from lb_market_preview_v1');
assert(preview[0].n<5695&&preview[0].last<=12);
const series=await query("select commodity_key,market_name,variety,grade,source,modal_quintal,price_date::text price_date from lb_market_history_v1 where commodity_key='tomato' and market_name='Farukh Nagar APMC' and variety='Other' and grade='Medium' order by price_date");
const cfg={merchantMarkup:10,consumerMarkup:25};
for(const [role,expected] of [['owner',22.01],['guest',22.01],['merchant',24.21],['consumer',27.51]]){
 const out=chart(series,30,role,cfg);assert.equal(out.series.at(-1).modal,expected);
 assert.equal('governmentPrice' in out.series.at(-1),role==='owner');
 const dec=series.filter(r=>r.price_date.startsWith('2026-12'));const mean=dec.reduce((n,r)=>n+Number(r.modal_quintal),0)/dec.length/100;
 const factor=role==='merchant'?1.10:role==='consumer'?1.25:1;
 assert(Math.abs(out.months.at(-1).avg-mean*factor)<=0.005001);
}
for(const v of ['lb_market_history_v1','lb_market_preview_v1','lb_district_preview_v1']){
 assert.deepEqual((await query(`select has_table_privilege('anon','${v}','select') a,has_table_privilege('authenticated','${v}','select') b,has_table_privilege('service_role','${v}','select') c`))[0],{a:false,b:false,c:true});
}
console.log('PASS: 5,695 source rows, idempotent views, full identity, live precedence, price conflict, district isolation, stable product ID, role pricing, unweighted months and restricted grants.',preview);
} finally {await db.close()}
