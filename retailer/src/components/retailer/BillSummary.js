import React from 'react';
import { View, Text } from 'react-native';
import { colors } from '../../theme';
import { money } from './ProductCard';
import { styles } from './retailerStyles';

export default function BillSummary({ bill, totalQty, freeDeliveryAbove }) {
  const toFree = freeDeliveryAbove - bill.items;
  return (
    <View style={styles.panel}>
      <Text style={styles.sectionTitle}>Bill Summary</Text>

      <View style={styles.between}>
        <Text style={styles.muted}>Items total ({totalQty} kg)</Text>
        <Text style={styles.strong}>{money(bill.items)}</Text>
      </View>

      {bill.gst > 0 ? (
        <>
          <View style={styles.between}>
            <Text style={styles.muted}>CGST</Text>
            <Text style={styles.strong}>{money(bill.gst / 2)}</Text>
          </View>
          <View style={styles.between}>
            <Text style={styles.muted}>SGST</Text>
            <Text style={styles.strong}>{money(bill.gst / 2)}</Text>
          </View>
        </>
      ) : (
        <View style={styles.between}>
          <Text style={styles.muted}>GST (fresh produce – exempt)</Text>
          <Text style={styles.strong}>{money(0)}</Text>
        </View>
      )}

      <View style={styles.between}>
        <Text style={styles.muted}>Delivery charges</Text>
        {bill.delivery === 0
          ? <Text style={[styles.strong, { color: colors.green600 }]}>FREE</Text>
          : <Text style={styles.strong}>{money(bill.delivery)}</Text>}
      </View>

      <View style={styles.between}>
        <Text style={styles.muted}>Packaging &amp; handling</Text>
        <Text style={styles.strong}>{money(bill.packing)}</Text>
      </View>

      {bill.delivery > 0 && (
        <View style={styles.nudge}>
          <Text style={styles.nudgeText}>
            Add {money(toFree)} more to get FREE delivery
          </Text>
        </View>
      )}

      <View style={styles.divider} />
      <View style={styles.between}>
        <Text style={styles.totalLabel}>Grand Total</Text>
        <Text style={styles.productPrice}>{money(bill.total)}</Text>
      </View>
      <Text style={styles.muted}>Inclusive of all taxes · Pay on delivery</Text>
    </View>
  );
}

