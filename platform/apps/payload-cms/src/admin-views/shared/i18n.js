import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from './locales/en/common.json';
import enHeader from './locales/en/header.json';
import enLauncher from './locales/en/launcher.json';
import enLogin from './locales/en/login.json';
import enFirstAdmin from './locales/en/firstAdmin.json';
import enNotFound from './locales/en/notFound.json';
import enComments from './locales/en/comments.json';
import enTickets from './locales/en/tickets.json';
import enMembers from './locales/en/members.json';
import enRoles from './locales/en/roles.json';
import enOrders from './locales/en/orders.json';
import enPrinters from './locales/en/printers.json';
import enCarts from './locales/en/carts.json';
import enInventory from './locales/en/inventory.json';

import faCommon from './locales/fa/common.json';
import faHeader from './locales/fa/header.json';
import faLauncher from './locales/fa/launcher.json';
import faLogin from './locales/fa/login.json';
import faFirstAdmin from './locales/fa/firstAdmin.json';
import faNotFound from './locales/fa/notFound.json';
import faComments from './locales/fa/comments.json';
import faTickets from './locales/fa/tickets.json';
import faMembers from './locales/fa/members.json';
import faRoles from './locales/fa/roles.json';
import faOrders from './locales/fa/orders.json';
import faPrinters from './locales/fa/printers.json';
import faCarts from './locales/fa/carts.json';
import faInventory from './locales/fa/inventory.json';

const STORAGE_KEY = 'admin-vip-lang';

const applyDirection = (lng) => {
  // Embedded in Payload admin (SSR): document exists only in the browser.
  if (typeof document === 'undefined') return;
  const dir = lng === 'fa' ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('dir', dir);
  document.documentElement.setAttribute('lang', lng);
};

const initialLang = (() => {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'fa' || saved === 'en') return saved;
  } catch {
    /* localStorage unavailable */
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'en';
  return nav.toLowerCase().startsWith('fa') ? 'fa' : 'en';
})();

applyDirection(initialLang);

const mkResources = (lang) => ({
  common: lang.common,
  header: lang.header,
  launcher: lang.launcher,
  login: lang.login,
  firstAdmin: lang.firstAdmin,
  notFound: lang.notFound,
  comments: lang.comments,
  tickets: lang.tickets,
  members: lang.members,
  roles: lang.roles,
  orders: lang.orders,
  printers: lang.printers,
  carts: lang.carts,
  inventory: lang.inventory,
});

i18n.use(initReactI18next).init({
  resources: {
    en: mkResources({
      common: enCommon, header: enHeader, launcher: enLauncher, login: enLogin,
      firstAdmin: enFirstAdmin, notFound: enNotFound, comments: enComments,
      tickets: enTickets, members: enMembers, roles: enRoles, orders: enOrders,
      printers: enPrinters, carts: enCarts, inventory: enInventory,
    }),
    fa: mkResources({
      common: faCommon, header: faHeader, launcher: faLauncher, login: faLogin,
      firstAdmin: faFirstAdmin, notFound: faNotFound, comments: faComments,
      tickets: faTickets, members: faMembers, roles: faRoles, orders: faOrders,
      printers: faPrinters, carts: faCarts, inventory: faInventory,
    }),
  },
  lng: initialLang,
  fallbackLng: 'en',
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

i18n.on('languageChanged', (lng) => {
  applyDirection(lng);
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    /* ignore */
  }
});

export { STORAGE_KEY };
export default i18n;