import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ClayButton } from '@/components/clay/ClayButton';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { friendlyAuthError } from '@/features/auth/AuthProvider';
import { signInWithGoogle } from '@/features/auth/googleSignIn';
import { GoogleG } from '@/features/welcome/icons';
import { supabase } from '@/lib/supabase';

export type AuthMode = 'join' | 'signup' | 'signin' | 'verify' | 'forgot';

const INK = '#14323B';
const SUB = '#626D69';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

/**
 * Everything about getting in, inside the welcome card: pick Google or email, create an account
 * or sign in, then confirm the 6-digit code. Signing in moves the app on by itself.
 */
// The address being confirmed. Kept outside the component: switching to the code step can
// remount this screen, which would otherwise wipe the typed email.
const pending = { email: '' };
const rememberEmail = (e: string) => {
  pending.email = e;
};

export function WelcomeAuth({ mode, setMode }: { mode: AuthMode; setMode: (m: AuthMode) => void }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const cleanEmail = email.trim().toLowerCase();

  const go = (m: AuthMode) => {
    setError(null);
    setMode(m);
  };

  const google = async () => {
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t sign in with Google' });
    } finally {
      setGoogleBusy(false);
    }
  };

  const signUp = async () => {
    setError(null);
    setBusy(true);
    const { data, error: e } = await supabase.auth.signUp({ email: cleanEmail, password });
    setBusy(false);
    if (e) return setError(friendlyAuthError(e.message));
    // With email confirmation on there's no session yet: confirm the 6-digit code.
    if (!data.session) {
      rememberEmail(cleanEmail);
      go('verify');
    }
  };

  const signIn = async () => {
    setError(null);
    setBusy(true);
    const { error: e } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    setBusy(false);
    if (!e) return;
    if (e.message.toLowerCase().includes('not confirmed')) {
      rememberEmail(cleanEmail);
      await supabase.auth.resend({ type: 'signup', email: cleanEmail });
      go('verify');
      return;
    }
    setError(friendlyAuthError(e.message));
  };

  const googleButton = (
    <ClayButton
      title="Continue with Google"
      tone={mode === 'join' ? 'green' : 'light'}
      loading={googleBusy}
      onPress={google}
      icon={
        <View style={styles.gBadge}>
          <GoogleG />
        </View>
      }
    />
  );

  if (mode === 'join') {
    return (
      <View>
        <Title>Join your saff</Title>
        <Body>Your streaks and gardens stay safe, and friends can find you.</Body>
        <View style={styles.actions}>
          {googleButton}
          <ClayButton title="Continue with email" tone="light" onPress={() => go('signup')} />
          <ClayButton ghost title="I already have an account" onPress={() => go('signin')} />
        </View>
      </View>
    );
  }

  if (mode === 'verify') return <Verify email={cleanEmail || pending.email} />;
  if (mode === 'forgot') return <Forgot initialEmail={cleanEmail} />;

  const isUp = mode === 'signup';
  const passwordOk = password.length >= 8;
  const canSubmit = isUp ? EMAIL_RE.test(cleanEmail) && passwordOk : cleanEmail.includes('@') && password.length > 0;

  return (
    <View>
      <Title>{isUp ? 'Create your account' : 'Welcome back'}</Title>
      <View style={styles.fields}>
        <Field
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <Field
          value={password}
          onChangeText={setPassword}
          placeholder={isUp ? 'Choose a password' : 'Password'}
          secure
          autoCapitalize="none"
          autoComplete={isUp ? 'new-password' : 'current-password'}
          textContentType={isUp ? 'newPassword' : 'password'}
          onSubmitEditing={() => canSubmit && (isUp ? signUp() : signIn())}
        />
        {error ? (
          <Text style={styles.note} weight="500" color="#B3261E" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : isUp ? (
          <View style={styles.rule} accessible accessibilityLabel={passwordOk ? 'Password is long enough' : 'Password needs at least 8 characters'}>
            <View style={[styles.ruleDot, passwordOk && styles.ruleDotOn]}>{passwordOk ? <Icon name="check" size={10} strokeWidth={3.4} color="#FFFFFF" /> : null}</View>
            <Text style={styles.note} weight="500" color={passwordOk ? '#1F8A59' : SUB}>
              At least 8 characters
            </Text>
          </View>
        ) : null}
        {isUp ? null : (
          <PressableScale accessibilityRole="button" onPress={() => go('forgot')} hitSlop={8} style={styles.forgot}>
            <Text style={styles.note} weight="700" color="#1F8A59">
              Forgot password?
            </Text>
          </PressableScale>
        )}
      </View>
      <View style={styles.actions}>
        <ClayButton title={isUp ? 'Create account' : 'Sign in'} disabled={!canSubmit} loading={busy} onPress={isUp ? signUp : signIn} />
        {isUp ? null : googleButton}
        <ClayButton ghost title={isUp ? 'I already have an account' : 'New to Saff? Create an account'} onPress={() => go(isUp ? 'signin' : 'signup')} />
      </View>
    </View>
  );
}

