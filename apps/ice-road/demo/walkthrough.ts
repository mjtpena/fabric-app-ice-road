import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  appId: 'ice-road',
  title: 'Ice Road — Change-Freeze Exceptions',
  scenes: [
    {
      name: 'Ice road overview',
      say: 'During the holiday change freeze, exceptions get approved in chat until nobody knows how much risk the team has already accepted.',
      run: async ({ page }) => {
        await page.goto('/');
        await page.getByRole('img', { name: /Ice road cross-section/ }).waitFor();
      },
    },
    {
      name: 'Metaphor explained',
      say: 'Ice Road draws the freeze as a frozen lake. Each week’s ice thickness is the remaining risk budget; every approved exception is a truck sized by its risk score.',
      run: async ({ page }) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Risk score/ }).click();
      },
    },
    {
      name: 'View-as switch',
      say: 'Switch View As between Chair, CAB and Requester to see pending requests waiting at the shore under the lantern.',
      run: async ({ page }) => {
        await page.getByRole('radio', { name: 'CAB' }).click();
      },
    },
    {
      name: 'Permit & budget check',
      say: 'On the Permit desk, the live risk score updates as you pick blast radius, impact and rollback class, and blocks requests that overdraw the weekly budget or clash with a dependency.',
      run: async ({ page }) => {
        await page.goto('/#/permit');
        await page.getByRole('button', { name: 'Submit permit request' }).waitFor();
      },
    },
    {
      name: 'Gatehouse quorum',
      say: 'At the Gatehouse, the owner cannot vote on their own exception; two CAB approvals including the owning service team are required.',
      run: async ({ page }) => {
        await page.goto('/#/gatehouse');
        await page.getByRole('heading', { name: 'Gatehouse' }).waitFor();
      },
    },
  ],
};
