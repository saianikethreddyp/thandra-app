import React, { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  carLabel, cleanLicence, formatDate, formatTime, normalizePhone, RootStackParamList, useBooking, validateDetails,
  validateReview, validateTrip,
} from '../booking';
import { Button, Card, Checkbox, ScreenBody, SectionTitle, StepProgress, SummaryRow } from '../ui';
import { space } from '../theme';

export default function ReviewScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Review'>) {
  const { form, updateForm, branch, submitBooking, showAdThen, setPrivacyOpen } = useBooking();
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const inFlight = useRef(false); // blocks a second tap before React re-renders the disabled button

  const reviewErrors = validateReview(form);

  const submit = async () => {
    if (inFlight.current) return;
    setAttempted(true);
    if (reviewErrors.confirmed) return;
    // Earlier steps could have gone stale (e.g. the pickup time passed while the user was here).
    if (Object.keys(validateDetails(form)).length) return navigation.navigate('Details');
    if (Object.keys(validateTrip(form)).length) return navigation.navigate('Trip');

    inFlight.current = true;
    setSubmitting(true);
    try {
      await submitBooking();
      navigation.reset({ index: 1, routes: [{ name: 'Splash' }, { name: 'Success' }] });
      setTimeout(() => showAdThen(() => {}), 500);
    } catch (e: any) {
      console.log('Submit Error:', e);
      Alert.alert("Booking Not Sent", e?.message || "We couldn't save your booking. Check your internet connection and try again.");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const aadhaar = form.aadhar.replace(/\D/g, '');
  const phone = normalizePhone(form.phone);

  return (
    <ScreenBody
      footer={
        <Button
          title={submitting ? 'Booking…' : 'Confirm booking'}
          icon="check"
          loading={submitting}
          onPress={submit}
        />
      }
    >
      <StepProgress step={3} total={3} title="Check and confirm" />

      <SectionTitle first title="Your details" action={<Button title="Edit" variant="link" onPress={() => navigation.navigate('Details')} />} />
      <Card>
        <SummaryRow label="Name" value={form.fullName.trim()} />
        <SummaryRow label="Mobile" value={phone ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : ''} />
        <SummaryRow label="Aadhaar" value={aadhaar ? `XXXX XXXX ${aadhaar.slice(-4)}` : ''} />
        <SummaryRow label="Licence" value={cleanLicence(form.license)} />
        <SummaryRow label="Address" value={form.address.trim()} />
        <SummaryRow label="Emergency" value={form.emergencyContact.trim() || 'Not added'} />
      </Card>

      <SectionTitle title="Your trip" action={<Button title="Edit" variant="link" onPress={() => navigation.navigate('Trip')} />} />
      <Card>
        <SummaryRow label="Branch" value={branch} />
        <SummaryRow label="Route" value={`${form.fromDest.trim()} → ${form.toDest.trim()}`} />
        <SummaryRow label="Pickup" value={`${formatDate(form.pickupAt)}, ${formatTime(form.pickupAt)}`} />
        <SummaryRow label="Return" value={`${formatDate(form.returnAt)}, ${formatTime(form.returnAt)}`} />
        <SummaryRow label="Car" value={carLabel(form)} />
      </Card>

      <Card style={{ marginTop: space.xl, paddingVertical: space.md }}>
        <Checkbox
          checked={form.confirmed}
          onToggle={() => updateForm({ confirmed: !form.confirmed })}
          error={attempted ? reviewErrors.confirmed : undefined}
        >
          I have a valid driving licence and will show it with my Aadhaar at pickup. I agree to pay a security
          deposit, which is refunded in full if the car is returned without damage.
        </Checkbox>
      </Card>

      <Button title="Privacy policy and data rights" variant="link" onPress={() => setPrivacyOpen(true)} style={{ marginTop: space.md }} />
    </ScreenBody>
  );
}
