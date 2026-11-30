import { ScrollView, StyleSheet, View, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Divider, Text, TextInput, useTheme, RadioButton } from 'react-native-paper';
import type { ReactNode } from 'react';
import { Decimal } from '@financial-life/domain/finance';
export const money=(value: string|null|undefined)=>value==null?'Unknown':new Decimal(value).toFixed(2)+' EUR';
export const styles=StyleSheet.create({page:{padding:20,gap:16,paddingBottom:32},row:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},section:{gap:12,marginTop:12},item:{gap:8,paddingVertical:16},grow:{flex:1},actions:{flexDirection:'row',gap:8,flexWrap:'wrap',marginTop:8},amount:{fontVariant:['tabular-nums']},field:{marginVertical:4}});
export function Page({children}: {children:ReactNode}) { const theme=useTheme();return <KeyboardAvoidingView style={[styles.grow,{backgroundColor:theme.colors.background}]} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>{children}</ScrollView></KeyboardAvoidingView>; }
export function Section({title,children}:{title:string;children:ReactNode}) {return <View style={styles.section}><Text variant="titleLarge" accessibilityRole="header">{title}</Text>{children}</View>;}
export function Field({label,value,onChange,decimal=false,secret=false,multiline=false}:{label:string;value:string;onChange:(text:string)=>void;decimal?:boolean;secret?:boolean;multiline?:boolean}) {return <TextInput mode="outlined" label={label} accessibilityLabel={label} value={value} onChangeText={onChange} keyboardType={decimal?'numbers-and-punctuation':'default'} secureTextEntry={secret} autoCapitalize="none" autoCorrect={false} multiline={multiline} style={styles.field}/>;}
export function Choice({label,value,options,onChange}:{label:string;value:string;options:{label:string;value:string}[];onChange:(v:string)=>void}) {
  return <View style={{gap:4}}><Text variant="labelLarge">{label}</Text><RadioButton.Group value={value} onValueChange={onChange}>{options.map(option=><RadioButton.Item key={option.value} label={option.label} value={option.value} style={{minHeight:48}} labelStyle={{flexShrink:1}} position="leading"/>)}</RadioButton.Group>{options.length===0&&<Text>Create a record first.</Text>}</View>;
}
export function Row({title,detail,children}:{title:string;detail?:string;children?:ReactNode}) {return <View><View style={styles.item}><Text variant="titleMedium">{title}</Text>{detail&&<Text selectable>{detail}</Text>}{children}</View><Divider/></View>;}
export function Notice({children,error=false}:{children:ReactNode;error?:boolean}) {const theme=useTheme();return <Text accessibilityRole={error?'alert':undefined} style={{color:error?theme.colors.error:theme.colors.onSurfaceVariant}}>{children}</Text>;}
export function confirm(title:string,message:string,onConfirm:()=>void,destructive=false) {Alert.alert(title,message,[{text:'Cancel',style:'cancel'},{text:destructive?'Delete':'Confirm',style:destructive?'destructive':'default',onPress:onConfirm}]);}
export { ErrorMessage } from './errors';
export function Action({children,onPress,disabled=false}:{children:string;onPress:()=>void;disabled?:boolean}) {return <Button mode="outlined" onPress={onPress} disabled={disabled} contentStyle={{minHeight:48}}>{children}</Button>;}
