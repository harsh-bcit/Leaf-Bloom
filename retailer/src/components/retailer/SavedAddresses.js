import React from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet
} from 'react-native';

import { colors, font } from '../../theme';

export default function SavedAddresses({
  addresses,
  selectedId,
  loading,
  editing,
  disabled,
  onSelect,
  onAdd,
  onEdit,
  onDelete
}) {
  if (loading) {
    return (
      <Text style={s.note}>
        Loading saved addresses...
      </Text>
    );
  }

  return (
    <View style={s.root}>

      {addresses.length > 0 && (
        <Text style={s.heading}>
          Saved Addresses
        </Text>
      )}

      {addresses.map((item, index) => {
        const selected = selectedId === item.id;

        return (
          <View
            key={item.id}
            style={[
              s.card,
              selected && s.selectedCard
            ]}
          >
            <Pressable
              disabled={disabled}
              onPress={() => onSelect(item)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={s.details}
            >
              <View style={s.topRow}>

                <View style={[
                  s.radio,
                  selected && s.radioSelected
                ]}>
                  {selected && (
                    <View style={s.radioDot} />
                  )}
                </View>

                <Text style={s.heading}>
                  {item.label}
                </Text>

                {index === 0 && (
                  <View style={s.badge}>
                    <Text style={s.badgeText}>
                      Last used
                    </Text>
                  </View>
                )}

              </View>

              <Text style={s.name}>
                {item.name}
              </Text>

              <Text style={s.note}>
                {item.phone}
              </Text>

              <Text style={s.note}>
                {[item.line1, item.line2]
                  .filter(Boolean)
                  .join(', ')}
              </Text>

              <Text style={s.note}>
                {item.city}, {item.district},
                {' '}{item.state} - {item.pincode}
              </Text>

            </Pressable>

            <View style={s.actions}>

              <Pressable
                disabled={disabled}
                onPress={() => onEdit(item)}
              >
                <Text style={s.editText}>
                  Edit
                </Text>
              </Pressable>

              <Pressable
                disabled={disabled}
                onPress={() => onDelete(item)}
              >
                <Text style={s.removeText}>
                  Remove
                </Text>
              </Pressable>

            </View>
          </View>
        );
      })}

      <Pressable
        disabled={disabled}
        onPress={onAdd}
        style={[
          s.addButton,
          editing && !selectedId && s.selectedCard
        ]}
      >
        <Text style={s.addText}>
          + Add New Address
        </Text>
      </Pressable>

    </View>
  );
}

const s = StyleSheet.create({
  root: {
    gap: 12
  },

  heading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forest800,
    fontFamily: font.family
  },

  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.card,
    padding: 16,
    gap: 12
  },

  selectedCard: {
    borderColor: colors.green600,
    backgroundColor: colors.mintSoft
  },

  details: {
    gap: 5
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 6
  },

  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center'
  },

  radioSelected: {
    borderColor: colors.forest800
  },

  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.forest800
  },

  badge: {
    backgroundColor: colors.mint,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4
  },

  badgeText: {
    color: colors.forest800,
    fontSize: 11,
    fontWeight: '700'
  },

  name: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '800',
    fontFamily: font.family
  },

  note: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: font.family
  },

  actions: {
    flexDirection: 'row',
    gap: 22,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line
  },

  editText: {
    color: colors.forest800,
    fontWeight: '700'
  },

  removeText: {
    color: '#B42318',
    fontWeight: '700'
  },

  addButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.green600,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center'
  },

  addText: {
    color: colors.forest800,
    fontWeight: '800',
    fontFamily: font.family
  }
});
