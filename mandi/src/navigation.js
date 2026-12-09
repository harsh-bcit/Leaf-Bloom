// Single source of truth for primary navigation. Pages decide which key is active and what each key does.
// icon names map to components in components/common/NavIcon.js
export function navFor(role) {

  if (role === 'owner') {

    return [

      {
        key: 'dashboard',
        label: 'Dashboard',
        icon: 'grid'
      },

      {
        key: 'board',
        label: 'Live Board',
        short: 'Board',
        icon: 'chart',
        live: true
      },

      {
        key: 'products',
        label: 'Products',
        icon: 'grid'
      },

      {
        key: 'orders',
        label: 'Orders',
        icon: 'orders'
      },

      {
        key: 'table',
        label: 'Mandi Table',
        short: 'Table',
        icon: 'table'
      }

    ];

  }

  const items = [

    {
      key: 'rates',
      label: 'Market Rates',
      short: 'Rates',
      icon: 'chart'
    }

  ];

  if (role === 'merchant') {

    items.push({

      key: 'estimator',
      label: 'Order Estimator',
      short: 'Estimator',
      icon: 'calc'

    });

  }

  items.push({

    key: 'table',
    label: 'Mandi Table',
    short: 'Table',
    icon: 'table'

  });

  return items;

}

// Minimal client-side routing so moving between "/" and "/live" doesn't reload the app (or the session).
import { useCallback, useEffect, useState } from 'react';

const clean = () => (typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '');

export function useRoute() {
  const [path, setPath] = useState(clean);
  useEffect(() => {
    const sync = () => setPath(clean());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const navigate = useCallback((to) => {
    const url = new URL(to, window.location.origin);
    const target = url.pathname.replace(/\/+$/, '');
    if (target === clean() && url.search === window.location.search) return;
    window.history.pushState({}, '', url.pathname + url.search);
    setPath(target);
  }, []);
  return [path, navigate];
}
