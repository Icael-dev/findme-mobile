# FindMe Mobile — Application React Native / Expo (SDK 58)

**FindMe Mobile** est l'application iOS, Android et Web développée avec **Expo SDK 58**, **React Native 0.88**, **Expo Router** et **TypeScript**. Elle se connecte à l'API REST **Laravel 13**, au serveur WebSocket **Laravel Reverb** et à **PostgreSQL** sans aucune donnée factice.

---

## Stack Technique

| Composant | Technologie | Version / Rôle |
| :--- | :--- | :--- |
| **Framework Mobile** | Expo / React Native | `~58.1.3` / `0.88.2` |
| **React & Typage** | React / TypeScript | `19.3.0` / `~6.0.3` |
| **Navigation** | Expo Router | `~58.1.0` (`src/app`, `animation: 'fade'`) |
| **Cartographie** | `react-native-maps` | `1.29.11` (Google Maps natif sur mobile, OpenStreetMap sur Web) |
| **Caméra & Médias** | `expo-camera`, `expo-image-picker`, `expo-image` | Capture KYC en direct, photos d'annonces & avatar |
| **Géolocalisation** | `expo-location` | Position GPS rapide + géocodage |
| **Temps réel WebSockets** | `pusher-js` + `@react-native-community/netinfo` | `^8.6.0` connecté à Laravel Reverb (port `6001`) |
| **Notifications Push** | `expo-notifications` | Chargement paresseux sûr (compatible Expo Go Android SDK 53+) |
| **Graphismes Vectoriels** | `react-native-svg` | Logo `FindMeLogo` & Splash Screen animé |

---

## Identité Visuelle & Ergonomie

- **Thème Clair & Sombre Automatique (`ThemeContext.tsx`)** : détection dynamique du thème système (`Appearance`) avec choix manuel possible (**Clair**, **Sombre**, **Système**) dans les Paramètres.
- **Splash Screen & Branding** : animation d'ouverture personnalisée (`SplashScreen.tsx`) avec le panneau vectoriel **PERDU / TROUVÉ** (`FindMeLogo.tsx`) et la signature `@Icael-dev` en typographie serif italique.
- **Pop-up Uniforme (`ModalProvider` / `CustomModal.tsx`)** : aucune boîte de dialogue native `Alert.alert` — toutes les alertes, confirmations et saisies utilisent le composant modal unifié du projet.
- **Loaders & États de Chargement (`Skeleton.tsx`)** : squelettes animés adaptés au thème clair/sombre (`ItemCardSkeletonGrid` et `ListRowSkeleton`) sur Accueil, Explorer, Profil, Messagerie, Notifications et Appareils/Sessions, ainsi qu'un `ActivityIndicator` sur le chargement de fiche objet, de chat et les boutons d'action.
- **Navigation & Clavier** : barre d'onglets flottante (`(tabs)/_layout.tsx`) qui se masque automatiquement à l'ouverture du clavier Android (`softwareKeyboardLayoutMode: "resize"` dans `app.json`) pour préserver l'affichage des discussions.

---

## Fonctionnalités Détaillées

