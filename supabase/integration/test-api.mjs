import test from 'node:test';
import assert from 'node:assert/strict';
import {gurgaonApi} from '../../mandi/server/api.mjs';
import {clearHistoryCache} from '../../mandi/server/history.mjs';

test('handler serves the same product IDs with role-specific prices, bounded previews and protected audits',async()=>{
  // Isolated HTTP adapter, no network or real credentials. SQL behaviour is tested separately.
  const originalFetch=globalThis.fetch;
  const saved={};
  for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','EXPO_PUBLIC_SUPABASE_ANON_KEY']){
    saved[k]=process.env[k]; process.env[k]=k==='SUPABASE_URL'?'http://local.invalid':'local-test';
  }
  const point={commodity_key:'tomato',commodity_name:'Tomato',commodity_group:'Vegetables',market_name:'Sohna APMC',variety:'Other',grade:'Local',modal_quintal:2200,source:'agmarknet-market-history'};
  const points=['01','02','03'].map(d=>({...point,price_date:'2026-12-'+d}));
  let previewCalls=0;
  globalThis.fetch=async(input,opts)=>{
    const u=new URL(input);const resource=u.pathname.split('/').at(-1);
    let rows;
    if(resource==='user')rows={id:'test-user'};
    else if(resource==='user_roles') rows=[{role:opts.headers.Authorization.split(' ')[1]}];
    else if(resource==='lb_district_preview_v1')rows=[];
    else if(resource==='pricing_settings')rows=[{merchant_markup:10,consumer_markup:25}];
    else if(resource==='mandi_sync_logs')rows=[];
    else if(resource==='lb_market_preview_v1'){previewCalls++;rows=u.searchParams.get('offset')==='0'?points:[];}
    else if(resource==='lb_market_history_v1'){assert.equal(u.searchParams.get('market_name'),'eq.Sohna APMC');assert.equal(u.searchParams.get('grade'),'eq.Local');rows=u.searchParams.get('offset')==='0'?[...points].reverse():[];}
    else if(resource==='agmarknet_market_history')rows=points;
    else throw Error('Unexpected route '+resource);
    return new Response(JSON.stringify(rows),{headers:{'content-type':'application/json','content-range':'0-2/3'}});
  };
  const call=async(path,role)=>{let status,body;await gurgaonApi({url:path,method:'GET',headers:role?{authorization:'Bearer '+role}:{}},{writeHead(code,h){status=code;assert.match(h['Cache-Control'],/no-store/)},end(s){body=JSON.parse(s)}});return {status,body}};
  try{
    const base='/api/gurgaon';
    for(const [path,role,price,size] of [[base,null,22,3],[base,'owner',22,3],[base,'merchant',24.2,3],[base+'/catalog',null,27.5,2]]){
      const {status,body}=await call(path,role);assert.equal(status,200);const [group]=body.commodities[0].marketSeries;
      assert.equal(group.id,'["tomato","Sohna APMC","Other","Local"]');assert.equal(group.series.length,size);
      assert.equal(group.series.at(-1).modal,price);assert.equal('governmentPrice' in group.series[0],role==='owner');
    }
    assert.equal(previewCalls,2); // one page + terminator, shared raw preview only
    const route=base+'?view=chart&scope=market&key=tomato&market=Sohna+APMC&variety=Other&grade=Local&days=30';
    const detail=await call(route,'merchant');assert.equal(detail.status,200);assert.equal(detail.body.months[0].avg,24.2);
    const audit=base+'?view=history-audit&mode=records';
    for(const role of [null,'merchant','consumer'])assert.equal((await call(audit,role)).status,403);
    for(const role of ['owner','admin'])assert.equal((await call(audit,role)).body.total,3);
    assert.equal((await call(route.replace('days=30','days=-1'))).status,400);
  }finally{globalThis.fetch=originalFetch;clearHistoryCache();for(const [k,v] of Object.entries(saved)){if(v===undefined)delete process.env[k];else process.env[k]=v}}
});
