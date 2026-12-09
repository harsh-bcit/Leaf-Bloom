import React from 'react';
import { Platform, Text, View } from 'react-native';
import './loading.css';

function Surface({ name, children, ...props }) {
  return Platform.OS === 'web'
    ? <div className={name} {...props}>{children}</div>
    : <View>{children}</View>;
}

export function SkeletonBlock({ width = '100%', height, dark = false }) {
  return <Surface name={'lb-placeholder lb-block' + (dark ? ' lb-dark' : '')}
    aria-hidden="true" style={{ width, height }} />;
}

export function Reveal({ children, style }) {
  return <Surface name="lb-reveal" style={style}>{children}</Surface>;
}

export default function Skeleton({ type = 'dashboard', count, width }) {
  const grid = type === 'product' || type === 'price';
  const length = count ?? (grid ? 8 : type === 'table' ? 7 : 2);
  return (
    <Surface name={'lb-loading lb-' + type} role="status" aria-label={'Loading ' + type}>
      {Array.from({ length }, (_, i) => (
        <Surface key={i} name="lb-placeholder" style={grid && width ? { width } : undefined}>
          {(type === 'product' || type === 'cart') && <Surface name="lb-shape lb-image" />}
          <Surface name="lb-lines">
            <Surface name="lb-shape lb-title" />
            <Surface name="lb-shape lb-short" />
            {type !== 'table' && <Surface name="lb-shape lb-long" />}
          </Surface>
          {type === 'price' && <Surface name="lb-chart" />}
        </Surface>
      ))}
      {Platform.OS !== 'web' && <Text>Loading…</Text>}
    </Surface>
  );
}
