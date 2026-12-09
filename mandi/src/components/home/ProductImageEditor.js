import ProductImageTile from './ProductImageTile';
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  Image,
  Pressable
} from 'react-native';

import { colors } from '../../theme';

import {
  uploadProductImage,
  removeProductImage,
  getProductImageUrl
} from '../../services/products';



export default function ProductImageEditor({
  productKey,
  imagePath,
  configured,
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

      {imagePath && <Image source={{ uri: getProductImageUrl(imagePath) }}
        accessibilityLabel="Uploaded product photo" resizeMode="contain"
        style={{ width: 160, height: 160 }} />}
      {!configured && <Text>Save product settings to enable image upload.</Text>}

      <ProductImageTile
        label={busy ? 'Updating image…' : imagePath ? 'Replace product image' : 'Upload product image'}
        disabled={busy || !configured}
        onPress={() => picker.current?.click()}
      />
      {React.createElement('input', {
        ref: picker,
        style: { display: 'none' },
        type: 'file',
        'aria-label': 'Upload product image',
        accept: 'image/jpeg,image/png,image/webp',
        disabled: busy || !configured,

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
