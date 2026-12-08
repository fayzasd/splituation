# Splituation

Split shared expenses with friends without the awkward maths or the "who owes whom" group chat.

Splituation is a web app for tracking costs shared between friends, flatmates and travel groups. Add an expense, say who paid and who shared it, and the app keeps a running balance for everyone and works out the simplest way to settle up.

> **Status: early development.** The app is being built with React and TypeScript. The features below are the plan, not yet built. The repo still holds an unused Vue starter template, which will be replaced by the React setup.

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
| Framework | [React](https://react.dev/) |
| Language | TypeScript |
| Build tool | [Vite](https://vite.dev/) |
| Routing | [React Router](https://reactrouter.com/) |
| State | [Zustand](https://zustand-demo.pmnd.rs/) |
| Tests | [Vitest](https://vitest.dev/) and React Testing Library |
| Quality | ESLint and Prettier |

## Getting started

The React setup is not in the repo yet. Once it is, the app will run with:

```sh
npm install
npm run dev
```

## Planned structure

```
src/
  components/   reusable UI components
  routes/       page-level components and route definitions
  store/        Zustand stores
  lib/          balance and settle-up logic (pure functions, unit tested)
```

## Roadmap

- [ ] Replace the Vue starter with a React + TypeScript + Vite setup
- [ ] Data model for groups, members, expenses and settlements
- [ ] Add-expense flow with equal and custom splits
- [ ] Balance calculation and debt simplification, with unit tests
- [ ] Group and expense history views
- [ ] Persistence and sign-in
- [ ] Deploy a live demo
