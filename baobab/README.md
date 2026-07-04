# OneStop: Service-Abstracted Marketplace PWA (Victoria Falls, Zimbabwe)

OneStop is a multi-sided marketplace platform tailored for Victoria Falls, Zimbabwe. This directory (`baobab`) acts as the mono-repository workspace for the platform services.

## Architecture Decisions

- **Relational Data Storage**: Firebase Data Connect (SQL Connect) leveraging PostgreSQL via Cloud SQL.
- **Real-Time Tracking**: Hybrid architecture using SQL Connect and Cloud Firestore for live driver locations and order telemetry.
- **Identity & Authentication**: Firebase Authentication supports phone OTP authentication, Google OAuth, and anonymous access.
- **Content Delivery**: Firebase Cloud Storage manages assets like restaurant logos, food images, and driver licenses.
- **Business Logic & AI**: Node.js Cloud Functions powered by Firebase Genkit for conversational concierge support.

---

## Workspace Structure

```
/baobab
  /apps
    /web          → Customer PWA (React + Vite + TypeScript)
    /merchant     → Merchant portal PWA
    /driver       → Driver app PWA
    /admin        → Admin dashboard
  /functions      → Firebase Cloud Functions (Business logic & Genkit Concierge)
  /dataconnect    → SQL Connect (PostgreSQL schemas, connectors, queries, mutations)
  /shared         → Common type definitions and the generated SQL Connect SDK
  firebase.json   → Firebase services & emulator configurations
  .firebaserc     → Project target mappings
```

---

## Setup & Deployment Guide

### 1. Firebase Project Initialization
Before deploying, make sure your local Firebase CLI is logged in and points to the target Firebase project.

```bash
# Install Firebase CLI if not already installed
npm install -g firebase-tools

# Log in to your Firebase account
firebase login

# Set the active project
firebase use default
```

### 2. Configure Firebase Authentication
Go to the **Firebase Console** and enable the following providers in the **Authentication** tab:
1. **Phone Provider**: Enable OTP support. For local emulator testing, configure test phone numbers and verification codes.
2. **Google Provider**: Enable Google OAuth. Add your production and localhost redirect URIs.
3. **Anonymous Login**: Enable for frictionless guest checkout and browsing experiences.

### 3. Deploy Firestore & Storage Rules
Run the following commands to configure security rules for real-time tracking:

```bash
# Deploy firestore and storage rules specifically
firebase deploy --only firestore:rules,storage:rules
```

### 4. Provision & Deploy Firebase Data Connect
Firebase Data Connect links directly with your Cloud SQL PostgreSQL database instance.

1. Ensure a **Cloud SQL PostgreSQL** instance is provisioned and linked to your project.
2. In the Firebase console, initialize the **Data Connect** service.
3. Deploy the GraphQL schema and connectors:

```bash
firebase deploy --only dataconnect
```

Upon successful deployment, the TypeScript SDK will be automatically generated inside `baobab/shared/sdk` for safe query/mutation invocation across all client apps.

---

## Local Development & Emulator Suite

Test your full setup locally using the Firebase Emulator Suite without incurring any cloud costs or modifying production data.

### Spin Up Emulators
Run the following command in the root directory:

```bash
firebase emulators:start
```

This launches:
- **Authentication Emulator**: `localhost:9099`
- **Firestore Emulator**: `localhost:8080`
- **Cloud Storage Emulator**: `localhost:9199`
- **Data Connect Emulator (PostgreSQL)**: `localhost:9399`
- **Emulator Suite UI Dashboard**: `localhost:4000` (Use this visual interface to explore databases, logs, and triggers)
