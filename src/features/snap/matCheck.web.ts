/** Web preview has no on-device model; every snap passes so the flow can be tried in a browser. */
export type MatResult = { ok: boolean; score: number };

export function warmUpMatModel(): Promise<void> {
  return Promise.resolve();
}

export async function checkPrayerMat(_photo: { uri: string; width: number; height: number }): Promise<MatResult> {
  return { ok: true, score: 1 };
}
