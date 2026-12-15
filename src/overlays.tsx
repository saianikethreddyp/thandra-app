import React, { useEffect, useState } from 'react';
import {
  Alert, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { normalizePhone, PRIVACY_POLICY_URL, SUPPORT_EMAIL, useBooking } from './booking';
import { Button, ICON_SIZE, TextField } from './ui';
import { colors, radius, space, type } from './theme';

// All app-wide overlays, drawn above the navigator. Android back closes the topmost one.
export default function Overlays() {
  const b = useBooking();
  const anyOpen = !!(b.ad || b.deletionOpen || b.privacyOpen || b.disclosure || b.picker);

  useEffect(() => {
    if (!anyOpen) return;
    // Registered after the navigator's handler, so it runs first.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (b.ad) b.closeAd();
      else if (b.deletionOpen) b.closeDeletion();
      else if (b.privacyOpen) b.setPrivacyOpen(false);
      else if (b.disclosure) b.answerDisclosure('cancel');
      else if (b.picker) b.closePicker();
      return true;
    });
    return () => sub.remove();
  }, [anyOpen, b]);

  return (
    <>
      {b.picker ? <DatePickerSheet /> : null}
      {b.disclosure ? <DisclosureModal /> : null}
      {b.privacyOpen ? <PrivacyModal /> : null}
      {b.deletionOpen ? <DeletionModal /> : null}
      {b.ad ? <AdModal /> : null}
    </>
  );
}

function Dialog({ children, title, onClose, maxHeight }: { children: React.ReactNode; title: string; onClose?: () => void; maxHeight?: `${number}%` }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.backdrop]} accessibilityViewIsModal>
      <View style={[styles.dialog, maxHeight ? { maxHeight } : null]}>
        <View style={styles.dialogHeader}>
          <Text style={[type.heading, { flex: 1, fontSize: 20, lineHeight: 28 }]} accessibilityRole="header">{title}</Text>
          {onClose ? (
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Feather name="x" size={ICON_SIZE} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  );
}

// ---------- Date / time picker ----------

function DatePickerSheet() {
  const { picker, form, updateForm, closePicker } = useBooking();
  const insets = useSafeAreaInsets();
  if (!picker) return null;
  const { field, mode } = picker;
  const current = form[field];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = field === 'pickupAt' ? today : new Date(new Date(form.pickupAt).setHours(0, 0, 0, 0));

  const apply = (selected: Date) => {
    const next = new Date(current);
    if (mode === 'date') next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    else next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    if (field === 'pickupAt') {
      // Moving pickup keeps the same trip length.
      const length = Math.max(form.returnAt.getTime() - form.pickupAt.getTime(), 3600 * 1000);
      updateForm({ pickupAt: next, returnAt: new Date(next.getTime() + length) });
    } else {
      updateForm({ returnAt: next });
    }
  };

  const picker_ = (
    <DateTimePicker
      value={current}
      mode={mode}
      is24Hour={false}
      minimumDate={mode === 'date' ? minDate : undefined}
      minuteInterval={Platform.OS === 'ios' ? 15 : undefined}
      display={Platform.OS === 'ios' ? (mode === 'date' ? 'inline' : 'spinner') : 'default'}
      themeVariant="light"
      accentColor={colors.navy}
      textColor={colors.text}
      onValueChange={(_e, date) => {
        if (date) apply(date);
        if (Platform.OS === 'android') closePicker();
      }}
      onDismiss={closePicker}
    />
  );

  if (Platform.OS !== 'ios') return picker_; // Android shows its own dialog

  const label = `${field === 'pickupAt' ? 'Pickup' : 'Return'} ${mode}`;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1100 }]} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={closePicker} accessibilityLabel="Close picker" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.sheetHeader}>
          <Text style={type.heading}>{label}</Text>
          <Button title="Done" variant="link" onPress={closePicker} />
        </View>
        <View style={{ alignItems: 'center' }}>{picker_}</View>
      </View>
    </View>
  );
}

// ---------- Contacts disclosure ----------

function DisclosureModal() {
  const { answerDisclosure } = useBooking();
  return (
    <Dialog title="Prominent Disclosure: Contact Access">
      <Text style={[type.secondary, { marginBottom: space.md }]}>
        Please allow contacts
      </Text>
      <Button title="Agree & Continue" onPress={() => answerDisclosure('agree')} />
      <Button title="Not now" variant="link" onPress={() => answerDisclosure('decline')} style={{ marginTop: space.sm }} />
    </Dialog>
  );
}

// ---------- Privacy ----------

