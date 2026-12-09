import ProductImageTile from './ProductImageTile';
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  Pressable
} from 'react-native';

import { colors } from '../../theme';

import {
  uploadProductImage,
  removeProductImage
} from '../../services/products';

import { ProductPhoto } from '../retailer/ProductCard';

export default function ProductImageEditor({
  productKey,
  imagePath,
  onUpdated
}) {
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function upload(file) {
    if (!file || busy) return;

    setBusy(true);
    setMessage('');

    try {
      const row = await uploadProductImage(
        productKey,
        file
      );

      onUpdated(row);

      setMessage('Product image updated.');

    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;

    setBusy(true);
    setMessage('');

    try {
      const row = await removeProductImage(productKey);

      onUpdated(row);

      setMessage('Default product image restored.');

    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{
      gap: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 12
    }}>

      <Text style={{
        fontWeight: '800',
        color: colors.forest800
      }}>
        Product Image
      </Text>

      <View style={{ height: 160, width: 160, alignItems: 'center', justifyContent: 'center' }}>
        <ProductPhoto item={{ key: productKey, en: productKey, imagePath }} />
      </View>

      <ProductImageTile
        label={busy ? 'Updating image…' : imagePath ? 'Replace product image' : 'Upload product image'}
        disabled={busy}
        onPress={() => picker.current?.click()}
      />
      {React.createElement('input', {
        ref: picker,
        style: { display: 'none' },
        type: 'file',
        accept: 'image/jpeg,image/png,image/webp',
        disabled: busy,

        onChange: event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          upload(file);
        }
      })}

      <Text style={{
        fontSize: 12,
        color: colors.muted
      }}>
        JPG, PNG or WebP · Maximum 1 MiB
      </Text>

      {!!imagePath && (

        <Pressable
          disabled={busy}
          onPress={remove}
        >
          <Text style={{
            color: '#B42318',
            fontWeight: '700'
          }}>
            Remove uploaded image
          </Text>
        </Pressable>

      )}

      {!!message && <Text>{message}</Text>}

    </View>
  );
}
