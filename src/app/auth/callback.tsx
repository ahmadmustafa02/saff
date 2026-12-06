import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { finishOAuth } from '@/features/auth/googleSignIn';
import { colors, space } from '@/theme/tokens';

/** Where Google sends people back to. Finishes the sign-in, then the root guards take over. */
export default function AuthCallback() {
  const { code, error_description } = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const { session } = useAuth();
  const [failed, setFailed] = useState<string | null>(error_description ?? null);

  useEffect(() => {
    if (!code || session) return;
    finishOAuth(code).catch((e: Error) => setFailed(e.message));
  }, [code, session]);

  // Once signed in, the root guards move on to the right screen; never redirect from here.
  if (!session && !code && !failed) return <Redirect href="/welcome" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.lg }}>
      {failed && !session ? (
        <>
          <Text variant="headline" align="center">
            Couldn’t sign you in
          </Text>
          <Text variant="subhead" color={colors.textSecondary} align="center">
            {failed}
          </Text>
          <Button title="Back" onPress={() => router.replace('/welcome')} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <ActivityIndicator color={colors.accentStrong} />
      )}
    </View>
  );
}
