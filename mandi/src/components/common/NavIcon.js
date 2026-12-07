import React from 'react';
import { HomeIcon, ChartIcon, TableIcon, GridIcon, OrdersIcon, CalcIcon } from './Icons';

const MAP = { home: HomeIcon, chart: ChartIcon, table: TableIcon, grid: GridIcon, orders: OrdersIcon, calc: CalcIcon };

export default function NavIcon({ name, ...props }) {
  const Icon = MAP[name] || HomeIcon;
  return <Icon {...props} />;
}
