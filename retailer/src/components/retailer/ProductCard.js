import React, { memo, useState } from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { getProductImageUrl } from '../../services/products';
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

const imageExtensions = ['webp', 'png', 'jpg', 'jpeg'];
const photoAliases = {
  'bajra-pearl-millet-cumbu': 'bajra',
  'barley-jau': 'barley',
  capsicum: 'green-capsicum',
  'chikoos-sapota': 'chikoo',
  grapes: 'green-grapes',
  'green-chili': 'green-chilli',
  'karbuja-musk-melon': 'muskmelon',
  'long-melon-kakri': 'long-melon',
  'mango-raw-ripe': 'raw-green-mango',
  'mousambi-sweet-lime': 'sweet-lime',
  onion: 'red-onion',
  'paddy-common': 'paddy',
  'pear-marasebu': 'pear',
  radish: 'white-radish',
  'ridgeguard-tori': 'ridge-gourd',
};

function ProductImage({ item, compact, listView, slug }) {
  const [index, setIndex] = useState(0);
  const alias = Object.hasOwn(photoAliases, slug) && photoAliases[slug];
  const localIndex = index - (item.imagePath ? 1 : 0);
  const uploaded = localIndex < 0;
  const name = localIndex < imageExtensions.length ? (alias || slug) : (alias && slug);
  if (!uploaded && (!name || localIndex >= imageExtensions.length * 2)) {
    return <Text style={[styles.productEmoji, compact && { fontSize: 34 }, listView && { fontSize: 44 }]}>{productIcon(item)}</Text>;
  }

  const uri = uploaded ? getProductImageUrl(item.imagePath) : '/products/' + name + '.' + imageExtensions[localIndex % imageExtensions.length];
  return (
    <Image key={uri} source={{ uri }} accessibilityLabel={item.en}
      resizeMode="contain" style={{ width: '100%', height: '100%' }}
      onError={() => setIndex(current => current === index ? current + 1 : current)}
    />
  );
}

export function ProductPhoto({ item, compact = false, listView = false }) {
  const slug = String(item.key || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return <ProductImage key={JSON.stringify([slug, item.imagePath])} item={item} compact={compact} listView={listView} slug={slug} />;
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

export const ProductCard = memo(
  function ProductCard({
    item,
    quantity,
    onChange,
    listView,
    width
  }) {

    return (

      <View style={[

        styles.product,

        {
          width: listView
            ? '100%'
            : width
        },

        listView && styles.listProduct,

        quantity > 0 &&
        styles.productInCart

      ]}>

        <LinearGradient

          colors={['#FFFFFF', '#FFFFFF']}

          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}

          style={[
            styles.productImage,
            listView && styles.listImage
          ]}

        >

          <ProductPhoto item={item} listView={listView} />

        </LinearGradient>


        <View style={styles.productInfo}>

          <Text style={styles.categoryLabel}>

            {item.category.toUpperCase()}

          </Text>


          <Text
            style={styles.productName}
            numberOfLines={2}
          >

            {item.en}

          </Text>


          {item.hi !== item.en && (

            <Text style={styles.muted}>
              {item.hi}
            </Text>

          )}


          <View style={styles.productBottom}>

            <View style={styles.priceRow}>

              <Text style={styles.productPrice}>

                {money(item.price)}

              </Text>

              <Text style={styles.perKg}>
                / kg
              </Text>

            </View>


            <Quantity

              quantity={quantity}

              onChange={
                qty => onChange(item.id, qty)
              }

            />

          </View>

        </View>

      </View>

    );

  }
);
