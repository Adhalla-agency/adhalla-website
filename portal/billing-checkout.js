// Server decides the price, offer and eligibility. A return redirect is not
// proof of payment; access is shown only after verified server-side evidence.
export function createPaidCheckout({user, base, fetcher=fetch, storage=sessionStorage,
                                    navigate=url=>location.assign(url), uuid=()=>crypto.randomUUID()}) {
  if (!user || typeof user.uid!=='string' || typeof user.getIdToken!=='function') throw Error('Sisselogimine puudub.');
  const root=base+'/workspaces/'+encodeURIComponent(user.uid)+'/checkout';
  const key='adhalla-checkout-request-'+user.uid;
  async function call(path, body) {
    const token=await user.getIdToken();
    const response=await fetcher(root+path,{method:body?'POST':'GET',
      headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error'});
    if(!response.ok)throw Error('Ost ei ole praegu saadaval.');
    const result=await response.json();
    if(!result || !result.data || typeof result.data!=='object')throw Error('Ostu vastus puudub.');
    return result.data;
  }
  return {
    status(){return call('/status');},
    clear(){storage.removeItem(key);},
    async manage(){
      const result=await call('/manage',{});let url;
      try{url=new URL(result.url);}catch{throw Error('Tellimuse halduse aadress puudub.');}
      if(url.protocol!=='https:'||url.hostname!=='billing.stripe.com'||url.username||url.password||url.port)
        throw Error('Tellimuse halduse aadress ei sobi.');
      navigate(url.href);
    },
    async start(){
      let id=storage.getItem(key);if(!id){id=uuid();storage.setItem(key,id);}
      const result=await call('',{request_id:id});let url;
      try{url=new URL(result.url);}catch{throw Error('Ostulehte ei leitud.');}
      if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com'||url.username||url.password||url.port)
        throw Error('Ostulehe aadress ei sobi.');
      navigate(url.href);
    },
    async recover(){const id=storage.getItem(key);if(!id)throw Error('Ostukatset ei leitud.');
      const result=await call('/recover',{request_id:id});
      if(result.status==='expired_recovered')storage.removeItem(key);
      return result;}
  };
}

const offerDate = new Intl.DateTimeFormat('et-EE', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Tallinn',
});

export function loomineOfferText(state, now = Date.now()) {
  if (state?.paid === true) return 'Loomine on aktiivne.';
  if (state?.checkout_available !== true || state.portal_available === true) return '';
  if (state.offer_status === 'not_available') return 'Loomine maksab 200 € kuus.';
  if (state.offer_status !== 'available' || typeof state.offer_expires_at !== 'string') return '';

  const expires = Date.parse(state.offer_expires_at);
  if (!Number.isFinite(expires) || expires <= now) return '';
  return `Esimene kuu 50 €. Seejärel 200 € kuus. Pakkumisaken lõpeb ${offerDate.format(expires)} Eesti aja järgi.`;
}
