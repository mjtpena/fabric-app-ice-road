# Ice Road (Change-Freeze Exceptions)

A change-freeze exception desk with a deterministic risk score, a weekly risk budget, a CAB quorum for approval, dependency conflict detection, and an outcome record that feeds next year's thresholds.

![Screenshot](apps/ice-road/docs/screenshot.png)


## This repository

```text
apps/ice-road/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## Problem & Standard

The holiday change freeze runs 15 December to 5 January. Exceptions are often approved in chat by whoever replies first, two exceptions touch dependent services on the same night, and nobody knows how much risk the team has accepted. Ice Road enforces CAB quorum, 4-hour dependency separation, and a weekly risk point budget.

## What It Looks Like

The centrepiece is a cross-section of a frozen lake at dusk (SVG). The ice thickness across each week encodes the remaining weekly risk budget; approved exceptions cross as trucks sized by risk score; pending requests wait at the shore under a lantern. Lenses switch between Risk score, Status, Service, Team and Window hour. Tools include Permit, Ice survey, Gatehouse, Crossing log, and Thaw report, plus a full List view mirroring the road one-to-one.

## Prerequisites

- Microsoft Fabric workspace on a capacity with the Fabric Apps workload enabled
- Edit permission on the workspace
- Node.js 20+

## Run Locally

```bash
npm install # at repo root
cd apps/ice-road
npm run dev        # demo mode with deterministic seed and persona switcher (port 5308)
npm run dev:fabric # connected to Fabric
```

## Deploy

```bash
cd apps/ice-road
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -- --admin-email you@org.com
```

Assign Chair (`isAdmin`) in the `Person` table for the CAB Chair who manages the freeze and emergency overrides.

## How It Works

| Entity | Purpose | Row Security |
| --- | --- | --- |
| `Freeze` | Change-freeze window and weekly budget | Chair-owned (`claims.sub.eq(item.chairSub)`) |
| `Exception` | Change request, window, risk inputs | Owner-owned (`claims.sub.eq(item.ownerSub)`); domain locks edits after first vote |
| `Vote` | Immutable CAB vote record | Voter create-only (`claims.sub.eq(item.voterSub)`); no update/delete |
| `Outcome` | Post-change result | Owner create-only (`claims.sub.eq(item.ownerSub)`) |

## Known Limits

- Separation-of-duties (owner cannot vote on own exception) and emergency/chair checks are enforced in `src/domain/store.ts` in addition to Rayfin owner policies.

## Later

- Automated calendar invites for approved maintenance windows.

## Gallery

- **Title:** 12 Days of Fabric Apps: Day 8.6 – Ice Road
- **Blurb:** During the holiday change freeze, exceptions get approved in chat until nobody knows how much risk the team has accepted. Ice Road visualises your weekly risk budget as the thickness of a frozen lake: approved changes cross as trucks sized by risk score, while pending requests wait at the shore. Built with Fabric Apps for AI at Work, it enforces CAB quorum, blocks dependency collisions, and tracks real incident rates by rollback class.
- **Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
