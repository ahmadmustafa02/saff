import { Redirect, useLocalSearchParams } from 'expo-router';

import ExcusedScreen from '@/app/excused';
import JoinGroupScreen from '@/app/group/join';
import OnboardingScreen from '@/app/onboarding';
import TodayScreen from '../(tabs)/index';
import AddFriendScreen from '@/app/add-friend';
import UsernameScreen from '@/app/auth/username';
import TasbihScreen from '@/app/tasbih';
import { GroupMock } from '@/features/groups/GroupMock';
import WelcomeScreen from '@/app/welcome';
import { View } from 'react-native';
import { SaffList } from '@/features/today/SaffList';

/** Dev-only: screens that normally need an account, for design checks (?s=join | tasbih | excused | onboarding&step=N). */
export default function DevScreens() {
  const { s, step } = useLocalSearchParams<{ s?: string; step?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  if (s === 'add') return <AddFriendScreen />;
  if (s === 'today') return <TodayScreen />;
  if (s === 'emptysaff')
    return (
      <View style={{ flex: 1, padding: 18, paddingTop: 60, backgroundColor: '#F1F4EC' }}>
        <SaffList friends={[]} open={null} />
      </View>
    );
  if (s === 'group') return <GroupMock />;
  if (s === 'welcome') return <WelcomeScreen />;
  if (s === 'username') return <UsernameScreen />;
  if (s === 'tasbih') return <TasbihScreen />;
  if (s === 'excused') return <ExcusedScreen />;
  if (s === 'onboarding') return <OnboardingScreen initialStep={Number(step ?? 0)} />;
  return <JoinGroupScreen />;
}
