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

import { getPublishedArticles } from '../features/knowledge/knowledge-service';

const categories = [
  'All',
  'Academic',
  'IT Support',
  'Facilities',
  'Administration',
];

type Question = {
  id: string;
  category: string;
  question: string;
  answer: string;
};

export default function KnowledgeBaseScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadQuestions = async () => {
      try {
        const articles = await getPublishedArticles();

        if (active) {
          setQuestions(
            articles.map((article) => ({
              id: article.id,
              category: article.category ?? '',
              question: article.title ?? '',
              answer: article.content ?? '',
            }))
          );
        }
      } catch (err) {
        console.error('Error loading articles:', err);

        if (active) {
          setError('Unable to load questions. Please try again later.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadQuestions();

    return () => {
      active = false;
    };
  }, []);

  const availableCategories = Array.from(
    new Set([
      ...categories,
      ...questions.map((item) => item.category).filter(Boolean),
    ])
  );

  const filteredQuestions = questions.filter((item) => {
    const matchesCategory =
      category === 'All' || item.category === category;

    const keyword = search.trim().toLowerCase();

    const matchesSearch =
      item.question.toLowerCase().includes(keyword) ||
      item.answer.toLowerCase().includes(keyword) ||
      item.category.toLowerCase().includes(keyword);

    return matchesCategory && matchesSearch;
  });

  return (
    <NavigationScreen>
      <PageHeader title="Knowledge Base" description="Find answers to common campus questions." />

      <FormInput
        accessibilityLabel="Search questions"
        placeholder="Search questions..."
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.categories}>
        {availableCategories.map((item) => (
          <TouchableOpacity
            key={item}
            onPress={() => setCategory(item)}
            accessibilityRole="button"
            accessibilityState={{
              selected: category === item,
            }}
            style={[
              styles.category,
              category === item && styles.selected,
            ]}
          >
            <Text style={[styles.categoryText, category === item && styles.selectedText]}>
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && <ScreenMessage loading>Loading questions…</ScreenMessage>}

      {!!error && (
        <ScreenMessage error>{error}</ScreenMessage>
      )}

      {!loading && !error && (
        <>
          <Text style={styles.count}>
            {filteredQuestions.length}{' '}
            {filteredQuestions.length === 1
              ? 'question found'
              : 'questions found'}
          </Text>

          {filteredQuestions.length === 0 && (
            <ScreenMessage>No matching questions found.</ScreenMessage>
          )}

          {filteredQuestions.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              accessibilityRole="button"
              accessibilityState={{
                expanded: expandedId === item.id,
              }}
              onPress={() =>
                setExpandedId(
                  expandedId === item.id
                    ? null
                    : item.id
                )
              }
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardContent}>
                  <Text style={styles.question}>
                    {item.question}
                  </Text>

                  <Text style={styles.tag}>
                    {item.category}
                  </Text>
                </View>

                <Text style={styles.arrow}>
                  {expandedId === item.id ? '−' : '+'}
                </Text>
              </View>

              {expandedId === item.id && (
                <Text style={styles.answer}>
                  {item.answer}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </>
      )}
    </NavigationScreen>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({

  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  category: {
    backgroundColor: theme.backgroundSelected,
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 8,
  },

  selectedText: { color: '#FFFFFF' },
  selected: {
    backgroundColor: palette.brand,
  },

  categoryText: {
    color: theme.text,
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

  question: {
    color: theme.text,
    fontSize: 16,
    fontWeight: 'bold',
  },

  tag: {
    color: theme.accent,
    fontSize: 13,
    marginTop: 8,
  },

  arrow: {
    color: theme.text,
    fontSize: 24,
    marginLeft: 10,
  },

  answer: {
    color: theme.textSecondary,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 15,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    paddingTop: 15,
  },

});
