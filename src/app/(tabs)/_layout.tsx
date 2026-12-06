import { Tabs } from 'expo-router';

import { GlassTabBar } from '@/components/GlassTabBar';
import { useIntroDone } from '@/features/intro/IntroContext';
import { TourProvider } from '@/features/tour/AppTour';
import { colors } from '@/theme/tokens';

export default function TabsLayout() {
  const ready = useIntroDone();
  return (
    <TourProvider ready={ready}>
      <Tabs tabBar={(props) => <GlassTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
        <Tabs.Screen name="index" options={{ title: 'Today' }} />
        <Tabs.Screen name="gardens" options={{ title: 'Gardens' }} />
        <Tabs.Screen name="chat" options={{ title: 'Chat' }} />
        <Tabs.Screen name="you" options={{ title: 'You' }} />
      </Tabs>
    </TourProvider>
  );
}
