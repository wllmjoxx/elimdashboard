import { View } from 'react-native';
import { WebView } from 'react-native-webview';

import { API_URL } from '@/lib/api';

/**
 * Cloudflare Turnstile inside a small WebView, for guest forms (Form Doa,
 * Kesaksian). The page is served under the site's own address so the
 * site key accepts it; the token comes back through postMessage.
 */
export function Captcha({
    siteKey,
    onToken,
}: {
    siteKey: string;
    onToken: (token: string | null) => void;
}) {
    const html = `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
<style>body{margin:0;display:flex;justify-content:center;background:transparent}</style>
</head><body>
<div class="cf-turnstile" data-sitekey="${siteKey.replace(/[^A-Za-z0-9_-]/g, '')}" data-language="id"
  data-callback="done" data-expired-callback="expired" data-error-callback="expired"></div>
<script>
function done(t){window.ReactNativeWebView.postMessage(t)}
function expired(){window.ReactNativeWebView.postMessage('')}
</script></body></html>`;

    return (
        <View style={{ height: 70 }}>
            <WebView
                originWhitelist={['*']}
                source={{ html, baseUrl: API_URL }}
                onMessage={(event) => onToken(event.nativeEvent.data || null)}
                style={{ backgroundColor: 'transparent' }}
                scrollEnabled={false}
            />
        </View>
    );
}
