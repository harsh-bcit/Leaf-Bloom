import React, { memo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { styles } from './retailerStyles';

export default memo(function CatalogFilters({ label, options, value, onSelect }) {
  const mandi = label === 'Mandi';
  return (
    <View>
      <Text style={styles.filterHeading}>{label.toUpperCase()}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chipScroll}>
        {options.map(option => {
          const selected = option === value;
          return (
            <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }}
              onPress={() => onSelect(option)}
              style={[styles.filter, mandi && styles.filterAlt, selected && (mandi ? styles.filterActiveAlt : styles.filterActive)]}>
              <Text style={[styles.filterText, selected && styles.white]}>
                {mandi && option === 'All' ? 'All Mandis' : option}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});
