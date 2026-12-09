import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { carLabel, formatDate, formatTime, RootStackParamList, useBooking } from '../booking';
import { Button, Card, Plate, ScreenBody, SummaryRow } from '../ui';
import { colors, DURATION, EASE, font, radius, shadow, space, type } from '../theme';

// The moment: the booking as a car key tag, the thing the customer collects at the branch.
function KeyTag({ reference, car, branch }: { reference: string; car: string; branch: string }) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: DURATION.enter + 100, easing: EASE, useNativeDriver: true }).start();
  }, []);
  const rotate = enter.interpolate({ inputRange: [0, 1], outputRange: ['-10deg', '-4deg'] });
  const translateY = enter.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] });

  return (
    <Animated.View
      style={[styles.tagWrap, { opacity: enter, transform: [{ translateY }, { rotate }] }]}
      accessible
      accessibilityLabel={`Booking reference ${reference.split('').join(' ')}. ${car} from ${branch}.`}
    >
      <View style={styles.ring} />
      <View style={styles.tag}>
        <View style={styles.eyelet} />
        <Text style={styles.tagBrand}>THANDRA</Text>
        <Text style={styles.tagLabel}>Booking reference</Text>
        <View style={{ marginTop: space.xs }}><Plate text={reference} size="lg" /></View>
        <View style={styles.tagRule}>
          {Array.from({ length: 6 }).map((_, i) => <View key={i} style={styles.tagDash} />)}
        </View>
        <Text style={styles.tagMeta} numberOfLines={1}>{car}</Text>
        <Text style={styles.tagMeta} numberOfLines={1}>{branch}</Text>
      </View>
    </Animated.View>
  );
}

export default function SuccessScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Success'>) {
  const { activeBooking } = useBooking();
  if (!activeBooking) return null;
  const { form, branch, id } = activeBooking;
  const reference = id.slice(-6).toUpperCase();

  return (
    <ScreenBody
      footer={
        <Button
          title="Go to my booking"
          variant="secondary"
          onPress={() => navigation.reset({ index: 1, routes: [{ name: 'Splash' }, { name: 'Dashboard' }] })}
        />
      }
    >
      <KeyTag reference={reference} car={carLabel(form)} branch={branch} />

      <Text style={[type.label, { color: colors.success, marginTop: space.xxl }]}>Booking received</Text>
      <Text style={[type.title, { marginTop: space.xs }]} accessibilityRole="header">Ready to drive</Text>
      <Text style={[type.secondary, { marginTop: space.sm }]}>
        Bring your driving licence and Aadhaar to the branch. The number plate is assigned at pickup.
      </Text>

      <Card style={{ marginTop: space.xl }}>
        <SummaryRow label="Branch" value={branch} />
        <SummaryRow label="Pickup" value={`${formatDate(form.pickupAt)}, ${formatTime(form.pickupAt)}`} />
        <SummaryRow label="Return" value={`${formatDate(form.returnAt)}, ${formatTime(form.returnAt)}`} />
        <SummaryRow label="Car" value={carLabel(form)} />
      </Card>
    </ScreenBody>
  );
}

const RING = 44;
const styles = StyleSheet.create({
  tagWrap: { alignSelf: 'center', alignItems: 'center', marginTop: space.lg },
  // Brushed-steel key ring, drawn as a thick neutral circle
  ring: {
    width: RING, height: RING, borderRadius: RING / 2, borderWidth: 4, borderColor: colors.steel,
    marginBottom: -RING / 2 - 4, zIndex: 2,
  },
  tag: {
    width: 220, backgroundColor: colors.navy, borderRadius: radius.sheet, paddingTop: 40, paddingBottom: space.xl,
    paddingHorizontal: space.xl, ...shadow.float,
    borderWidth: 1, borderColor: colors.hairlineOnDark,
  },
  eyelet: {
    position: 'absolute', top: space.md, alignSelf: 'center', width: 16, height: 16, borderRadius: 8,
    backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.steel,
  },
  tagBrand: { fontFamily: font.semibold, color: colors.onDarkMuted, fontSize: 12, lineHeight: 16, letterSpacing: 2 },
  tagLabel: { fontFamily: font.regular, color: colors.onDarkMuted, fontSize: 13, lineHeight: 20, marginTop: space.lg },
  tagRule: { flexDirection: 'row', gap: space.xs, marginVertical: space.md },
  tagDash: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.gold, opacity: 0.6 },
  tagMeta: { fontFamily: font.regular, color: colors.onDarkSecondary, fontSize: 14, lineHeight: 20 },
});
