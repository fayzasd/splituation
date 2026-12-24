import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'splituation.pendingGroup.v1';

/** A group link opened before signing in, picked up again once the person is in. */
export const pendingGroup = {
  async set(groupId: string, t: string) {
    await AsyncStorage.setItem(KEY, JSON.stringify({ groupId, t }));
  },
  async take(): Promise<{ groupId: string; t: string } | null> {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(KEY);
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
};
