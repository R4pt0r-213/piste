self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
// Toujours passer par l’authentification du site privé.
self.addEventListener('fetch',event=>{
  if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>new Response('Piste nécessite une connexion. Reconnecte-toi puis recharge la page.',{headers:{'Content-Type':'text/plain;charset=utf-8'}})))
})
