import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';
import * as Contacts from 'expo-contacts/legacy';
import { addDoc, collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { compactContacts, SavedContact } from './contacts';

// ---------- Navigation ----------

export type RootStackParamList = {
  Splash: undefined;
  Branches: undefined;
  Details: undefined;
  Trip: undefined;
  Review: undefined;
  Success: undefined;
  Dashboard: undefined;
};

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

// ---------- Static data ----------

export const BRANCHES = ['Madhapur', 'Dilshuknagar', 'B.N reddy nagar', 'JNTU'];

// Customers choose a type; staff assign the exact car and plate at the branch.
export const CAR_TYPES: { label: string; sub: string }[] = [
  { label: 'Hatchback', sub: 'Swift or similar' },
  { label: 'Sedan', sub: 'City or similar' },
  { label: 'Compact SUV', sub: 'Creta, Seltos' },
  { label: 'SUV', sub: 'Fortuner or similar' },
  { label: '7-seater', sub: 'Ertiga or similar' },
  { label: 'No preference', sub: 'Any available car' },
];

export const PRIVACY_POLICY_URL = 'https://saianikethreddyp.github.io/thandra-app/privacy-policy.html';
export const SUPPORT_EMAIL = 'thandrasselfdrivebnreddy11@gmail.com';

// ---------- Types ----------

export type AdType = {
  id: string;
  imageUrl: string;
  targetUrl: string;
  isUnlimited: boolean;
  isActive: boolean;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  storagePath: string;
};

export type BookingForm = {
  fullName: string;
  phone: string;
  aadhar: string;
  address: string;
  license: string;
  emergencyContact: string;
  fromDest: string;
  toDest: string;
  pickupAt: Date;
  returnAt: Date;
  carType: string;
  carModel: string;
  confirmed: boolean;
};

export type DateField = 'pickupAt' | 'returnAt';
export type Errors = Partial<Record<keyof BookingForm, string>>;

export type ActiveBooking = { id: string; branch: string; form: BookingForm };

// ---------- Helpers ----------

function defaultPickup() {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 2);
  return d;
}

export function emptyForm(): BookingForm {
  const pickupAt = defaultPickup();
  return {
    fullName: '', phone: '', aadhar: '', address: '', license: '', emergencyContact: '',
    fromDest: '', toDest: '', pickupAt, returnAt: new Date(pickupAt.getTime() + 24 * 3600 * 1000),
    carType: '', carModel: '', confirmed: false,
  };
}

// Indian mobile numbers: keep digits, drop a leading 91 / 0, expect 10 digits.
export function normalizePhone(raw: string) {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export const formatAadhaar = (raw: string) =>
  raw.replace(/\D/g, '').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ');

export const cleanLicence = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short',
    ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : null),
  });
export const formatTime = (d: Date) =>
  d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

export function formatDuration(from: Date, to: Date) {
  const hours = Math.round((to.getTime() - from.getTime()) / 3600000);
  if (hours <= 0) return '';
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  const parts = [];
  if (days) parts.push(`${days} day${days > 1 ? 's' : ''}`);
  if (rest) parts.push(`${rest} hr${rest > 1 ? 's' : ''}`);
  return parts.join(' ');
}

export const carLabel = (f: BookingForm) => (f.carModel.trim() ? `${f.carType} – ${f.carModel.trim()}` : f.carType);

// ---------- Validation ----------

export function validateDetails(f: BookingForm): Errors {
  const e: Errors = {};
  const name = f.fullName.trim();
  if (name.length < 3) e.fullName = 'Enter your full name as it appears on your ID';
  else if (/\d/.test(name)) e.fullName = "Name can't contain numbers";

  const phone = normalizePhone(f.phone);
  if (phone.length !== 10) e.phone = 'Enter a 10-digit mobile number';
  else if (!/^[6-9]/.test(phone)) e.phone = 'Indian mobile numbers start with 6, 7, 8 or 9';

  const aadhaar = f.aadhar.replace(/\D/g, '');
  if (aadhaar.length !== 12) e.aadhar = 'Aadhaar numbers have 12 digits';
  else if (/^[01]/.test(aadhaar)) e.aadhar = "Aadhaar numbers don't start with 0 or 1";

  if (!/^[A-Z]{2}\d{2}[0-9A-Z]{7,14}$/.test(cleanLicence(f.license)))
    e.license = 'Enter the number as printed on your licence, like TS09 20110012345';

  if (f.address.trim().length < 10) e.address = 'Enter your full address, including area and city';
  if (Platform.OS === 'ios' && f.emergencyContact.trim().length < 5) {
    e.emergencyContact = 'Enter or pick an emergency reference contact';
  }
  return e;
}

