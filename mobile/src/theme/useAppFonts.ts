import { useFonts } from "expo-font";

import {
  PlayfairDisplay_600SemiBold,
} from "@expo-google-fonts/playfair-display";

import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from "@expo-google-fonts/dm-sans";

export function useAppFonts() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_600SemiBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
  });

  return { fontsLoaded, fontError };
}