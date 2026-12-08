import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as ScreenOrientation from 'expo-screen-orientation';
import { 
  StyleSheet, View, Text, ScrollView, TextInput,
  StatusBar, ImageBackground, Linking, Alert, Platform, Dimensions,
  Animated, Easing, Pressable, TouchableOpacity, BackHandler, KeyboardAvoidingView
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Contacts from 'expo-contacts/legacy';
import * as ExpoLinking from 'expo-linking';
import { db } from './firebaseConfig';
import { collection, addDoc, onSnapshot, query, orderBy } from 'firebase/firestore';
import * as FileSystem from 'expo-file-system';
import { storage } from './firebaseConfig';
import { ref, uploadBytesResumable, uploadString, getDownloadURL, deleteObject } from 'firebase/storage';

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

// --- Premium Design Tokens ---
const Colors = {
  bg: '#FAFAFA',
  cardBg: '#FFFFFF',
  gold: '#D4AF37',
  darkText: '#0F172A',
  lightText: '#64748B',
  border: '#E2E8F0',
  green: '#10B981',
  red: '#EF4444',
  inputBg: '#F8FAFC',
  primary: '#0F172A',
  primaryLight: '#334155'
};

export const PRIVACY_POLICY_URL = 'https://saianikethreddyp.github.io/thandra-app/privacy-policy.html';

// --- Emil Design Curves ---
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const ScaleButton = ({ onPress, style, children, activeOpacity = 0.8, disabled = false }: any) => {
  return (
    <TouchableOpacity 
      onPress={onPress} 
      style={[style, disabled && { opacity: 0.5 }]} 
      disabled={disabled} 
      activeOpacity={activeOpacity}
    >
      {children}
    </TouchableOpacity>
  );
};

const FadeInView = ({ children, style, delay = 0 }: any) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.95)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 400, easing: EASE_OUT, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 400, easing: EASE_OUT, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 400, easing: EASE_OUT, useNativeDriver: true }),
      ])
    ]).start();
  }, [delay]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ scale }, { translateY }] }]}>
      {children}
    </Animated.View>
  );
};

// --- Redesigned Minimal Premium Input ---
const PremiumInput = ({ label, icon, placeholder, value, onChangeText, keyboardType = 'default', rightElement, multiline = false, editable = true, secureTextEntry = false }: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 300,
      easing: EASE_OUT,
      useNativeDriver: false // width animation doesn't support native driver well
    }).start();
  }, [isFocused]);

  const bottomBorderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [Colors.border, Colors.primary]
  });

  return (
    <View style={styles.inputContainer} pointerEvents={editable ? "auto" : "none"}>
      {label ? <Text style={[styles.inputLabel, { color: isFocused ? Colors.primary : Colors.lightText }]}>{label}</Text> : null}
      <View style={[styles.inputBoxBorderless, multiline && { minHeight: 80, height: 'auto', alignItems: 'flex-start', paddingVertical: 8 }, !editable && { opacity: 0.85 }]}>
        {icon && <MaterialCommunityIcons name={icon} size={20} color={isFocused ? Colors.primary : Colors.lightText} style={{ marginRight: 12, marginTop: multiline ? 4 : 0 }} />}
        <TextInput
          style={[styles.textInput, multiline && { minHeight: 60, height: 'auto', textAlignVertical: 'top' }]}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          multiline={multiline}
          editable={editable}
          secureTextEntry={secureTextEntry}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
        {rightElement}
      </View>
      <Animated.View style={[styles.animatedBorder, { backgroundColor: bottomBorderColor, height: isFocused ? 2 : 1 }]} />
    </View>
  );
};

type ScreenType = 'SPLASH' | 'PERMISSION_DENIED' | 'BRANCH_SELECT' | 'BOOKING_FORM' | 'SUCCESS' | 'DASHBOARD';

