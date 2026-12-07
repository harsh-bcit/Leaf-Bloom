import React, { memo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../theme';
import { styles } from './retailerStyles';

export const MAX_QTY = 100;
export const money = n => '₹' + Number(n).toFixed(2);
const productIcons = {
  apple: '🍎', banana: '🍌', onion: '🧅', tomato: '🍅', potato: '🥔', carrot: '🥕',
  mango: '🥭', orange: '🍊', grapes: '🍇', watermelon: '🍉', pineapple: '🍍',
  lemon: '🍋', cucumber: '🥒', brinjal: '🍆', garlic: '🧄', broccoli: '🥦',
  cabbage: '🥬', spinach: '🥬', capsicum: '🫑', 'green chili': '🌶️',
  strawberry: '🍓', pear: '🍐', wheat: '🌾', rice: '🌾', papaya: '🧡', guava: '🍐',
  pomegranate: '🍎', kinnow: '🍊', litchi: '🍒', plum: '🍑', cauliflower: '🥦',
  'green peas': '🫛', ginger: '🫚', okra: '🥬', pumpkin: '🎃',
};

export function productIcon(item) {
  return productIcons[item.key] || (
    item.category === 'Fruits' ? '🍐' : item.category === 'Cereals' ? '🌾' : '🥬'
  );
}

export function ActionButton({ title, onPress, secondary = false, disabled = false, large = false }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={({ hovered, pressed }) => [
        styles.action,
        large && styles.actionLarge,
        secondary && styles.actionSecondary,
        hovered && !disabled && (secondary ? styles.actionSecondaryHover : styles.actionHover),
        pressed && { opacity: 0.85 },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.actionText, secondary && { color: colors.forest800 }]}>{title}</Text>
    </Pressable>
  );
}

export function Quantity({ quantity, onChange, compact }) {
  if (!quantity) {
    return <ActionButton title="ADD  +" secondary onPress={() => onChange(1)} />;
  }
  return (
    <View style={[styles.quantity, compact && { alignSelf: 'flex-end', minWidth: 132 }]}>
      <Pressable accessibilityLabel="Decrease quantity" style={styles.qtyButton} onPress={() => onChange(quantity - 1)}>
        <Text style={styles.qtyText}>−</Text>
      </Pressable>
      <Text style={styles.qtyValue}>{quantity} kg</Text>
      <Pressable
        accessibilityLabel="Increase quantity"
        style={[styles.qtyButton, quantity >= MAX_QTY && styles.disabled]}
        disabled={quantity >= MAX_QTY}
        onPress={() => onChange(quantity + 1)}
      >
        <Text style={styles.qtyText}>+</Text>
      </Pressable>
    </View>
  );
}

function Trend({ pct }) {
  if (!Number.isFinite(pct) || Math.abs(pct) < 0.005) return null;
  const up = pct > 0;
  return (
    <View style={[styles.trend, { backgroundColor: up ? colors.pinkSoft : colors.mint }]}>
      <Text style={[styles.trendText, { color: up ? colors.pinkDeep : colors.green600 }]}>
        {up ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%
      </Text>
    </View>
  );
}

export const ProductCard = memo(function ProductCard({ item, quantity, onChange, listView, width }) {
  return (
    <View style={[
      styles.product,
      { width: listView ? '100%' : width },
      listView && styles.listProduct,
      quantity > 0 && styles.productInCart,
    ]}>
      <LinearGradient
        colors={[colors.mint, colors.mintSoft, colors.cream]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.productImage, listView && styles.listImage]}
      >
        <Text style={[styles.productEmoji, listView && { fontSize: 44 }]}>{productIcon(item)}</Text>
        <View style={styles.trendSlot}><Trend pct={item.changePct} /></View>
        {item.isToday && (
          <View style={styles.todayBadge}>
            <View style={styles.todayDot} />
            <Text style={styles.todayText}>TODAY</Text>
          </View>
        )}
      </LinearGradient>

      <View style={styles.productInfo}>
        <Text style={styles.categoryLabel}>{item.category.toUpperCase()}</Text>
        <Text style={styles.productName} numberOfLines={2}>{item.en}</Text>
        {item.hi !== item.en && <Text style={styles.muted}>{item.hi}</Text>}
        <Text style={styles.marketTag} numberOfLines={1}>📍 {item.market}</Text>
        {(item.variety || item.grade) ? (
          <Text style={styles.muted} numberOfLines={1}>
            {[item.variety, item.grade && `Grade ${item.grade}`].filter(Boolean).join(' · ')}
          </Text>
        ) : null}

        <View style={styles.productBottom}>
          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>{money(item.price)}</Text>
            <Text style={styles.perKg}>/ kg</Text>
          </View>

          <Quantity quantity={quantity} onChange={qty => onChange(item.id, qty)} />
        </View>
      </View>
    </View>
  );
});
