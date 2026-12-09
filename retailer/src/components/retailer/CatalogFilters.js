import React, { memo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { styles } from './retailerStyles';

export default memo(function CatalogFilters({ label, options, value, onSelect }) {
  return (
    <View>
      <Text style={styles.filterHeading}>{label.toUpperCase()}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chipScroll}>
        {options.map(option => {
          const selected = option === value;
          return (
            <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }}
              onPress={() => onSelect(option)}
              style={[styles.filter, selected && styles.filterActive]}>
              <Text style={[styles.filterText, selected && styles.white]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});
