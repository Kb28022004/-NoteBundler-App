import useTheme from '../../hooks/useTheme';
import { darkTheme } from '../../theme/Theme';
import { useMemo,useState,useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Image, Platform, ScrollView } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Stepper from '../../components/Stepper';
import AppText from '../../components/AppText';
import PageHeader from '../../components/PageHeader';
import ReusableButton from '../../components/ReausableButton';
import FormField from '../../components/FormField';
import { Ionicons } from "@expo/vector-icons";
import CustomDropdown from '../../components/CustomDropdown';
import { useCreateProfileMutation } from '../../features/api/studentApi';
import useApiFeedback from '../../hooks/useApiFeedback';
import { API_BASE_URL } from '../../config';
import Loader from '../../components/Loader';
import { useAlert } from '../../context/AlertContext';
import useInitialLoad from '../../hooks/useInitialLoad';

const CLASSES = ['8', '9', '10', '11', '12'];
const BOARDS = ['CBSE', 'ICSE', 'State Board'];
const MEDIUMS = ['ENGLISH', 'HINDI'];
const STREAMS = ['Science (PCM)', 'Science (PCB)', 'Science (PCMB)', 'Commerce', 'Arts'];

const SUBJECTS_DATA = {
    general: [
        { id: 'maths', name: 'Maths', icon: 'calculator' },
        { id: 'science', name: 'Science', icon: 'flask' },
        { id: 'english', name: 'English', icon: 'book' },
        { id: 'sst', name: 'Social Studies', icon: 'earth' },
        { id: 'hindi', name: 'Hindi', icon: 'language' },
        { id: 'sanskrit', name: 'Sanskrit', icon: 'book' },
        { id: 'computers', name: 'Computers', icon: 'laptop' },
        { id: 'it', name: 'IT', icon: 'code-slash' },
    ],
    pcmb: [
        { id: 'phy', name: 'Physics', icon: 'flash' },
        { id: 'chem', name: 'Chemistry', icon: 'flask' },
        { id: 'maths', name: 'Maths', icon: 'calculator' },
        { id: 'bio', name: 'Biology', icon: 'leaf' },
        { id: 'english', name: 'English', icon: 'book' },
        { id: 'cs', name: 'Comp. Sci', icon: 'laptop' },
        { id: 'ip', name: 'Info. Prac.', icon: 'server' },
        { id: 'pe', name: 'Phy. Edu.', icon: 'fitness' },
        { id: 'bt', name: 'Biotech', icon: 'color-filter' },
    ],
    commerce: [
        { id: 'acc', name: 'Accountancy', icon: 'calculator' },
        { id: 'bst', name: 'Business Studies', icon: 'briefcase' },
        { id: 'eco', name: 'Economics', icon: 'cash' },
        { id: 'maths', name: 'Maths', icon: 'calculator' },
        { id: 'english', name: 'English', icon: 'book' },
        { id: 'ip', name: 'Info. Prac.', icon: 'server' },
        { id: 'pe', name: 'Phy. Edu.', icon: 'fitness' },
    ],
    arts: [
        { id: 'hist', name: 'History', icon: 'time' },
        { id: 'pol', name: 'Pol. Science', icon: 'people' },
        { id: 'geo', name: 'Geography', icon: 'earth' },
        { id: 'eco', name: 'Economics', icon: 'cash' },
        { id: 'english', name: 'English', icon: 'book' },
        { id: 'psych', name: 'Psychology', icon: 'brain' },
        { id: 'soc', name: 'Sociology', icon: 'globe' },
        { id: 'fine', name: 'Fine Arts', icon: 'brush' },
        { id: 'home', name: 'Home Science', icon: 'home' },
        { id: 'pe', name: 'Phy. Edu.', icon: 'fitness' },
    ]
};


