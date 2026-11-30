import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { NavigationCard, NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage } from '@/components/page-elements';
import { ThemedText } from '@/components/themed-text';
import { useLanding } from '@/features/auth/route-access';

const resources = [
  { href: '/notifications', title: 'Notifications', description: 'See updates on your requests.' },
  { href: '/knowledge-base', title: 'Knowledge Base', description: 'Find answers to common campus questions.' },
  { href: '/clubs-events', title: 'Clubs & Events', description: 'Explore campus clubs and upcoming events.' },
] satisfies { href: Href; title: string; description: string }[];

export default function HomeScreen() {
  const router = useRouter();
  const { destination, takeDestination } = useLanding();
  const [showHome, setShowHome] = useState(false);

  useFocusEffect(useCallback(() => {
    const target = takeDestination() ?? destination;
    if (target !== '/') {
      router.replace(target as Href);
    } else {
      setShowHome(true);
    }
  }, [destination, router, takeDestination]));

  if (!showHome || destination !== '/') {
    return <NavigationScreen home compact><ScreenMessage loading>Opening UniQbook…</ScreenMessage></NavigationScreen>;
  }

  return (
    <NavigationScreen home>
      <PageHeader title="Student Home" description="Campus support" account />
      <NavigationCard href="/submit-request" title="Submit Request" description="Ask a question or report an issue." primary />
      <NavigationCard href="/my-requests" title="My Requests" description="Track your requests and read replies." />
      <ThemedText type="smallBold" accessibilityRole="header">Campus resources</ThemedText>
      {resources.map((resource) => <NavigationCard key={resource.href} {...resource} />)}
    </NavigationScreen>
  );
}