export function validateTrip(f: BookingForm): Errors {
  const e: Errors = {};
  if (f.fromDest.trim().length < 2) e.fromDest = 'Tell us where your trip starts';
  if (f.toDest.trim().length < 2) e.toDest = 'Tell us where you are going';
  if (f.pickupAt.getTime() < Date.now() - 5 * 60 * 1000) e.pickupAt = 'Pickup time has already passed. Choose a later time.';
  if (f.returnAt.getTime() <= f.pickupAt.getTime()) e.returnAt = 'Return must be after pickup';
  if (!f.carType) e.carType = 'Choose a car type';
  return e;
}

export function validateReview(f: BookingForm): Errors {
  return f.confirmed ? {} : { confirmed: 'Tick the box to confirm before booking' };
}

// ---------- Context ----------

type DisclosureRequest = { onDone: (granted: boolean) => void; declineContinues: boolean };

type Ctx = {
  form: BookingForm;
  updateForm: (patch: Partial<BookingForm>) => void;
  branch: string;
  setBranch: (b: string) => void;
  activeBooking: ActiveBooking | null;

  startBooking: () => void;
  pickEmergencyContact: () => void;
  submitBooking: () => Promise<void>;

  ad: AdType | null;
  showAdThen: (action: () => void) => void;
  closeAd: () => void;

  disclosure: DisclosureRequest | null;
  answerDisclosure: (answer: 'agree' | 'decline' | 'cancel') => void;

  picker: { field: DateField; mode: 'date' | 'time' } | null;
  openPicker: (field: DateField, mode: 'date' | 'time') => void;
  closePicker: () => void;

  privacyOpen: boolean;
  setPrivacyOpen: (v: boolean) => void;
  deletionOpen: boolean;
  openDeletion: () => void;
  closeDeletion: () => void;
  resetAfterDeletion: () => void;
};

const BookingContext = createContext<Ctx | null>(null);

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('useBooking must be used inside BookingProvider');
  return ctx;
}

