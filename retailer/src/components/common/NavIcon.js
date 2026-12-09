import React from 'react';
import { StoreIcon, CartIcon, CardIcon, OrdersIcon, HomeIcon, GridIcon, ChartIcon, TableIcon } from './Icons';

const MAP = { shop: StoreIcon, cart: CartIcon, checkout: CardIcon, orders: OrdersIcon, home: HomeIcon, grid: GridIcon, chart: ChartIcon, table: TableIcon };

export default function NavIcon({ name, ...props }) {
  const Icon = MAP[name] || HomeIcon;
  return <Icon {...props} />;
}
