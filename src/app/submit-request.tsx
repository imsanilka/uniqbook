import { AuthButton } from '@/features/auth/auth-button';
import { FormInput } from '@/components/form-input';
import { NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage } from '@/components/page-elements';
import { useTheme } from '@/hooks/use-theme';
import { palette } from '@/constants/palette';
import { useState } from 'react';

import {
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useAuthSession } from '@/features/auth/session';
import { submitStudentRequest } from '@/features/requests/submit-student-request';

const categories = [
  'Academic',
  'IT Support',
  'Facilities',
  'Administration',
  'Other',
];

function suggestCategory(title: string, description: string) {
  const text = `${title} ${description}`.toLowerCase();

  if (/\b(lms|wifi|wi-fi|internet|login|password|computer)\b/.test(text)) {
    return 'IT Support';
  }

  if (/\b(exam|lecture|assignment|marks|results)\b/.test(text)) {
    return 'Academic';
  }

  if (/\b(classroom|ac|water|electricity|toilet)\b/.test(text)) {
    return 'Facilities';
  }

  if (/\b(id card|payment|fees|registration)\b/.test(text)) {
    return 'Administration';
  }

  return 'Other';
}

export default function SubmitRequestScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);
  const session = useAuthSession();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requestType, setRequestType] = useState('Question');
  const [category, setCategory] = useState('Academic');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);

  const suggestedCategory = suggestCategory(title, description);

  async function handleSubmit() {
    if (loading) return;

    setMessage('');
    setSuccess(false);

    if (session.status !== 'ready' || !session.user) {
      setMessage('Please sign in first.');
      return;
    }

    if (!title.trim()) {
      setMessage('Please enter a subject.');
      return;
    }

    if (title.trim().length < 5) {
      setMessage('Subject must contain at least 5 characters.');
      return;
    }

    if (title.trim().length > 100) {
      setMessage('Subject cannot exceed 100 characters.');
      return;
    }

    if (!description.trim()) {
      setMessage('Please enter a description.');
      return;
    }

    if (description.trim().length < 10) {
      setMessage('Description must contain at least 10 characters.');
      return;
    }

    if (description.trim().length > 1000) {
      setMessage('Description cannot exceed 1000 characters.');
      return;
    }

    try {
      setLoading(true);

      await submitStudentRequest({
        title: title.trim(),
        description: description.trim(),
        requestType,
        category,
        anonymous: isAnonymous,
      });

      setSuccess(true);
      setMessage('Request submitted successfully!');

      setTitle('');
      setDescription('');
      setCategory('Academic');
      setRequestType('Question');
      setIsAnonymous(false);
    } catch (error) {
      console.error(error);
      setMessage('Unable to submit request. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <NavigationScreen>

      <PageHeader title="Submit Request" description="Ask a question or report a campus issue." />

      <Text style={styles.label}>
        Request Type
      </Text>

      <View style={styles.categories}>
        {['Question', 'Report Issue'].map((item) => (
          <TouchableOpacity
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: requestType === item }}
            onPress={() => setRequestType(item)}
            disabled={loading}
            style={[
              styles.category,
              requestType === item && styles.selected,
            ]}
          >
            <Text style={[styles.categoryText, requestType === item && styles.selectedText]}>
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>
        Category
      </Text>

      {!!(title.trim() || description.trim()) && (
        <TouchableOpacity
          style={styles.suggestion}
          onPress={() => setCategory(suggestedCategory)}
          disabled={loading}
        >
          <Text style={styles.suggestionTitle}>
            Suggested Category: {suggestedCategory}
          </Text>

          <Text style={styles.suggestionDescription}>
            Tap to apply suggested category
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.categories}>
        {categories.map((item) => (
          <TouchableOpacity
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: category === item }}
            onPress={() => setCategory(item)}
            disabled={loading}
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

      <Text style={styles.label}>
        Subject
      </Text>

      <FormInput
        accessibilityLabel="Subject"
        placeholder="Enter request subject"
        value={title}
        editable={!loading}
        onChangeText={(value) => {
          setTitle(value);
          setMessage('');
        }}
      />

      <Text style={styles.counter}>
        {title.length}/100
      </Text>

      <Text style={styles.label}>
        Description
      </Text>

      <FormInput
        accessibilityLabel="Description"
        style={styles.description}
        placeholder="Describe your issue..."
        multiline
        value={description}
        editable={!loading}
        onChangeText={(value) => {
          setDescription(value);
          setMessage('');
        }}
      />

      <Text style={styles.counter}>
        {description.length}/1000
      </Text>

      <View style={styles.anonymousCard}>

        <View style={styles.anonymousRow}>

          <Text style={styles.anonymousTitle}>
            Submit anonymously
          </Text>

          <Switch
            accessibilityLabel="Submit anonymously"
            value={isAnonymous}
            disabled={loading}
            onValueChange={(value) => {
              setIsAnonymous(value);
              setMessage('');
            }}
            trackColor={{
              false: '#555555',
              true: palette.brand,
            }}
            thumbColor="#ffffff"
          />

        </View>

        <Text style={styles.anonymousDescription}>
          When you submit anonymously, staff cannot see your account identity.
          Avoid including personal information in your description.
        </Text>

        {isAnonymous && (
          <Text style={styles.warning}>
            You can track this report in My Requests.
          </Text>
        )}

      </View>

      <AuthButton label={loading ? 'Submitting…' : 'Submit Request'} pending={loading} onPress={() => void handleSubmit()} />
      {!!message && <ScreenMessage error={!success}>{message}</ScreenMessage>}
    </NavigationScreen>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({


  label: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },

  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  category: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: theme.backgroundSelected,
  },

  selectedText: { color: '#FFFFFF' },

  selected: {
    backgroundColor: palette.brand,
  },

  categoryText: {
    color: theme.text,
  },

  suggestion: {
    backgroundColor: theme.backgroundSelected,
    padding: 12,
    borderRadius: 8,
  },

  suggestionTitle: {
    color: theme.accent,
    fontSize: 14,
  },

  suggestionDescription: {
    color: theme.textSecondary,
    marginTop: 5,
  },

  description: {
    height: 140,
    textAlignVertical: 'top',
  },

  counter: {
    color: theme.textSecondary,
    fontSize: 12,
    textAlign: 'right',
    marginTop: 6,
  },

  anonymousCard: {
    backgroundColor: theme.backgroundElement,
    padding: 15,
    borderRadius: 10,
  },

  anonymousRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  anonymousTitle: {
    color: theme.text,
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },

  anonymousDescription: {
    color: theme.textSecondary,
    marginTop: 8,
    lineHeight: 20,
  },

  warning: {
    color: theme.accent,
    marginTop: 10,
    fontSize: 14,
  },

});