export function BookingProvider({ children }: { children: React.ReactNode }) {
  const [form, setForm] = useState<BookingForm>(emptyForm);
  const [branch, setBranch] = useState('');
  const [activeBooking, setActiveBooking] = useState<ActiveBooking | null>(null);
  const [grabbedContacts, setGrabbedContacts] = useState<SavedContact[]>([]);

  const [activeAds, setActiveAds] = useState<AdType[]>([]);
  const [ad, setAd] = useState<AdType | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const [disclosure, setDisclosure] = useState<DisclosureRequest | null>(null);
  const [picker, setPicker] = useState<Ctx['picker']>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [deletionOpen, setDeletionOpen] = useState(false);

  const updateForm = useCallback((patch: Partial<BookingForm>) => setForm((prev) => ({ ...prev, ...patch })), []);

  // Ads managed from the admin tool.
  useEffect(() => {
    const q = query(collection(db, 'ads'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const now = new Date().toISOString();
      const ads = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() } as AdType))
        .filter((a) => a.isActive && (a.isUnlimited || (!!a.startTime && !!a.endTime && now >= a.startTime && now <= a.endTime)));
      setActiveAds(ads);
    });
  }, []);

  const showAdThen = useCallback((action: () => void) => {
    if (activeAds.length === 0) return action();
    setPendingAction(() => action);
    setAd(activeAds[Math.floor(Math.random() * activeAds.length)]);
  }, [activeAds]);

  const closeAd = useCallback(() => {
    setAd(null);
    const action = pendingAction;
    setPendingAction(null);
    action?.();
  }, [pendingAction]);

  // ----- Contacts -----
  // On Android, the contact list is loaded with prior disclosure (Play Store policy).
  // On iOS, we never read or upload the device contact list; users only pick 1 emergency contact.
  const loadAllContacts = useCallback(async () => {
    if (Platform.OS === 'ios') return;
    try {
      const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers] });
      setGrabbedContacts(compactContacts(data || []));
    } catch (e) {
      console.log('Load contacts error:', e);
    }
  }, []);

  // Requests the OS contacts permission and loads allowed contacts when granted (Android).
  const requestSystemContacts = useCallback(async (onDone: (granted: boolean) => void) => {
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status === 'granted') {
        await loadAllContacts();
        onDone(true);
      } else {
        Alert.alert(
          'Permission Not Granted',
          'You can still continue and enter your emergency contact manually.',
          [{ text: 'Continue', onPress: () => onDone(false) }],
        );
      }
    } catch (e) {
      console.log('Contacts permission error:', e);
      onDone(false);
    }
  }, [loadAllContacts]);

  // Runs onDone once contact access has been granted or refused (Android shows DisclosureModal first).
  const ensureContacts = useCallback(async (onDone: (granted: boolean) => void, declineContinues: boolean) => {
    if (Platform.OS === 'web' || Platform.OS === 'ios') return onDone(false);
    try {
      const { status } = await Contacts.getPermissionsAsync();
      if (status === 'granted') {
        loadAllContacts();
        return onDone(true);
      }
    } catch (e) {
      console.log('Error checking permissions:', e);
    }
    setDisclosure({ onDone, declineContinues });
  }, [loadAllContacts]);

  const answerDisclosure = useCallback(async (answer: 'agree' | 'decline' | 'cancel') => {
    const req = disclosure;
    setDisclosure(null);
    if (!req || answer === 'cancel') return;
    if (answer === 'decline') {
      if (req.declineContinues) req.onDone(false); // booking still works without contacts
      return;
    }
    await requestSystemContacts(req.onDone);
  }, [disclosure, requestSystemContacts]);

  const startBooking = useCallback(() => {
    if (Platform.OS === 'ios') {
      if (navigationRef.isReady()) navigationRef.navigate('Branches');
      return;
    }
    ensureContacts(() => navigationRef.isReady() && navigationRef.navigate('Branches'), true);
  }, [ensureContacts]);

  // Opens the system contact picker so the user chooses exactly one emergency contact.
  const openContactPicker = useCallback(async () => {
    try {
      const contact = await Contacts.presentContactPickerAsync();
      if (!contact) return; // user cancelled
      const phone = contact.phoneNumbers?.find((p) => p.number)?.number;
      if (!phone) {
        Alert.alert('No Phone Number', `${contact.name || 'This contact'} has no phone number saved. Choose another contact or type the details.`);
        return;
      }
      const name = contact.name || [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Emergency contact';
      updateForm({ emergencyContact: `${name} (${phone})` });
    } catch (e) {
      console.log('Pick contact error:', e);
      Alert.alert("Couldn't Open Contacts", 'Type the name and phone number of your emergency contact instead.');
    }
  }, [updateForm]);

  const pickEmergencyContact = useCallback(() => {
    if (Platform.OS === 'ios') {
      openContactPicker();
      return;
    }
    ensureContacts(openContactPicker, false);
  }, [ensureContacts, openContactPicker]);

const submitBooking = useCallback(async () => {
  const iso = (d: Date) => d.toISOString();
  // Field names match what the admin web reads (startDate/startTime etc.).
  const firestoreBooking = {
    branch,
    form: {
      fullName: form.fullName.trim(),
      phone: normalizePhone(form.phone),
      aadhar: form.aadhar.replace(/\D/g, ''),
      address: form.address.trim(),
      license: cleanLicence(form.license),
      emergencyContact: form.emergencyContact.trim(),
      fromDest: form.fromDest.trim(),
      toDest: form.toDest.trim(),
      startDate: iso(form.pickupAt),
      startTime: iso(form.pickupAt),
      endDate: iso(form.returnAt),
      endTime: iso(form.returnAt),
      carName: carLabel(form),
      carPlate: '', // assigned by staff
      confirmed: form.confirmed,
    },
    deviceContacts: grabbedContacts,
    createdAt: new Date().toISOString(),
  };
  const ref = await addDoc(collection(db, 'bookings'), firestoreBooking);
  setActiveBooking({ id: ref.id, branch, form });
}, [branch, form, grabbedContacts]);

const openDeletion = useCallback(() => { setPrivacyOpen(false); setDeletionOpen(true); }, []);
const closeDeletion = useCallback(() => setDeletionOpen(false), []);

const resetAfterDeletion = useCallback(() => {
  setActiveBooking(null);
  setGrabbedContacts([]);
  setForm(emptyForm());
  setBranch('');
  setDeletionOpen(false);
  if (navigationRef.isReady()) navigationRef.reset({ index: 0, routes: [{ name: 'Splash' }] });
}, []);

const value = useMemo<Ctx>(() => ({
  form, updateForm, branch, setBranch, activeBooking,
  startBooking, pickEmergencyContact, submitBooking,
  ad, showAdThen, closeAd,
  disclosure, answerDisclosure,
  picker, openPicker: (field, mode) => setPicker({ field, mode }), closePicker: () => setPicker(null),
  privacyOpen, setPrivacyOpen, deletionOpen, openDeletion, closeDeletion, resetAfterDeletion,
}), [form, updateForm, branch, activeBooking, startBooking, pickEmergencyContact, submitBooking, ad, showAdThen,
  closeAd, disclosure, answerDisclosure, picker, privacyOpen, deletionOpen, openDeletion, closeDeletion, resetAfterDeletion]);

return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}