### 1. Authentification & Sécurité (`login.tsx`, `signup.tsx`, `AuthContext.tsx`)
- Connexion, inscription avec indicateur de robustesse du mot de passe, et demande de réinitialisation (`Mot de passe oublié ?`).
- Garde de route au démarrage dans `_layout.tsx` (aucun flash de l'accueil avant redirection vers `/login`).
- Stockage sécurisé du jeton Sanctum + déconnexion automatique sur réponse `401 Unauthorized` + identification réelle du téléphone (`expo-device`).

### 2. Accueil & Explorer (`(tabs)/index.tsx`, `(tabs)/explore.tsx`, `item/[id].tsx`)
- **Accueil** : badge de position GPS cliquable, raccourcis « J'ai perdu / J'ai trouvé », filtres rapides (`Tous`, `Trouvés`, `Perdus`) et grille à 2 colonnes.
- **Explorer** : recherche temps réel, filtres par statut (`Tous`, `Perdus`, `Trouvés`, `Restitués`), puces de catégories dynamiques depuis PostgreSQL, tri (`Plus récents` / `Titre A-Z`), et bascule **Grille ↔ Carte** avec mini-carte et liste sélectionnable.
- **Fiche objet (`item/[id].tsx`)** : moteur de correspondance automatique bidirectionnel **Perdu ↔ Trouvé** (`utils/itemMatching.ts` combinant catégorie, mots-clés et distance GPS), marquage comme restitué, suppression, et ouverture sécurisée de discussion avec réponse obligatoire à la question anti-fraude si définie.

### 3. Carte Interactive (`(tabs)/map.tsx`, `RealMapView.native.tsx`)
- **Thème Google Maps natif** synchronisé via `userInterfaceStyle` (clair / sombre officiel).
- **Contrôles carte** : boussole native Google Maps (`showsCompass`) en haut à gauche et boutons `+`, `-`, `localiser` alignés juste en dessous.
- **Filtres de proximité** : puces de rayon **`50 m`**, **`100 m`**, **`250 m`**, **`500 m`**, **`700 m`**, **`900 m`** et saisie personnalisée en km, avec cercle visuel sur la carte et filtre par statut.
- **Marqueurs colorés par catégorie** : Orange (`Perdu`), Bleu turquoise (`Trouvé`), Vert émeraude (`Restitué`).
- **Fiche flottante en bas** pour l'objet sélectionné avec bouton d'itinéraire GPS **"Y aller"** (Apple Maps / Google Maps / Waze).

### 4. Déclaration d'Objet (`(tabs)/declare.tsx`)
- Ajout de photo via caméra ou galerie (upload natif multipart via `XMLHttpRequest` dans `services/api.ts`), avec possibilité de publier sans photo.
- Bouton **Ma position GPS** avec invite vers les paramètres si la géolocalisation est coupée.
- Autocomplétion d'adresse réelle (`api-adresse.data.gouv.fr` + géocodage inverse Nominatim en secours).
- Sélection de catégorie ou création instantanée `(+)` persistée en PostgreSQL.

### 5. Messagerie Temps Réel & Notifications (`messages.tsx`, `chat/[id].tsx`, `notifications.tsx`)
- **Zéro polling en boucle** : connexion WebSocket persistante vers Laravel Reverb via `services/realtime.ts` (`private-user.{id}` et `private-conversation.{id}`).
- **Indicateur de statut en direct** dans l'en-tête du chat (`● En direct` vs `● Hors ligne · Actualiser`) + rafraîchissement manuel (`RefreshControl`).
- Partage direct de la **position GPS actuelle** dans la conversation (`+`).
- Centre de notifications groupées (*Aujourd'hui* / *Cette semaine*) synchronisé avec la lecture des conversations et les notifications Push.

### 6. Profil, Paramètres & KYC Caméra Live (`profile.tsx`, `settings.tsx`, `KycCameraModal.tsx`)
- **Profil** : aperçu plein format de l'avatar au clic (avec option caméra ou galerie), détection automatique de la ville via GPS, badge de certification cliquable, statistiques personnelles, raccourcis vers Messagerie / Notifications / Paramètres et gestion de ses annonces.
- **Paramètres** :
  - Édition des informations personnelles & changement de mot de passe.
  - **Vérification d'identité (KYC)** : Niveau 1 (téléphone) et Niveau 2 (**capture caméra intégrée obligatoire** via `KycCameraModal`, galerie désactivée) :
    - **CNI (2 faces)** : caméra arrière pour **Recto** + caméra arrière pour **Verso** + caméra frontale pour **Selfie**.
    - **Passeport (1 face)** : caméra arrière pour **Page d'identité** + caméra frontale pour **Selfie**.
  - **Appareils & Sessions** : visualisation et révocation des tokens Sanctum actifs.
  - **Switchers synchronisés OS** : Notifications Push, Géolocalisation GPS (détection automatique au retour des réglages système via `AppState`), Retours haptiques et Thème.
  - Suppression définitive du compte avec confirmation du mot de passe.

---

## Architecture du Code (`src/`)

```text
src/
├── app/
│   ├── _layout.tsx                 # Routeur racine, AuthGuard, Providers & SplashScreen
│   ├── login.tsx                   # Page de connexion
│   ├── signup.tsx                  # Page d'inscription
│   ├── messages.tsx                # Liste des discussions
│   ├── notifications.tsx           # Centre de notifications
│   ├── settings.tsx                # Paramètres, sessions Sanctum & KYC
│   ├── item/[id].tsx               # Détail annonce & moteur de correspondance
│   ├── chat/[id].tsx               # Chat temps réel WebSocket + indicateur En direct
│   └── (tabs)/
│       ├── _layout.tsx             # Barre d'onglets flottante réactive au clavier
│       ├── index.tsx               # Accueil
│       ├── explore.tsx             # Explorer (Grille / Mini-carte)
│       ├── map.tsx                 # Carte interactive Google Maps
│       ├── declare.tsx             # Déclaration d'objet + GPS + autocomplétion
│       └── profile.tsx             # Profil utilisateur & aperçu avatar
├── components/ui/
│   ├── Button.tsx, TextField.tsx, SearchInput.tsx, Header.tsx
│   ├── CustomModal.tsx             # Pop-up modal unifié
│   ├── ConsentModal.tsx            # Consentement RGPD déclenché après connexion
│   ├── FindMeLogo.tsx              # Logo SVG panneau PERDU / TROUVÉ
│   ├── KycCameraModal.tsx          # Caméra KYC in-app (recto/verso/passeport/selfie)
│   ├── ItemCard.tsx, StatusBadge.tsx, CategoryChip.tsx, TabIcons.tsx
│   ├── RealMapView.tsx / .native.tsx / .web.tsx
│   ├── Skeleton.tsx                # Loaders animés (ItemCardSkeletonGrid, ListRowSkeleton)
│   └── SplashScreen.tsx            # Écran de chargement animé
├── constants/theme.ts              # Couleurs, BorderRadius & Spacing
├── context/
│   ├── AuthContext.tsx             # Authentification Sanctum & session utilisateur
│   ├── ItemsContext.tsx            # État global + écoute temps réel Reverb/Push
│   ├── ModalContext.tsx            # Contrôleur global showAppModal()
│   └── ThemeContext.tsx            # Thème clair / sombre / système
├── services/
│   ├── api.ts                      # Client REST API + upload multipart XHR natif
│   ├── location.ts                 # GPS + géocodage + abonnements temps réel
│   ├── permissions.ts              # Permissions Caméra, Galerie, GPS, Notifications
│   ├── pushNotifications.ts        # Gestion Expo Push Tokens
│   └── realtime.ts                 # Client WebSocket Pusher/Laravel Reverb
└── utils/
    ├── categoryIcons.ts
    ├── haptics.ts
    └── itemMatching.ts             # Algorithme de correspondance Perdu <-> Trouvé
```

---

## Installation & Démarrage

### 1. Prérequis
- Node.js & npm
- Application **Expo Go** (Android / iOS) ou émulateur Android / simulateur iOS
- Serveur **FindMe Backend** démarré (API HTTP sur `:8000` + Laravel Reverb sur `:6001`)

### 2. Installation des dépendances & Configuration `.env`
```bash
cd findme-mobile
npm install
cp .env.example .env
```

Exemple de `.env` :
```env
EXPO_PUBLIC_API_URL=http://localhost:8000/api/v1
EXPO_PUBLIC_REVERB_APP_KEY=ocyqqgkds53kzjwzji5u
EXPO_PUBLIC_REVERB_PORT=6001
```

> **Note réseau** : sur téléphone physique en Wi-Fi local, assurez-vous que les ports `8000` (Laravel) et `6001` (Reverb) sont ouverts sur votre PC et que l'IP configurée dans `src/services/api.ts` (ou `EXPO_PUBLIC_API_URL`) correspond à l'IP locale du PC. Sur émulateur Android en USB, pensez aussi à `adb reverse tcp:8000 tcp:8000` et `adb reverse tcp:6001 tcp:6001`.

### 3. Lancer Metro / Expo
```bash
# Recommandé après modification de .env ou ajout de modules natifs
npx expo start -c

# En mode tunnel si votre réseau isole les appareils
npx expo start -c --tunnel ngrok
```

---

## Vérification TypeScript & Lint

```bash
# Contrôle de typage strict TypeScript
npx tsc --noEmit

# Linter Expo
npm run lint
```

---

## Auteur

Développé par **`@Icael-dev`**
