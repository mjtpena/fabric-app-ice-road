/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-chair', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Chair' },
  { sub: 'demo-cab', name: 'Jordan Chen', email: 'jordan@example.com', isAdmin: false, role: 'CAB member' },
  { sub: 'demo-req', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Requester' },
];

export const config: AppConfig<Schema> = {
  appId: 'ice-road',
  title: 'Ice Road',
  tagline: 'Change-freeze exceptions & weekly risk budget',
  accent: 'ice',
  logoPaths: [
    'M2 14h20',
    'M4 14l4 5 4-4 4 5 4-6',
    'M6 10h6v4H6z',
    'M12 11h4l2 3h-6z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Road', end: true },
    { to: '/permit', label: 'Permit' },
    { to: '/survey', label: 'Ice survey' },
    { to: '/gatehouse', label: 'Gatehouse' },
    { to: '/log', label: 'Crossing log' },
    { to: '/thaw', label: 'Thaw report' },
    { to: '/about', label: 'About' },
  ],
};