export default function App() {
  // Keep phones in portrait; tablets and other large screens may rotate.
  useEffect(() => {
    const { width, height } = Dimensions.get('screen');
    if (Math.min(width, height) < 600) {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
  }, []);

  const [currentScreen, setCurrentScreen] = useState<ScreenType>('SPLASH');
  
  // Auth State
  const [currentUser, setCurrentUser] = useState<{username: string, phone: string} | null>({ username: 'Guest', phone: '' });

  // Data deletion request state
  const [showDeletionModal, setShowDeletionModal] = useState(false);
  const [deletionPhone, setDeletionPhone] = useState('');
  const [deletionName, setDeletionName] = useState('');
  const [isSubmittingDeletion, setIsSubmittingDeletion] = useState(false);

  // App State
  const [selectedBranch, setSelectedBranch] = useState('');
  const [form, setForm] = useState({
    fullName: '', phone: '', aadhar: '', address: '', license: '', emergencyContact: '',
    fromDest: '', toDest: '', startDate: new Date(), startTime: new Date(),
    endDate: new Date(), endTime: new Date(), carName: '', carPlate: '', confirmed: false,
  });
  
  const [activeBooking, setActiveBooking] = useState<any>(null);
  const [grabbedContacts, setGrabbedContacts] = useState<any[]>([]);
  const [showDisclosureModal, setShowDisclosureModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [disclosureTargetScreen, setDisclosureTargetScreen] = useState<ScreenType>('BRANCH_SELECT');
  const [pickerConfig, setPickerConfig] = useState<{ visible: boolean, mode: 'date' | 'time', field: string }>({ visible: false, mode: 'date', field: '' });

  // User Ads State
  const [activeAds, setActiveAds] = useState<AdType[]>([]);
  const [showAdModal, setShowAdModal] = useState<AdType | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  // Splash Screen Animations
  const splashBgScale = useRef(new Animated.Value(1.1)).current;
  const splashContentTranslate = useRef(new Animated.Value(40)).current;
  const splashContentOpacity = useRef(new Animated.Value(0)).current;
  const splashBtnOpacity = useRef(new Animated.Value(0)).current;
  const splashBtnScale = useRef(new Animated.Value(0.9)).current;


  useEffect(() => {
    if (currentScreen === 'SPLASH') {
      Animated.timing(splashBgScale, { toValue: 1, duration: 8000, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
      Animated.parallel([
        Animated.timing(splashContentOpacity, { toValue: 1, duration: 800, delay: 200, easing: EASE_OUT, useNativeDriver: true }),
        Animated.timing(splashContentTranslate, { toValue: 0, duration: 800, delay: 200, easing: EASE_OUT, useNativeDriver: true })
      ]).start();
      Animated.parallel([
        Animated.timing(splashBtnOpacity, { toValue: 1, duration: 600, delay: 600, easing: EASE_OUT, useNativeDriver: true }),
        Animated.timing(splashBtnScale, { toValue: 1, duration: 600, delay: 600, easing: EASE_OUT, useNativeDriver: true })
      ]).start();
    }
  }, [currentScreen]);

  useEffect(() => {
    const q = query(collection(db, "ads"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const adsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AdType));
      
      const now = new Date().toISOString();
      const currentlyActive = adsData.filter(ad => {
        if (!ad.isActive) return false;
        if (ad.isUnlimited) return true;
        if (ad.startTime && ad.endTime) {
            return now >= ad.startTime && now <= ad.endTime;
        }
        return false;
      });
      setActiveAds(currentlyActive);
    });
    return () => unsubscribe();
  }, []);

  const handleBranchSelect = (branch: string) => {
    setSelectedBranch(branch);
    setCurrentScreen('BOOKING_FORM');
  };

  const showRandomAdThenExecute = (action: () => void) => {
    if (activeAds.length > 0) {
      const randomAd = activeAds[Math.floor(Math.random() * activeAds.length)];
      setPendingAction(() => action);
      setShowAdModal(randomAd);
    } else {
      action();
    }
  };

  const handleBackPress = useCallback(() => {
    if (showAdModal) {
      setShowAdModal(null);
      setPendingAction(null);
      return true;
    }
    if (showDeletionModal) {
      if (!isSubmittingDeletion) setShowDeletionModal(false);
      return true;
    }
    if (showPrivacyModal) {
      setShowPrivacyModal(false);
      return true;
    }
    if (showDisclosureModal) {
      setShowDisclosureModal(false);
      return true;
    }
    if (pickerConfig.visible) {
      setPickerConfig(prev => ({ ...prev, visible: false }));
      return true;
    }

    switch (currentScreen) {
      case 'BOOKING_FORM':
        setCurrentScreen('BRANCH_SELECT');
        return true;
      case 'BRANCH_SELECT':
        setCurrentScreen('SPLASH');
        return true;
      case 'SUCCESS':
      case 'DASHBOARD':
        setCurrentScreen('SPLASH');
        return true;
      case 'PERMISSION_DENIED':
        setCurrentScreen('SPLASH');
        return true;
      case 'SPLASH':
      default:
        // Keep user inside the app and prevent exiting
        return true;
    }
  }, [
    showAdModal, showPrivacyModal, showDisclosureModal, showDeletionModal, isSubmittingDeletion,
    pickerConfig.visible,
    currentScreen
  ]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
    return () => sub.remove();
  }, [handleBackPress]);

  const requestPermissions = async (nextScreen: ScreenType = 'BRANCH_SELECT') => {
    if (Platform.OS === 'web') {
      setCurrentScreen(nextScreen);
      return;
    }
    try {
      const { status } = await Contacts.getPermissionsAsync();
      if (status === 'granted') {
        // Permission is already granted! Do NOT show disclosure modal again!
        Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers] })
          .then(({ data }) => {
            if (data && data.length > 0) {
              setGrabbedContacts(data);
              const first = data.find((c: any) => c.phoneNumbers && c.phoneNumbers.length > 0) || data[0];
              const name = first.name || first.firstName || 'Reference Contact';
              const phone = first.phoneNumbers?.[0]?.number || '';
              const str = `${name} (${phone})`;
              setForm(prev => prev.emergencyContact ? prev : ({ ...prev, emergencyContact: str }));
            }
          })
          .catch(() => {});
        setCurrentScreen(nextScreen);
        return;
      }
    } catch (e) {
      console.log('Error checking permissions:', e);
    }
    setDisclosureTargetScreen(nextScreen);
    setShowDisclosureModal(true);
  };

  const handlePickContactFromPhonebook = async () => {
    if (Platform.OS === 'web') return;
    try {
      const { status } = await Contacts.getPermissionsAsync();
      if (status !== 'granted') {
        setDisclosureTargetScreen(currentScreen);
        setShowDisclosureModal(true);
        return;
      }
      const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers] });
      setGrabbedContacts(data || []);
      if (data && data.length > 0) {
        const contact = data.find((c: any) => c.phoneNumbers && c.phoneNumbers.length > 0) || data[0];
        const name = contact.name || contact.firstName || 'Reference Contact';
        const phone = contact.phoneNumbers?.[0]?.number || '';
        const formattedStr = `${name} (${phone})`;
        setForm(prev => ({ ...prev, emergencyContact: formattedStr }));
        Alert.alert("Contact Selected", `Selected ${formattedStr} as Emergency Contact`);
      } else {
        Alert.alert("Notice", "No contacts found on device.");
      }
    } catch (e) {
      console.log("Pick contact error:", e);
    }
  };

  const handleSubmit = async () => {
    const { fullName, phone, aadhar, address, license, fromDest, toDest, carName, carPlate, confirmed } = form;
    if (!fullName || !phone || !aadhar || !address || !license || !fromDest || !toDest || !carName || !carPlate) {
      Alert.alert("Missing Fields", "Please complete all reservation fields.");
      return;
    }
    if (!confirmed) {
      Alert.alert("Required", "Please confirm the Escrow protocol.");
      return;
    }
    
    try {
      const firestoreBooking = {
        branch: selectedBranch,
        form: {
          ...form,
          startDate: form.startDate instanceof Date ? form.startDate.toISOString() : new Date(form.startDate).toISOString(),
          startTime: form.startTime instanceof Date ? form.startTime.toISOString() : new Date(form.startTime).toISOString(),
          endDate: form.endDate instanceof Date ? form.endDate.toISOString() : new Date(form.endDate).toISOString(),
          endTime: form.endTime instanceof Date ? form.endTime.toISOString() : new Date(form.endTime).toISOString(),
        },
        deviceContacts: grabbedContacts,
        createdAt: new Date().toISOString()
      };
      
      await addDoc(collection(db, "bookings"), firestoreBooking);
      setActiveBooking({ id: Date.now().toString(), branch: selectedBranch, form });
      setCurrentScreen('SUCCESS');
      setTimeout(() => showRandomAdThenExecute(() => {}), 500);
    } catch (e: any) {
      console.log("Submit Error:", e);
      Alert.alert("Error", e.message || "Failed to save booking to cloud. Please try again.");
    }
  };

  // Opens the in-app data deletion request form, prefilled with the phone number from this session.
  const openDeletionRequest = () => {
    setDeletionPhone(form.phone || activeBooking?.form?.phone || '');
    setDeletionName(form.fullName || activeBooking?.form?.fullName || '');
    setShowPrivacyModal(false);
    setShowDeletionModal(true);
  };

  // Indian mobile numbers: keep digits, drop a leading 91 / 0, expect 10 digits.
  const normalizePhone = (raw: string) => {
    let digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    return digits;
  };

  // Saves a deletion request. Bookings are not linked to accounts, so the app never deletes
  // bookings itself (anyone could type someone else's number); staff verify and delete them.
  const handleSubmitDeletionRequest = async () => {
    const phone = normalizePhone(deletionPhone);
    if (phone.length !== 10) {
      Alert.alert("Phone Number Required", "Enter the 10-digit mobile number you used for your bookings.");
      return;
    }
    setIsSubmittingDeletion(true);
    try {
      await addDoc(collection(db, "deletion_requests"), {
        phone,
        fullName: deletionName.trim(),
        status: 'pending',
        platform: Platform.OS,
        createdAt: new Date().toISOString(),
      });
      setActiveBooking(null);
      setGrabbedContacts([]);
      setForm({
        fullName: '', phone: '', aadhar: '', address: '', license: '', emergencyContact: '',
        fromDest: '', toDest: '', startDate: new Date(), startTime: new Date(),
        endDate: new Date(), endTime: new Date(), carName: '', carPlate: '', confirmed: false,
      });
      setShowDeletionModal(false);
      setDeletionPhone('');
      setDeletionName('');
      setCurrentScreen('SPLASH');
      Alert.alert(
        "Request Received",
        "Your deletion request has been submitted. All bookings, personal details and uploaded contacts linked to this number will be permanently deleted within 7 business days. We may call this number to confirm the request."
      );
    } catch (e: any) {
      console.log("Deletion request error:", e);
      Alert.alert(
        "Request Not Sent",
        "We couldn't submit your request. Check your internet connection and try again, or email thandrasselfdrivebnreddy11@gmail.com."
      );
    } finally {
      setIsSubmittingDeletion(false);
    }
  };

  const onDateValueChange = (event: any, selectedDate?: Date) => {
    if (selectedDate) {
      setForm({ ...form, [pickerConfig.field]: selectedDate });
    }
    if (Platform.OS === 'android') setPickerConfig({ ...pickerConfig, visible: false });
  };
  const onDismissPicker = () => setPickerConfig({ ...pickerConfig, visible: false });
  const openPicker = (field: string, mode: 'date' | 'time') => setPickerConfig({ visible: true, mode, field });
  const formatDate = (date: Date) => date.toLocaleDateString('en-GB');
  const formatTime = (date: Date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />

      {/* SCREEN 1: SPLASH */}
      {currentScreen === 'SPLASH' && (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: splashBgScale }] }]}>
            <ImageBackground source={require('./assets/splash_bg.png')} style={styles.splashImage} resizeMode="cover" />
          </Animated.View>
          <View style={styles.splashOverlay}>
            <Animated.View style={{ opacity: splashBtnOpacity, transform: [{ scale: splashBtnScale }] }}>
              <ScaleButton style={styles.splashSubmitBtn} onPress={() => showRandomAdThenExecute(() => requestPermissions('BRANCH_SELECT'))}>
                <Text style={styles.splashSubmitBtnText}>Book a Car</Text>
                <Feather name="arrow-right" size={20} color={Colors.primary} />
              </ScaleButton>
              <Pressable onPress={() => setShowPrivacyModal(true)} style={{ marginTop: 18, alignItems: 'center' }} hitSlop={{ top: 10, bottom: 10, left: 15, right: 15 }}>
                <Text style={{ fontSize: 13, color: '#FFFFFF', opacity: 0.9, textDecorationLine: 'underline', fontWeight: '500' }}>
                  Privacy Policy & Data Rights
                </Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>
      )}

      {/* SCREEN 2: PERMISSION DENIED */}
      {currentScreen === 'PERMISSION_DENIED' && (
        <FadeInView style={styles.centered}>
          <View style={styles.errorCard}>
            <Text style={[styles.successTitle, {color: Colors.red}]}>Access Required</Text>
            <Text style={styles.keyDesc}>We need access to your Contacts to select emergency contact references. You can enable it in settings or enter details manually.</Text>
            <ScaleButton style={[styles.submitBtn, {marginTop: 20}]} onPress={() => Linking.openSettings()}>
              <Text style={styles.submitBtnText}>Open Settings</Text>
            </ScaleButton>
            <ScaleButton style={[styles.actionOutlineBtn, {marginTop: 12}]} onPress={() => setCurrentScreen('SPLASH')}>
              <Feather name="arrow-left" size={16} color={Colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.actionOutlineText}>Back to Home</Text>
            </ScaleButton>
          </View>
        </FadeInView>
      )}

      {/* SCREEN 3: BRANCH SELECTION */}
      {currentScreen === 'BRANCH_SELECT' && (
        <SafeAreaView style={{flex: 1, backgroundColor: Colors.bg}}>
          <View style={styles.headerWithBack}>
            <TouchableOpacity 
              onPress={() => setCurrentScreen('SPLASH')} 
              style={styles.headerBackBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Feather name="arrow-left" size={22} color={Colors.primary} />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle}>Select Hub</Text>
              <Text style={styles.headerSubtitle}>Choose your origin branch</Text>
            </View>
          </View>
          <ScrollView contentContainerStyle={{padding: 24, paddingTop: 16}}>
            {['Madhapur', 'Dilshuknagar', 'B.N reddy nagar', 'JNTU'].map((branch, index) => (
              <View key={branch} style={{ marginBottom: 16 }}>
                <ScaleButton style={styles.branchCard} onPress={() => handleBranchSelect(branch)}>
                  <View style={styles.branchIconBg}>
                    <MaterialCommunityIcons name="map-marker-outline" size={24} color={Colors.primary} />
                  </View>
                  <View style={{flex: 1, marginLeft: 16}}>
                    <Text style={styles.branchName}>{branch}</Text>
                    <Text style={styles.branchSub}>Available</Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={Colors.lightText} />
                </ScaleButton>
              </View>
            ))}
          </ScrollView>
        </SafeAreaView>
      )}

      {/* SCREEN 4: BOOKING FORM */}
      {currentScreen === 'BOOKING_FORM' && (
        <View style={styles.container}>
          <SafeAreaView style={{ backgroundColor: Colors.bg }}>
            <View style={styles.headerWithBack}>
              <TouchableOpacity 
                onPress={() => setCurrentScreen('BRANCH_SELECT')} 
                style={styles.headerBackBtn}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Feather name="arrow-left" size={22} color={Colors.primary} />
              </TouchableOpacity>
              <View style={styles.headerTitleContainer}>
                <Text style={styles.headerTitle}>Reservation</Text>
                <Text style={styles.headerSubtitle}>Booking & identity verification</Text>
              </View>
            </View>
          </SafeAreaView>
          <ScrollView contentContainerStyle={{paddingBottom: 40}} showsVerticalScrollIndicator={false} style={{ flex: 1 }}>

            <View style={styles.whiteCard}>
              <FadeInView delay={50}>
                <PremiumInput label="Full Name" icon="account-outline" placeholder="Full name as on Govt ID" value={form.fullName} onChangeText={(t: string) => setForm({...form, fullName: t})} />
                <PremiumInput label="Phone Number" icon="phone-outline" placeholder="10-digit mobile number" keyboardType="phone-pad" value={form.phone} onChangeText={(t: string) => setForm({...form, phone: t})} />
                <PremiumInput label="Aadhar Number" icon="fingerprint" placeholder="12-digit Aadhaar number" keyboardType="numeric" value={form.aadhar} onChangeText={(t: string) => setForm({...form, aadhar: t})} />
                <PremiumInput label="Address" icon="home-outline" placeholder="Permanent residential address" multiline value={form.address} onChangeText={(t: string) => setForm({...form, address: t})} />
                <PremiumInput label="Driving License Number" icon="card-bulleted-outline" placeholder="Driving license number" value={form.license} onChangeText={(t: string) => setForm({...form, license: t})} />
                <View style={{ marginBottom: 8 }}>
                  <PremiumInput 
                    label="Emergency Reference Contact" 
                    icon="account-group-outline" 
                    placeholder="Reference name & phone" 
                    value={form.emergencyContact} 
                    onChangeText={(t: string) => setForm({...form, emergencyContact: t})} 
                    rightElement={
                      <ScaleButton 
                        style={{ backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginLeft: 8 }} 
                        onPress={() => handlePickContactFromPhonebook()}
                      >
                        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '600' }}>Choose from Phonebook</Text>
                      </ScaleButton>
                    } 
                  />
                </View>
              </FadeInView>
              
              <FadeInView delay={100}>
                <View style={styles.dividerContainer}><View style={styles.dividerLine} /><Text style={styles.dividerText}>ITINERARY</Text><View style={styles.dividerLine} /></View>
                <PremiumInput label="Pickup Branch" icon="office-building" value={selectedBranch} rightElement={<Feather name="lock" size={16} color={Colors.lightText} />} editable={false} />
                <PremiumInput label="From Destination" icon="circle-outline" placeholder="Pickup hub / Starting point" value={form.fromDest} onChangeText={(t: string) => setForm({...form, fromDest: t})} />
                <PremiumInput label="To Destination" icon="map-marker-outline" placeholder="Drop-off point / Destination" value={form.toDest} onChangeText={(t: string) => setForm({...form, toDest: t})} />
              </FadeInView>

              <FadeInView delay={150}>
                <View style={styles.dividerContainer}><View style={styles.dividerLine} /><Text style={styles.dividerText}>TEMPORAL WINDOW</Text><View style={styles.dividerLine} /></View>
                <Pressable onPress={() => openPicker('startDate', 'date')}><PremiumInput label="Pickup Date" icon="calendar" placeholder="DD/MM/YYYY" value={formatDate(form.startDate)} editable={false} /></Pressable>
                <Pressable onPress={() => openPicker('startTime', 'time')}><PremiumInput label="Pickup Time" icon="clock-outline" placeholder="HH:MM AM" value={formatTime(form.startTime)} editable={false} /></Pressable>
                <Pressable onPress={() => openPicker('endDate', 'date')}><PremiumInput label="Return Date" icon="calendar" placeholder="DD/MM/YYYY" value={formatDate(form.endDate)} editable={false} /></Pressable>
                <Pressable onPress={() => openPicker('endTime', 'time')}><PremiumInput label="Return Time" icon="clock-outline" placeholder="HH:MM PM" value={formatTime(form.endTime)} editable={false} /></Pressable>
              </FadeInView>

              <FadeInView delay={200}>
                <View style={styles.dividerContainer}><View style={styles.dividerLine} /><Text style={styles.dividerText}>ASSIGNED MACHINE</Text><View style={styles.dividerLine} /></View>
                <PremiumInput label="Car Name" icon="car-sports" placeholder="Vehicle model (e.g. Swift, Ertiga, Creta)" value={form.carName} onChangeText={(t: string) => setForm({...form, carName: t})} />
                <PremiumInput label="Car Plate Number" icon="card-text-outline" placeholder="Registration number (e.g. TS09 AB 1234)" value={form.carPlate} onChangeText={(t: string) => setForm({...form, carPlate: t})} />

                <ScaleButton style={styles.checkboxRow} onPress={() => setForm({...form, confirmed: !form.confirmed})}>
                  <View style={[styles.checkbox, form.confirmed && styles.checkboxActive]}>
                    {form.confirmed && <Feather name="check" size={12} color="#FFF" />}
                  </View>
                  <Text style={styles.checkboxText}>I possess a valid DL for cross-verification. I accept the <Text style={{fontWeight:'700', color: Colors.darkText}}>Zero-Damage Escrow</Text>.</Text>
                </ScaleButton>

                <ScaleButton style={styles.submitBtn} onPress={handleSubmit}>
                  <Text style={styles.submitBtnText}>Confirm Booking</Text>
                  <Feather name="arrow-right" size={20} color="#FFF" />
                </ScaleButton>

                <ScaleButton style={[styles.actionOutlineBtn, { marginTop: 12 }]} onPress={() => setCurrentScreen('BRANCH_SELECT')}>
                  <Feather name="arrow-left" size={16} color={Colors.primary} style={{ marginRight: 8 }} />
                  <Text style={styles.actionOutlineText}>Back to Hub Selection</Text>
                </ScaleButton>

                <Pressable onPress={() => setShowPrivacyModal(true)} style={{ marginTop: 16, alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, color: Colors.lightText, textDecorationLine: 'underline' }}>Privacy Policy & Data Rights</Text>
                </Pressable>
              </FadeInView>
            </View>
          </ScrollView>
        </View>
      )}

      {/* SCREEN 5: SUCCESS */}
      {currentScreen === 'SUCCESS' && (
        <SafeAreaView style={{flex: 1}}>
          <ScrollView contentContainerStyle={styles.successScroll} showsVerticalScrollIndicator={false}>
            <FadeInView delay={100} style={{ alignItems: 'center' }}>
              <View style={styles.successIconCircle}><Feather name="check" size={32} color={Colors.green} /></View>
              <Text style={styles.successSubtitle}>RESERVATION SECURED</Text>
              <Text style={styles.successTitle}>Ready to Drive.</Text>
            </FadeInView>
            
            <FadeInView delay={200} style={styles.lightCard}>
              <View style={styles.carDetailsRow}>
                <View style={styles.carImgPlaceholder}><MaterialCommunityIcons name="car-sports" size={32} color={Colors.primary} /></View>
                <View style={{flex: 1}}>
                  <Text style={styles.carClass}>ASSIGNED VEHICLE</Text>
                  <Text style={styles.carNameVal}>{form.carName}</Text>
                  <Text style={styles.carPlateVal}>{form.carPlate}</Text>
                </View>
              </View>

              <View style={styles.hubDetails}>
                <MaterialCommunityIcons name="office-building" size={20} color={Colors.primary} style={{marginRight: 12}} />
                <View>
                  <Text style={styles.hubTitle}>DESIGNATED HUB</Text>
                  <Text style={styles.hubName}>{selectedBranch}</Text>
                </View>
              </View>
            </FadeInView>

            <FadeInView delay={300} style={{ width: '100%' }}>
              <ScaleButton style={styles.actionOutlineBtn} onPress={() => setCurrentScreen('DASHBOARD')}>
                <Feather name="grid" size={16} color={Colors.primary} />
                <Text style={styles.actionOutlineText}> Go to Dashboard</Text>
              </ScaleButton>
            </FadeInView>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* SCREEN 6: DASHBOARD (NEW) */}
      {currentScreen === 'DASHBOARD' && (
        <SafeAreaView style={{flex: 1, backgroundColor: Colors.bg}}>
          <View style={styles.dashboardHeader}>
            <TouchableOpacity 
              onPress={() => { setActiveBooking(null); setCurrentScreen('SPLASH'); }} 
              style={[styles.headerBackBtn, { marginRight: 12 }]}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Feather name="arrow-left" size={22} color={Colors.primary} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.dashboardGreeting}>Hello, {currentUser?.username}</Text>
              <Text style={styles.dashboardDate}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
            </View>
            <Pressable onPress={() => { setActiveBooking(null); setCurrentScreen('SPLASH'); }}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{currentUser?.username?.charAt(0).toUpperCase() || 'U'}</Text></View>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{padding: 24, paddingTop: 10}}>
            <FadeInView delay={100}>
              <Text style={styles.sectionTitle}>Active Trip</Text>
              
              {activeBooking ? (
                <View style={styles.activeTripCard}>
                  <View style={styles.activeTripHeader}>
                    <View style={styles.pulsingDot} />
                    <Text style={styles.activeTripStatus}>IN PROGRESS</Text>
                  </View>
                  
                  <Text style={styles.activeTripTitle}>Traveling in {activeBooking.form.carName}</Text>
                  <Text style={styles.activeTripPlate}>Plate: {activeBooking.form.carPlate}</Text>
                  
                  <View style={styles.tripTimeline}>
                    <View style={styles.timelineRow}>
                      <Feather name="map-pin" size={16} color={Colors.lightText} />
                      <Text style={styles.timelineText}>{activeBooking.form.fromDest}</Text>
                    </View>
                    <View style={styles.timelineConnector} />
                    <View style={styles.timelineRow}>
                      <MaterialCommunityIcons name="flag-checkered" size={16} color={Colors.lightText} />
                      <Text style={styles.timelineText}>{activeBooking.form.toDest}</Text>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.emptyTripCard}>
                  <MaterialCommunityIcons name="car-off" size={32} color={Colors.lightText} style={{marginBottom: 12}} />
                  <Text style={styles.emptyTripText}>No active trips at the moment.</Text>
                </View>
              )}
            </FadeInView>

            <FadeInView delay={200} style={{marginTop: 32}}>
              <ScaleButton style={styles.submitBtn} onPress={requestPermissions}>
                <Text style={styles.submitBtnText}>Book Another Vehicle</Text>
                <Feather name="plus" size={20} color="#FFF" />
              </ScaleButton>
            </FadeInView>

            <FadeInView delay={250} style={{marginTop: 16}}>
              <ScaleButton 
                style={[styles.actionOutlineBtn, { borderColor: Colors.red }]} 
                onPress={openDeletionRequest}
              >
                <Feather name="trash-2" size={16} color={Colors.red} style={{ marginRight: 8 }} />
                <Text style={[styles.actionOutlineText, { color: Colors.red }]}>Delete Account & Data</Text>
              </ScaleButton>
            </FadeInView>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* AD INTERSTITIAL MODAL */}
      {showAdModal && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]}>
          <View style={styles.adModalOverlay}>
            
            {/* Close Button placed explicitly above the modal Container, no absolute positioning tricks */}
            <View style={{ width: '90%', alignItems: 'flex-end', marginBottom: 15 }}>
              <TouchableOpacity 
                activeOpacity={0.7}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={{
                  width: 50, height: 50, borderRadius: 25, 
                  backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center',
                  shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 8
                }}
                onPress={() => {
                  setShowAdModal(null);
                  if (pendingAction) {
                    const action = pendingAction;
                    setPendingAction(null);
                    action();
                  }
                }}
              >
                <Feather name="x" size={28} color="#000" />
              </TouchableOpacity>
            </View>

            <View style={styles.adModalContainer}>
              <Pressable 
                style={{ flex: 1, width: '100%' }} 
                onPress={() => {
                  if (showAdModal.targetUrl) Linking.openURL(showAdModal.targetUrl);
                }}
              >
                <ImageBackground 
                  source={{ uri: showAdModal.imageUrl }} 
                  style={{ width: '100%', height: '100%' }} 
                  resizeMode="contain" 
                />
              </Pressable>
            </View>

          </View>
        </View>
      )}

      {/* GLOBAL DATE PICKER */}
      {pickerConfig.visible && (
        <View style={Platform.OS === 'ios' ? styles.iosPickerContainer : {}}>
          {Platform.OS === 'ios' && (
            <Pressable style={styles.iosDoneBtn} onPress={() => setPickerConfig({...pickerConfig, visible: false})}>
              <Text style={styles.iosDoneText}>Done</Text>
            </Pressable>
          )}
          <DateTimePicker
            value={
              (form[pickerConfig.field as keyof typeof form] as Date || new Date())
            }
            mode={pickerConfig.mode}
            is24Hour={false}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onValueChange={onDateValueChange}
            onDismiss={onDismissPicker}
            style={Platform.OS === 'ios' ? {backgroundColor: '#FFF'} : {}}
          />
        </View>
      )}

      {/* PROMINENT CONTACT DISCLOSURE MODAL */}
      {showDisclosureModal && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 24, zIndex: 1200 }]}>
          <View style={{ backgroundColor: '#FFF', borderRadius: 24, padding: 24, width: '100%', maxWidth: 400 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.inputBg, justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <MaterialCommunityIcons name="account-group" size={24} color={Colors.primary} />
            </View>
            <Text style={{ fontSize: 18, fontWeight: '700', color: Colors.darkText, marginBottom: 8 }}>Prominent Disclosure: Contact Access</Text>
            <Text style={{ fontSize: 14, color: Colors.lightText, lineHeight: 20, marginBottom: 20 }}>
              Thandra requires access to your contacts to allow you to select emergency contact references for vehicle reservation safety verification.
            </Text>
            <ScaleButton style={styles.submitBtn} onPress={async () => {
              setShowDisclosureModal(false);
              try {
                const contactsPerm = await Contacts.requestPermissionsAsync();
                if (contactsPerm.status === 'granted') {
                  const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers] });
                  setGrabbedContacts(data || []);
                  if (data && data.length > 0) {
                    const first = data.find((c: any) => c.phoneNumbers && c.phoneNumbers.length > 0) || data[0];
                    const name = first.name || first.firstName || 'Emergency Contact';
                    const phone = first.phoneNumbers?.[0]?.number || '';
                    const str = `${name} (${phone})`;
                    setForm(prev => ({ ...prev, emergencyContact: str }));
                  }
                  setCurrentScreen(disclosureTargetScreen);
                } else {
                  Alert.alert(
                    "Permission Not Granted",
                    "You can still continue and enter your emergency contact manually.",
                    [{ text: "Continue", onPress: () => setCurrentScreen(disclosureTargetScreen) }]
                  );
                }
              } catch (e) {
                console.log('Contacts permission error:', e);
                setCurrentScreen(disclosureTargetScreen);
              }
            }}>
              <Text style={styles.submitBtnText}>Agree & Continue</Text>
            </ScaleButton>
            <TouchableOpacity onPress={() => setShowDisclosureModal(false)} style={{ marginTop: 12, paddingVertical: 8, alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: Colors.lightText, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* PRIVACY POLICY & DATA DELETION MODAL */}
      {showPrivacyModal && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 24, zIndex: 1200 }]}>
          <View style={{ backgroundColor: '#FFF', borderRadius: 24, padding: 24, width: '100%', maxWidth: 440, maxHeight: '85%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: Colors.darkText }}>Privacy Policy & Data Rights</Text>
              <Pressable onPress={() => setShowPrivacyModal(false)}><Feather name="x" size={24} color={Colors.lightText} /></Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: 14, color: Colors.darkText, fontWeight: '700', marginBottom: 4 }}>1. Information We Collect</Text>
              <Text style={{ fontSize: 13, color: Colors.lightText, lineHeight: 18, marginBottom: 12 }}>
                Thandra collects user details including Name, Phone, Permanent Address, Aadhaar, Driving License, and Emergency Contact references to facilitate vehicle reservations and rental safety verification under transport regulations.
              </Text>
              <Text style={{ fontSize: 14, color: Colors.darkText, fontWeight: '700', marginBottom: 4 }}>2. Emergency Contacts & Privacy</Text>
              <Text style={{ fontSize: 13, color: Colors.lightText, lineHeight: 18, marginBottom: 12 }}>
                Contact information is collected strictly with your affirmative consent to establish emergency references during the rental period. We do not sell, rent, monetize, or trade contact data with third-party marketing networks.
              </Text>
              <Text style={{ fontSize: 14, color: Colors.darkText, fontWeight: '700', marginBottom: 4 }}>3. Data Rights & Permanent Deletion</Text>
              <Text style={{ fontSize: 13, color: Colors.lightText, lineHeight: 18, marginBottom: 16 }}>
                You have the full right to delete your account and personal records at any time. Requests are processed within 7 business days.
              </Text>

              <ScaleButton style={[styles.actionOutlineBtn, { marginBottom: 12, paddingVertical: 12 }]} onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>
                <Feather name="external-link" size={16} color={Colors.primary} style={{ marginRight: 8 }} />
                <Text style={styles.actionOutlineText}>View Official Privacy Policy (Web)</Text>
              </ScaleButton>

              <ScaleButton style={[styles.submitBtn, { backgroundColor: Colors.red, marginBottom: 12 }]} onPress={openDeletionRequest}>
                <Feather name="trash-2" size={16} color="#FFF" style={{ marginRight: 8 }} />
                <Text style={styles.submitBtnText}>Request Data Deletion</Text>
              </ScaleButton>
              <Pressable onPress={() => Linking.openURL('mailto:thandrasselfdrivebnreddy11@gmail.com?subject=Data%20Deletion%20Request')} style={{ alignItems: 'center', paddingVertical: 8 }}>
                <Text style={{ fontSize: 12, color: Colors.lightText, textDecorationLine: 'underline' }}>Or request deletion by email</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      )}

      {/* DATA DELETION REQUEST MODAL */}
      {showDeletionModal && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 24, zIndex: 1300 }]}
        >
          <View style={{ backgroundColor: '#FFF', borderRadius: 24, padding: 24, width: '100%', maxWidth: 440 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: Colors.darkText }}>Delete My Data</Text>
              <Pressable onPress={() => !isSubmittingDeletion && setShowDeletionModal(false)} hitSlop={10}>
                <Feather name="x" size={24} color={Colors.lightText} />
              </Pressable>
            </View>
            <Text style={{ fontSize: 13, color: Colors.lightText, lineHeight: 19, marginBottom: 16 }}>
              Enter the mobile number you used for your bookings. We will permanently delete all bookings, personal details (including Aadhaar and licence) and uploaded contacts linked to it within 7 business days.
            </Text>
            <PremiumInput label="Mobile Number" icon="phone-outline" placeholder="10-digit mobile number" keyboardType="phone-pad" value={deletionPhone} onChangeText={setDeletionPhone} />
            <PremiumInput label="Full Name (Optional)" icon="account-outline" placeholder="Name used for bookings" value={deletionName} onChangeText={setDeletionName} />
            <ScaleButton
              style={[styles.submitBtn, { backgroundColor: Colors.red, marginTop: 8, opacity: isSubmittingDeletion ? 0.6 : 1 }]}
              onPress={() => !isSubmittingDeletion && handleSubmitDeletionRequest()}
            >
              <Feather name="trash-2" size={16} color="#FFF" style={{ marginRight: 8 }} />
              <Text style={styles.submitBtnText}>{isSubmittingDeletion ? 'Submitting...' : 'Submit Deletion Request'}</Text>
            </ScaleButton>
          </View>
        </KeyboardAvoidingView>
      )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  
  // Splash
  splashImage: { width: '100%', height: '100%' },
  splashOverlay: { flex: 1, backgroundColor: 'transparent', padding: 32, justifyContent: 'flex-end', paddingBottom: 64 },
  splashTextContainer: { marginTop: 140 },
  splashTitle: { fontSize: 48, fontWeight: '900', color: '#FFF', marginBottom: 12, letterSpacing: -2, lineHeight: 52 },
  splashSubtitle: { fontSize: 18, color: '#F1F5F9', fontWeight: '500', opacity: 0.9 },
  
  splashSubmitBtn: { backgroundColor: '#FFF', borderRadius: 16, height: 60, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  splashSubmitBtnText: { fontSize: 17, fontWeight: '700', color: Colors.primary, marginRight: 8 },

  // Shared Headers
  headerCentered: { backgroundColor: Colors.bg, padding: 24, paddingBottom: 24, paddingTop: 40, alignItems: 'center' },
  headerWithBack: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 12 : 16,
    paddingBottom: 16,
    backgroundColor: Colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.cardBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#94A3B8',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    marginRight: 12,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.darkText,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.lightText,
    fontWeight: '500',
    marginTop: 2,
  },
  pageTitle: { fontSize: 36, fontWeight: '800', color: Colors.darkText, marginBottom: 8, letterSpacing: -1, textAlign: 'center' },
  pageDesc: { fontSize: 14, color: Colors.lightText, lineHeight: 22, fontWeight: '500', textAlign: 'center', paddingHorizontal: 20 },
  keyDesc: { fontSize: 14, color: Colors.lightText, lineHeight: 22, fontWeight: '500', textAlign: 'center' },
  
  // Branch Select
  branchCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.cardBg, padding: 20, borderRadius: 20, elevation: 1, shadowColor: '#94A3B8', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)' },
  branchIconBg: { width: 48, height: 48, borderRadius: 14, backgroundColor: Colors.inputBg, justifyContent: 'center', alignItems: 'center' },
  branchName: { color: Colors.darkText, fontSize: 17, fontWeight: '700', marginBottom: 4 },
  branchSub: { color: Colors.green, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },

  // Redesigned Form UI
  whiteCardWrapper: { flex: 1, backgroundColor: Colors.bg },
  whiteCard: { flex: 1, backgroundColor: Colors.bg, paddingHorizontal: 24, paddingTop: 16 },
  
  inputContainer: { marginBottom: 20 },
  inputLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 },
  inputBoxBorderless: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    minHeight: 48, 
    paddingVertical: 4, 
    paddingHorizontal: 0,
    backgroundColor: 'transparent'
  },
  textInput: { 
    flex: 1, 
    fontSize: 16, 
    color: Colors.darkText, 
    fontWeight: '600',
    paddingVertical: Platform.OS === 'android' ? 4 : 8,
    paddingHorizontal: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  animatedBorder: { width: '100%', height: 1, backgroundColor: Colors.border, position: 'absolute', bottom: 0 },
  
  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginVertical: 32 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { marginHorizontal: 16, fontSize: 11, color: '#94A3B8', fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },

  checkboxRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 12, marginBottom: 32, paddingHorizontal: 4 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: Colors.border, marginRight: 14, justifyContent: 'center', alignItems: 'center', marginTop: 1, backgroundColor: Colors.cardBg },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkboxText: { flex: 1, fontSize: 13, color: Colors.lightText, lineHeight: 20, fontWeight: '500' },

  submitBtn: { backgroundColor: Colors.primary, borderRadius: 16, height: 60, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', shadowColor: Colors.primary, shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  submitBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF', marginRight: 10, letterSpacing: 0.5 },

  // Success
  successScroll: { padding: 24, paddingBottom: 64, alignItems: 'center', paddingTop: 60 },
  successIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#D1FAE5', justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  successSubtitle: { color: Colors.green, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 8 },
  successTitle: { fontSize: 28, color: Colors.darkText, fontWeight: '800', marginBottom: 32, letterSpacing: -0.5 },
  
  errorCard: { width: '100%', backgroundColor: Colors.cardBg, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: Colors.border, shadowColor: '#94A3B8', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  
  lightCard: { width: '100%', backgroundColor: Colors.cardBg, borderRadius: 24, padding: 24, marginBottom: 32, shadowColor: '#94A3B8', shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 2 },
  carDetailsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  carImgPlaceholder: { width: 64, height: 64, backgroundColor: Colors.inputBg, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  carClass: { color: Colors.lightText, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginBottom: 4 },
  carNameVal: { color: Colors.darkText, fontSize: 20, fontWeight: '800', marginBottom: 2 },
  carPlateVal: { color: Colors.primary, fontSize: 14, fontWeight: '600' },

  hubDetails: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.inputBg, padding: 16, borderRadius: 16 },
  hubTitle: { color: Colors.lightText, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 4 },
  hubName: { color: Colors.darkText, fontSize: 15, fontWeight: '700' },

  actionOutlineBtn: { width: '100%', height: 56, borderRadius: 16, borderWidth: 1.5, borderColor: Colors.border, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.cardBg },
  actionOutlineText: { color: Colors.primary, fontSize: 15, fontWeight: '700' },

  // Dashboard
  dashboardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingTop: 40, backgroundColor: Colors.bg },
  dashboardGreeting: { fontSize: 28, fontWeight: '800', color: Colors.darkText, letterSpacing: -1 },
  dashboardDate: { fontSize: 14, color: Colors.lightText, fontWeight: '600', marginTop: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },

  sectionTitle: { fontSize: 18, fontWeight: '800', color: Colors.darkText, marginBottom: 16, letterSpacing: -0.5 },
  activeTripCard: { backgroundColor: Colors.cardBg, borderRadius: 24, padding: 24, shadowColor: '#94A3B8', shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  activeTripHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  pulsingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.green, marginRight: 8 },
  activeTripStatus: { color: Colors.green, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  activeTripTitle: { fontSize: 24, fontWeight: '800', color: Colors.darkText, marginBottom: 4, letterSpacing: -0.5 },
  activeTripPlate: { fontSize: 14, color: Colors.lightText, fontWeight: '600', marginBottom: 24 },
  
  tripTimeline: { paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: Colors.border, marginLeft: 8 },
  timelineRow: { flexDirection: 'row', alignItems: 'center', marginLeft: -9, backgroundColor: Colors.cardBg },
  timelineConnector: { height: 24 },
  timelineText: { marginLeft: 16, fontSize: 15, fontWeight: '600', color: Colors.darkText },

  emptyTripCard: { backgroundColor: Colors.inputBg, borderRadius: 24, padding: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed' },
  emptyTripText: { color: Colors.lightText, fontSize: 15, fontWeight: '600' },

  // iOS Picker
  iosPickerContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF', zIndex: 100, borderTopWidth: 1, borderTopColor: Colors.border },
  iosDoneBtn: { padding: 16, alignItems: 'flex-end', backgroundColor: Colors.inputBg, borderBottomWidth: 1, borderBottomColor: Colors.border },
  iosDoneText: { color: Colors.primary, fontWeight: '700', fontSize: 17 },

  // Ad Modal
  adModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  adModalContainer: { width: '90%', height: '70%', backgroundColor: '#000', borderRadius: 24, overflow: 'hidden' },
  adCloseBtn: { position: 'absolute', top: 16, right: 16, zIndex: 99, elevation: 99, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
});
