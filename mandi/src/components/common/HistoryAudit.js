import React,{useEffect,useState} from 'react';
import {View,Text,Pressable,TextInput,StyleSheet} from 'react-native';
import {fetchPrices} from '../../services/api';
import {colors,MAX_W} from '../../theme';

export default function HistoryAudit({accessToken}){
  const [mode,setMode]=useState(''),[q,setQ]=useState(''),[page,setPage]=useState(0);
  const [feed,setFeed]=useState(null),[revision,setRevision]=useState(0);
  const path='/api/gurgaon?'+new URLSearchParams({view:'history-audit',mode,q,offset:String(page*25)});
  useEffect(()=>{
    if(!mode)return;
    const c=new AbortController();
    setFeed(null);
    const timeout=setTimeout(()=>fetchPrices(path,c.signal,accessToken).then(data=>{
      if(!c.signal.aborted)setFeed({path,...data});
    }).catch(e=>{if(!c.signal.aborted)setFeed({path,error:e.message})}),150);
    return ()=>{clearTimeout(timeout);c.abort()};
  },[path,mode,accessToken,revision]);
  const result=feed?.path===path?feed:null;
  const button=(label,fn,active=false)=><Pressable accessibilityRole="button" onPress={fn} style={[s.btn,active&&{backgroundColor:colors.mint}]}><Text>{label}</Text></Pressable>;
  return <View style={s.panel}><Text style={s.title}>Agmarknet mandi history</Text>
    <View style={s.row}>{['records','conflicts'].map(m=><React.Fragment key={m}>{button(m==='records'?'Historical reports':'Price conflicts',()=>{setMode(mode===m?'':m);setPage(0)},mode===m)}</React.Fragment>)}</View>
    {!!mode&&<><TextInput style={s.btn} placeholder="Search commodity, mandi, variety or grade" value={q} maxLength={100} onChangeText={v=>{setQ(v);setPage(0)}}/>
    {!result?<Text>Loading reports…</Text>:result.error?<>{button('Retry',()=>setRevision(v=>v+1))}<Text>{result.error}</Text></>:<>
      <Text>{result.total} matching reports · Government prices in ₹/quintal</Text>
      {result.rows.map((r,i)=><View key={i} style={s.line}><Text>{[r.price_date,r.commodity_name,r.market_name,r.variety,r.grade].filter(Boolean).join(' · ')}</Text>
        <Text>{mode==='conflicts'?'Live':'Historical'} min / modal / max: {[r.min_quintal,r.modal_quintal,r.max_quintal].map(n=>n??'—').join(' / ')}</Text>
        {mode==='conflicts'&&<Text>Historical min / modal / max: {[r.historical_min,r.historical_modal,r.historical_max].join(' / ')}</Text>}</View>)}
      <View style={s.row}>{page>0&&button('Previous',()=>setPage(p=>p-1))}{(page+1)*25<result.total&&button('Next',()=>setPage(p=>p+1))}</View>
    </>}</>}
  </View>;
}
const s=StyleSheet.create({panel:{alignSelf:'center',width:'100%',maxWidth:MAX_W,padding:16,gap:10},title:{color:colors.ink,fontWeight:'700',fontSize:18},row:{flexDirection:'row',gap:8,flexWrap:'wrap'},btn:{backgroundColor:colors.cream,padding:10,borderRadius:10,borderColor:colors.line,borderWidth:1},line:{borderBottomWidth:1,borderColor:colors.line,paddingVertical:6}});