const StudentProfileSetup = ({ navigation }) => {
    const _themeCtx = useTheme();
    const theme = (_themeCtx && _themeCtx.theme) ? _themeCtx.theme : darkTheme;
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { showAlert } = useAlert();

    const [fullName, setFullName] = useState('');
    const [selectedClass, setSelectedClass] = useState('11');
    const [selectedBoard, setSelectedBoard] = useState('CBSE');
    const [selectedMedium, setSelectedMedium] = useState('ENGLISH');
    const [selectedStream, setSelectedStream] = useState('');
    const [selectedSubjects, setSelectedSubjects] = useState([]);
    const [displayedSubjects, setDisplayedSubjects] = useState([]);
    const [image, setImage] = useState(null);
    const isLoading = useInitialLoad(1000);

    // ─── Validation ───────────────────────────────────────────────────────────
    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);

    const [createProfile, { isLoading: createProfileLoading, isSuccess, data, isError, error }] = useCreateProfileMutation();
    const [isUploading, setIsUploading] = useState(false);

    useApiFeedback(isSuccess, data, isError, error, async () => {
        const userStr = await AsyncStorage.getItem('user');
        if (userStr) {
            const user = JSON.parse(userStr);
            user.profileCompleted = true;
            await AsyncStorage.setItem('user', JSON.stringify(user));
        }
        navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    }, "Profile created successfully!");

    useEffect(() => {
        let subjects = [];
        const isHigherClass = ['11', '12', 'Dropper'].includes(selectedClass);
        if (!isHigherClass) {
            subjects = SUBJECTS_DATA.general;
            if (selectedStream) setSelectedStream('');
        } else {
            if (selectedStream.includes('PCM') || selectedStream.includes('PCB')) {
                subjects = SUBJECTS_DATA.pcmb;
            } else if (selectedStream === 'Commerce') {
                subjects = SUBJECTS_DATA.commerce;
            } else if (selectedStream === 'Arts') {
                subjects = SUBJECTS_DATA.arts;
            }
        }
        setDisplayedSubjects(subjects);
        setSelectedSubjects([]);
    }, [selectedClass, selectedStream]);

    const validateForm = () => {
        const e = {};
        if (!fullName.trim()) e.fullName = 'Full name is required';
        if (!selectedSubjects || selectedSubjects.length < 3) e.subjects = 'Please select at least 3 subjects';
        setErrors(e);
        if (Object.keys(e).length === 0) return { valid: true };
        return { valid: false, message: Object.values(e).filter(Boolean).join('; ') };
    };

    const pickImage = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
            let selected = null;
            if (result && result.assets && result.assets.length > 0) selected = result.assets[0];
            else if (result && result.type === 'success') selected = result;
            if (selected && selected.uri) setImage(selected.uri);
        } catch {
            showAlert("Error", "Failed to open gallery. Please try again.", "error");
        }
    };

    const toggleSubject = (subjectId) => {
        setSelectedSubjects(prev =>
            prev.includes(subjectId) ? prev.filter(id => id !== subjectId) : [...prev, subjectId]
        );
    };

    const handleSave = async () => {
        setSubmitted(true);

        // Validate early
        const validation = validateForm();
        if (!validation.valid) {
            showAlert("Missing Fields", validation.message, "warning");
            return;
        }

        // Quick connectivity check to the API before building/uploading large payloads
        try {
            const pingRes = await fetch(API_BASE_URL, { method: 'GET' });
            console.log('API ping status:', pingRes.status);
        } catch (pingErr) {
            console.error('API ping failed:', pingErr);
            showAlert('Network Error', `Unable to reach API at ${API_BASE_URL}: ${String(pingErr)}`, 'error');
            return;
        }

        const formData = new FormData();
        formData.append("fullName", fullName);
        formData.append("class", selectedClass);
        formData.append("board", selectedBoard);
        formData.append("medium", selectedMedium);
        if (selectedStream) formData.append("stream", selectedStream);
        // send subjects as a JSON string so backend can JSON.parse reliably
        if (selectedSubjects.length) formData.append("subjects", JSON.stringify(selectedSubjects));

        if (image) {
            const filename = image.split('/').pop();
            const match = /\.(\w+)$/.exec(filename);
            const mimeType = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';

            console.log('photo append', { filename, mimeType, uri: image, platform: Platform.OS });

            // On Android release builds fetching local URIs to blob sometimes fails.
            // Use the { uri, name, type } form on Android which is supported by RN fetch multipart.
            if (Platform.OS === 'android') {
                formData.append('photo', { uri: image, name: filename, type: mimeType });
            } else {
                try {
                    const resp = await fetch(image);
                    const blob = await resp.blob();
                    const file = blob;
                    Object.defineProperty(file, 'name', { value: filename });
                    Object.defineProperty(file, 'type', { value: mimeType });
                    formData.append('photo', file);
                } catch (e) {
                    formData.append('photo', { uri: image, name: filename, type: mimeType });
                }
            }
        }

        // If an image is present, use a raw fetch upload to mirror the working curl
        if (image) {
            const uploadWithFetch = async (fd) => {
                const token = await AsyncStorage.getItem('token');
                const url = `${API_BASE_URL}/students/`;
                console.log('Uploading to', url);
                console.log('upload token present?', !!token, 'tokenLen=', token ? token.length : 0);
                const res = await fetch(url, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        // DO NOT set Content-Type; let fetch set the multipart boundary
                    },
                    body: fd,
                });

                const text = await res.text();
                let data = null;
                try { data = text ? JSON.parse(text) : null; } catch (e) { data = { message: text }; }

                if (!res.ok) {
                    const err = { data: data || { message: res.statusText }, status: res.status };
                    throw err;
                }

                // On success, mark profile completed and navigate
                const userStr = await AsyncStorage.getItem('user');
                if (userStr) {
                    const user = JSON.parse(userStr);
                    user.profileCompleted = true;
                    await AsyncStorage.setItem('user', JSON.stringify(user));
                }
                navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
                return data;
            };

            setIsUploading(true);
            try {
                await uploadWithFetch(formData);
            } catch (err) {
                console.error('createProfile fetch error:', err);
                let msg = 'Network request failed';
                try {
                    if (err && err.data) {
                        const d = err.data;
                        if (d.details && Array.isArray(d.details)) msg = d.details.map(i => i.message).join('; ');
                        else if (d.message) msg = d.message;
                        else msg = JSON.stringify(d);
                    } else if (err && err.error) msg = err.error;
                    else if (typeof err === 'string') msg = err;
                    else msg = JSON.stringify(err);
                } catch (e) {
                    msg = 'Network request failed';
                }
                showAlert('Error', msg, 'error');
            } finally {
                setIsUploading(false);
            }
        } else {
            try {
                await createProfile(formData).unwrap();
            } catch (err) {
                console.error('createProfile error:', err);
                let msg = 'Network request failed';
                try {
                    if (err && err.data) {
                        const d = err.data;
                        if (d.details && Array.isArray(d.details)) msg = d.details.map(i => i.message).join('; ');
                        else if (d.message) msg = d.message;
                        else msg = JSON.stringify(d);
                    } else if (err && err.error) msg = err.error;
                    else if (typeof err === 'string') msg = err;
                    else msg = JSON.stringify(err);
                } catch (e) {
                    msg = 'Network request failed';
                }
                showAlert('Error', msg, 'error');
            }
        }
    };

    const handleBack = async () => {
        if (navigation.canGoBack()) {
            navigation.goBack();
        } else {
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('user');
            navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        }
    };

    const isHigherSecondary = ['11', '12', 'Dropper'].includes(selectedClass);

    return (
        <View style={{ flex: 1 }}>
            <View style={styles.mainContainer}>
                <Loader visible={isLoading} />
                <View style={styles.container}>
                    <PageHeader
                        title="Set up your profile"
                        onBackPress={handleBack}
                        paddingHorizontal={20}
                    />
                    <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
                        <Stepper currentStep={3} totalSteps={3} />
                    </View>

                    <KeyboardAwareScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        enableOnAndroid={true}
                        extraScrollHeight={80}
                    >

                        {/* Profile Photo */}
                        <View style={styles.profileSection}>
                            <TouchableOpacity onPress={pickImage} style={styles.avatarContainer}>
                                <Image
                                    source={image ? { uri: image } : require('../../../assets/student.png')}
                                    style={styles.avatar}
                                />
                                <View style={styles.editIcon}>
                                    <Ionicons name="pencil" size={16} color="white" />
                                </View>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={pickImage}>
                                <AppText style={styles.uploadText}>Upload Photo</AppText>
                            </TouchableOpacity>
                        </View>

                        {/* Full Name */}
                        <FormField
                            label="Full Name"
                            required
                            error={errors.fullName}
                            placeholder="Enter your Full Name"
                            value={fullName}
                            onChangeText={(t) => {
                                setFullName(t);
                                if (submitted) setErrors(prev => ({ ...prev, fullName: t.trim() ? null : 'Full name is required' }));
                            }}
                        />

                        {/* Class Selection */}
                        <View style={styles.formGroup}>
                            <View style={styles.labelRow}>
                                <AppText style={styles.label}>Which class are you in?</AppText>
                                <AppText style={styles.required}> *</AppText>
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <View style={styles.row}>
                                    {CLASSES.map((cls) => (
                                        <TouchableOpacity
                                            key={cls}
                                            style={[styles.chip, selectedClass === cls && styles.chipSelected]}
                                            onPress={() => setSelectedClass(cls)}
                                        >
                                            <AppText style={[styles.chipText, selectedClass === cls && styles.chipTextSelected]}>
                                                {cls}
                                            </AppText>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </ScrollView>
                        </View>

                        {/* Stream (Conditional) */}
                        {isHigherSecondary && (
                            <FormField label="Select Stream" required error={errors.stream}>
                                <CustomDropdown
                                    options={STREAMS}
                                    selectedValue={selectedStream}
                                    onSelect={(v) => {
                                        setSelectedStream(v);
                                        if (submitted) setErrors(prev => ({ ...prev, stream: null }));
                                    }}
                                    placeholder="Choose Stream"
                                />
                            </FormField>
                        )}

                        {/* Board & Medium */}
                        <View style={styles.rowBetween}>
                            <View style={styles.halfWidth}>
                                <FormField label="Board" required error={errors.board}>
                                    <CustomDropdown
                                        options={BOARDS}
                                        selectedValue={selectedBoard}
                                        onSelect={setSelectedBoard}
                                        placeholder="Select Board"
                                    />
                                </FormField>
                            </View>
                            <View style={styles.halfWidth}>
                                <FormField label="Medium" required error={errors.medium}>
                                    <CustomDropdown
                                        options={MEDIUMS}
                                        selectedValue={selectedMedium}
                                        onSelect={setSelectedMedium}
                                        placeholder="Select Medium"
                                    />
                                </FormField>
                            </View>
                        </View>

                        {/* Subjects */}
                        {displayedSubjects.length > 0 && (
                            <View style={styles.formGroup}>
                                <View style={styles.labelRow}>
                                    <AppText style={styles.label}>Subjects of Interest</AppText>
                                </View>
                                <AppText style={styles.subLabel}>Pick at least 3 subjects to personalize your feed.</AppText>
                                <View style={styles.subjectsGrid}>
                                    {displayedSubjects.map((sub) => {
                                        const isSelected = selectedSubjects.includes(sub.id);
                                        return (
                                            <TouchableOpacity
                                                key={sub.id}
                                                style={[styles.subjectChip, isSelected && styles.subjectChipSelected]}
                                                onPress={() => toggleSubject(sub.id)}
                                            >
                                                <Ionicons name={sub.icon} size={18} color={isSelected ? "white" : theme.colors.textSubtle} />
                                                <AppText style={[styles.subjectText, isSelected && styles.subjectTextSelected]}>
                                                    {sub.name}
                                                </AppText>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                                        <ReusableButton
                                            title="Save & Continue"
                                            loading={createProfileLoading || isUploading}
                                            loadingText="Saving..."
                                            onPress={handleSave}
                                            style={styles.saveButton}
                                        />

                    </KeyboardAwareScrollView>
                </View>
            </View>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    mainContainer: { flex: 1 },
    container: { flex: 1, backgroundColor: theme.colors.background },
    scrollContent: { paddingBottom: 40, paddingHorizontal: theme.layout.screenPadding },
    profileSection: { alignItems: 'center', marginVertical: 20 },
    avatarContainer: { position: 'relative' },
    avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: theme.colors.primary },
    editIcon: { position: 'absolute', bottom: 0, right: 0, backgroundColor: theme.colors.primary, padding: 8, borderRadius: 20, borderWidth: 2, borderColor: theme.colors.background },
    uploadText: { color: theme.colors.primary, marginTop: 10, fontSize: 14, fontWeight: '600' },
    formGroup: { marginBottom: 20 },
    labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    label: { fontSize: 14, fontWeight: '600', color: theme.colors.text },
    required: { fontSize: 15, color: theme.colors.danger, fontWeight: '700' },
    subLabel: { fontSize: 12, color: theme.colors.textMuted, marginBottom: 10 },
    row: { flexDirection: 'row', gap: 10 },
    chip: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: theme.colors.card,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginRight: 10
    },
    chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    chipText: { color: theme.colors.textMuted, fontSize: 16, fontWeight: 'bold' },
    chipTextSelected: { color: 'white' },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 0 },
    halfWidth: { width: '48%' },
    subjectsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    subjectChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        paddingVertical: 10,
        paddingHorizontal: 15,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 8
    },
    subjectChipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    subjectText: { color: theme.colors.textMuted, fontSize: 14 },
    subjectTextSelected: { color: 'white', fontWeight: '600' },
    saveButton: { marginTop: 10, marginBottom: 30 },
});

export default StudentProfileSetup;
