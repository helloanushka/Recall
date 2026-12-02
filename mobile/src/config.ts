import { NativeModules, TurboModuleRegistry } from "react-native";

// The address of the FastAPI backend.
//
// A physical Android phone cannot reach "localhost" or "127.0.0.1": those
// point at the phone itself. It needs the laptop's LAN IP, and that IP can
// change whenever the router hands out a new address.
//
// So instead of hardcoding one IP, we read the laptop's current address from
// the Metro bundler URL that Expo Go used to load this app. The bundler runs
// on the same laptop as the backend, so the host is always correct.
//
// If Metro's address is unavailable (for example in a production APK), we
// fall back to the last verified LAN IP below.

const DEV_BACKEND_PORT = 8001;

// Update this if the fallback is ever needed and the laptop IP has changed.
const FALLBACK_LAN_IP = "192.168.1.9";

// Set this to the hosted backend URL (for example
// "https://recall-api.onrender.com") after deploying to Render.
// While null, the app uses the local development backend.
const HOSTED_API_BASE_URL: string | null = "https://recall-hyep.onrender.com";

function getScriptURL(): string | null {
  // New Architecture (bridgeless) exposes SourceCode as a TurboModule.
  try {
    const sourceCode = TurboModuleRegistry.get("SourceCode") as
      | { getConstants?: () => { scriptURL?: string } }
      | null;
    const scriptURL = sourceCode?.getConstants?.().scriptURL;

    if (typeof scriptURL === "string" && scriptURL.length > 0) {
      return scriptURL;
    }
  } catch {
    // Fall through to the legacy bridge below.
  }

  // Legacy bridge: constants are flattened onto the module object.
  const legacy = NativeModules?.SourceCode?.scriptURL;

  return typeof legacy === "string" && legacy.length > 0 ? legacy : null;
}

function getMetroHost(): string | null {
  const scriptURL = getScriptURL();

  if (!scriptURL) {
    return null;
  }

  // Examples:
  //   http://192.168.1.9:8081/index.bundle?platform=android
  //   http://192.168.1.9:8081/node_modules/expo/AppEntry.bundle?...
  const match = scriptURL.match(/^https?:\/\/([^/:]+)/i);
  const host = match?.[1];

  if (!host || host === "localhost" || host === "127.0.0.1") {
    return null;
  }

  return host;
}

const metroHost = getMetroHost();

export const API_BASE_URL =
  HOSTED_API_BASE_URL ??
  (metroHost
    ? `http://${metroHost}:${DEV_BACKEND_PORT}`
    : `http://${FALLBACK_LAN_IP}:${DEV_BACKEND_PORT}`);
