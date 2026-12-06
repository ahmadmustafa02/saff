import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type SaffAlarmNative = {
  schedule(id: number, atMs: number, title: string, body: string): void;
  cancel(id: number): void;
  cancelAll(): void;
  stopRinging(): void;
  ringNow(title: string, body: string): void;
  canScheduleExact(): boolean;
  canUseFullScreen(): boolean;
  openExactAlarmSettings(): void;
  openFullScreenSettings(): void;
  setShowOverLockScreen(on: boolean): void;
};

/** Saff's native Android alarm. Null on web, iOS (for now) and in Expo Go. */
const native = Platform.OS === 'android' ? requireOptionalNativeModule<SaffAlarmNative>('SaffAlarm') : null;

export const alarmSupported = !!native;

export const SaffAlarm = {
  schedule: (id: number, at: Date, title: string, body: string) => native?.schedule(id, at.getTime(), title, body),
  cancel: (id: number) => native?.cancel(id),
  cancelAll: () => native?.cancelAll(),
  stopRinging: () => native?.stopRinging(),
  ringNow: (title: string, body: string) => native?.ringNow(title, body),
  canScheduleExact: () => native?.canScheduleExact() ?? false,
  canUseFullScreen: () => native?.canUseFullScreen() ?? false,
  openExactAlarmSettings: () => native?.openExactAlarmSettings(),
  openFullScreenSettings: () => native?.openFullScreenSettings(),
  setShowOverLockScreen: (on: boolean) => native?.setShowOverLockScreen(on),
};
