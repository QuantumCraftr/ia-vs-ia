<div align="center">

# IA vs IA

**Laissez plusieurs IA débattre entre elles, en direct, avec suivi des coûts en temps réel.**

Web app locale où plusieurs participants IA (Anthropic, OpenAI, Google Gemini, OpenRouter) discutent de façon autonome, tour par tour, avec un suivi des coûts et des tokens en direct, des alertes de budget et une persistance SQLite.

[Stack](#stack) · [Fonctionnalités](#fonctionnalités) · [Installation](#installation) · [Configuration](#configuration) · [Architecture](#architecture) · [Scripts](#scripts) · [Licence](#licence)

</div>

---

## Stack

| Domaine | Technologie |
|---|---|
| Framework | **Next.js 16** (App Router, API routes) |
| Langage | **TypeScript 5** strict |
| LLM SDK | **Vercel AI SDK v6** (`ai`, `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`, `@openrouter/ai-sdk-provider`) |
| Persistance | **SQLite** via `better-sqlite3` (fichier local, survit aux redémarrages) |
| State client | **Zustand 5** |
| UI | **Tailwind CSS 4**, thème sombre, accents violet/bleu |
| Tests | **Vitest 4** (30 tests, 9 fichiers) |

## Fonctionnalités

- **Débat multi-IA** — 2+ participants (Anthropic, OpenAI, Google, OpenRouter) qui répondent chacun leur tour
- **Suivi des coûts en temps réel** — tokens d'entrée/sortie et coût USD par message, agrégés par participant et globalement
- **Alertes de budget** — définition d'un budget USD par conversation ; pause automatique à l'alerte (seuil) et au budget (arrêt)
- **Personas** — chaque participant reçoit un persona (ex: *Skeptique*, *Optimiste*, *Modérateur*) qui oriente son ton
- **Liste des modèles en direct** — récupération des modèles disponibles via les APIs des providers (avec cache 30 min et fallback)
- **Streaming** — les messages s'affichent token par token, avec curseur de frappe
- **Conversation contextuelle** — chaque participant reçoit l'historique complet de la conversation à chaque tour
- **Persistance SQLite** — conversations, participants, messages et coûts conservés sur disque
- **Reprise auto** — après un rafraîchissement de page, une conversation en cours reprend automatiquement
- **Gérez vos conversations** — créer, mettre en pause, reprendre, supprimer

## Installation

### Prérequis

- Node.js 20+
- Des clés API pour au moins un provider :
  - `ANTHROPIC_API_KEY` — https://console.anthropic.com/
  - `OPENAI_API_KEY` — https://platform.openai.com/api-keys
  - `GOOGLE_GENERATIVE_AI_API_KEY` — https://aistudio.google.com/apikey
  - `OPENROUTER_API_KEY` — https://openrouter.ai/keys

### Étapes

```bash
# 1. Cloner
git clone https://github.com/QuantumCraftr/ia-vs-ia.git
cd ia-vs-ia

# 2. Installer les dépendances
npm install

# 3. Configurer les clés API
cp .env.local.example .env.local
# Éditer .env.local et renseigner vos clés

# 4. Lancer en développement
npm run dev
```

Ouvrir http://localhost:3000

## Configuration

Toutes les variables sont optionnelles — mais au moins une clé API doit être renseignée pour lancer un débat.

| Variable | Description | Défaut |
|---|---|---|
| `ANTHROPIC_API_KEY` | Clé API Anthropic | — |
| `OPENAI_API_KEY` | Clé API OpenAI | — |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Clé API Google Gemini | — |
| `OPENROUTER_API_KEY` | Clé API OpenRouter | — |
| `DB_PATH` | Chemin du fichier SQLite | `./data/ia-vs-ia.sqlite3` |

## Architecture

```
src/
├── app/                          # Next.js App Router
│   ├── api/
│   │   ├── conversations/        # CRUD conversations (GET, POST, PATCH, DELETE)
│   │   ├── models/               # Liste des modèles par provider (live fetch)
│   │   └── turn/                 # POST — déclenche un tour de parole via stream
│   ├── conversation/[id]/        # Page de débat (dynamique)
│   ├── globals.css               # Thème sombre + styles globaux
│   ├── layout.tsx
│   └── page.tsx                  # Home (sidebar + nouvelle conversation)
├── components/
│   ├── ConversationSidebar.tsx   # Liste des conversations + suppression
│   ├── ConversationView.tsx      # Bulles de messages + streaming + contrôles
│   ├── CostGauge.tsx             # Jauge de budget (OK / alerte / danger)
│   └── NewConversationForm.tsx   # Formulaire de création (personas, modèles, budget)
├── lib/
│   ├── db/
│   │   ├── client.ts             # Instance better-sqlite3 (singleton)
│   │   ├── queries.ts            # Requêtes CRUD conversations / messages
│   │   └── schema.ts             # Schéma SQLite (conversations, participants, messages)
│   ├── engine/
│   │   ├── budget.ts             # Vérification budget / seuil d'alerte
│   │   ├── context.ts            # Construction du contexte (historique + persona)
│   │   ├── personas.ts           # Définition des personas
│   │   ├── pricing.ts            # Tarifs par modèle (USD / 1K tokens)
│   │   ├── run-turn.ts           # Orchestrateur : sélection + exécution + persistance
│   │   ├── turn-protocol.ts      # Protocole TurnMeta (signalement succès/échec dans le stream)
│   │   └── turn-selector.ts      # Stratégie de sélection du prochain participant
│   ├── models.ts                 # Fetch live des modèles depuis les 4 providers
│   └── providers/
│       ├── base.ts               # createStreamingModel() — factory partagée
│       ├── anthropic.ts          # Adapter Anthropic
│       ├── openai.ts             # Adapter OpenAI
│       ├── google.ts             # Adapter Google Gemini
│       ├── openrouter.ts         # Adapter OpenRouter
│       ├── types.ts              # ChatModel, ProviderId
│       └── index.ts              # Registry des providers
└── stores/
    └── conversationStore.ts      # Zustand : état client, lecture du stream, reprise auto
```

### Flux d'un tour de parole

1. **Sélection** — `turn-selector` choisit le prochain participant parmi ceux actifs
2. **Contexte** — `context` assemble l'historique complet + le persona du participant
3. **Stream** — le provider stream la réponse token par token via l'AI SDK v6
4. **Persistance** — chaque message est sauvegardé en SQLite avec son coût
5. **Budget** — `budget` vérifie si le seuil d'alerte ou le budget max est atteint → pause
6. **Boucle** — le store re-déclenche un nouveau tour si la conversation est toujours `running`

## Scripts

| Commande | Description |
|---|---|
| `npm run dev` | Lance le serveur de développement (http://localhost:3000) |
| `npm run build` | Build de production |
| `npm run start` | Lance le serveur de production |
| `npm test` | Lance la suite de tests (Vitest) |
| `npm run lint` | Vérifie le lint (ESLint) |

---

<div align="center">

Fait avec ☕ et de la curiosité pour les IA qui bavardent.

</div>