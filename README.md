# Splituation

Split shared expenses with friends without the awkward maths or the "who owes whom" group chat.

Splituation is a mobile app for tracking costs shared between friends, flatmates and travel groups. Add an expense, say who paid and who shared it, and the app keeps a running balance for everyone and works out the simplest way to settle up.

> **Status: early development.** You can open a group, see balances and suggested payments, and add expenses with any split type. Data lives in memory and the app starts empty; saving on the device and syncing are next.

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
| App | [Expo](https://expo.dev/) and React Native, iOS and Android from one codebase |
| Language | TypeScript |
| State | [Zustand](https://zustand.docs.pmnd.rs/) store with pure selectors |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routes in `src/app`) |
| Tests | [Vitest](https://vitest.dev/) for the split and balance logic |
| Backend (planned) | [Supabase](https://supabase.com/): Postgres, sign-in and realtime sync |

## How the money logic works

All amounts are stored as integer cents, never floats, so shares always add up exactly.

- `src/lib/split.ts` divides one expense by equal shares, weighted shares, percentages or exact amounts. Leftover cents go to the members with the largest remainder, so the parts always sum to the total.
- `src/lib/balances.ts` turns expenses and recorded payments into one net balance per person (balances always sum to zero). `simplifyDebts` then reduces them to at most one payment fewer than the number of people.

## Getting in: invite-only, no sign-up form

Splituation has no sign-up or login screen. You get in with an invite from a friend who is already a member:

1. Open an invite link (`splituation://invite/ABCDEFGH`) or type the code on the welcome screen.
2. Say what friends should call you. You're in.
3. You get 3 invites of your own to hand out from the **Invites** screen.

Behind the scenes you also get an **account number**, a random 16-digit number like `2827 8836 0222 2834`. The phone keeps it, so you never type it there. It's only for getting back in on a new phone (tap "Already a member?"). Once there's something to lose (you're in a group or have sent an invite) the app nudges you to back it up: copy it, or share it to Notes or a password manager.

Your profile is kept in the phone's secure storage (iOS Keychain / Android Keystore), so the app opens straight in next time.

Account numbers come from the OS's secure random source (`expo-crypto`): 15 random digits (about 50 bits) plus a Luhn check digit that catches a mistyped or swapped digit before anything is sent (`src/lib/accountNumber.ts`). The server version will store only a hash of the number and rate-limit login attempts, so numbers can't be guessed.

Invite codes are 8 characters from an alphabet without look-alikes (no 0/O, 1/I/L). The last character is a check character, so a typo is caught on the phone before anything is sent (`src/lib/invites.ts`). Until the backend exists, `src/services/inviteService.ts` accepts any code that passes that check; the Supabase version will look codes up, mark them used and record who invited whom. Likewise `src/services/accountService.ts` keeps accounts on this phone for now, so logging back in works on the same phone; logging in on a different phone needs the server. Planned next: Face ID / fingerprint as an optional app lock, and one-tap Sign in with Apple or Google only when you want backup or a second phone.

## How state works

- `src/store/appStore.ts` holds groups, members, expenses and recorded payments in one normalized Zustand store. Every action validates its input (payer and split members must belong to the group, splits must add up), so bad data cannot get in.
- `src/store/selectors.ts` derives a group's expenses, balances and settle-up payments from that state with the pure functions in `src/lib`.
- `src/store/session.ts` holds who is using the app on this phone, and loads and saves it from secure storage.
- `src/lib/expenseForm.ts` turns what someone typed into the add-expense form into cents and a split, with a plain-English error when it does not add up (for example "6.00 still to assign.").

## Getting started

Requires Node.js 20 or newer.

```sh
npm install
npx expo start         # press i (iOS simulator), a (Android emulator),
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
    (app)/      members-only screens; anyone else is sent to the welcome screen
  components/   shared UI pieces
  services/     boundaries to the outside world (invites now, Supabase later)
  lib/          pure money and form logic, with tests (no UI imports)
  store/        app state (Zustand) and selectors, with tests
```

## Roadmap

- [x] Expo + TypeScript project
- [x] Split types and balance calculation, with unit tests
- [x] Debt simplification, with unit tests
- [x] App state for groups, members, expenses and payments
- [x] Add-expense form with equal, exact, percent and share splits
- [x] Invite-only entry: invite code or link, then just your name
- [x] Account-number login for new phones (no email or password)
- [ ] Create groups, edit members, record payments
- [ ] Local storage, then Supabase for sign-in and sync
- [ ] Test builds for phones (TestFlight and Android internal testing)
