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
