import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  BookingForm, CAR_TYPES, formatDate, formatDuration, formatTime, RootStackParamList, useBooking, validateTrip,
} from '../booking';
import { Button, Card, PickerField, ScreenBody, SectionTitle, StepProgress, TextField } from '../ui';
import CarProfile from '../CarProfile';
import { useStepValidation } from '../useStepValidation';
import { colors, font, radius, space, tabular, type } from '../theme';

// One car type: its side profile, name and example models.
function CarCard({ label, sub, selected, onPress }: { label: string; sub: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${sub}`}
      style={({ pressed }) => [styles.car, selected && styles.carOn, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <View style={styles.carArt}>
        <CarProfile type={label} width={112} color={selected ? colors.navy : '#52525B'} glass={selected ? '#C9D3E0' : '#E4E4E7'} tyre="#18181B" />
      </View>
      <Text style={type.label}>{label}</Text>
      <Text style={type.caption}>{sub}</Text>
    </Pressable>
  );
}

const ORDER: (keyof BookingForm)[] = ['fromDest', 'toDest', 'pickupAt', 'returnAt', 'carType'];

export default function TripScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Trip'>) {
  const { form, updateForm, branch, openPicker } = useBooking();
  const { errors, touch, attempt, onLayoutFor, scrollRef } = useStepValidation(form, validateTrip, ORDER);
  const duration = formatDuration(form.pickupAt, form.returnAt);

  const next = () => { if (attempt()) navigation.navigate('Review'); };

  return (
    <ScreenBody scrollRef={scrollRef} footer={<Button title="Review booking" icon="arrow-right" onPress={next} />}>
      <StepProgress step={2} total={3} title="Your trip" />

      <Card style={styles.branchRow}>
        <View style={{ flex: 1 }}>
          <Text style={type.caption}>Pickup branch</Text>
          <Text style={type.heading}>{branch}</Text>
        </View>
        <Button title="Change" variant="link" onPress={() => navigation.navigate('Branches')} />
      </Card>

      <SectionTitle title="Where" />
      <View onLayout={onLayoutFor('fromDest')}>
        <TextField
          label="Starting from"
          placeholder="e.g. Madhapur branch, or your home"
          value={form.fromDest}
          onChangeText={(t) => updateForm({ fromDest: t })}
          onBlur={() => touch('fromDest')}
          error={errors.fromDest}
          autoCapitalize="words"
          maxLength={80}
        />
      </View>
      <View onLayout={onLayoutFor('toDest')}>
        <TextField
          label="Going to"
          placeholder="e.g. Srisailam, Vijayawada"
          value={form.toDest}
          onChangeText={(t) => updateForm({ toDest: t })}
          onBlur={() => touch('toDest')}
          error={errors.toDest}
          autoCapitalize="words"
          maxLength={80}
        />
      </View>

      <SectionTitle title="When" />
      <View onLayout={onLayoutFor('pickupAt')}>
        <Text style={[type.label, styles.rowLabel]}>Pickup</Text>
        <View style={styles.row}>
          <PickerField label="Date" icon="calendar" value={formatDate(form.pickupAt)} onPress={() => openPicker('pickupAt', 'date')} error={!!errors.pickupAt} />
          <PickerField label="Time" icon="clock" value={formatTime(form.pickupAt)} onPress={() => openPicker('pickupAt', 'time')} error={!!errors.pickupAt} style={styles.timeField} />
        </View>
        {errors.pickupAt ? <Text style={styles.error}>{errors.pickupAt}</Text> : null}
      </View>
      <View onLayout={onLayoutFor('returnAt')} style={{ marginTop: space.lg }}>
        <Text style={[type.label, styles.rowLabel]}>Return</Text>
        <View style={styles.row}>
          <PickerField label="Date" icon="calendar" value={formatDate(form.returnAt)} onPress={() => openPicker('returnAt', 'date')} error={!!errors.returnAt} />
          <PickerField label="Time" icon="clock" value={formatTime(form.returnAt)} onPress={() => openPicker('returnAt', 'time')} error={!!errors.returnAt} style={styles.timeField} />
        </View>
        {errors.returnAt ? <Text style={styles.error}>{errors.returnAt}</Text> : null}
      </View>
      {duration ? (
        <Text style={[type.caption, { marginTop: space.md }]} accessibilityLiveRegion="polite">
          Trip length <Text style={[{ color: colors.text, fontFamily: font.medium }, tabular]}>{duration}</Text>
        </Text>
      ) : null}

      <SectionTitle title="Car" />
      <View onLayout={onLayoutFor('carType')} accessibilityRole="radiogroup">
        <View style={styles.chips}>
          {CAR_TYPES.map((c) => (
            <CarCard key={c.label} label={c.label} sub={c.sub} selected={form.carType === c.label} onPress={() => { updateForm({ carType: c.label }); touch('carType'); }} />
          ))}
        </View>
        {errors.carType ? <Text style={styles.error}>{errors.carType}</Text> : null}
      </View>
      <TextField
        label="Preferred model (optional)"
        placeholder="e.g. Creta automatic"
        hint="We'll confirm the exact car and number plate at pickup"
        value={form.carModel}
        onChangeText={(t) => updateForm({ carModel: t })}
        containerStyle={{ marginTop: space.lg }}
        maxLength={60}
      />
    </ScreenBody>
  );
}

const styles = StyleSheet.create({
  branchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  rowLabel: { marginBottom: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  timeField: { flex: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  car: {
    width: '48%', flexGrow: 1, padding: space.md, borderRadius: radius.card, borderWidth: 1.5,
    borderColor: colors.hairline, backgroundColor: colors.surface,
  },
  carOn: { borderColor: colors.goldInk, backgroundColor: colors.goldTint },
  carArt: { height: 48, justifyContent: 'flex-end', marginBottom: space.sm },
  error: { fontFamily: font.regular, color: colors.danger, fontSize: 13, lineHeight: 20, marginTop: space.xs },
});
