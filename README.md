# Splituation

Split shared expenses with friends without the awkward maths or the "who owes whom" group chat.

Splituation is a web app for tracking costs shared between friends, flatmates and travel groups. Add an expense, say who paid and who shared it, and the app keeps a running balance for everyone and works out the simplest way to settle up.

> **Status: early development.** The project is scaffolded (Vue 3, TypeScript, routing, state management and the UI library are set up). The features below are the plan, not yet built.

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
| Framework | [Vue 3](https://vuejs.org/) with the Composition API |
| Language | TypeScript |
| Build tool | [Vite](https://vite.dev/) |
| State | [Pinia](https://pinia.vuejs.org/) |
| Routing | [Vue Router](https://router.vuejs.org/) |
| UI components | [PrimeVue](https://primevue.org/) (Aura theme, system dark mode) |
| Tests | [Vitest](https://vitest.dev/) and Vue Test Utils |
| Quality | ESLint and Prettier |

## Getting started

Requires Node.js 20.19 or newer (or 22.12+).

```sh
npm install
npm run dev
```

### Other scripts

```sh
npm run build        # type-check and build for production
npm run preview      # preview the production build
npm run test:unit    # run unit tests with Vitest
npm run lint         # lint and auto-fix
npm run format       # format src/ with Prettier
```

## Project structure

```
src/
  components/   reusable UI components
  router/       route definitions
  stores/       Pinia stores
  views/        page-level components
```

## Roadmap

- [x] Project scaffold: Vue 3, TypeScript, Pinia, Router, PrimeVue, Vitest
- [ ] Data model for groups, members, expenses and settlements
- [ ] Add-expense flow with equal and custom splits
- [ ] Balance calculation and debt simplification, with unit tests
- [ ] Group and expense history views
- [ ] Persistence and sign-in
- [ ] Deploy a live demo
