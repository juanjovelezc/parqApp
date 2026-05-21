import React from 'react';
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
import StatsScreen from '@/screens/StatsScreen';
import TeamScreen from '@/screens/TeamScreen';
import { useAuth } from '@/contexts/AuthContext';
import { useMembership } from '@/contexts/MembershipContext';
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
  const { user, loading: authLoading } = useAuth();
  const { membership, loading: memLoading, refresh } = useMembership();

  if (authLoading || (user && memLoading)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const isAdmin = membership?.role === 'admin';

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
          </>
        ) : !membership ? (
          // Recién registrado → crea su parqueadero (queda como admin)
          <Stack.Screen name="ParkingSetup">
            {(props) => <ParkingSetupScreen {...props} onCreated={refresh} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="Dashboard" component={DashboardScreen} />
            <Stack.Screen name="VehicleEntry" component={VehicleEntryScreen} />
            <Stack.Screen name="VehicleExit" component={VehicleExitScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            {isAdmin ? (
              <>
                <Stack.Screen name="History" component={HistoryScreen} />
                <Stack.Screen name="Stats" component={StatsScreen} />
                <Stack.Screen name="Team" component={TeamScreen} />
              </>
            ) : null}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
