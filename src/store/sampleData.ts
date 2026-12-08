import type { AppData } from './appStore';

/** A small group so the app has something to show on first launch, until data is saved on the device. */
export const SAMPLE_DATA: AppData = {
  groups: {
    'g-weekend': {
      id: 'g-weekend',
      name: 'Weekend trip',
      currency: 'USD',
      createdAt: '2026-12-01T09:00:00.000Z',
      members: [
        { id: 'm-fayiz', name: 'Fayiz' },
        { id: 'm-sara', name: 'Sara' },
        { id: 'm-omar', name: 'Omar' },
      ],
    },
  },
  expenses: {
    'e-dinner': {
      id: 'e-dinner',
      groupId: 'g-weekend',
      description: 'Dinner',
      amount: 9000,
      paidBy: 'm-fayiz',
      split: { type: 'equal', members: ['m-fayiz', 'm-sara', 'm-omar'] },
      date: '2026-12-05T19:30:00.000Z',
    },
    'e-taxi': {
      id: 'e-taxi',
      groupId: 'g-weekend',
      description: 'Taxi to the airport',
      amount: 4500,
      paidBy: 'm-sara',
      split: { type: 'shares', shares: { 'm-fayiz': 1, 'm-sara': 1, 'm-omar': 2 } },
      date: '2026-12-06T07:15:00.000Z',
    },
  },
  settlements: {},
};
