
import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { useAppFonts } from "./src/theme/useAppFonts";
import TabNavigator from "./src/navigation/TabNavigator";
import AddMemoryScreen from "./src/screens/AddMemoryScreen";
import EditMemoryScreen from "./src/screens/EditMemoryScreen";
import MemoryDetailScreen from "./src/screens/MemoryDetailScreen";
import PeopleScreen from "./src/screens/PeopleScreen";
import PersonMemoriesScreen from "./src/screens/PersonMemoriesScreen";
import type { RootStackParamList } from "./src/navigation/types";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const { fontsLoaded, fontError } = useAppFonts();

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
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
      </Stack.Navigator>
    </NavigationContainer>
  );
}
