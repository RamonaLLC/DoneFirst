'use strict';
// Only public reference feeds are requested. No families, contacts or device IDs are transmitted.
const fs=require('node:fs'),path=require('node:path');
const urls=['https://api.worldbank.org/v2/country?format=json&per_page=400','https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson'];
const geoCodes='ARG AUS AUT BEL BRA CAN CHL CHN COL CRI CUB CZE DEU DNK ECU EGY ESP ETH FIN FRA GBR GHA GRC HUN IND IRL ISL ITA JAM JPN KEN MAR MEX MNG NGA NOR NPL NZL PER PHL POL PRT ROU SWE THA URY VNM ALB ARM BGR BLZ BWA CMR CYP EST FJI HND JOR LTU LVA MDG MLT MOZ NAM PAN PAK PRY RWA SEN TUN USA UGA ZMB ZWE'.split(' ');
const period=14*86400000;
function convert(world,usgs,now=Date.now()){
 const place=s=>typeof s==='string'&&/^[\p{L}\p{M} .,'’()-]{2,44}$/u.test(s)&&!s.includes('(');
 const places=world[1].filter(row=>geoCodes.includes(row.id)&&place(row.name)&&place(row.capitalCity))
  .map(row=>[row.name,row.capitalCity,Math.round(+row.latitude),Math.round(+row.longitude)])
  .filter(([,c,lat,lon])=>Math.abs(lat)<=90&&Math.abs(lon)<=180);
 const quakes=usgs.features.filter(q=>q.properties.type==='earthquake'&&Number.isFinite(q.properties.mag))
   .map(q=>[q.properties.mag,Math.round(q.geometry.coordinates[2])])
   .filter(([m,d])=>m>=4&&m<10&&d>0&&d<=800).slice(0,150);
 if(places.length<50||quakes.length<5)throw Error('Incomplete educational feeds');
 return {asOf:now,places,quakes};
}
async function download(url){
 const res=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'error'});
 if(!res.ok)throw Error('Reference data unavailable');
 const text=await res.text();
 if(text.length>3000000)throw Error('Response too large');
 return JSON.parse(text);
}
const file=path.join(__dirname,'quiz-data.json');
function install(next){
 fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);
}
async function reload(){
 const data=await Promise.all(urls.map(download));
 const next=convert(...data);install(next);return next;
}
function schedule(generate){
 if(process.env.DAYKEY_REFRESH==='off')return;
 let due=generate.asOf+period;
 async function check(){
   if(Date.now()<due)return;
   due=Date.now()+86400000;
   try{const next=await reload();generate.update(next);due=next.asOf+period;}
   catch{console.warn('Quiz data refresh failed. Using the last checked facts and retrying tomorrow.');}
 }
 check();const handle=setInterval(check,3600000);handle.unref();return handle;
}
if(require.main===module)reload().then(x=>console.log(x.places.length+' places, '+x.quakes.length+' observations loaded.')).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={convert,install,schedule,period};
