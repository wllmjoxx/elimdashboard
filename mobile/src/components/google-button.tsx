import { ActivityIndicator, Image, Pressable, Text } from 'react-native';

import { sf } from '@/theme';

import { tap } from './tap';

/** Google's own button: white, its "G" in its own colours. */
export function GoogleButton({
    title = 'Masuk dengan Google',
    loading,
    onPress,
}: {
    title?: string;
    loading?: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: loading }}
            disabled={loading}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                height: 50,
                borderRadius: 25,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                backgroundColor: pressed ? '#f1f1f4' : '#ffffff',
                borderWidth: 1,
                borderColor: 'rgba(60,60,67,0.18)',
            })}
        >
            {loading ? (
                <ActivityIndicator color="#1f1f1f" />
            ) : (
                <Image
                    source={require('../../assets/google.png')}
                    style={{ width: 20, height: 20 }}
                />
            )}
            <Text style={{ ...sf.uiBold, fontSize: 16, color: '#1f1f1f' }}>
                {title}
            </Text>
        </Pressable>
    );
}
