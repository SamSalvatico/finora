import { useEffect, useState } from 'react';
import { BackHandler, Image, StatusBar, useColorScheme, useWindowDimensions, View } from 'react-native';
import { Appbar, BottomNavigation, Drawer, PaperProvider, Text, Button, useTheme } from 'react-native-paper';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { Database } from '@financial-life/data/database';
import { readConfiguration } from './src/storage';
import {Sync} from './src/screens/Sync';
import {mobileSync,openCompanionDatabase} from './src/sync/runtime';
import { ledgerTheme } from './src/theme';
import { Overview } from './src/screens/Overview';
import { Records } from './src/screens/Records';
import type { EditRequest } from './src/screens/Records';
import { Editor } from './src/screens/Editor';
import { Prices } from './src/screens/Prices';
import { Transfer } from './src/screens/Transfer';
import { ErrorMessage, styles } from './src/components';
import { AppUnlock } from './src/AppUnlock';
import { pruneStagedExports } from './src/transfer';
const routes=[{key:'overview',title:'Overview',focusedIcon:'chart-box-outline'},{key:'records',title:'Records',focusedIcon:'format-list-bulleted'},{key:'prices',title:'Prices',focusedIcon:'tag-outline'},{key:'transfer',title:'Transfer',focusedIcon:'file-swap-outline'},{key:'sync',title:'Sync',focusedIcon:'sync'}];
function Companion(){
  const theme=useTheme();
  const brandSymbol=theme.dark?require('./assets/brand/finora-symbol-white.png'):require('./assets/brand/finora-symbol-graphite.png');
  const [startup,setStartup]=useState<{db?:Database;error?:string}>({}),[index,setIndex]=useState(0),[revision,setRevision]=useState(0),[edit,setEdit]=useState<EditRequest|null>(null);
  const [priceRequest,setPriceRequest]=useState<{instrumentId:string;date:string}|null>(null);
  const insets=useSafeAreaInsets(),expanded=useWindowDimensions().width>=840;
  useEffect(()=>{try{setStartup({db:openCompanionDatabase()});}catch(e){setStartup({error:ErrorMessage(e)});}},[]);
  useEffect(()=>{if(edit)return;const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{if(index===0)return false;setIndex(0);return true;});return()=>subscription.remove();},[index,edit]);
  const db=startup.db;
  if(!db)return <View style={[styles.page,styles.grow,{paddingTop:insets.top+24,backgroundColor:theme.colors.background}]}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Image source={brandSymbol} accessible={false} style={{width:32,height:32}} resizeMode="contain"/><Text variant="headlineMedium" accessibilityRole="header">Finora</Text></View><Text accessibilityRole="alert">{startup.error??'Opening local records…'}</Text>{startup.error&&<Button onPress={()=>{try{setStartup({db:openCompanionDatabase()});}catch(e){setStartup({error:ErrorMessage(e)});}}}>Retry opening database</Button>}</View>;
  const changed=()=>setRevision(v=>v+1),config=readConfiguration(db);
  const navigate=(next:number)=>{setPriceRequest(null);setIndex(next);};

  return <View style={[styles.grow,{backgroundColor:theme.colors.background}]}>
    {edit&&<View style={{flex:1,paddingBottom:insets.bottom}}><Editor db={db} request={edit} onClose={()=>setEdit(null)} onSaved={()=>{setEdit(null);changed();}}/></View>}
    <View style={[styles.grow,edit?{display:'none'}:undefined]}>
    <Appbar.Header elevated={false} style={{backgroundColor:theme.colors.background}}>{index===4&&<Appbar.BackAction onPress={()=>setIndex(0)}/>}<Image source={brandSymbol} accessible accessibilityRole="image" accessibilityLabel="Finora" style={{width:32,height:32,marginLeft:16,marginRight:8}} resizeMode="contain"/><Appbar.Content title={routes[index].title}/>{index!==4&&<Appbar.Action icon={mobileSync(db).status().blocked?'sync-alert':'sync'} accessibilityLabel={mobileSync(db).status().blocked?'Open Sync: needs a decision':'Open Sync'} onPress={()=>setIndex(4)}/>}</Appbar.Header>
    <View style={{flex:1,flexDirection:'row'}}>
      {expanded&&<View style={{width:200,paddingTop:16}}>{routes.map((route,i)=><Drawer.Item key={route.key} label={route.title} icon={route.focusedIcon} active={index===i} onPress={()=>navigate(i)}/>)}</View>}
      <View style={styles.grow}>
        <View style={[styles.grow,index!==0?{display:'none'}:undefined]}><Overview db={db} revision={revision} active={index===0&&!edit} onOpenRecords={()=>setIndex(1)} onAddCash={(accountId,date)=>setEdit({kind:'cash',prefill:{accountId,date}})} onOpenPrices={(instrumentId,date)=>{setPriceRequest({instrumentId,date});setIndex(2);}}/></View>
        {index===1&&<Records db={db} onEdit={setEdit}/>}
        {index===2&&<Prices db={db} config={config} onChanged={changed} initialInstrument={priceRequest?.instrumentId} initialDate={priceRequest?.date}/>}
        {index===3&&<Transfer db={db} config={config} onChanged={changed}/>}
        <View style={[styles.grow,index!==4?{display:"none"}:undefined]}><Sync db={db} onChanged={changed}/></View>
      </View>
    </View>
    {!expanded&&index!==4&&<BottomNavigation.Bar style={{backgroundColor:'#20232B'}} activeColor="#20232B" inactiveColor="#CDD1DA" activeIndicatorStyle={{backgroundColor:theme.colors.primaryContainer,borderRadius:10}} renderLabel={({route,focused})=><Text variant="labelMedium" style={{color:focused?theme.colors.primaryContainer:"#CDD1DA",textAlign:"center"}}>{route.title}</Text>} navigationState={{index,routes:routes.slice(0,4)}} onTabPress={({route})=>navigate(routes.indexOf(route))} safeAreaInsets={{bottom:insets.bottom}} renderIcon={({route,color})=><MaterialCommunityIcons name={route.focusedIcon as any} size={24} color={color}/>}/>}
    </View>
  </View>;
}
export default function App(){
  const dark=useColorScheme()==='dark';
  useEffect(pruneStagedExports,[]);
  return <GestureHandlerRootView style={{flex:1}}><SafeAreaProvider><PaperProvider theme={ledgerTheme(dark)} settings={{icon:props=><MaterialCommunityIcons {...props} name={props.name as any}/>}}><StatusBar barStyle={dark?'light-content':'dark-content'}/><AppUnlock><Companion/></AppUnlock></PaperProvider></SafeAreaProvider></GestureHandlerRootView>;
}
