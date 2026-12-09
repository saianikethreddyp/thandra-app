import React, { useEffect } from 'react';
import { Dimensions, Platform, View } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BookingProvider, navigationRef, RootStackParamList } from './src/booking';
import { useFonts } from 'expo-font';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { colors, font } from './src/theme';
import { Button } from './src/ui';
import Overlays from './src/overlays';
import SplashScreen from './src/screens/SplashScreen';
import BranchesScreen from './src/screens/BranchesScreen';
import DetailsScreen from './src/screens/DetailsScreen';
import TripScreen from './src/screens/TripScreen';
import ReviewScreen from './src/screens/ReviewScreen';
import SuccessScreen from './src/screens/SuccessScreen';
import DashboardScreen from './src/screens/DashboardScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.bg, text: colors.text, primary: colors.text, border: colors.hairline },
};

export default function App() {
  // Keep phones in portrait; tablets and other large screens may rotate.
  useEffect(() => {
    const { width, height } = Dimensions.get('screen');
    if (Math.min(width, height) < 600) {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
  }, []);

  const [fontsLoaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, JetBrainsMono_500Medium });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.navy }} />;

  return (
    <SafeAreaProvider>
      <BookingProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {/* Light screens get dark status bar text; the splash mounts its own light one while focused. */}
          <StatusBar style="dark" />
          <NavigationContainer ref={navigationRef} theme={navTheme}>
            <Stack.Navigator
              initialRouteName="Splash"
              screenOptions={{
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerTitleStyle: { fontFamily: font.medium, fontSize: 17 },
                headerShadowVisible: false,
                headerBackButtonDisplayMode: 'minimal',
                contentStyle: { backgroundColor: colors.bg },
                animation: Platform.OS === 'android' ? 'slide_from_right' : 'default',
              }}
            >
              <Stack.Screen name="Splash" component={SplashScreen} options={{ headerShown: false, contentStyle: { backgroundColor: colors.navy } }} />
              <Stack.Screen name="Branches" component={BranchesScreen} options={{ title: 'Choose branch' }} />
              <Stack.Screen name="Details" component={DetailsScreen} options={{ title: 'Book a car' }} />
              <Stack.Screen name="Trip" component={TripScreen} options={{ title: 'Book a car' }} />
              <Stack.Screen name="Review" component={ReviewScreen} options={{ title: 'Book a car' }} />
              <Stack.Screen
                name="Success"
                component={SuccessScreen}
                options={({ navigation }) => ({
                  title: 'Booking received',
                  headerBackVisible: false,
                  gestureEnabled: false, // no swiping back into a submitted form
                  headerRight: () => (
                    <Button title="Done" variant="link" textColor={colors.text} onPress={() => navigation.popToTop()} />
                  ),
                })}
              />
              <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'My booking' }} />
            </Stack.Navigator>
          </NavigationContainer>
          <Overlays />
        </View>
      </BookingProvider>
    </SafeAreaProvider>
  );
}
