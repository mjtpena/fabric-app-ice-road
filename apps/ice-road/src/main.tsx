import { ClipboardList, FilePlus2, FileSpreadsheet, Info, ShieldCheck, SlidersHorizontal, Snowflake } from 'lucide-react';
import type { ReactNode } from 'react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, ReactNode> = {
  '/': <Snowflake />,
  '/permit': <FilePlus2 />,
  '/survey': <SlidersHorizontal />,
  '/gatehouse': <ShieldCheck />,
  '/log': <ClipboardList />,
  '/thaw': <FileSpreadsheet />,
  '/about': <Info />,
};

mountApp(
  {
    ...config,
    nav: config.nav.map((item) => ({ ...item, icon: icons[item.to] })),
  },
  <App />,
);
