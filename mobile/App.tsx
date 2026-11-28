import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { useAppFonts } from "./src/theme/useAppFonts";
import { AuthProvider, useAuth } from "./src/auth/AuthContext";
import TabNavigator from "./src/navigation/TabNavigator";
import AddMemoryScreen from "./src/screens/AddMemoryScreen";
import AuthScreen from "./src/screens/AuthScreen";
import EditMemoryScreen from "./src/screens/EditMemoryScreen";
import MemoryDetailScreen from "./src/screens/MemoryDetailScreen";
import PeopleScreen from "./src/screens/PeopleScreen";
import PersonMemoriesScreen from "./src/screens/PersonMemoriesScreen";
import { colors } from "./src/theme/colors";
import { typography } from "./src/theme/typography";
import type { RootStackParamList } from "./src/navigation/types";

const Stack = createNativeStackNavigator<RootStackParamList>();

function SplashScreen() {
  return (
    <View style={styles.splash}>
      <Text style={styles.splashTitle}>Recall</Text>
      <Text style={styles.splashText}>Opening your little universe...</Text>
      <ActivityIndicator
        size="small"
        color={colors.rosewood}
        style={styles.splashSpinner}
      />
    </View>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          contentStyle: {
            backgroundColor: "#FFFAF8",
          },
        }}
      >
        {user ? (
          <>
            <Stack.Screen name="Main" component={TabNavigator} />
            <Stack.Screen name="AddMemory" component={AddMemoryScreen} />
            <Stack.Screen name="EditMemory" component={EditMemoryScreen} />
            <Stack.Screen
              name="MemoryDetail"
              component={MemoryDetailScreen}
            />
            <Stack.Screen name="People" component={PeopleScreen} />
            <Stack.Screen
              name="PersonMemories"
              component={PersonMemoriesScreen}
            />
          </>
        ) : (
          <Stack.Screen
            name="Auth"
            component={AuthScreen}
            options={{ animation: "fade" }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const { fontsLoaded, fontError } = useAppFonts();

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 30,
  },
  splashTitle: {
    ...typography.display,
    color: colors.text,
  },
  splashText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 6,
  },
  splashSpinner: {
    marginTop: 20,
  },
});
