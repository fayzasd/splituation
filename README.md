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

## How the money engine works

All amounts are whole numbers of a currency's smallest unit (cents, fils, yen), never floats, so shares always add up exactly. The engine is pure TypeScript in `src/lib` with no UI imports, and each rule below has a test in `src/lib/engine.test.ts` or `src/store/store.test.ts`.

**Splitting**
- Split equally, by exact amounts, by percentage or by shares. Several people can pay one bill, and the payer doesn't have to be in the split (paying for others). Covering a friend's share counts toward what you owe them.
- Rounding leftovers (100 split 3 ways) go to the payer: they pay the extra cent.
- Tax, service charge or tip can be divided equally or in proportion to each person's share.
- Every record needs at least one person besides the payer. A direct loan ("I lent Omar 200") is just one payer and one recipient.
- Itemised bills are planned for later.

**Settling up**
- Balances are simplified into the fewest payments (`simplifyDebts`), but every member has a log (`src/lib/ledger.ts`) of each calculation that touched them, with a running balance, their direct debts, and the simplified payments next to them.
- Partial payments are fine. Paying more than owed is recorded with a warning, since the money may already have changed hands.
- Payments between the same two people are netted across groups in the same currency (`src/lib/settle.ts`). Recording a netted payment records one part in each group, and the log says which groups were combined. Placeholders are never netted.

**People**
- Friends not on the app yet are placeholders and can claim their spot later, history included.
- Someone joining mid-trip isn't part of earlier expenses, unless an expense is marked *full split*: then they can be added to all of those.
- Leaving keeps your history; the app collects your open debts and loans so you and each person involved can be told.

**Changes**
- Only the person who added an expense can edit or delete it.
- Every change is logged with which fields changed and how each person's balance moved. Changes after payments were recorded are flagged.
- The same expense logged twice (for example by two people offline) is merged automatically when it matches exactly, and flagged for a one-tap merge when it only looks similar.

**Currencies**
- Decimal places follow ISO 4217: 0 for JPY, 3 for KWD, BHD and OMR, 2 for most others (`src/lib/money.ts`).
- An expense in another currency stores the exchange rate from the day of the expense and is converted to the group's currency without losing a unit (`src/lib/fx.ts`).

**Recurring**
- Rent and subscriptions repeat weekly, monthly or yearly. Monthly on the 31st falls on the last day of shorter months, and each date is created only once (`src/lib/recurring.ts`).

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

Requires Node.js 22.13 or newer (24 recommended; see `.nvmrc`). With nvm: `nvm install && nvm use`.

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
