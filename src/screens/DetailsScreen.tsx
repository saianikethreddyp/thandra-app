import React, { useRef } from 'react';
import { Platform, Pressable, Text, TextInputInstance, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BookingForm, formatAadhaar, RootStackParamList, useBooking, validateDetails } from '../booking';
import { Button, ICON_SIZE, ScreenBody, SectionTitle, StepProgress, TextField } from '../ui';
import { useStepValidation } from '../useStepValidation';
import { colors, radius, space, type } from '../theme';

const ORDER: (keyof BookingForm)[] = ['fullName', 'phone', 'aadhar', 'license', 'address', 'emergencyContact'];

export default function DetailsScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Details'>) {
  const { form, updateForm, pickEmergencyContact } = useBooking();
  const { errors, touch, attempt, onLayoutFor, scrollRef } = useStepValidation(form, validateDetails, ORDER);

  const phoneRef = useRef<TextInputInstance>(null);
  const aadhaarRef = useRef<TextInputInstance>(null);
  const licenceRef = useRef<TextInputInstance>(null);
  const addressRef = useRef<TextInputInstance>(null);

  const next = () => { if (attempt()) navigation.navigate('Trip'); };

  return (
    <ScreenBody
      scrollRef={scrollRef}
      footer={<Button title="Continue" icon="arrow-right" onPress={next} accessibilityHint="Go to trip details" />}
    >
      <StepProgress step={1} total={3} title="Your details" />
      <Text style={[type.secondary, { marginTop: -space.sm, marginBottom: space.xl }]}>
        Enter these exactly as they appear on your ID. You'll show the originals at pickup.
      </Text>

      <SectionTitle first title="About you" />
      <View onLayout={onLayoutFor('fullName')}>
        <TextField
          label="Full name"
          placeholder="As on your Aadhaar or licence"
          value={form.fullName}
          onChangeText={(t) => updateForm({ fullName: t })}
          onBlur={() => touch('fullName')}
          error={errors.fullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => phoneRef.current?.focus()}
          maxLength={80}
        />
      </View>
      <View onLayout={onLayoutFor('phone')}>
        <TextField
          ref={phoneRef}
          label="Mobile number"
          prefix="+91"
          placeholder="98765 43210"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(t) => updateForm({ phone: t.replace(/[^\d ]/g, '') })}
          onBlur={() => touch('phone')}
          error={errors.phone}
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          onSubmitEditing={() => aadhaarRef.current?.focus()}
          maxLength={14}
        />
      </View>
      <SectionTitle title="ID you'll show at pickup" />
      <View onLayout={onLayoutFor('aadhar')}>
        <TextField
          ref={aadhaarRef}
          label="Aadhaar number"
          mono
          placeholder="1234 5678 9012"
          keyboardType="number-pad"
          value={formatAadhaar(form.aadhar)}
          onChangeText={(t) => updateForm({ aadhar: t.replace(/\D/g, '').slice(0, 12) })}
          onBlur={() => touch('aadhar')}
          error={errors.aadhar}
          returnKeyType="next"
          onSubmitEditing={() => licenceRef.current?.focus()}
          maxLength={14}
        />
      </View>
      <View onLayout={onLayoutFor('license')}>
        <TextField
          ref={licenceRef}
          label="Driving licence number"
          mono
          placeholder="TS09 20110012345"
          value={form.license}
          onChangeText={(t) => updateForm({ license: t.toUpperCase() })}
          onBlur={() => touch('license')}
          error={errors.license}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => addressRef.current?.focus()}
          maxLength={20}
        />
      </View>
      <SectionTitle title="Address and emergency contact" />
      <View onLayout={onLayoutFor('address')}>
        <TextField
          ref={addressRef}
          label="Permanent address"
          placeholder="House no., street, area, city, PIN"
          multiline
          value={form.address}
          onChangeText={(t) => updateForm({ address: t })}
          onBlur={() => touch('address')}
          error={errors.address}
          autoComplete={Platform.OS === 'web' ? undefined : 'street-address'}
          textContentType="fullStreetAddress"
          maxLength={250}
        />
      </View>

      <View onLayout={onLayoutFor('emergencyContact')}>
        <TextField
          label={Platform.OS === 'ios' ? 'Emergency contact' : 'Emergency contact (optional)'}
          placeholder="Name and phone number"
          hint="Someone we can call if there's a problem during your trip"
          value={form.emergencyContact}
          onChangeText={(t) => updateForm({ emergencyContact: t })}
          onBlur={() => touch('emergencyContact')}
          error={errors.emergencyContact}
          maxLength={80}
          right={
            Platform.OS === 'web' ? null : (
              <Pressable
                onPress={pickEmergencyContact}
                accessibilityRole="button"
                accessibilityLabel="Choose emergency contact from your contacts"
                hitSlop={8}
                style={({ pressed }) => [
                  { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.raised, borderRadius: radius.sm, paddingHorizontal: space.sm, minHeight: 32, marginLeft: space.sm },
                  pressed && { backgroundColor: colors.control },
                ]}
              >
                <Feather name="users" size={ICON_SIZE} color={colors.textSecondary} />
                <Text style={[type.label, { fontSize: 13, color: colors.textSecondary, marginLeft: space.xs }]}>Contacts</Text>
              </Pressable>
            )
          }
        />
      </View>
    </ScreenBody>
  );
}
