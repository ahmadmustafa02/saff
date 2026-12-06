import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { readAvatar } from '@/features/avatar/model';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { useSettings } from '@/features/settings/SettingsProvider';
import { supabase } from '@/lib/supabase';
import { colors, radius, space } from '@/theme/tokens';

const RULE = /^[a-z0-9_.]{3,20}$/;

/** Edit the name friends see and your @username. */
export default function ProfileScreen() {
  const { profile, updateProfile } = useAuth();
  const { update } = useSettings();
  const toast = useToast();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [status, setStatus] = useState<'same' | 'checking' | 'free' | 'taken'>('same');
  const [busy, setBusy] = useState(false);

  const handle = username.trim().toLowerCase();
  const changedHandle = handle !== (profile?.username ?? '');
  const valid = RULE.test(handle);

  useEffect(() => {
    if (!changedHandle || !valid) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setStatus('checking');
      const { data } = await supabase.rpc('username_available', { handle });
      if (!cancelled) setStatus(data ? 'free' : 'taken');
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [handle, changedHandle, valid]);

  const handleState = changedHandle ? status : 'same';
  const canSave = name.trim().length > 0 && valid && (handleState === 'same' || handleState === 'free');

  return (
    <AuthScreen
      art="saff"
      title="Your profile"
      body="This is how your saff sees you."
      footer={
        <Button
          title="Save"
          disabled={!canSave}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await updateProfile({ display_name: name.trim(), ...(changedHandle ? { username: handle } : {}) });
              update({ name: name.trim() });
              toast.show({ message: 'Profile saved' });
              router.back();
            } catch {
              toast.show({ message: 'Couldn’t save. That username may have just been taken.' });
            }
            setBusy(false);
          }}
        />
      }>
      <PressableScale accessibilityRole="button" accessibilityLabel="Edit your avatar" onPress={() => router.push('/avatar')} style={styles.avatarRow}>
        <UserAvatar userId={profile?.id} name={name || 'You'} size={64} avatar={readAvatar(profile?.avatar)} />
        <View style={styles.flex1}>
          <Text variant="headline">{profile?.avatar ? 'Your avatar' : 'Make your avatar'}</Text>
          <Text variant="footnote" color={colors.textSecondary}>
            {profile?.gender === 'sister' ? 'Hijab, face, glasses and colours' : 'Topi, beard, face, glasses and colours'}
          </Text>
        </View>
        <Icon name="chevron" size={16} strokeWidth={2.2} color="#B4B4B8" />
      </PressableScale>
      <TextField label="Name" value={name} onChangeText={setName} maxLength={32} autoCapitalize="words" />
      <TextField
        label="Username"
        prefix="@"
        value={username}
        onChangeText={(t) => setUsername(t.replace(/[\s@]/g, '').toLowerCase())}
        autoCapitalize="none"
        autoCorrect={false}
        error={!valid ? 'Only lowercase letters, numbers, . and _ (3–20)' : handleState === 'taken' ? 'That username is taken' : null}
        hint={handleState === 'checking' ? 'Checking…' : handleState === 'free' ? `@${handle} is available` : null}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  flex1: { flex: 1, gap: 2 },
});