function PrivacyModal() {
  const { setPrivacyOpen, openDeletion } = useBooking();
  const h = [type.section, { marginBottom: space.xs }];
  const p = [type.secondary, { fontSize: 14, lineHeight: 20, marginBottom: space.lg }];
  return (
    <Dialog title="Privacy policy and data rights" onClose={() => setPrivacyOpen(false)} maxHeight="85%">
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={h}>1. Information We Collect</Text>
        <Text style={p}>
          Thandra collects user details including Name, Phone, Permanent Address, Aadhaar, Driving License, and Emergency Contact references to facilitate vehicle reservations and rental safety verification under transport regulations.
        </Text>
        <Text style={h}>2. Contacts & Rental Safety</Text>
        <Text style={p}>
          {Platform.OS === 'ios'
            ? 'Thandra only saves the single emergency reference contact you pick or type into your booking form for vehicle safety and emergency outreach. We do not read or upload your address book on iOS, and we never sell, rent, or trade contact data.'
            : 'If you grant contact permission, your device contact list is uploaded to our secure server solely for vehicle rental safety, emergency outreach, and anti-theft verification. Contact access is optional—bookings work if you decline—and we never sell, rent, monetize, or trade contact data with third parties.'}
        </Text>
        <Text style={h}>3. Data Rights & Permanent Deletion</Text>
        <Text style={p}>
          You have the full right to delete your account and personal records at any time. Requests are processed within 7 business days.
        </Text>
        <Button title="View full privacy policy" variant="secondary" icon="external-link" iconPosition="left" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
        <Button title="Request data deletion" variant="danger" onPress={openDeletion} style={{ marginTop: space.md }} />
        <Button
          title="Or request deletion by email"
          variant="link"
          textColor={colors.textMuted}
          onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Data%20Deletion%20Request`)}
          style={{ marginTop: space.xs }}
        />
      </ScrollView>
    </Dialog>
  );
}

// ---------- Data deletion ----------

function DeletionModal() {
  const { form, activeBooking, closeDeletion, resetAfterDeletion } = useBooking();
  const [phone, setPhone] = useState(form.phone || activeBooking?.form.phone || '');
  const [name, setName] = useState(form.fullName || activeBooking?.form.fullName || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Bookings are not linked to accounts, so the app never deletes bookings itself (anyone could
  // type someone else's number); staff verify and delete them.
  const submit = async () => {
    const digits = normalizePhone(phone);
    if (digits.length !== 10) {
      setError('Enter the 10-digit mobile number you used for your bookings.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'deletion_requests'), {
        phone: digits,
        fullName: name.trim(),
        status: 'pending',
        platform: Platform.OS,
        createdAt: new Date().toISOString(),
      });
      resetAfterDeletion();
      Alert.alert(
        'Request Received',
        'Your deletion request has been submitted. All bookings, personal details and uploaded contacts linked to this number will be permanently deleted within 7 business days. We may call this number to confirm the request.',
      );
    } catch (e) {
      console.log('Deletion request error:', e);
      Alert.alert('Request Not Sent', `We couldn't submit your request. Check your internet connection and try again, or email ${SUPPORT_EMAIL}.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[StyleSheet.absoluteFill, { zIndex: 1300 }]}
    >
      <Dialog title="Delete My Data" onClose={submitting ? undefined : closeDeletion}>
        <Text style={[type.secondary, { fontSize: 14, lineHeight: 20, marginBottom: space.lg }]}>
          Enter the mobile number you used for your bookings. We will permanently delete all bookings, personal details (including Aadhaar and licence) and uploaded contacts linked to it within 7 business days.
        </Text>
        <TextField label="Mobile number" prefix="+91" placeholder="98765 43210" keyboardType="phone-pad" value={phone} onChangeText={setPhone} error={error} maxLength={14} />
        <TextField label="Full name (optional)" placeholder="Name used for bookings" value={name} onChangeText={setName} autoCapitalize="words" />
        <Button title={submitting ? 'Submitting…' : 'Submit deletion request'} variant="danger" textColor={colors.surface} style={{ backgroundColor: colors.danger, borderColor: colors.danger }} loading={submitting} onPress={submit} />
      </Dialog>
    </KeyboardAvoidingView>
  );
}

// ---------- Ad interstitial ----------

function AdModal() {
  const { ad, closeAd } = useBooking();
  if (!ad) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.adBackdrop]} accessibilityViewIsModal>
      <View style={{ width: '90%', maxWidth: 520, alignItems: 'flex-end', marginBottom: space.lg }}>
        <Pressable onPress={closeAd} hitSlop={20} accessibilityRole="button" accessibilityLabel="Close ad" style={styles.adClose}>
          <Feather name="x" size={ICON_SIZE + 6} color={colors.navy} />
        </Pressable>
      </View>
      <Pressable
        style={styles.adBox}
        onPress={() => ad.targetUrl && Linking.openURL(ad.targetUrl)}
        accessibilityRole="link"
        accessibilityLabel="Advertisement"
      >
        <Image source={{ uri: ad.imageUrl }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center', padding: space.xl, zIndex: 1200 },
  dialog: { backgroundColor: colors.surface, borderRadius: radius.sheet, padding: space.xl, width: '100%', maxWidth: 440 },
  dialogHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: space.lg },

  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: space.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.xl, paddingRight: space.sm, borderBottomWidth: 1, borderBottomColor: colors.hairline },

  adBackdrop: { backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', zIndex: 9999, elevation: 9999 },
  adClose: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 5, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  adBox: { width: '90%', maxWidth: 520, height: '70%', backgroundColor: '#000', borderRadius: radius.sheet, overflow: 'hidden' },
});
