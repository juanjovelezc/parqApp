import 'react-native-gesture-handler';
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/contexts/AuthContext';
import { MembershipProvider } from '@/contexts/MembershipContext';
import AppNavigator from '@/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <MembershipProvider>
          <StatusBar style="light" />
          <AppNavigator />
        </MembershipProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
