# Splituation

Split shared expenses with friends without the awkward maths or the "who owes whom" group chat.

Splituation is a web app for tracking costs shared between friends, flatmates and travel groups. Add an expense, say who paid and who shared it, and the app keeps a running balance for everyone and works out the simplest way to settle up.

> **Status: early development.** The Expo app runs and the balance and settle-up logic is built and unit tested. The screen shows sample data. Adding, saving and syncing real expenses is the next milestone.

## Why

Shared costs get messy fast: dinners, rent, trips, groceries. People forget who paid, split unevenly, and end up passing money back and forth in circles. Splituation aims to make three things easy:

1. Recording an expense in a few seconds.
2. Seeing, at any time, exactly who owes what.
3. Settling up with the fewest possible payments.

## Planned features

- **Groups**: create a group for a trip, a household or a night out, and invite friends.
- **Expenses**: record who paid, the amount, the date and a note.
- **Flexible splits**: split equally, by exact amounts, by percentage or by shares.
- **Balances**: a live view of what each person owes or is owed, per group and overall.
- **Simplified settle-up**: reduce a web of debts to the fewest payments between people.
- **History**: a searchable log of every expense and settlement.
- **Multiple currencies** for travel groups.

## Tech stack

| Area | Choice |
| --- | --- |
| App | [Expo](https://expo.dev/) and React Native, one codebase for iOS, Android and web |
| Language | TypeScript |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routes in `src/app`) |
| Tests | [Vitest](https://vitest.dev/) for the split and balance logic |
| Backend (planned) | [Supabase](https://supabase.com/): Postgres, sign-in and realtime sync |

## How the money logic works

All amounts are stored as integer cents, never floats, so shares always add up exactly.

- `src/lib/split.ts` divides one expense by equal shares, weighted shares, percentages or exact amounts. Leftover cents go to the members with the largest remainder, so the parts always sum to the total.
- `src/lib/balances.ts` turns expenses and recorded payments into one net balance per person (balances always sum to zero). `simplifyDebts` then reduces them to at most one payment fewer than the number of people.

## Getting started

Requires Node.js 20 or newer.

```sh
npm install
npx expo start         # press i (iOS simulator), a (Android emulator), w (web),
                       # or scan the QR code with the Expo Go app on a phone
```

### Other scripts

```sh
npm test               # unit tests for the split and balance logic
npm run typecheck      # TypeScript check
```

## Project structure

```
src/
  app/          screens and layout (Expo Router)
  lib/          pure money logic, with tests (no UI imports)
```

## Roadmap

- [x] Expo + TypeScript project
- [x] Split types and balance calculation, with unit tests
- [x] Debt simplification, with unit tests
- [ ] Groups, members and an add-expense form
- [ ] Local storage, then Supabase for sign-in and sync
- [ ] Deploy a web demo and a test build for phones
