import type { AppStore } from './appStore';

const day = (d: string, time = '19:00') => `${d}T${time}:00.000Z`;

/**
 * Fill the app with a few realistic groups so every screen has something to show.
 * Built through the normal store actions, so it follows every money rule.
 * Sara is a "real" account in two groups, so payments to her can be combined across groups.
 */
export function loadDemoData(store: AppStore, me: { id: string; name: string }) {
  const s = () => store.getState();

  // Weekend away: several payers, tax and tip, a full-split stay, a partial payment.
  const hatta = s().addGroup({
    name: 'Hatta weekend',
    currency: 'AED',
    me: { name: me.name, personId: me.id },
    memberNames: ['Sara', 'Omar', 'Lina'],
  });
  const [f, sara, omar, lina] = s().groups[hatta].members.map((m) => m.id);
  s().claimMember(hatta, sara, 'demo-sara');
  s().addExpense(
    hatta,
    {
      description: 'Mountain cabin',
      amount: 120000,
      payers: { [f]: 120000 },
      split: { type: 'equal', members: [] },
      fullSplit: true,
      date: day('2026-12-12', '10:00'),
    },
    f,
  );
  s().addExpense(
    hatta,
    {
      description: 'Fuel',
      amount: 16000,
      payers: { [omar]: 16000 },
      split: { type: 'equal', members: [f, sara, omar, lina] },
      date: day('2026-12-12', '08:30'),
    },
    omar,
  );
  s().addExpense(
    hatta,
    {
      description: 'Dinner at the dam',
      amount: 52800,
      payers: { [sara]: 30000, [omar]: 22800 },
      split: { type: 'exact', amounts: { [f]: 14000, [sara]: 10000, [omar]: 12000, [lina]: 12000 } },
      charges: { amount: 4800, mode: 'proportional', label: 'Service and tip' },
      date: day('2026-12-12', '20:00'),
    },
    sara,
  );
  s().addExpense(
    hatta,
    {
      description: 'Kayak rental',
      amount: 24000,
      payers: { [lina]: 24000 },
      split: { type: 'equal', members: [f, sara, lina] },
      date: day('2026-12-13', '09:00'),
    },
    lina,
  );
  s().addExpense(
    hatta,
    {
      description: 'Karak and snacks',
      amount: 4500,
      payers: { [f]: 4500 },
      split: { type: 'equal', members: [f, sara, omar, lina] },
      date: day('2026-12-13', '16:00'),
    },
    f,
  );
  s().addSettlement(hatta, { from: lina, to: f, amount: 10000, date: day('2026-12-15', '12:00') }, lina);

  // Flat: monthly rent and internet that repeat.
  const flat = s().addGroup({
    name: 'Flat 1204',
    currency: 'AED',
    me: { name: me.name, personId: me.id },
    memberNames: ['Sara'],
  });
  const [ff, fs] = s().groups[flat].members.map((m) => m.id);
  s().claimMember(flat, fs, 'demo-sara');
  s().addRecurring(
    flat,
    {
      template: {
        description: 'Rent',
        amount: 650000,
        payers: { [fs]: 650000 },
        split: { type: 'equal', members: [ff, fs] },
      },
      repeat: { every: 'month', start: '2026-10-01' },
    },
    fs,
  );
  s().addRecurring(
    flat,
    {
      template: {
        description: 'Internet',
        amount: 38900,
        payers: { [ff]: 38900 },
        split: { type: 'equal', members: [ff, fs] },
      },
      repeat: { every: 'month', start: '2026-10-05' },
    },
    ff,
  );
  s().runRecurring('2026-12-21');
  // My half of rent minus Sara's half of internet, paid for October and November. December is still open.
  s().addSettlement(flat, { from: ff, to: fs, amount: 305550, date: day('2026-10-06', '09:00') }, ff);
  s().addSettlement(flat, { from: ff, to: fs, amount: 305550, date: day('2026-11-06', '09:00') }, ff);

  // A trip abroad: an expense in Turkish lira at that day's rate, and a direct loan.
  const ist = s().addGroup({
    name: 'Istanbul trip',
    currency: 'AED',
    me: { name: me.name, personId: me.id },
    memberNames: ['Omar'],
  });
  const [fi, oi] = s().groups[ist].members.map((m) => m.id);
  s().addExpense(
    ist,
    {
      description: 'Bosphorus tour',
      amount: 300000,
      currency: 'TRY',
      fxRate: 0.1071,
      payers: { [fi]: 300000 },
      split: { type: 'equal', members: [fi, oi] },
      date: day('2026-11-20', '15:00'),
    },
    fi,
  );
  s().addExpense(
    ist,
    {
      description: 'Lent Omar for the airport taxi',
      amount: 15000,
      kind: 'loan',
      payers: { [fi]: 15000 },
      split: { type: 'exact', amounts: { [oi]: 15000 } },
      date: day('2026-11-22', '06:00'),
    },
    fi,
  );

  // Mark them as samples so they stay on this device and are never synced.
  store.setState((st) => ({
    groups: Object.fromEntries(
      Object.entries(st.groups).map(([id, g]) => [id, [hatta, flat, ist].includes(id) ? { ...g, demo: true } : g]),
    ),
  }));
}
