import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Light tap feedback on iPhone. */
export function tap() {
    if (Platform.OS === 'ios') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
}
