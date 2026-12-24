import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

/**
 * Open the share sheet with some text. Browsers without one (most desktops) get it copied instead.
 * Returns what happened, so the screen can say "Copied".
 */
export async function shareText(message: string): Promise<'shared' | 'dismissed' | 'copied'> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
    await Clipboard.setStringAsync(message);
    return 'copied';
  }
  try {
    const result = await Share.share({ message });
    return result.action === Share.sharedAction ? 'shared' : 'dismissed';
  } catch {
    await Clipboard.setStringAsync(message);
    return 'copied';
  }
}
