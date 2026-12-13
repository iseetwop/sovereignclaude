/**
 * Связь с Android-оболочкой (Capacitor). В браузере все функции безопасно ничего не делают.
 * Ядро игры об этом файле не знает: здесь только системная кнопка «Назад»,
 * сворачивание приложения и обмен файлами сохранений.
 */
import { Capacitor } from '@capacitor/core';

export const isNative = (): boolean => Capacitor.isNativePlatform();

export interface NativeHandlers {
  /** Обработать «Назад»: true — обработано в игре, false — свернуть приложение */
  back: () => boolean;
  /** Приложение уходит в фон */
  background: () => void;
}

let started = false;
export async function initNative(h: NativeHandlers) {
  if (!isNative() || started) return;
  started = true;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => {
    if (!h.back()) App.minimizeApp().catch(() => App.exitApp());
  });
  await App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) h.background();
  });
  await App.addListener('pause', () => h.background());
}

/** Сохранение в файл через системное меню «Поделиться» (Диск, Telegram, «Файлы» и т. п.). */
export async function shareTextFile(fileName: string, text: string): Promise<void> {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const res = await Filesystem.writeFile({ path: fileName, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: 'Сохранение SOVEREIGN', dialogTitle: 'Сохранить или отправить файл', files: [res.uri] });
}
