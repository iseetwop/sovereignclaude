import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android-приложение — та же веб-игра в системном WebView (Capacitor).
 * Сборка: npm run android:apk (нужны JDK 21 и Android SDK, см. docs/ANDROID.md).
 */
const config: CapacitorConfig = {
  appId: 'com.sovereign2.game',
  appName: 'SOVEREIGN',
  webDir: 'dist',
  backgroundColor: '#0b1220',
  android: {
    // Внешние адреса не загружаются: игра полностью локальна
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    // Рисуем под системными панелями; отступы задаёт CSS через env(safe-area-inset-*)
    SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover', style: 'DARK' },
  },
};

export default config;
