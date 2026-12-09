import ProductImageTile from './ProductImageTile';
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet
} from 'react-native';

import { colors, font } from '../../theme';

import {
  createCustomProduct, productImageExtension, uploadProductImage
} from '../../services/products';

const CATEGORIES = [
  'Vegetables',
  'Fruits',
  'Cereals',
  'Flowers',
  'Other'
];

export default function AddCustomProduct({
  onClose,
  onCreated
}) {
  const picker = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [name, setName] = useState('');
  const [hindiName, setHindiName] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [description, setDescription] = useState('');
  const [cost, setCost] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit() {
    if (busy) return;

    const costPaise = Math.round(Number(cost) * 100);

    if (
      !name.trim() ||
      !/^\d+(\.\d{1,2})?$/.test(cost.trim()) ||
      !Number.isSafeInteger(costPaise) ||
      costPaise < 1 ||
      costPaise > 10000000
    ) {
      setMessage('Enter a valid product name and cost.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const result = await createCustomProduct({
        name: name.trim(),
        hindiName,
        category,
        description,
        costPaise
      });

      if (result.code === 'PRODUCT_ALREADY_EXISTS') {
        await onCreated(
          result.product_key,
          true
        );
        return;
      }

      if (!result.success) {
        throw new Error('Product creation failed.');
      }

      let warning = '';
      if (photo) {
        try {
          await uploadProductImage(result.product_key, photo);
        } catch (error) {
          warning = 'Product created. Image upload failed: ' + (error.message || 'Please try again in Product Image.');
        }
      }
      await onCreated(result.product_key, false, warning);

    } catch (error) {
      setMessage(error.message || 'Unable to create product.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={s.panel}>

      <Text style={s.title}>Add New Product</Text>

      <Text style={s.note}>
        Add a product that is not available in the existing catalogue.
      </Text>

      <ProductImageTile
        label={photo ? photo.name + ' · Change image' : 'Choose product image'}
        disabled={busy}
        onPress={() => picker.current?.click()}
      />
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy}
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            productImageExtension(file);
            setPhoto(file);
            setMessage('');
          } catch (error) {
            setPhoto(null);
            setMessage(error.message);
          }
        }}
      />
      <Text style={s.note}>JPG, PNG or WebP · Up to 1 MiB · Uploaded when you create the product.</Text>

      <Text style={s.label}>Product name</Text>

      <TextInput
        style={s.input}
        value={name}
        onChangeText={setName}
        maxLength={200}
        placeholder="e.g. Broccoli"
        editable={!busy}
      />

      <Text style={s.label}>Hindi name (optional)</Text>

      <TextInput
        style={s.input}
        value={hindiName}
        onChangeText={setHindiName}
        maxLength={200}
        placeholder="हिंदी नाम"
        editable={!busy}
      />

      <Text style={s.label}>Category</Text>

      <View style={s.chips}>
        {CATEGORIES.map(item => (
          <Pressable
            key={item}
            disabled={busy}
            onPress={() => setCategory(item)}
            style={[
              s.chip,
              category === item && s.active
            ]}
          >
            <Text style={[
              s.label,
              category === item && s.white
            ]}>
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>Description (optional)</Text>

      <TextInput
        style={[s.input, { minHeight: 80 }]}
        multiline
        value={description}
        onChangeText={setDescription}
        maxLength={2000}
        editable={!busy}
        placeholder="Describe your product"
      />

      <Text style={s.label}>Manual cost (₹/kg)</Text>

      <TextInput
        style={s.input}
        value={cost}
        onChangeText={setCost}
        keyboardType="decimal-pad"
        placeholder="e.g. 100"
        editable={!busy}
      />

      <Text style={s.note}>
        Product will remain hidden until you enable it.
      </Text>

      {!!message && (
        <Text style={{ color: '#B42318' }}>
          {message}
        </Text>
      )}

      <Pressable
        style={[s.save, busy && { opacity: 0.5 }]}
        disabled={busy}
        onPress={submit}
      >
        <Text style={s.white}>
          {busy ? 'Creating...' : 'Create Product'}
        </Text>
      </Pressable>

      <Pressable disabled={busy} onPress={onClose}>
        <Text style={s.label}>Cancel</Text>
      </Pressable>

    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 12
  },

  title: {
    fontFamily: font.family,
    fontSize: 20,
    fontWeight: '800',
    color: colors.forest800
  },

  label: {
    fontFamily: font.family,
    fontWeight: '700',
    color: colors.ink
  },

  note: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19
  },

  input: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    color: colors.ink
  },

  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },

  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 10
  },

  active: {
    backgroundColor: colors.forest800
  },

  save: {
    backgroundColor: colors.forest800,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center'
  },

  white: {
    color: '#fff',
    fontWeight: '800'
  }
});
