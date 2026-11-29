#pragma once
#include <pgmspace.h>

// Setup page served by the access point (single page)
static const char kPortalPage[] PROGMEM = 
R"HTML(<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Scoring Controller</title>
<style>
body{font-family:sans-serif;max-width:480px;margin:1rem auto;padding:0 1rem}
h3{margin:1.5rem 0 .4rem}
.row{display:flex;gap:.4rem;align-items:center;margin:.35rem 0}
.row span{flex:1;overflow:hidden;text-overflow:ellipsis}
.dim{opacity:.6;font-size:.85rem}
button,input{padding:.5rem;font-size:1rem}
input{width:100%;box-sizing:border-box;margin:.2rem 0}
#msg{padding:.6rem;border-radius:6px;background:#eee}
</style></head><body>
<h2>Scoring Controller</h2>
<div id="msg">Loading ...</div>
<h3>Known networks</h3><div id="known"></div>
<h3>Available networks</h3><button id="scanbtn">Scan</button><div id="scan"></div>
<h3>Connect to a network</h3>
<input id="ossid" placeholder="Network name (SSID)">
<input id="opw" type="password" placeholder="Password">
<button id="oconn">Connect</button>
<h3>Device</h3>
<label>Name<input id="dname" maxlength="32"></label>
<label>Hostname (reachable as hostname.local)<input id="dhost" maxlength="24"></label>
<label>Token (enter it once in the scoring interface)<input id="dtoken" maxlength="32"></label>
<button id="dsave">Save</button> <span id="dres" class="dim"></span>
<script>
const $=id=>document.getElementById(id);
const post=(p,b)=>fetch(p,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(b||{})}).then(r=>r.json());
let st=null,filled=false;
function line(box,label,sub,buttons){
  const d=document.createElement('div');d.className='row';
  const s=document.createElement('span');s.textContent=label;
  if(sub){const e=document.createElement('div');e.className='dim';e.textContent=sub;s.appendChild(e);}
  d.appendChild(s);
  buttons.forEach(([t,fn])=>{const b=document.createElement('button');b.textContent=t;b.onclick=fn;d.appendChild(b);});
  box.appendChild(d);
}
function connect(ssid,pw){post('/api/connect',{ssid:ssid,password:pw||''}).then(refresh);}
function render(){
  const j=st.job;let m;
  if(j.state==='trying')m='Connecting to '+j.ssid+' ...';
  else if(j.state==='ok')m='Connected to '+j.ssid+' ('+(st.connected?st.connected.ip:'')+'). This setup WiFi switches off in a few seconds. Open the scoring interface and add '+st.device.hostname+'.local with the token below.';
  else if(j.state==='failed')m='Could not connect to '+j.ssid+': '+j.message;
  else m=st.connected?'Connected to '+st.connected.ssid+' ('+st.connected.ip+')':'Not connected to a WiFi network';
  $('msg').textContent=m;
  const k=$('known');k.textContent='';
  if(!st.known.length)k.textContent='none yet';
  st.known.forEach(n=>line(k,n.ssid,n.visible?'in range':'not in range',[['Connect',()=>connect(n.ssid)],['Forget',()=>post('/api/forget',{ssid:n.ssid}).then(refresh)]]));
  const s=$('scan');s.textContent=st.scanning?'scanning ...':'';
  st.scan.forEach(n=>line(s,n.ssid,(n.open?'open':'secured')+' / '+n.rssi+' dBm',[[n.known?'Connect':'Select',()=>{
    if(n.known||n.open)connect(n.ssid);else{$('ossid').value=n.ssid;$('opw').focus();}
  }]]));
  if(!filled){$('dname').value=st.device.name;$('dhost').value=st.device.hostname;$('dtoken').value=st.device.token;filled=true;}
}
async function refresh(){
  try{st=await fetch('/api/state').then(r=>r.json());render();}
  catch(e){$('msg').textContent='Connection to the device lost';}
}
$('scanbtn').onclick=()=>post('/api/scan').then(refresh);
$('oconn').onclick=()=>{if($('ossid').value)connect($('ossid').value,$('opw').value);};
$('dsave').onclick=()=>post('/api/device',{name:$('dname').value,hostname:$('dhost').value,token:$('dtoken').value}).then(r=>{$('dres').textContent=r.ok?'saved':(r.error||'error');});
refresh();setInterval(refresh,2000);
</script></body></html>)HTML";