const $=s=>document.querySelector(s), esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'), paths={
users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4q6 3 0 7m2 4q4 1 4 6',
cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5',
star:'M12 2l3 6.4 7 1-5 5 .99 7-6-3.3-6 3.3 1-7-5-5 7-1Z',
ai:'M10 3Q11 12 19 13Q11 14 10 23Q9 14 1 13Q9 12 10 3ZM19 1v7m-3.5-3.5h7',
plus:'M5 12h14M12 5v14',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
send:'M21 3 3 10l8 3 3 8zM11 13 21 3',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
filter:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
list:'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',board:'M3 4h18v16H3zM9 4v16m6-16v16',
pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
more:'M5 12h.2M12 12h.2M19 12h.2',close:'M6 6l12 12M6 18 18 6',prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',sort:'M8 5v14m-3-3 3 3 3-3M16 19V5m-3 3 3-3 3 3',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20'}
const icon=(k,w=18,f=false)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="${f?'currentColor':'none'}" stroke="currentColor" stroke-width="${k=='more'?3.5:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const states=['À contacter','Contacté','À relancer','Intéressé','Client','Perdu','Validé'],colors=[['#6a48dd','#f0ebff'],['#2566ce','#e8f1ff'],['#bd660b','#fff1da'],['#07865e','#def8ee'],['#087385','#daf7fa'],['#81565c','#f7edef'],['#117246','#d8f6df']],tabs=['Prospects','Validés','Favoris'],offers=['Site web','Automatisation','Site + automatisation','À déterminer'],sites=['À vérifier','Aucun site','Site existant','À refondre']
const date=n=>{let d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('sv-SE')},fmt=d=>d?d.split('-').reverse().join('/'):'—'
let demo=[['Maison Léonie','Coiffure','Lyon',0,0,'Proposer une page avec les tarifs et les horaires.'],['Le Bistrot des Halles','Restaurant','Bordeaux',2,1,'Explorer la confirmation des réservations par SMS.'],['Atelier Flora','Fleuriste','Nantes',1,0,'Préparer une galerie de bouquets de mariage.'],['Studio Noma','Fitness','Paris',3,1,'Relance des abonnements en fin de validité.'],['Café Auguste','Café','Lille',0,0,'Mettre la carte en ligne.'],['L’Instant Beauté','Institut de beauté','Toulouse',1,1,'Rappels de rendez-vous.'],['Garage Dupont','Garage','Lyon',2,0,'Formulaire de demande de devis.'],['Casa Bella','Restaurant','Nice',0,0],['Pain de Lune','Boulangerie','Paris',3,0],['Coupe & Cie','Coiffure','Nantes',0,1],['Fleur de Sel','Restaurant','Lyon',1,0],['Le Petit Zinc','Café','Lille',2,1]].map(([name,sector,city,state,o,notes=''],i)=>({id:i,name,sector,city,state,offer:offers[o],notes,demo:true,fav:[0,3,7].includes(i),due:state==2?date(i%3):'',web:sites[o?2:1]}))
let data=JSON.parse(localStorage.getItem('piste1')||'null')??demo,tab=0,board=false,page=0,filter={},sort='',dir=1,dialog=$('dialog'),timer
function toast(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',3500)}
function save(msg){if(cloud)return guarded(async()=>{await push(structuredClone(data));dialog.close();if(msg)toast(msg)});try{localStorage.setItem('piste1',JSON.stringify(data))}catch{alert('Stockage indisponible. Les audios sont exclus du JSON. Les résumés transcrits y figurent. Télécharge-les séparément. Exporte une sauvegarde avant de quitter.')}dialog.close();render();if(msg)toast(msg)}
const get=id=>data.find(x=>x.id===id),validated=states.indexOf('Validé'), normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function reset(t=tab){tab=t;filter={};page=0;query.value='';sort='';dir=1;render()}
const firstContact=x=>x.state===0&&!x.demo
const needsContact=x=>x.state===0||x.state===2
function metric(i){reset(0);if(i)filter.state=i===2?"first":String(i);render()}
function wave(color,i){return '<svg class="wave" viewBox="0 0 110 64">'+Array.from({length:18},(_,j)=>`<path d="M0 65 C40 ${61-j*2} 48 ${85-j*4-i*5} 73 ${50-j*1.6} S100 ${49-j*2} 115 ${38-j*2}" stroke="${color}" stroke-width="1" opacity=".29" fill="none"/>`).join('')+'</svg>'}
function chip(x){const [c,b]=colors[x.state];return `<span class="chip" style="color:${c};background:${b}">${states[x.state]}</span>`}
function business(x){let [b,c,l]=[['#f7e5df','#874d42','ℒ'],['#213e34','#ffdf9a','B'],['#e3f2e6','#417a50','✿'],['#242330','white','N'],['#f5e7d3','#764832','☕︎'],['#f8e4ee','#9d5176','ℐ'],['#deebfc','#23509f','G'],['#fbe4d9','#a34125','C']][x.id%8];return `<div class="business"><span class="logo" style="background:${b};color:${c}">${x.demo&&x.id<8?l:esc(x.name[0].toUpperCase())}</span><b>${esc(x.name)}</b></div>`}
function favorite(id){let x=get(id);x.fav=!x.fav;save()}
function order(k){dir=k==sort?-dir:1;sort=k;page=0;render()}
function render(){
$('nav').innerHTML=tabs.map((t,i)=>`<button onclick="reset(${i})" class="${i==tab?'on':''}">${icon(['users','check','star'][i])}${t}</button>`).join('')
heading.innerHTML=tabs[tab]+(data.some(x=>x.demo)?'<small class="demo">Exemples fictifs</small>':'')
stats.innerHTML=['Total prospects','Contactés','À contacter','Intéressés'].map((t,i)=>`<button class="metric" onclick="metric(${i})"><i class="tile" style="background:${colors[i][1]};color:${colors[i][0]}">${icon(['users','send','clock','check'][i],23)}</i><span>${t}<strong>${i?data.filter(i===2?firstContact:x=>x.state==i).length:data.length}</strong></span>${wave(colors[i][0],i)}</button>`).join('')
if(!tab)heading.innerHTML+='<small class="dailyQueue">Premiers contacts '+data.filter(firstContact).length+'/50 · <button onclick="reset(0);filter.state=String(2);render()">À relancer ('+data.filter(x=>x.state===2).length+')</button></small>'
let rows=data.filter(x=>(!tab||(tab==1?x.state===validated:x.fav))&&Object.entries(filter).every(([k,v])=>v===''||(k==='state'&&v==='first'?firstContact(x):k==='state'&&v==='contact'?needsContact(x):String(x[k])===v))&&normalize([...Object.values(x),states[x.state]].join(' ')).includes(normalize(query.value.trim())))
if(sort){let k=sort;rows.sort((a,b)=>dir*String(a[k]|| (k=='due'?'9999':'' )).localeCompare(String(b[k]||(k=='due'?'9999':'')),'fr'))}
let count=Object.values(filter).filter(Boolean).length
filterBtn.innerHTML=icon('filter')+'<span>Filtres</span>'+(count?' ('+count+')':'')
switcher.innerHTML=['list','board'].map((k,i)=>`<button title="${i?'Tableau par statut':'Liste'}" class="${i==board?'on':''}" onclick="board=${!!i};render()">${icon(k)}</button>`).join('')
let n=rows.length;page=Math.max(0,Math.min(page,Math.ceil(n/10)-1))
results.innerHTML=!n?`<div class="empty">${tab===1&&!data.some(x=>x.state===validated)?'Pour ajouter un prospect ici, ouvre sa fiche et choisis le statut « Validé ».':'Aucun prospect dans cette sélection.'}<button onclick="reset(0)">Voir tous les prospects</button></div>`:board?`<div class="board">${states.map((s,i)=>tab===1&&i!==validated?'':`<div class="col">${chip({state:i})}${rows.filter(x=>x.state==i).map(x=>`<div class="boardItem"><button class="card" onclick="detail(${x.id})">${business(x)}<small>${esc(x.city)} · ${esc(x.offer)}</small>${x.due?fmt(x.due):''}</button>${conversationButton(x)}</div>`).join('')}</div>`).join('')}</div>`:
`<div class="scroll"><table><thead><tr><th></th>${Object.entries({name:'Prospect',sector:'Secteur',city:'Ville',offer:'Service ciblé',state:'Statut'}).map(([k,t])=>`<th onclick="order('${k}')">${t} ${sort==k?(dir==1?'↑':'↓'):k=='name'?icon('sort',13):''}</th>`).join('')}<th></th></tr></thead><tbody>${rows.slice(page*10,page*10+10).map(x=>`<tr onclick="detail(${x.id})"><td><button class="bare ${x.fav?'fav':''}" title="Favori" onclick="event.stopPropagation();favorite(${x.id})">${icon('star',17,x.fav)}</button></td><td>${business(x)}</td><td>${esc(x.sector)}</td><td><span class="city">${icon('pin',16)}${esc(x.city)}</span></td><td>${esc(x.offer)}</td><td>${chip(x)}</td><td><div class="actions">${conversationButton(x)}<button class="bare" title="Ouvrir la fiche">${icon('more')}</button></div></td></tr>`).join('')}</tbody></table></div>`
$('footer').innerHTML=`${n} prospect${n>1?'s':''} ${data.some(x=>x.demo)?'<button onclick="clearDemo()">Retirer les exemples</button>':''}${n>10&&!board?`<button onclick="page--;render()" ${page?'':'disabled'}>${icon('prev')}</button>${page+1} / ${Math.ceil(n/10)}<button onclick="page++;render()" ${page+1>=Math.ceil(n/10)?'disabled':''}>${icon('next')}</button>`:''}`
}
query.oninput=()=>{page=0;render()};searchBox.insertAdjacentHTML('afterbegin',icon('search'))
ai.innerHTML=icon('ai')+'Assistant IA';dataBtn.innerHTML=icon('save')+'<span>Données</span>';dataBtn.title='Importer ou exporter';addBtn.innerHTML=icon('plus')+'Ajouter un prospect';filterBtn.title='Filtres'
render()
startSync()
dialog.onclose=()=>{if(!dialog.open)releaseMedia()}
function modal(title, html) {
  releaseMedia();

  dialog.innerHTML = `
    <div class="line">
      <h2 style="display:flex;align-items:center;gap:10px">
        ${esc(title)}
        ${html.includes('Modifier la fiche') ? `
          <button type="button" id="copyBusinessName"
            title="Copier le nom"
            aria-label="Copier le nom du commerce"
            style="background:#f3efff;color:#7045f5;
            border:none;border-radius:8px;
            padding:8px;cursor:pointer;display:flex;
            align-items:center;justify-content:center;
            flex-shrink:0">
            <svg width="18" height="18" viewBox="0 0 24 24"
              fill="none" stroke="currentColor"
              stroke-width="2" stroke-linecap="round"
              stroke-linejoin="round">
              <rect x="8" y="8" width="14" height="14" rx="2"/>
              <path d="M16 8V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4"/>
            </svg>
          </button>
        ` : ''}
      </h2>
      <button class="bare" title="Fermer"
        onclick="dialog.close()">
        ${icon('close')}
      </button>
    </div>
    ${html}
  `;

  const copyBtn = dialog.querySelector('#copyBusinessName');

  if (copyBtn) {
    const original = copyBtn.innerHTML;

    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(title);

        copyBtn.innerHTML = '✓';
        copyBtn.style.color = '#059669';
        copyBtn.style.background = '#d1fae5';

        setTimeout(() => {
          copyBtn.innerHTML = original;
          copyBtn.style.color = '#7045f5';
          copyBtn.style.background = '#f3efff';
        }, 1500);

      } catch {
        window.prompt('Copie le nom du commerce', title);
      }
    };
  }

  dialog.showModal();
  dialog.scrollTop = 0;
}const fields={name:'Établissement',city:'Ville',sector:'Secteur',contact:'Interlocuteur',phone:'Téléphone',email:'E-mail',address:'Adresse',offer:'Service ciblé',state:'Statut',due:'Prochaine relance',web:'Présence web',site:'Site internet',source:'Fiche Google ou réseau social',notes:'Remarques et échanges'}
function select(k,t,list,v,all=false){return `<label>${t}<select name="${k}">${all?'<option value="">Tous</option>':''}${all&&k==='state'?'<option value="first" '+(v==='first'?'selected':'')+'>Premier contact (hors exemples)</option><option value="contact" '+(v==='contact'?'selected':'')+'>À contacter ou à relancer</option>':''}${list.map((l,i)=>{let a=k=='state'?i:l;return `<option value="${esc(a)}" ${String(a)==String(v)?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`}
function filters(){modal('Filtrer les prospects',`<form>${['state','city','sector','offer','web'].map(k=>select(k,fields[k],k=='state'?states:[...new Set(data.map(x=>x[k]).filter(Boolean))].sort(),filter[k],true)).join('')}<div class="line wide"><button type="button" onclick="filter={};dialog.close();render()">Réinitialiser</button><button class="primary">Appliquer</button></div></form>`);$('form').onsubmit=e=>{e.preventDefault();filter=Object.fromEntries(new FormData(e.target));page=0;dialog.close();render()}}
function edit(id){let x=get(id)||{offer:offers[3]},lists={offer:offers,state:states,web:sites}
modal(id==null?'Ajouter un prospect':'Modifier la fiche',`<form>${Object.entries(fields).map(([k,t])=>lists[k]?select(k,t,lists[k],x[k]):k=='notes'?`<label class="wide">${t}<textarea name="notes">${esc(x.notes)}</textarea></label>`:`<label class="${k=='source'||k=='address'?'wide':''}">${t}<input name="${k}" type="${({due:'date',email:'email',phone:'tel'})[k]||'text'}" value="${esc(x[k])}" ${['name','sector','city'].includes(k)?'required pattern=".*\\S.*"':''}></label>`).join('')}<div class="line wide"><button type="button" onclick="dialog.close()">Annuler</button><button class="primary">Enregistrer</button></div></form>`)
$('form').onsubmit=e=>{e.preventDefault();let v=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]));v.state=+v.state
for(let k of ['source','site'])if(v[k]){try{let u=new URL(/^https?:\/\//i.test(v[k])?v[k]:'https://'+v[k]);if(!/^https?:$/.test(u.protocol))throw Error();v[k]=u.href}catch{return alert('Lien invalide dans le champ '+fields[k])}}
if(id==null){data.unshift({...v,id:Date.now()});reset(0)}else Object.assign(x,v);save('Fiche enregistrée')}}
function removeItem(id){if(confirm('Supprimer cette fiche, ses appels et sa pièce jointe ?')){forgetFiles([get(id)]);data=data.filter(x=>x.id!==id);save()}}
function clearDemo(){if(confirm('Retirer tous les exemples, y compris les exemples modifiés et leurs conversations ?')){forgetFiles(data.filter(x=>x.demo));data=data.filter(x=>!x.demo);save()}}
function detail(id){let x=get(id),q=encodeURIComponent(x.name+' '+x.city+' '+(x.address||''));modal(x.name,`
<div class="line">${chip(x)}<button class="bare ${x.fav?'fav':''}" onclick="favorite(${id});detail(${id})">${icon('star',18,x.fav)}Favori</button>${x.demo?'<small>Exemple fictif</small>':''}</div>
<div class="line"><button class="primary" onclick="edit(${id})">Modifier la fiche</button>${conversationButton(x)}<button class="ai" onclick="assistant(${id})">${icon('ai')}Assistant IA</button></div>
<button class="voiceLaunch" onclick="callsView(${id})"><span aria-hidden="true"></span>Compte rendu vocal <small>${x.calls?.length||''}</small></button>
<h3>Informations</h3><div class="grid">${['city','sector','contact','address','email','phone','offer','due','web','site','source'].map(k=>{let v=esc(x[k]);if(v&&['site','source','phone','email'].includes(k))v=`<a target="_blank" rel="noopener noreferrer" href="${k=='phone'?'tel:':k=='email'?'mailto:':''}${v}">${v}</a>`;return `<div class="info"><small>${fields[k]}</small>${k=='due'?fmt(x.due):v||'—'}</div>`}).join('')}</div>
<div class="line"><a href="https://www.google.com/search?q=${q}" target="_blank" rel="noreferrer">${icon('search')}Recherche web</a><a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noreferrer">${icon('pin')}Google Maps</a></div>
<h3>Remarques et échanges</h3><div class="info">${esc(x.notes)||'Aucune remarque'}</div><div class="line"><button class="danger" onclick="removeItem(${id})">Supprimer</button><button onclick="edit(${id})">Modifier</button></div>`)}
function assistant(id){if(!data.length)return modal('Assistant IA','Ajoute un prospect pour préparer une demande.')
modal('Assistant IA',`<label>Prospect<select id="who">${data.map(x=>`<option value="${x.id}" ${x.id===id?'selected':''}>${esc(x.name)} · ${esc(x.city)}</option>`).join('')}</select></label><p></p>${select('task','Objectif',['Proposer une offre adaptée','Rédiger un premier message','Préparer une relance','Rechercher des informations publiques'])}<p class="info">Relis la demande, copie-la et colle-la dans ChatGPT. Tu peux ensuite enregistrer la réponse dans les remarques.</p><textarea id="promptText" rows="9"></textarea><div class="line"><button class="primary" id="copy">Copier</button><a href="https://chatgpt.com/" target="_blank" rel="noreferrer">Ouvrir ChatGPT</a><button onclick="detail(+who.value)">Voir la fiche</button></div>`)
function prepare(){let x=get(+who.value);promptText.value='Je vends des sites web et des automatisations aux commerces locaux. Objectif : '+$('select[name=task]').value+'. Réponds en français. Distingue les faits des hypothèses et cite les sources des informations trouvées en ligne. Ne contacte personne.\n'+(x.demo?'Exemple fictif, ne fais pas de recherche réelle.\n':'')+['name','sector','city','offer','web','site','source','notes'].filter(k=>x[k]).map(k=>fields[k]+' : '+x[k]).join('\n')}
who.onchange=$('select[name=task]').onchange=prepare;prepare();$('#copy').onclick=async e=>{try{await navigator.clipboard.writeText(promptText.value);e.target.textContent='Copié'}catch{promptText.select();e.target.textContent='Ctrl/Cmd + C'}}}
function backup(){modal('Mes données',`<p class="info">${cloud?'Tes fiches sont synchronisées sur Supabase.':'Tes fiches sont stockées dans ce navigateur.'} Les audios sont exclus du JSON. Les résumés transcrits y figurent. Télécharge-les séparément. Exporte une sauvegarde avant de changer d’appareil ou d’effacer les données du navigateur.</p><button onclick="installation()">Installer sur mon appareil</button><br><button class="primary" id="exportBtn">Exporter en JSON</button><p><button class="primary" onclick="importProspects()">Ajouter une liste de prospects</button></p><h3>Restaurer une sauvegarde Piste</h3><input type="file" accept=".json" id="upload">${data.some(x=>x.demo)?'<div class="line"><button onclick="clearDemo()">Retirer les exemples fictifs</button></div>':''}`)
exportBtn.onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='piste-'+date(0)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
upload.onchange=async e=>{try{let rows=JSON.parse(await e.target.files[0].text());if(!Array.isArray(rows)||new Set(rows.map(x=>x.id)).size!==rows.length||!rows.every(x=>(!x.attachment||typeof x.attachment==='string'&&/^[a-f0-9-]{36}$/.test(x.attachment))&&Number.isSafeInteger(x.id)&&x.id>=0&&Number.isInteger(x.state)&&states[x.state]&&['name','city','sector'].every(k=>typeof x[k]=='string'&&x[k].trim())&&Object.keys(fields).every(k=>k=='state'||x[k]==null||typeof x[k]=='string')&&['site','source'].every(k=>!x[k]||/^https?:\/\//i.test(x[k]))))throw Error();for(const r of rows)delete r.calls;if(cloud)for(const r of rows){const original=committed.find(x=>x.id===r.id);if(original?.calls)r.calls=original.calls;if(!original?.attachment||original.attachment!==r.attachment){delete r.attachment;delete r.filename;delete r.filetype}}
if(confirm('Remplacer les fiches actuelles par les '+rows.length+' fiches du fichier ? Les conversations sans correspondance seront supprimées.')){forgetFiles(data.filter(x=>!rows.some(r=>r.id===x.id&&r.attachment===x.attachment)));data=rows;reset(0);save('Sauvegarde restaurée')}}catch{alert('Sauvegarde invalide')}}}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>console.warn('Installation indisponible'))
