import { httpsCallable } from "firebase/functions";
import { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuthSession } from "@/features/auth/session";
import { getFirebaseFunctions } from "@/lib/firebase";

const categories = ["Academic", "IT Support", "Facilities", "Administration", "Other"];
const requestTypes = ["Question", "Report Issue"];

function suggestCategory(title: string, description: string) {
  const text = `${title} ${description}`.toLowerCase();
  if (/\b(lms|wifi|wi-fi|internet|login|password|computer)\b/.test(text)) return "IT Support";
  if (/\b(exam|lecture|assignment|marks|results)\b/.test(text)) return "Academic";
  if (/\b(classroom|ac|water|electricity|toilet)\b/.test(text)) return "Facilities";
  if (/\b(id card|payment|fees|registration)\b/.test(text)) return "Administration";
  return "Other";
}

export default function SubmitRequestScreen() {
  const session = useAuthSession();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requestType, setRequestType] = useState("Question");
  const [category, setCategory] = useState("Academic");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const suggestedCategory = suggestCategory(title, description);

  async function handleSubmit() {
    if (loading) return;
    setMessage("");
    setSuccess(false);
    if (session.status !== "ready" || !session.user) {
      setMessage("Please sign in first.");
      return;
    }
    if (title.trim().length < 5 || title.trim().length > 100) {
      setMessage("Subject must contain 5 to 100 characters.");
      return;
    }
    if (description.trim().length < 10 || description.trim().length > 1000) {
      setMessage("Description must contain 10 to 1000 characters.");
      return;
    }

    try {
      setLoading(true);
      const submit = httpsCallable(getFirebaseFunctions(), "submitStudentRequest");
      await submit({
        title: title.trim(),
        description: description.trim(),
        requestType,
        category,
        anonymous: isAnonymous,
      });
      setSuccess(true);
      setMessage("Request submitted successfully!");
      setTitle("");
      setDescription("");
      setCategory("Academic");
      setRequestType("Question");
      setIsAnonymous(false);
    } catch (error) {
      console.error(error);
      setMessage("Unable to submit request. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Submit Request</Text>
      <Text style={styles.subtitle}>Send questions or report campus issues.</Text>

      <Text style={styles.label}>Request Type</Text>
      <View style={styles.chips}>
        {requestTypes.map((item) => (
          <TouchableOpacity key={item} disabled={loading} onPress={() => setRequestType(item)} style={[styles.chip, requestType === item && styles.selected]}>
            <Text style={styles.chipText}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Category</Text>
      {(title.trim() || description.trim()) ? (
        <TouchableOpacity style={styles.suggestion} disabled={loading} onPress={() => setCategory(suggestedCategory)}>
          <Text style={styles.suggestionTitle}>Suggested Category: {suggestedCategory}</Text>
          <Text style={styles.muted}>Tap to apply suggested category</Text>
        </TouchableOpacity>
      ) : null}
      <View style={styles.chips}>
        {categories.map((item) => (
          <TouchableOpacity key={item} disabled={loading} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.selected]}>
            <Text style={styles.chipText}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Subject</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} editable={!loading} maxLength={100} placeholder="Enter request subject" placeholderTextColor="#999" />
      <Text style={styles.counter}>{title.length}/100</Text>

      <Text style={styles.label}>Description</Text>
      <TextInput style={[styles.input, styles.description]} value={description} onChangeText={setDescription} editable={!loading} maxLength={1000} multiline placeholder="Describe your issue..." placeholderTextColor="#999" />
      <Text style={styles.counter}>{description.length}/1000</Text>

      <View style={styles.anonymousCard}>
        <View style={styles.anonymousRow}>
          <Text style={styles.anonymousTitle}>Submit anonymously</Text>
          <Switch value={isAnonymous} disabled={loading} onValueChange={setIsAnonymous} />
        </View>
        <Text style={styles.muted}>Your identity is stored separately and is not shown in staff request details. Avoid including personal information in the description.</Text>
        {isAnonymous ? <Text style={styles.warning}>Anonymous requests will not appear in My Requests.</Text> : null}
      </View>

      <TouchableOpacity style={[styles.button, loading && styles.disabled]} disabled={loading} onPress={handleSubmit}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Submit Request</Text>}
      </TouchableOpacity>
      {message ? <View style={[styles.messageBox, success ? styles.successBox : styles.errorBox]}><Text style={[styles.message, success ? styles.successText : styles.errorText]}>{message}</Text></View> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#101010" },
  container: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 },
  heading: { fontSize: 28, fontWeight: "bold", color: "#fff", marginBottom: 8 },
  subtitle: { color: "#aaa", marginBottom: 25 },
  label: { color: "#fff", fontSize: 16, marginBottom: 10, marginTop: 15 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { padding: 12, borderRadius: 8, backgroundColor: "#292929" },
  selected: { backgroundColor: "#087f5b" },
  chipText: { color: "#fff" },
  suggestion: { backgroundColor: "#17382e", padding: 12, borderRadius: 8, marginBottom: 12 },
  suggestionTitle: { color: "#65d6ae", fontSize: 14 },
  muted: { color: "#aaa", marginTop: 6, lineHeight: 20 },
  input: { backgroundColor: "#202020", color: "#fff", borderWidth: 1, borderColor: "#444", borderRadius: 10, padding: 15, fontSize: 16 },
  description: { height: 140, textAlignVertical: "top" },
  counter: { color: "#999", fontSize: 12, textAlign: "right", marginTop: 6 },
  anonymousCard: { backgroundColor: "#202020", padding: 15, borderRadius: 10, marginTop: 20 },
  anonymousRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  anonymousTitle: { color: "#fff", fontSize: 16, fontWeight: "bold", flex: 1 },
  warning: { color: "#ffb74d", marginTop: 10, fontSize: 14 },
  button: { backgroundColor: "#087f5b", padding: 16, borderRadius: 10, marginTop: 25, alignItems: "center" },
  disabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  messageBox: { padding: 15, borderRadius: 10, marginTop: 15, borderWidth: 1 },
  successBox: { backgroundColor: "#17382e", borderColor: "#087f5b" },
  errorBox: { backgroundColor: "#381d1d", borderColor: "#a94444" },
  message: { textAlign: "center", fontSize: 14 },
  successText: { color: "#65d6ae" },
  errorText: { color: "#ff8a80" },
});