/** Type the 6-digit code from the confirmation email. Success signs you in by itself. */
function Verify({ email }: { email: string }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (token: string) => {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
    setBusy(false);
    if (e) setError(friendlyAuthError(e.message));
  };

  return (
    <View>
      <Title>Check your email</Title>
      <Body>{`We sent a 6-digit code to ${email}.`}</Body>
      <TextInput
        value={code}
        onChangeText={(t) => {
          const digits = t.replace(/\D/g, '').slice(0, 6);
          setCode(digits);
          if (digits.length === 6) verify(digits);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        placeholder="000000"
        placeholderTextColor="#B9C2BD"
        accessibilityLabel="6-digit code"
        style={styles.code}
        autoFocus
      />
      <Text style={[styles.note, styles.center]} weight="500" color={error ? '#B3261E' : SUB} align="center">
        {error ?? 'Can’t find it? Check spam or promotions.'}
      </Text>
      <View style={styles.actions}>
        <ClayButton title="Confirm" disabled={code.length !== 6} loading={busy} onPress={() => verify(code)} />
        <ClayButton
          ghost
          title={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
          disabled={wait > 0}
          onPress={async () => {
            setWait(RESEND_SECONDS);
            const { error: e } = await supabase.auth.resend({ type: 'signup', email });
            if (e) setError(friendlyAuthError(e.message));
          }}
        />
      </View>
    </View>
  );
}

/**
 * Forgot password: we email a 6-digit code, then the code and a new password together sign you
 * back in. (Done in one step because a correct code signs you in and moves the app on.)
 */
function Forgot({ initialEmail }: { initialEmail: string }) {
  const toast = useToast();
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const clean = email.trim().toLowerCase();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.resetPasswordForEmail(clean);
    setBusy(false);
    if (e) return setError(friendlyAuthError(e.message));
    setSent(true);
    setWait(RESEND_SECONDS);
  };

  const reset = async () => {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.verifyOtp({ email: clean, token: code, type: 'recovery' });
    if (e) {
      setBusy(false);
      return setError(friendlyAuthError(e.message));
    }
    const { error: u } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (u) return setError(friendlyAuthError(u.message));
    toast.show({ message: 'Password changed' });
  };

  if (!sent) {
    return (
      <View>
        <Title>Forgot password?</Title>
        <Body>Enter your email and we’ll send you a code to choose a new one.</Body>
        <View style={styles.fields}>
          <Field value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" onSubmitEditing={() => EMAIL_RE.test(clean) && send()} />
          {error ? (
            <Text style={styles.note} weight="500" color="#B3261E" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <ClayButton title="Send code" disabled={!EMAIL_RE.test(clean)} loading={busy} onPress={send} />
        </View>
      </View>
    );
  }

  const passwordOk = password.length >= 8;
  return (
    <View>
      <Title>Choose a new password</Title>
      <Body>{`We sent a 6-digit code to ${clean}.`}</Body>
      <View style={styles.fields}>
        <Field
          value={code}
          onChangeText={(t) => setCode(t.replace(/D/g, '').slice(0, 6))}
          placeholder="6-digit code"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
        />
        <Field value={password} onChangeText={setPassword} placeholder="New password" secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
        <Text style={styles.note} weight="500" color={error ? '#B3261E' : passwordOk ? '#1F8A59' : SUB} accessibilityLiveRegion="polite">
          {error ?? 'At least 8 characters. Can’t find the code? Check spam.'}
        </Text>
      </View>
      <View style={styles.actions}>
        <ClayButton title="Save new password" disabled={code.length !== 6 || !passwordOk} loading={busy} onPress={reset} />
        <ClayButton ghost title={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'} disabled={wait > 0} onPress={send} />
      </View>
    </View>
  );
}

function Title({ children }: { children: string }) {
  return (
    <Text style={styles.title} weight="800" color={INK} align="center" accessibilityRole="header">
      {children}
    </Text>
  );
}

function Body({ children }: { children: string }) {
  return (
    <Text style={styles.body} weight="400" color={SUB} align="center">
      {children}
    </Text>
  );
}

/** A soft, borderless field in the clay style; the green ring shows which one you're typing in. */
function Field({ secure, ...input }: TextInputProps & { secure?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={[styles.field, focused && styles.fieldOn]}>
      <TextInput
        {...input}
        accessibilityLabel={input.placeholder}
        secureTextEntry={secure ? hidden : undefined}
        placeholderTextColor="#9AA39F"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.input}
      />
      {secure ? (
        <PressableScale accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} onPress={() => setHidden((h) => !h)} hitSlop={10}>
          <Text style={styles.show} weight="700" color="#1F8A59">
            {hidden ? 'Show' : 'Hide'}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  body: { fontSize: 15.5, lineHeight: 21, letterSpacing: 0, marginTop: 8 },
  actions: { marginTop: 18, gap: 12 },
  fields: { marginTop: 16, gap: 10 },
  field: {
    height: 54,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: '#F6F7F3',
    borderWidth: 1.5,
    borderColor: '#F6F7F3',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  fieldOn: { borderColor: '#1F8A59', backgroundColor: '#FFFFFF' },
  input: { flex: 1, height: '100%', fontSize: 16, fontFamily: 'Nunito_700Bold', color: '#1D2B2A' },
  show: { fontSize: 14.5, lineHeight: 19, letterSpacing: 0 },
  note: { fontSize: 13, lineHeight: 17, letterSpacing: 0 },
  center: { marginTop: 10 },
  forgot: { alignSelf: 'flex-end', paddingHorizontal: 4, paddingTop: 2 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  ruleDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: '#C9D1C5', alignItems: 'center', justifyContent: 'center' },
  ruleDotOn: { backgroundColor: '#1F8A59', borderColor: '#1F8A59' },
  gBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  code: {
    marginTop: 16,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#F6F7F3',
    textAlign: 'center',
    fontSize: 32,
    letterSpacing: 12,
    fontFamily: 'Nunito_900Black',
    color: '#1D2B2A',
    fontVariant: ['tabular-nums'],
  },
});
