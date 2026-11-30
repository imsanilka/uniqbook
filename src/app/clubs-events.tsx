import { FormInput } from '@/components/form-input';
import { NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage } from '@/components/page-elements';
import { useTheme } from '@/hooks/use-theme';
import { palette } from '@/constants/palette';

import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  getPublishedClubs,
  getPublishedEvents,
} from '../features/clubs/clubs-service';

interface ClubItem {
  id: string;
  title: string;
  category: string;
  description: string;
}

interface EventItem extends ClubItem {
  date: string;
  location: string;
}

export default function ClubsEventsScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);

  const [clubsLoading, setClubsLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(true);

  const [clubsError, setClubsError] = useState('');
  const [eventsError, setEventsError] = useState('');

  const [tab, setTab] = useState<'Clubs' | 'Events'>('Clubs');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    async function loadClubs() {
      try {
        const data = await getPublishedClubs();

        setClubs(
          data.map((club) => ({
            id: club.id,
            title: club.name,
            category: club.category,
            description: club.description,
          }))
        );
      } catch (err) {
        console.error(err);
        setClubsError('Unable to load clubs.');
      } finally {
        setClubsLoading(false);
      }
    }

    loadClubs();
  }, []);

  useEffect(() => {
    async function loadEvents() {
      try {
        const data = await getPublishedEvents();

        setEvents(
          data.map((event) => ({
            id: event.id,
            title: event.title,
            category: event.category,
            description: event.description,
            date: event.date.toDate().toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
            location: event.location,
          }))
        );
      } catch (err) {
        console.error(err);
        setEventsError('Unable to load events.');
      } finally {
        setEventsLoading(false);
      }
    }

    loadEvents();
  }, []);

  const items = tab === 'Clubs' ? clubs : events;

  const loading = tab === 'Clubs'
    ? clubsLoading
    : eventsLoading;

  const error = tab === 'Clubs'
    ? clubsError
    : eventsError;

  const filteredItems = items.filter((item) =>
    `${item.title} ${item.category} ${item.description}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  return (
    <NavigationScreen>
      <PageHeader title="Clubs &amp; Events" description="Discover student clubs and campus events." />

      <View style={styles.tabs}>
        {(['Clubs', 'Events'] as const).map((item) => (
          <TouchableOpacity
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === item }}
            style={[
              styles.tab,
              tab === item && styles.activeTab,
            ]}
            onPress={() => {
              setTab(item);
              setExpandedId(null);
              setSearch('');
            }}
          >
            <Text style={[styles.tabText, tab === item && styles.selectedText]}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FormInput
        accessibilityLabel={`Search ${tab.toLowerCase()}`}
        placeholder={`Search ${tab.toLowerCase()}...`}
        value={search}
        onChangeText={setSearch}
      />

      {loading && <ScreenMessage loading>Loading {tab.toLowerCase()}…</ScreenMessage>}

      {!loading && error !== '' && (
        <ScreenMessage error>{error}</ScreenMessage>
      )}

      {!loading && !error && (
        <Text style={styles.count}>
          {filteredItems.length} {tab.toLowerCase()} found
        </Text>
      )}

      {!loading && !error && filteredItems.length === 0 && (
        <ScreenMessage>No matching results found.</ScreenMessage>
      )}

      {!loading && !error && filteredItems.map((item) => (
        <TouchableOpacity
          key={item.id}
          accessibilityRole="button"
          accessibilityState={{ expanded: expandedId === item.id }}
          style={styles.card}
          onPress={() =>
            setExpandedId(
              expandedId === item.id ? null : item.id
            )
          }
        >
          <View style={styles.cardHeader}>
            <View style={styles.cardContent}>
              <Text style={styles.title}>
                {item.title}
              </Text>

              <Text style={styles.category}>
                {item.category}
              </Text>
            </View>

            <Text style={styles.arrow}>
              {expandedId === item.id ? '−' : '+'}
            </Text>
          </View>

          {'date' in item && (
            <Text style={styles.details}>
              Date: {String(item.date)}
            </Text>
          )}

          {'location' in item && (
            <Text style={styles.details}>
              Location: {String(item.location)}
            </Text>
          )}

          {expandedId === item.id && (
            <Text style={styles.description}>
              {item.description}
            </Text>
          )}
        </TouchableOpacity>
      ))}
    </NavigationScreen>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 10,
  },
  tab: {
    flex: 1,
    backgroundColor: theme.backgroundSelected,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  selectedText: { color: '#FFFFFF' },
  activeTab: {
    backgroundColor: palette.brand,
  },
  tabText: {
    color: theme.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  count: {
    color: theme.textSecondary,
  },
  card: {
    backgroundColor: theme.backgroundElement,
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
  },
  title: {
    color: theme.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  category: {
    color: theme.accent,
    marginTop: 8,
  },
  details: {
    color: theme.textSecondary,
    marginTop: 10,
    fontSize: 14,
  },
  description: {
    color: theme.textSecondary,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 15,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    paddingTop: 15,
  },
  arrow: {
    color: theme.text,
    fontSize: 24,
    marginLeft: 10,
  },
});
