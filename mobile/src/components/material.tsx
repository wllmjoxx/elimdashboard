import { BlurView } from 'expo-blur';
import { Platform, StyleSheet } from 'react-native';

/** The system's blur, on iPhone and in the web preview. */
export function Material({ dense, dark }: { dense: boolean; dark: boolean }) {
    return (
        <BlurView
            intensity={dense ? 80 : 18}
            tint={Platform.OS === 'ios' && dark ? 'dark' : 'default'}
            style={StyleSheet.absoluteFill}
        />
    );
}
