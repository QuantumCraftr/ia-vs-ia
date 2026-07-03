# IA vs IA — Design

Date: 2026-07-04

## Objectif

Une web app locale où plusieurs IA (Anthropic, OpenAI, Google Gemini, OpenRouter) discutent entre elles tour par tour, sans intervention humaine une fois lancées. Deux modes de démarrage : freeform (aucun sujet, la première IA comprend qu'elle parle à une autre IA) ou topic (l'utilisateur pose un sujet de réflexion, puis se retire de la boucle). Suivi des tokens/coûts en direct avec un budget configurable : alerte à 80%, pause automatique reprenable à 100%.

## Architecture

```
Next.js App Router
├── app/api/turn/route.ts       → joue UN tour (une IA parle), POST, streaming
├── app/api/conversations/...   → CRUD conversations (liste, créer, charger, supprimer)
├── lib/providers/              → adaptateurs par provider (via AI SDK v6)
│     anthropic.ts, openai.ts, google.ts, openrouter.ts
├── lib/engine/                 → logique pure : sélection du prochain participant,
│                                  construction du contexte, calcul de coût, pricing
├── lib/db/                     → better-sqlite3, schéma + requêtes
├── app/(ui)/                   → page conversation, sidebar historique, config participants
└── stores/                     → Zustand : état de la boucle client (running/paused/stopped)
```

Le serveur est sans état entre deux appels : toute la vérité (participants, historique, coûts, statut) vit dans SQLite. Le client pilote la boucle de tours (Approche A) : tant que le statut est `running`, il appelle `/api/turn` en séquence, affiche le stream, et s'arrête dès que le serveur signale `budget_paused` ou qu'un contrôle utilisateur (pause/stop) est déclenché. Ce choix a été préféré à un orchestrateur serveur (singleton + SSE) car l'app est mono-utilisateur, locale, et regardée en direct — la robustesse pause/reprise et la simplicité l'emportent sur la capacité à tourner onglet fermé.

## Modèle de données (SQLite)

**conversations**
- `id`, `title`, `mode` (`freeform` | `topic`), `topic` (nullable)
- `status` (`running` | `paused` | `stopped` | `budget_paused`)
- `budget_limit_usd`, `alert_threshold` (défaut `0.8`), `total_cost_usd`
- `created_at`

**participants**
- `id`, `conversation_id`, `position` (ordre round-robin)
- `provider`, `model`, `system_prompt` (nullable = neutre)
- `display_name`, `color`

**messages**
- `id`, `conversation_id`, `participant_id`, `role`, `content`
- `input_tokens`, `output_tokens`, `cost_usd`, `created_at`

## Moteur de tour (`/api/turn`)

1. Charge la conversation + participants + historique depuis SQLite.
2. Détermine le participant suivant : round-robin sur `position`, en excluant celui qui vient de parler.
3. Construit le contexte pour ce participant : son `system_prompt` (si vide, un système minimal neutre "tu discutes avec une autre IA") + l'historique reformaté à sa perspective — ses propres messages passés deviennent `assistant`, tous les autres deviennent `user`, sinon aucun modèle ne perçoit correctement la conversation comme un dialogue.
4. Appelle le provider via AI SDK v6 en streaming ; enregistre la réponse, les tokens et le coût calculé via une grille tarifaire par modèle (`lib/engine/pricing.ts`, éditable).
5. Met à jour `total_cost_usd`. Si `total_cost_usd >= budget_limit_usd`, statut → `budget_paused`. Renvoie le total à jour au client pour le calcul de l'alerte à 80%.

En cas d'erreur provider (clé invalide, rate limit, timeout), le tour échoue proprement : statut → `paused`, message d'erreur renvoyé au client, **aucun message partiel n'est inséré en DB**.

## Boucle côté client

Un store Zustand détient le statut de la boucle. Tant que `status === 'running'`, il appelle `/api/turn` en séquence et affiche le stream au fur et à mesure. Il s'arrête dès que la réponse indique `budget_paused`, ou que l'utilisateur clique Pause/Stop. Reprendre repasse le statut à `running` (avec option de relever `budget_limit_usd` avant de reprendre) et relance la boucle.

## Modes de démarrage

- **Freeform** : la première IA reçoit un système minimal : "vous discutez librement entre IA, lancez un sujet si vous voulez."
- **Topic** : le sujet fourni par l'utilisateur est injecté comme premier message ; à partir du tour 2, la boucle bascule en IA-à-IA pure (l'utilisateur n'est plus dans la conversation).

## Personnalités (mécanisme unique pour 3 modes de test)

Un seul champ, `system_prompt`, par participant :
- **vide** → comportement neutre, modèle brut ;
- **texte libre** → personnalité/rôle écrit à la main ;
- **preset** → choisi dans une petite bibliothèque (`lib/engine/personas.ts` : Sceptique, Poète, Scientifique, Provocateur...), puis éditable dans l'UI.

Les trois modes de test demandés (neutre / libre / preset) sont donc supportés sans logique différente — seule la valeur du champ change.

## UI

- **Écran de configuration** : ajout de participants (2 au lancement ; la table `participants` avec son `position` généralise déjà à N), choix provider/modèle/persona par participant, réglage du budget + seuil d'alerte, choix du mode freeform/topic (+ champ sujet si topic).
- **Écran de conversation** : bulles colorées par participant, jauge de coût en direct (barre + pourcentage), badge d'alerte au franchissement de 80%, boutons Pause/Reprendre/Stop, sidebar listant les conversations sauvegardées (rechargeables depuis SQLite).

## Gestion d'erreurs

Toute erreur provider interrompt le tour courant sans corrompre l'historique : le message en échec n'est jamais persisté, le statut passe à `paused`, et l'erreur est affichée à l'utilisateur pour qu'il puisse corriger (ex. clé API) et reprendre.

## Tests

Vitest sur `lib/engine/` (logique pure et donc facilement testable) :
- sélection du prochain participant (round-robin, exclusion du dernier locuteur) ;
- construction du contexte par perspective (assistant/user) ;
- calcul du coût à partir des tokens et de la grille tarifaire ;
- détection des seuils (alerte 80%, pause budget 100%).

Les adaptateurs providers sont mockés dans ces tests — pas d'appels réels aux API dans la suite automatisée (coût, flakiness).

## Stack

Next.js (App Router) · AI SDK v6 comme couche unifiée pour les 4 providers (`@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`, provider OpenRouter) · better-sqlite3 · Tailwind + Zustand · clés API en `.env.local`, jamais exposées au navigateur.

## Hors scope (v1)

- N > 2 participants (architecture prête, mais UI/tests limités à 2 pour la v1) ;
- Authentification / multi-utilisateur (app locale mono-utilisateur) ;
- Orchestrateur serveur persistant (tourner onglet fermé) ;
- Providers additionnels (opencode go, etc.) au-delà des 4 listés — ajoutables ensuite via un nouvel adaptateur dans `lib/providers/`.
