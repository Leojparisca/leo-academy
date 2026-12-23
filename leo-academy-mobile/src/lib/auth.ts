import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "mobile_session_token";
const sessionListeners = new Set<(hasToken: boolean) => void>();

export function subscribeSession(listener: (hasToken: boolean) => void) {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}

export const getSessionToken = () => SecureStore.getItemAsync(TOKEN_KEY);

export const setSessionToken = async (token: string) => {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  for (const listener of sessionListeners) listener(true);
};

export const clearSessionToken = async () => {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  for (const listener of sessionListeners) listener(false);
};
