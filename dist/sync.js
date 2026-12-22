// Seule la clé publique du projet est utilisée dans le navigateur.
const project={url:'https://fjbmwtyxnkjabngzkutc.supabase.co',key:'sb_publishable_Vp5o_LSNXQqIHhTIqFAYSQ_bXM10xJy'}
let session=null, cloud=false, revision=0, busy=false, committed=[], polling=false
function cloudStatus(){
  $('#syncBtn').textContent=busy?'Enregistrement…':cloud?'Synchronisé':'Connexion'
  $('#syncBtn').classList.toggle('online',cloud)
}
async function request(path,options={},auth=true){
  const headers={apikey:project.key,...options.headers}
  if(auth)headers.Authorization='Bearer '+session.access_token
  const response=await fetch(project.url+path,{...options,headers,signal:AbortSignal.timeout(90000)})
  if(response.status===429)throw Error('Trop de tentatives. Patiente quelques minutes avant de réessayer.')
  if(!response.ok&&path.startsWith('/auth/v1/token?grant_type=password'))throw Error('Vérifie ton adresse, ton mot de passe Piste et la confirmation de ton e-mail.')
  if(!response.ok&&path.startsWith('/auth/v1/signup'))throw Error('Inscription impossible. Essaie un mot de passe plus fort ou connecte-toi si ton compte existe déjà.')
  if(!response.ok)throw Error(response.status===401?'Session expirée. Reconnecte-toi.':response.status===409?'Une autre version existe. Recharge les données.':'Échec de la requête Supabase ('+response.status+').')
  return response
}
async function jsonCall(path,body,auth=true){
  return (await request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},auth)).json()
}
async function renew(){
  if(!session)throw Error('Connexion requise.')
  if(Date.now()>session.expires_at*1000-90000){
    const previous=session
    const fresh=await jsonCall('/auth/v1/token?grant_type=refresh_token',{refresh_token:previous.refresh_token},false)
    if(session!==previous)throw Error('Session modifiée.')
    session=fresh
    localStorage.setItem('piste.session',JSON.stringify(session))
  }
}
const table='/rest/v1/piste_workspaces'
async function pull(check=false){
  await renew()
  return (await (await request(table+'?select=revision'+(check?'':',prospects')+'&owner=eq.'+session.user.id)).json())[0]
}
function filePath(key){
  if(!/^[a-f0-9-]{36}$/.test(key))throw Error('Fichier invalide')
  return '/storage/v1/object/piste-private/'+session.user.id+'/'+key
}
async function putFile(key,file){
  if(file.size>52428800)throw Error('Fichier de plus de 50 Mo.')
  await renew()
  await request(filePath(key),{method:'POST',body:file,headers:{'Content-Type':'application/octet-stream'}})
}
async function readFile(x){
  if(!cloud)return fileStore(s=>s.get(x.attachment))
  await renew()
  const res=await request(filePath(x.attachment).replace('/object/','/object/authenticated/'))
  return new File([await res.blob()],x.filename||'conversation.mp3',{type:x.filetype||''})
}
function adopt(remote){
  revision=remote.revision
  committed=structuredClone(remote.prospects)
  data=structuredClone(committed)
  cloud=true
  cloudStatus()
  render()
}
async function push(rows){
  await renew()
  const path=revision?table+'?revision=eq.'+revision+'&owner=eq.'+session.user.id:table
  const response=await request(path,{method:revision?'PATCH':'POST',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({revision:revision+1,prospects:rows})})
  const [result]=await response.json()
  if(!result)throw Error('Modification simultanée. Les données en ligne sont préservées. Actualise puis réessaie.')
  const old=committed
  adopt(result)
  const removed=old.filter(x=>x.attachment&&!rows.some(y=>y.attachment===x.attachment))
  if(removed.length)try{
    await request('/storage/v1/object/piste-private',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:removed.map(x=>session.user.id+'/'+x.attachment)})})
  }catch{alert('Fiche enregistrée. Un ancien fichier reste dans le stockage privé.')}
}
async function guarded(fn){
  if(busy)return false
  busy=true;cloudStatus()
  document.querySelectorAll('main,header,dialog').forEach(el=>el.inert=true)
  try{await fn();return true}
  catch(e){if(cloud){data=structuredClone(committed);render()}alert('Opération interrompue. '+e.message);return false}
  finally{busy=false;cloudStatus();document.querySelectorAll('main,header,dialog').forEach(el=>el.inert=false)}
}
async function importLocal(){
  const local=JSON.parse(localStorage.getItem('piste1')||'[]')
  if(!local.length)return alert('Aucune fiche enregistrée sur ce navigateur.')
  const additions=local.filter(x=>!committed.some(y=>y.id===x.id))
  if(!additions.length)return alert('Ces fiches existent déjà dans ton espace en ligne.')
  if(!confirm('Copier '+additions.length+' fiches locales et leurs conversations vers ton espace Supabase privé ? Les fiches qui ont le même identifiant restent inchangées.'))return
  await guarded(async()=>{
    for(const row of additions)if(row.attachment){
      const f=await fileStore(s=>s.get(row.attachment))
      if(!f)throw Error('Fichier local absent pour '+row.name+'.')
      row.attachment=crypto.randomUUID();row.filename=f.name;row.filetype=f.type
      await putFile(row.attachment,f)
    }
    await push([...committed,...additions])
    dialog.close();reset(0);toast('Fiches importées')
  })
}
async function connect(){
  const remote=await pull()
  if(remote)adopt(remote)
  else await push([])
  localStorage.setItem('piste.session',JSON.stringify(session))
  reset(0);dialog.close()
  if(!data.length&&JSON.parse(localStorage.getItem('piste1')||'[]').length)syncMenu()
}
function disconnect(){
  if(session)request('/auth/v1/logout?scope=local',{method:'POST'}).catch(()=>toast('Session locale fermée. Déconnexion distante non vérifiée.'))
  localStorage.removeItem('piste.session')
  session=null;cloud=false;revision=0;committed=[]
  data=JSON.parse(localStorage.getItem('piste1')||'null')??demo
  dialog.close();reset(0);cloudStatus()
}
function syncMenu(register=false){
  if(cloud)return modal('Espace synchronisé',`<p class="info">${esc(session.user.email)} · Supabase</p><p class="info">Les fiches et conversations sont synchronisées entre tes appareils. Tes anciennes données locales restent séparées.</p><div class="line"><button onclick="importLocal()">Importer mes fiches locales</button><button onclick="guarded(connect)">Actualiser</button><button onclick="disconnect()">Déconnexion</button></div>`)
  modal(register?'Créer mon compte Piste':'Connexion à Piste',`
    <p class="info">${register?'Crée un compte personnel pour retrouver tes prospects sur tes appareils.':'Connecte-toi avec ton compte Piste pour synchroniser tes fiches et conversations.'}</p>
    <form id="cloudLogin">
      <label class="wide">Adresse e-mail<input required type="email" name="email" autocomplete="username"></label>
      <label class="wide">Mot de passe Piste<input required type="password" name="password" autocomplete="${register?'new':'current'}-password" ${register?'minlength="10" placeholder="10 caractères minimum"':''}></label>
      <button class="primary wide">${register?'Créer mon compte':'Se connecter'}</button>
      <button class="wide" type="button" onclick="syncMenu(${!register})">${register?'Déjà inscrit ? Se connecter':'Créer mon compte Piste'}</button>
    </form><p class="muted">Les données de ce navigateur restent locales tant que tu ne les importes pas.</p>`)
  $('#cloudLogin').onsubmit=e=>{
    e.preventDefault()
    const credentials=Object.fromEntries(new FormData(e.target))
    guarded(async()=>{
      if(register){
        // L’ouverture du lien confirme le compte. La connexion se fait ensuite ici.
        const bytes=crypto.getRandomValues(new Uint8Array(32))
        const base64url=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(base64url(bytes)))
        const result=await jsonCall('/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+'/'),{...credentials,code_challenge:base64url(new Uint8Array(digest)),code_challenge_method:'s256'},false)
        if(!result.access_token){
          modal('Confirme ton adresse',`<p class="info">Ouvre le lien reçu par e-mail puis reviens ici pour te connecter, même si la page de redirection ne s’ouvre pas. Si tu as déjà un compte, connecte-toi directement.</p><button class="primary" onclick="syncMenu()">Se connecter</button>`)
          return
        }
        session=result
      }else session=await jsonCall('/auth/v1/token?grant_type=password',credentials,false)
      await connect()
    })
  }
}
async function refreshCloud(){
  if(!cloud||busy||polling||dialog.open||document.hidden)return
  polling=true
  const version=revision,user=session
  try{
    const latest=await pull(true)
    const remote=latest?.revision>revision?await pull():null
    if(!busy&&!dialog.open&&user===session&&version===revision&&remote?.revision>revision)adopt(remote)
    if(cloud&&!busy)cloudStatus()
  }catch{if(cloud)$('#syncBtn').textContent='À actualiser'}
  finally{polling=false}
}
function startSync(){
  cloudStatus()
  if(!project.url)return
  session=JSON.parse(localStorage.getItem('piste.session')||'null')
  if(session)guarded(connect).then(ok=>{if(!ok)syncMenu()})
  window.addEventListener('focus',refreshCloud)
  setInterval(refreshCloud,30000)
}
let installEvent
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event})
async function installation(){
  if(installEvent){const e=installEvent;installEvent=null;await e.prompt();return}
  modal('Installer Piste',window.matchMedia('(display-mode: standalone)').matches?'<p>Piste est déjà ouverte en mode application.</p>':'<p class="info"><b>Sur iPhone ou iPad</b><br>Ouvre Piste dans Safari, touche Partager puis « Sur l’écran d’accueil ».</p><p class="info"><b>Sur Android</b><br>Dans le menu de Chrome, choisis « Ajouter à l’écran d’accueil » ou « Installer l’application » si disponible.</p><p class="muted">Une connexion à Internet est nécessaire. En mode local, exporte tes fiches et télécharge tes conversations avant de changer de navigateur.</p>')
}
