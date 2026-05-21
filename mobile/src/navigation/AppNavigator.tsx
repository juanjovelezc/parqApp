import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '@/screens/LoginScreen';
import SignUpScreen from '@/screens/SignUpScreen';
import ParkingSetupScreen from '@/screens/ParkingSetupScreen';
import DashboardScreen from '@/screens/DashboardScreen';
import VehicleEntryScreen from '@/screens/VehicleEntryScreen';
import VehicleExitScreen from '@/screens/VehicleExitScreen';
import HistoryScreen from '@/screens/HistoryScreen';
import SettingsScreen from '@/screens/SettingsScreen';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

const Stack = createNativeStackNavigator();

const theme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    background: colors.bg,
    card: colors.bg,
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primary,
  },
};

export default function AppNavigator() {
  const { user, loading } = useAuth();
  const [hasParking, setHasParking] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) {
      setHasParking(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { count } = await supabase
        .from('parking_lots')
        .select('id', { count: 'exact', head: true });
      if (!cancelled) setHasParking((count ?? 0) > 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || (user && hasParking === null)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
          </>
        ) : !hasParking ? (
          <Stack.Screen name="ParkingSetup">
            {(props) => (
              <ParkingSetupScreen {...props} onCreated={() => setHasParking(true)} />
            )}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="Dashboard" component={DashboardScreen} />
            <Stack.Screen name="VehicleEntry" component={VehicleEntryScreen} />
            <Stack.Screen name="VehicleExit" component={VehicleExitScreen} />
            <Stack.Screen name="History" component={HistoryScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="ParkingSetup">
              {(props) => <ParkingSetupScreen {...props} onCreated={() => props.navigation.goBack()} />}
            </Stack.Screen>
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
