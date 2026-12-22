# Piste — hébergement autonome

Cette archive contient les sources de la version 6. Les fichiers HTML, CSS et JavaScript du dossier `dist` sont directement modifiables. Aucune compilation ni dépendance npm. Supabase assure l’authentification, la base et le stockage des pièces jointes. Le bouton IA prépare un texte à copier, sans appel API.

## Avant de changer de domaine

Les données locales sont liées à l’adresse d’origine et au navigateur. Sur l’ancienne adresse, utilise **Données → Exporter en JSON** et télécharge les conversations séparément. Si tu préfères synchroniser, connecte-toi sur l’ancienne adresse et ouvre **Synchronisé → Importer mes fiches locales**. Vérifie que les fiches et les fichiers sont lisibles sur le nouvel hébergement avant d’abandonner l’ancien. Une restauration JSON remplace les fiches existantes et ne restaure pas les fichiers.

## Essai local

Depuis le dossier contenant ce guide, lance la commande suivante avec Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Ouvre http://127.0.0.1:8080/ et utilise Ctrl+C pour arrêter le serveur. Sans connexion, les changements restent dans le navigateur. Avec connexion, les opérations utilisent ton vrai projet Supabase.

## Mise en ligne

1. Configure la racine du serveur web sur `dist`, ou copie uniquement son contenu à la racine d’un domaine ou sous-domaine dédié. Active HTTPS. Le manifeste et le service worker utilisent des chemins absolus.
2. Dans [Supabase](https://supabase.com/dashboard/project/fjbmwtyxnkjabngzkutc/auth/url-configuration), renseigne ton URL HTTPS dans **Site URL** et ajoute la même URL avec barre finale aux redirections autorisées. Vérifie les anciens domaines avant de retirer leurs autorisations.
3. Ton projet est déjà configuré dans `dist/sync.js` avec son URL et sa clé publiable. Ne lance pas à nouveau le SQL sur ce projet. N’insère aucune clé secrète ou service_role dans le navigateur.
4. Si l’application est personnelle, restreins l’accès au niveau de ton hébergeur. La protection de l’ancien hébergement ne suit pas le code. L’interface locale reste accessible sans connexion. Crée ton compte Piste si nécessaire, confirme ton e-mail, puis désactive les inscriptions publiques dans Supabase si tu es seul à utiliser l’application.
5. Connecte-toi avec le même compte sur tes deux appareils. Crée une fiche de test, joins un Markdown et vérifie leur présence sur l’autre appareil. La synchronisation est vérifiée au retour sur la page et toutes les 30 secondes hors fenêtre de saisie.

## Maintenance

- `dist/app.js` contient les fiches, vues, recherches et filtres.
- `dist/conversations.js` gère les conversations et le stockage local IndexedDB.
- `dist/sync.js` gère les comptes et la synchronisation.
- `supabase/piste.sql` sert à initialiser un nouveau projet Supabase vide. Pour changer de projet, adapte aussi l’URL et la clé publiable de sync.js. Les utilisateurs, les fiches et les fichiers ne sont pas inclus dans le SQL.
- Tests avec Node.js 24 depuis la racine de l’archive, sans connexion réelle à Supabase.

```sh
cd dist
node ../tests/piste.cjs
```
