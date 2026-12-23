// Même traitement dans le navigateur et dans la tâche du matin.
function prepareBatch(existing, input, now=Date.now()) {
  if (!Array.isArray(input) || input.length>500) throw Error('Tableau JSON attendu, 500 lignes maximum.')
  const added=[], rejected=[], duplicates=[], ids=new Set(existing.map(x=>x.id)), seen=new Set()
  const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  function keys(x) {
    const phone=String(x.phone||'').replace(/\D/g,'').replace(/^(?:00)?33(?:0)?(?=\d{9}$)/,'0')
    return ['n:'+fold(x.name)+'|'+fold(x.city),phone&&'p:'+phone,x.email&&'e:'+x.email.trim().toLowerCase()].filter(Boolean)
  }
  existing.forEach(x=>keys(x).forEach(k=>seen.add(k)))
  input.forEach((row,i)=>{
    try {
      const x={}
      for(const k of ['name','sector','city','phone','source','site','email','address','notes','offer','web']){
        const value=row?.[k]??''
        if(typeof value!=='string'||value.length>(k==='notes'?4000:1000))throw Error(k+' invalide')
        x[k]=value.trim()
      }
      for(const k of ['name','sector','city','phone','source'])if(!x[k])throw Error(k+' manquant')
      if(!/^\+?[\d ().-]+$/.test(x.phone)||!/^\d{7,15}$/.test(x.phone.replace(/\D/g,'')))throw Error('téléphone invalide')
      if(x.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email))throw Error('e-mail invalide')
      for(const k of ['source','site'])if(x[k]){
        try{
          const u=new URL(x[k])
          if(!/^https?:$/.test(u.protocol)||u.username||u.password)throw Error()
          x[k]=u.href
        }catch{throw Error(k+' invalide')}
      }
      x.offer ||= 'À déterminer'
      x.web ||= x.site?'Site existant':'À vérifier'
      if(!['Site web','Automatisation','Site + automatisation','À déterminer'].includes(x.offer)||
         !['À vérifier','Aucun site','Site existant','À refondre'].includes(x.web))throw Error('offre ou présence web inconnue')
      const tags=keys(x)
      if(tags.some(k=>seen.has(k)))return duplicates.push(i+1)
      tags.forEach(k=>seen.add(k))
      while(ids.has(now))now++
      added.push({...x,id:now++,state:0,fav:false,due:'',contact:''})
    }catch(e){rejected.push({line:i+1,error:e.message})}
  })
  return {added,rejected,duplicates}
}
if(typeof module!=='undefined')module.exports=prepareBatch

function importProspects(){
  modal('Ajouter une liste de prospects',`
    <p class="info">${cloud?'Espace synchronisé':'Stockage local uniquement'} · Les fiches existantes sont conservées.</p>
    <label>Liste JSON · 500 lignes maximum<textarea id="batchText" rows="5" placeholder='[{"name":"…","sector":"…","city":"…","phone":"…","source":"https://…"}]'></textarea></label>
    <button id="reviewBatch">Vérifier la liste</button>
    <div id="batchReport" role="status"></div>
    <button class="primary" id="commitBatch" disabled>Ajouter les fiches</button>`)
  const input=$('#batchText'), report=$('#batchReport'), button=$('#commitBatch')
  input.oninput=()=>{button.disabled=true;report.textContent=''}
  $('#reviewBatch').onclick=()=>{
    input.oninput()
    try{
      const raw=input.value, before=data, version=revision, account=session?.user?.id
      const {added,rejected,duplicates}=prepareBatch(before,JSON.parse(raw))
      report.innerHTML=`<p><b>${added.length} à ajouter</b> · ${duplicates.length} doublon(s) · ${rejected.length} invalide(s)</p>`+
        (duplicates.length?'<p>Doublons aux lignes '+duplicates.join(', ')+'</p>':'')+
        rejected.map(r=>'<p>Ligne '+r.line+' · '+esc(r.error)+'</p>').join('')+
        added.map(x=>'<p>'+esc([x.name,x.city,x.phone,x.offer].join(' · '))+'</p>').join('')
      button.disabled=!added.length
      button.onclick=async()=>{
        if(raw!==input.value||data!==before||version!==revision||account!==session?.user?.id)return alert('Vérifie à nouveau la liste.')
        const next=added.concat(before)
        if(cloud){
          if(!await guarded(()=>push(next)))return
        }else{
          try{localStorage.setItem('piste1',JSON.stringify(next))}catch{return alert('Stockage local indisponible.')}
          data=next
        }
        dialog.close();reset(0);toast(added.length+' fiche(s) ajoutée(s)')
      }
    }catch(e){report.textContent=e instanceof SyntaxError?'JSON invalide':e.message}
  }
}
