// Les fichiers binaires restent séparés des fiches et de leur export JSON.
function fileStore(action, write=false){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('piste-conversations',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('files')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      try{
        const tx=db.transaction('files',write?'readwrite':'readonly')
        tx.onabort=()=>reject(tx.error)
        const req=action(tx.objectStore('files'))
        tx.oncomplete=()=>resolve(req?.result)
      }catch(error){reject(error)}
      finally{db.close()}
    }
  })
}
function forgetFiles(items){
  if(cloud)return
  const keys=items.map(x=>x.attachment).filter(Boolean)
  if(keys.length)fileStore(store=>keys.forEach(k=>store.delete(k)),true)
    .catch(()=>alert('Impossible de supprimer les fichiers du navigateur.'))
}
function conversationButton(x){
  if(x.state===0&&!x.attachment)return ''
  return `<button class="talk ${x.attachment?'attached':''}" onclick="event.stopPropagation();conversation(${x.id})" title="Conversation avec ${esc(x.name)}">
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 18l-4 4V6q0-3 3-3h12q3 0 3 3v9q0 3-3 3zM7 9h10M7 13h6"/></svg>Conversation</button>`
}
function markdown(text){
  // Échapper le texte avant toute mise en forme. Aucune ressource externe.
  return esc(text).split(/\r?\n/).map(line=>{
    const value=line.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<em>$1</em>')
    if(/^#{1,6} /.test(value))return '<h3>'+value.replace(/^#+ /,'')+'</h3>'
    if(value.startsWith('&gt; '))return '<blockquote>'+value.slice(5)+'</blockquote>'
    return '<div>'+(value.replace(/^[-+] /,'• ')||'<br>')+'</div>'
  }).join('')
}
let conversationURL
function releaseMedia(){
  const audio=document.querySelector('dialog audio')
  if(audio)audio.pause()
  if(conversationURL)URL.revokeObjectURL(conversationURL)
  conversationURL=null
}
function fileKind(file){
  if(!file?.size)throw Error('Le fichier est vide.')
  if(/\.(md|markdown)$/i.test(file.name)){
    if(file.size>3000000)throw Error('Choisis un Markdown de moins de 3 Mo.')
    return 'markdown'
  }
  if(file.type.startsWith('audio/')||/\.(mp3|wav|m4a|ogg|opus|aac|webm|flac|weba)$/i.test(file.name))return 'audio'
  throw Error('Choisis un fichier audio ou Markdown (.md ou .markdown).')
}
async function conversation(id){
  const x=get(id)
  modal('Conversation',`<div class="line">${business(x)}${chip(x)}</div>
  <div id="mediaView">Chargement…</div>
  <div class="line"><input type="file" id="filePick" hidden accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.aac,.webm,.flac,.weba,.md,.markdown">
  <button class="primary" id="chooseFile" disabled>${x.attachment?'Remplacer':'Joindre un fichier'}</button>
  <button id="removeFile" class="danger" hidden>Supprimer</button>
  <button onclick="detail(${id})">Voir la fiche</button></div>
  <p class="muted">Un fichier audio ou Markdown par prospect. ${cloud?'Stocké dans ton espace privé Supabase,':'Conservé uniquement dans ce navigateur,'} hors export JSON.</p>`)
  const view=$('#mediaView'),pick=$('#filePick'),choose=$('#chooseFile'),remove=$('#removeFile')
  const active=()=>dialog.open&&view===$('#mediaView')
  let file
  if(x.attachment){
    try{file=await readFile(x)}
    catch{view.textContent='Stockage inaccessible. Réessaie dans ce navigateur.';return}
  }
  if(!active())return
  if(!file)view.innerHTML=x.attachment?'Fichier absent de ce navigateur. Tu peux le joindre à nouveau.':'<div class="drop">Aucune conversation jointe.<br><small>Audio ou transcription Markdown</small></div>'
  else{
    const audio=fileKind(file)==='audio'
    const text=audio?'':await file.text()
    if(!active())return
    conversationURL=URL.createObjectURL(file)
    view.innerHTML=`<div class="line"><strong>${esc(file.name)}</strong><a download="${esc(file.name)}" href="${conversationURL}">${icon('save')}Télécharger</a></div>`+
      (audio?`<audio controls preload="metadata" src="${conversationURL}"></audio><small id="playbackError"></small>`:'<div class="transcript">'+markdown(text)+'</div>')
    if(audio)$('dialog audio').onerror=()=>{if(active())$('#playbackError').textContent='Lecture impossible dans ce navigateur. Télécharge le fichier pour l’ouvrir.'}
  }
  choose.disabled=false
  remove.hidden=!x.attachment
  choose.onclick=()=>pick.click()
  async function change(next){
    if(cloud){
      const ok=await guarded(async()=>{
        const rows=structuredClone(data),row=rows.find(y=>y.id===id)
        if(next){
          row.attachment=crypto.randomUUID();row.filename=next.name;row.filetype=next.type
          await putFile(row.attachment,next)
        }else{delete row.attachment;delete row.filename;delete row.filetype}
        await push(rows)
      })
      if(ok&&active())conversation(id)
      return
    }
    const previous=x.attachment,key=previous||crypto.randomUUID()
    choose.disabled=remove.disabled=true
    try{
      await fileStore(s=>next?s.put(next,key):s.delete(key),true)
      if(next)x.attachment=key
      else delete x.attachment
      localStorage.setItem('piste1',JSON.stringify(data))
      render()
      if(active())conversation(id)
    }catch{
      if(previous)x.attachment=previous
      else delete x.attachment
      alert('Enregistrement impossible. Vérifie l’espace disponible et les autorisations de stockage.')
      choose.disabled=remove.disabled=false
    }
  }
  pick.onchange=()=>{
    const next=pick.files[0];pick.value=''
    if(!next)return
    try{fileKind(next)}catch(e){alert(e.message);return}
    if(!file||confirm('Remplacer la conversation actuelle ?'))change(next)
  }
  remove.onclick=()=>{if(confirm('Supprimer la conversation de ce prospect ?'))change(null)}
}

// Les appels et la pièce jointe historique ont des cycles de vie distincts.
function callFiles(rows){
  return rows.flatMap(x=>[x.attachment,...(x.calls||[]).map(c=>c.key)]).filter(k=>typeof k==='string'&&/^[a-f0-9-]{36}$/.test(k))
}
const durationLabel=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':')
const callLabel=c=>new Date(c.date).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})
function memoFile(c){return {attachment:c.key,filename:c.filename,filetype:c.type}}
function memoName(c){return 'Compte-rendu-'+c.date.slice(0,10)+'-'+c.key.slice(0,8)+'.md'}
function callsView(id){
  const x=get(id)
  if(!cloud)return modal('Compte rendu vocal','<p>Connecte-toi au compte Piste synchronisé pour conserver tes mémos sur la fiche et retrouver le texte sur ton Mac.</p><button class="primary" onclick="syncMenu()">Connexion</button>')
  const list=x.calls||[],owner=session.user.id
  modal('Compte rendu vocal',`<section class="memo">
    <strong>${esc(x.name)} · ${esc(x.city)}</strong>
    <div class="recPanel">
      <small id="micState" role="status">Après avoir raccroché, raconte ton échange.</small>
      <output id="micClock">00:00</output>
      <button id="micStart"><i></i><span>Enregistrer</span></button>
      <div id="micReview" hidden><audio playsinline controls></audio><div class="line"><button id="micRetry">Recommencer</button><button class="primary" id="micSave">Sauvegarder</button></div><a id="micCopy">Garder une copie audio</a></div>
      <p id="micHelp">Garde cet écran ouvert. Le micro enregistre ton résumé après l’appel, jusqu’à 10 minutes.</p>
    </div>
    <small>Audio privé dans Piste. Le Mac prépare le Markdown dès que la synchronisation est active.</small>
    <h3>Mes comptes rendus · ${list.length}</h3>
    ${list.map((c,i)=>`<button class="memoEntry" onclick="showCall(${id},${i})"><span>${esc(callLabel(c))}<small>${c.md?'Texte disponible':'En attente du Mac'} · ${durationLabel(c.seconds)}</small></span>›</button>`).join('')||'<small>Ton premier mémo apparaîtra ici.</small>'}
    <button id="micReturn" onclick="detail(${id})">Retour à la fiche</button></section>`)
  const start=$('#micStart'),status=$('#micState'),clock=$('#micClock'),review=$('#micReview'),audio=$('#micReview audio'),copy=$('#micCopy')
  const active=()=>dialog.open&&start===$('#micStart')&&session?.user?.id===owner
  let rec,stream,file,meta,timer,phase='idle',began
  const stopTracks=()=>{clearInterval(timer);stream?.getTracks().forEach(t=>t.stop());stream=null}
  const elapsed=()=>Math.min(600,Math.floor((Date.now()-began)/1000))
  function lock(value){
    for(const btn of dialog.querySelectorAll('.bare,#micReturn,.memoEntry'))btn.disabled=value
  }
  function cancel(e){if(active()&&phase!=='idle')e.preventDefault()}
  function leaving(e){if(active()&&phase!=='idle'){e.preventDefault();e.returnValue=''}}
  function background(){if(document.hidden&&phase==='recording')stop()}
  function dispose(){
    stopTracks()
    dialog.removeEventListener('cancel',cancel)
    document.removeEventListener('visibilitychange',background)
    window.removeEventListener('beforeunload',leaving)
    dialog.removeEventListener('close',dispose)
  }
  dialog.addEventListener('cancel',cancel)
  dialog.addEventListener('close',dispose)
  window.addEventListener('beforeunload',leaving)
  document.addEventListener('visibilitychange',background)
  for(const btn of dialog.querySelectorAll('.bare,#micReturn,.memoEntry'))btn.addEventListener('click',e=>{
    if(phase==='review'&&!confirm('Quitter sans sauvegarder cet enregistrement ?')){e.preventDefault();e.stopImmediatePropagation();return}
    dispose()
  },true)
  function reset(message){
    stopTracks();releaseMedia();phase='idle';file=null;lock(false)
    start.hidden=false;start.disabled=false;start.classList.remove('live')
    start.querySelector('span').textContent='Enregistrer'
    review.hidden=true;clock.textContent='00:00';status.textContent=message
  }
  function stop(){
    if(phase!=='recording')return
    clearInterval(timer);phase='stopping';start.disabled=true
    status.textContent='Préparation de l’écoute…'
    if(rec.state!=='inactive')rec.stop()
  }
  start.onclick=async()=>{
    if(phase==='recording')return stop()
    if(phase!=='idle')return
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return reset('Ouvre Piste dans Safari en HTTPS pour accéder au micro.')
    phase='asking';lock(true);start.disabled=true;status.textContent='Autorise le microphone…'
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(!active()||document.hidden){reset('Reviens sur cet écran puis réessaie.');return}
      const type=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported?.(t))
      rec=new MediaRecorder(stream,type?{mimeType:type}:{})
      const parts=[],key=crypto.randomUUID()
      let failed=false
      rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      rec.onerror=()=>{failed=true;stop()}
      stream.getAudioTracks()[0].onended=stop
      rec.onstop=()=>{
        const seconds=elapsed()
        stopTracks()
        if(!active())return
        if(!parts.length)return reset('Aucun son reçu. Vérifie le micro et réessaie.')
        const mime=parts[0].type||rec.mimeType||type||'audio/mp4'
        const ext=mime.includes('webm')?'webm':mime.includes('ogg')?'ogg':'m4a'
        file=new File(parts,'Memo-'+key+'.'+ext,{type:mime})
        meta={key,filename:file.name,date:new Date(began).toISOString(),type:mime,seconds}
        phase='review';lock(false);clock.textContent=durationLabel(seconds)
        status.textContent=failed?'Capture interrompue. Vérifie l’extrait.':'Réécoute ou sauvegarde ton mémo.'
        start.hidden=true;review.hidden=false
        conversationURL=URL.createObjectURL(file)
        audio.src=copy.href=conversationURL;copy.download=file.name
      }
      rec.start();began=Date.now();phase='recording';start.disabled=false
      start.classList.add('live');start.querySelector('span').textContent='Arrêter'
      status.textContent='Enregistrement en cours'
      timer=setInterval(()=>{clock.textContent=durationLabel(elapsed());if(elapsed()>=600)stop()},250)
    }catch(e){reset(e.name==='NotAllowedError'?'Micro refusé. Autorise le micro pour Piste dans Safari, puis réessaie.':'Micro indisponible. Termine ton appel et vérifie le microphone.')}
  }
  $('#micRetry').onclick=()=>{if(confirm('Effacer cette prise et recommencer ?')){reset('Prêt pour une nouvelle prise.');start.click()}}
  $('#micSave').onclick=async()=>{
    if(phase!=='review')return
    phase='saving';lock(true);audio.pause();status.textContent='Sauvegarde dans Piste…'
    const done=await guarded(async()=>{
      if(!active())throw Error('Compte modifié.')
      const current=await pull()
      if(current.revision!==revision)adopt(current)
      const rows=structuredClone(data),row=rows.find(y=>y.id===id)
      if(!row||row.name!==x.name)throw Error('La fiche a changé. Télécharge ta copie audio.')
      if(row.calls?.some(c=>c.key===meta.key))return
      try{await putFile(meta.key,file)}
      catch(err){
        // Nouvelle tentative après un retour réseau incertain.
        const existing=await readFile(memoFile(meta)).catch(()=>null)
        if(existing?.size!==file.size)throw err
      }
      row.calls=[meta,...(row.calls||[])]
      try{await push(rows)}catch(e){
        const check=await pull()
        adopt(check)
        if(!callFiles(check.prospects).includes(meta.key)){
          await request('/storage/v1/object/piste-private',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:[owner+'/'+meta.key]})})
          throw e
        }
      }
    })
    if(done){dispose();callsView(id);toast('Mémo sauvegardé')}
    else{phase='review';lock(false);status.textContent='Réessaie ou garde une copie audio avant de quitter.'}
  }
}
async function showCall(id,i){
  const x=get(id),c=x.calls[i]
  modal('Compte rendu vocal',`<div class="memo"><strong>${esc(x.name)} · ${esc(callLabel(c))}</strong><div id="callBody">Chargement audio…</div>
    <div id="memoText" class="transcript"></div><button id="memoDownload" ${c.md?'':'hidden'}>Télécharger le Markdown</button>
    <div class="line"><button onclick="callsView(${id})">Retour</button><button class="danger" id="callDelete">Supprimer de Piste</button></div></div>`)
  const view=$('#callBody')
  $('#memoText').textContent=c.md||'La transcription apparaît après le prochain traitement sur le Mac. Rouvre la fiche après actualisation.'
  $('#memoDownload').onclick=()=>{
    if(!c.md)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([c.md],{type:'text/markdown;charset=utf-8'}))
    a.download=memoName(c);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  $('#callDelete').onclick=async()=>{
    if(!confirm('Supprimer ce mémo et son texte de Piste ? La copie sur le Mac restera sur le disque.'))return
    if(await guarded(async()=>{
      const rows=structuredClone(data),row=rows.find(y=>y.id===id)
      row.calls=row.calls.filter(k=>k.key!==c.key)
      await push(rows)
    }))callsView(id)
  }
  try{
    const f=await readFile(memoFile(c))
    if(!dialog.open||view!==$('#callBody'))return
    conversationURL=URL.createObjectURL(f)
    view.innerHTML='<audio playsinline controls src="'+conversationURL+'"></audio><a download="'+esc(c.filename)+'" href="'+conversationURL+'">Télécharger l’audio</a>'
  }catch{view.textContent='Audio indisponible. Actualise Piste puis réessaie.'}
}
