import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { carLabel, formatDate, formatTime, useBooking } from '../booking';
import { Button, Card, Plate, ScreenBody, SectionTitle } from '../ui';
import { colors, space, type } from '../theme';

export default function DashboardScreen() {
  const { activeBooking, startBooking, openDeletion } = useBooking();

  return (
    <ScreenBody>
      <SectionTitle first title="Current booking" />
      {activeBooking ? (
        <Card>
          <View style={styles.statusRow}>
            <View style={styles.dot} />
            <Text style={[type.label, { color: colors.success }]}>Booking received</Text>
            <View style={{ marginLeft: 'auto' }}><Plate text={activeBooking.id.slice(-6).toUpperCase()} size="sm" /></View>
          </View>
          <Text style={type.title}>{carLabel(activeBooking.form)}</Text>
          <Text style={[type.caption, { marginTop: space.xs }]}>
            {activeBooking.branch} · {formatDate(activeBooking.form.pickupAt)}, {formatTime(activeBooking.form.pickupAt)}
          </Text>

          {/* Route: the gold lane line runs from start to destination */}
          <View style={styles.route}>
            <View style={styles.routeLine}>
              <View style={[styles.stop, { borderColor: colors.textMuted }]} />
              {Array.from({ length: 4 }).map((_, i) => <View key={i} style={styles.laneDash} />)}
              <View style={[styles.stop, { borderColor: colors.goldInk, backgroundColor: colors.goldInk }]} />
            </View>
            <View style={styles.routeText}>
              <Text style={type.body} numberOfLines={1}>{activeBooking.form.fromDest}</Text>
              <Text style={type.body} numberOfLines={1}>{activeBooking.form.toDest}</Text>
            </View>
          </View>
        </Card>
      ) : (
        <Card>
          <Text style={type.secondary}>No bookings on this phone yet</Text>
        </Card>
      )}

      <Button title="Book another car" icon="arrow-right" onPress={startBooking} style={{ marginTop: space.xl }} />
      <Button title="Delete my account and data" variant="danger" onPress={openDeletion} style={{ marginTop: space.md }} />
    </ScreenBody>
  );
}

const STOP = 12;
const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', marginBottom: space.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success, marginRight: space.sm },
  route: { flexDirection: 'row', marginTop: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: colors.hairline },
  routeLine: { width: STOP, alignItems: 'center', paddingVertical: space.xs, gap: space.xs },
  stop: { width: STOP, height: STOP, borderRadius: STOP / 2, borderWidth: 2 },
  laneDash: { width: 3, height: 4, borderRadius: 1, backgroundColor: colors.gold },
  routeText: { flex: 1, marginLeft: space.md, justifyContent: 'space-between' },
});
