import {navigation} from './navigation.js?v=0.41';
import {createCampaignClient} from './campaigns-client.js?v=0.36';
import {firebaseConfig} from './firebase-config.js';
import {createPaidCheckout} from './billing-checkout.js?v=0.2';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js';
const query=new URLSearchParams(location.search);navigation(document.getElementById('navigation'),{current:'plans',clientId:query.get('client'),worker:query.get('view')==='worker'});
fetch('./plans.json',{cache:'no-store',credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(c=>{for(const key of ['interpretation','automation']){const value=c.plans?.[key]?.monthly_eur;if(!Number.isFinite(value)||value<0)throw Error();document.getElementById(key+'Price').textContent='Tavahind '+new Intl.NumberFormat('et-EE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(value)+' / kuu';}}).catch(()=>{for(const key of ['interpretation','automation'])document.getElementById(key+'Price').textContent='Hinnakirja laadimine ei õnnestunud.';});
const api=createCampaignClient();let epoch=0, billingTimer=null;
const demo=document.getElementById('checkoutDemo'), step=document.getElementById('demoStep');
function showDemo(){
 step.hidden=false;step.replaceChildren();
 const title=document.createElement('h3'),description=document.createElement('p'),success=document.createElement('button'),failure=document.createElement('button'),result=document.createElement('p');
 title.textContent='Näide: esimene saar saavutatud';
 description.textContent='Näide: 75% soodustust esimeselt makselt 48 tunni jooksul. Näidis ei muuda sinu tellimust.';
 success.type=failure.type='button';success.textContent='Simuleeri õnnestunud makset';failure.textContent='Simuleeri ebaõnnestunud makset';
 result.setAttribute('role','status');
 success.onclick=()=>{result.textContent='Näide: makse õnnestus ja pakett oleks aktiveeritud. Tegelik konto jäi muutmata.';success.disabled=failure.disabled=true;};
 failure.onclick=()=>{result.textContent='Näide: makse ebaõnnestus ja paketti ei aktiveeritud. Tegelik konto jäi muutmata.';success.disabled=failure.disabled=true;};
 step.append(title,description,success,document.createTextNode(' '),failure,result);
}
document.getElementById('demoStart').addEventListener('click',showDemo);
onAuthStateChanged(getAuth(initializeApp(firebaseConfig)),async user=>{
 const capture=++epoch;api.start(user);const status=document.getElementById('offerStatus');
 clearInterval(billingTimer);billingTimer=null;
 const purchase=document.getElementById('billingStart'), billingStatus=document.getElementById('billingStatus'), recover=document.getElementById('billingRecover');
 purchase.disabled=true;purchase.textContent='Veebiost pole praegu avatud';billingStatus.textContent='Veebiost pole praegu avatud.';recover.hidden=true;document.getElementById('billingManage').hidden=true;
 demo.hidden=!(user?.emailVerified && typeof user.email==='string' && user.email.toLowerCase().endsWith('@adhalla.ee'));step.hidden=true;
 if(!user){status.textContent='Logi sisse, et näha oma teekonna seisu.';return;}
 showPaidCheckout(user,capture);
 try{const offer=await api.read('/workspaces/'+encodeURIComponent(user.uid)+'/commercial');if(capture!==epoch)return;
  status.textContent=offer.first_island_earned?'Oled jõudnud esimesele saarele! Siit saad avastada Loomise võimalusi.':'Täida ettevõtte info ning ühenda GA4 ja Google Ads või Meta, et jõuda esimesele saarele.';
 }catch{if(capture===epoch)status.textContent='Teekonna seisu ei saanud praegu kontrollida. Sinu senine ligipääs jääb alles.';}
});


async function showPaidCheckout(user,capture){
 const button=document.getElementById('billingStart'),message=document.getElementById('billingStatus'),recover=document.getElementById('billingRecover'),manage=document.getElementById('billingManage');
 const checkout=createPaidCheckout({user,base:'https://adhalla-workspace-api-184522982163.europe-north1.run.app/v1'});
 let busy=false, returned=new URLSearchParams(location.search).get('checkout')==='returned', started=Date.now();
 async function refresh(){
  try{
   const state=await checkout.status();if(capture!==epoch)return;
   manage.hidden=state.portal_available!==true;
   if(state.paid===true){button.disabled=true;button.textContent='Loomine on aktiivne';message.textContent='Tellimus on kinnitatud ja Loomine aktiivne.';recover.hidden=true;checkout.clear();if(returned)history.replaceState(null,'',location.pathname);returned=false;clearInterval(billingTimer);return;}
   if(returned){button.disabled=true;recover.hidden=false;message.textContent=Date.now()-started<60000?'Ootan makse kinnitust. Pakett aktiveerub pärast kinnituse kontrolli.':'Makse kinnitamine võtab tavapärasest kauem. Kontrolli eelmist ostu või tule hiljem tagasi.';return;}
   button.disabled=busy||state.checkout_available!==true||state.portal_available===true;
   button.textContent=state.checkout_available===true?'Liitu Loomise paketiga':'Veebiost pole praegu avatud';
   message.textContent=state.portal_available===true?'Tellimuse seis vajab kontrollimist. Ava tellimuse haldus, et makseviisi kontrollida.':state.checkout_available!==true?'Veebiost pole praegu avatud.':state.offer_status==='available'?'Esimese kuu hinnast 75% soodustust. Seejärel 200 € kuus. Lõplik hind ja maksud kuvatakse enne kinnitamist.':'Loomine 200 € kuus. Lõplik hind ja maksud kuvatakse enne kinnitamist.';
   if(state.checkout_available===true&&state.offer_status==='available'&&state.offer_expires_at){const expires=new Date(state.offer_expires_at);if(!Number.isNaN(expires.getTime()))message.textContent+=' Pakkumine kehtib kuni '+expires.toLocaleString('et-EE')+'.';}
  }catch{if(capture===epoch){button.disabled=true;message.textContent=returned?'Makse kinnitust ei saa praegu kontrollida. Pakett aktiveerub pärast kinnituse kontrolli.':'Veebiost pole praegu avatud.';}}
 }
 button.onclick=async()=>{if(busy)return;busy=true;button.disabled=true;message.textContent='Avan turvalist makselehte…';
  try{await checkout.start();}catch{if(capture===epoch){busy=false;recover.hidden=false;message.textContent='Ostulehte ei saanud avada. Kontrolli eelmist ostu enne uut katset.';}}};
 manage.onclick=async()=>{if(busy)return;busy=true;manage.disabled=true;message.textContent='Avan tellimuse halduse…';
  try{await checkout.manage();}catch{if(capture===epoch){message.textContent='Tellimuse haldust ei saanud avada. Proovi hiljem uuesti.';busy=false;manage.disabled=false;}}};
 recover.onclick=async()=>{if(busy)return;busy=true;recover.disabled=true;message.textContent='Kontrollin eelmist ostu…';
  try{const result=await checkout.recover();if(capture!==epoch)return;
   if(result.status==='expired_recovered'){returned=false;history.replaceState(null,'',location.pathname);recover.hidden=true;busy=false;await refresh();}
   else{message.textContent='Ostu tulemus vajab veel kontrollimist. Pakett ei muutu enne kinnitust.';}}
  catch{if(capture===epoch)message.textContent='Ostu tulemust ei saanud praegu kinnitada. Proovi hiljem uuesti.';}
  finally{busy=false;recover.disabled=false;}};
 await refresh();if(capture===epoch&&returned)billingTimer=setInterval(refresh,5000);
}

