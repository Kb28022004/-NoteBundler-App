import React, { useState, useEffect } from 'react';
import useTheme from '../../hooks/useTheme';
import { API_BASE_URL } from '../../config';

import { View, StyleSheet, TouchableOpacity, TextInput, Image, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../../components/Header';
import Stepper from '../../components/Stepper';
import AppText from '../../components/AppText';
import ReusableButton from '../../components/ReausableButton';
import FormField from '../../components/FormField';
import { Ionicons } from "@expo/vector-icons";
import CustomDropdown from '../../components/CustomDropdown';
import { useSaveBasicProfileMutation } from '../../features/api/topperApi';
import useApiFeedback from '../../hooks/useApiFeedback';
import Loader from '../../components/Loader';
import { useAlert } from '../../context/AlertContext';
import useInitialLoad from '../../hooks/useInitialLoad';

// Constants
const CLASSES = ['10', '12'];
const BOARDS = ['CBSE', 'ICSE', 'STATE'];
const STREAMS = ['SCIENCE', 'COMMERCE', 'ARTS'];

const SUBJECTS_DATA = {
    '9_10': [
        { id: 'Maths', name: 'Maths', icon: 'calculator' },
        { id: 'Science', name: 'Science', icon: 'flask' },
        { id: 'English', name: 'English', icon: 'book' },
        { id: 'SST', name: 'Social Studies', icon: 'earth' },
        { id: 'Hindi', name: 'Hindi', icon: 'language' },
        { id: 'Sanskrit', name: 'Sanskrit', icon: 'journal' },
        { id: 'Computers', name: 'Computers', icon: 'laptop' },
        { id: 'IT', name: 'IT', icon: 'code-slash' },
    ],
    'SCIENCE': [
        { id: 'Physics', name: 'Physics', icon: 'flash' },
        { id: 'Chemistry', name: 'Chemistry', icon: 'flask' },
        { id: 'Maths', name: 'Maths', icon: 'calculator' },
        { id: 'Biology', name: 'Biology', icon: 'leaf' },
        { id: 'Comp. Sci', name: 'Comp. Sci', icon: 'laptop' },
        { id: 'Info. Prac.', name: 'Info. Prac.', icon: 'server' },
        { id: 'English', name: 'English', icon: 'book' },
        { id: 'Phy. Edu.', name: 'Phy. Edu.', icon: 'fitness' },
        { id: 'Biotechnology', name: 'Biotech', icon: 'color-filter' },
    ],
    'COMMERCE': [
        { id: 'Accountancy', name: 'Accountancy', icon: 'calculator' },
        { id: 'Business Studies', name: 'Business Studies', icon: 'briefcase' },
        { id: 'Economics', name: 'Economics', icon: 'cash' },
        { id: 'Maths', name: 'Maths', icon: 'calculator' },
        { id: 'English', name: 'English', icon: 'book' },
        { id: 'Info. Prac.', name: 'Info. Prac.', icon: 'server' },
        { id: 'Phy. Edu.', name: 'Phy. Edu.', icon: 'fitness' },
    ],
    'ARTS': [
        { id: 'History', name: 'History', icon: 'time' },
        { id: 'Political Science', name: 'Pol. Science', icon: 'people' },
        { id: 'Geography', name: 'Geography', icon: 'earth' },
        { id: 'Economics', name: 'Economics', icon: 'cash' },
        { id: 'Sociology', name: 'Sociology', icon: 'globe' },
        { id: 'Psychology', name: 'Psychology', icon: 'brain' },
        { id: 'Fine Arts', name: 'Fine Arts', icon: 'brush' },
        { id: 'Home Science', name: 'Home Science', icon: 'home' },
        { id: 'English', name: 'English', icon: 'book' },
        { id: 'Phy. Edu.', name: 'Phy. Edu.', icon: 'fitness' },
    ]
};


const TopperProfileSetup = ({ navigation }) => {
    const { showAlert } = useAlert();
    const _themeCtx = useTheme();
    const theme = (_themeCtx && _themeCtx.theme) ? _themeCtx.theme : require('../../theme/Theme').darkTheme;
    const styles = React.useMemo(() => createStyles(theme), [theme]);

    // Form State
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [shortBio, setShortBio] = useState('');
    const isLoading = useInitialLoad(800);
    const [expertiseClass, setExpertiseClass] = useState('');
    const [board, setBoard] = useState('');
    const [stream, setStream] = useState('');
    const [selectedSubjects, setSelectedSubjects] = useState([]);
    const [displayedSubjects, setDisplayedSubjects] = useState([]);
    const [achievements, setAchievements] = useState([]);
    const [newAchievement, setNewAchievement] = useState('');
    const [image, setImage] = useState(null);

    // ─── Validation Errors State ─────────────────────────────────────────────
    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);

    const [saveProfile, { isLoading: isSaving, isSuccess, data, isError, error }] = useSaveBasicProfileMutation();

    useApiFeedback(
        isSuccess, data, isError, error,
        async () => {
            const userStr = await AsyncStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                user.profileCompleted = true;
                await AsyncStorage.setItem('user', JSON.stringify(user));
            }
            navigation.reset({ index: 0, routes: [{ name: 'TopperVerification' }] });
        },
        "Profile saved successfully!"
    );

    // Map backend fieldErrors (from validation middleware) into local `errors` state
    useEffect(() => {
        if (isError && error && error?.data) {
            const backendFieldErrors = error.data.fieldErrors || {};
            const mapped = {};
            Object.entries(backendFieldErrors).forEach(([key, msgs]) => {
                // Keep existing client-side messages but prefer backend messages
                mapped[key] = Array.isArray(msgs) ? msgs.join('; ') : String(msgs);
            });

            // If there are top-level errors array, include them under _general
            if (!Object.keys(mapped).length && Array.isArray(error.data.errors)) {
                mapped._general = error.data.errors.join('; ');
            }

            setErrors(prev => ({ ...prev, ...mapped }));
        }
    }, [isError, error]);

    useEffect(() => {
        let subjects = [];
        if (expertiseClass === '9' || expertiseClass === '10') {
            subjects = SUBJECTS_DATA['9_10'];
        } else if ((expertiseClass === '11' || expertiseClass === '12') && stream) {
            subjects = SUBJECTS_DATA[stream] || [];
        }
        setDisplayedSubjects(subjects);

        setSelectedSubjects([]);
        // Clear stream error when class changes
        if (submitted) validateForm({ expertiseClass, stream: expertiseClass === '12' ? stream : 'ok' });
    }, [expertiseClass, stream]);

    // ─── Live validation (only after first submit attempt) ───────────────────
    const validateForm = (overrides = {}) => {
        const v = {
            firstName: overrides.firstName ?? firstName,
            lastName: overrides.lastName ?? lastName,
            expertiseClass: overrides.expertiseClass ?? expertiseClass,
            board: overrides.board ?? board,
            stream: overrides.stream ?? stream,
        };
        const e = {};
        if (!v.firstName.trim()) e.firstName = 'First name is required';
        if (!v.lastName.trim()) e.lastName = 'Last name is required';
        if (!v.expertiseClass) e.expertiseClass = 'Please select a class';
        if ((v.expertiseClass === '11' || v.expertiseClass === '12') && !v.stream) e.stream = 'Please select a stream';
        if (!v.board) e.board = 'Please select a board';
        if (selectedSubjects.length < 1) e.subjects = 'Select at least one core subject';
        if (achievements.length === 0) e.achievements = 'Add at least one achievement';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const toggleSubject = (subjectName) => {
        let updated;
        if (selectedSubjects.includes(subjectName)) {
            updated = selectedSubjects.filter(s => s !== subjectName);
        } else {
            updated = [...selectedSubjects, subjectName];
        }
        setSelectedSubjects(updated);
        if (submitted) {
            setErrors(prev => ({
                ...prev,
                subjects: updated.length < 1 ? 'Select at least one core subject' : null,
            }));
        }
    };

    const pickImage = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
            let selected = null;
            if (result && result.assets && result.assets.length > 0) selected = result.assets[0];
            else if (result && result.type === 'success') selected = result;
            if (selected && selected.uri) setImage(selected.uri);
        } catch {
            showAlert("Error", "Failed to open gallery.", "error");
        }
    };

    const addAchievement = () => {
        if (newAchievement.trim()) {
            const updated = [...achievements, newAchievement.trim()];
            setAchievements(updated);
            setNewAchievement('');
            if (submitted) setErrors(prev => ({ ...prev, achievements: null }));
        }
    };

    const removeAchievement = (index) => {
        const updated = achievements.filter((_, i) => i !== index);
        setAchievements(updated);
        if (submitted && updated.length === 0)
            setErrors(prev => ({ ...prev, achievements: 'Add at least one achievement' }));
    };

    const handleSave = async () => {
        setSubmitted(true);
        const valid = validateForm();
        if (!valid) {
            showAlert("Missing Fields", "Please fill all required fields marked with *", "warning");
            return;
        }

        const formData = new FormData();
        formData.append("firstName", firstName);
        formData.append("lastName", lastName);
        if (shortBio) formData.append("shortBio", shortBio);
        formData.append("expertiseClass", expertiseClass);
        formData.append("board", board);
        if (expertiseClass === '11' || expertiseClass === '12') formData.append("stream", stream);
        // Send arrays as JSON strings to ensure backend parses them correctly
        if (selectedSubjects && selectedSubjects.length > 0) {
            formData.append("coreSubjects", JSON.stringify(selectedSubjects));
        }
        if (achievements && achievements.length > 0) {
            formData.append("achievements", JSON.stringify(achievements));
        }

        if (image) {
            const filename = image.split('/').pop();
            const match = /\.(\w+)$/.exec(filename);
            const mimeType = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';
            // Prefer Android-friendly file object to avoid blob issues in release builds
            if (Platform.OS === 'android') {
                formData.append('profilePhoto', { uri: image, name: filename, type: mimeType });
            } else {
                try {
                    const resp = await fetch(image);
                    const blob = await resp.blob();
                    const file = blob;
                    Object.defineProperty(file, 'name', { value: filename });
                    Object.defineProperty(file, 'type', { value: mimeType });
                    formData.append('profilePhoto', file);
                } catch (e) {
                    formData.append('profilePhoto', { uri: image, name: filename, type: mimeType });
                }
            }
        }

        // Ping API to catch unreachable/network errors early.
        // Treat HTTP 404 as "reachable but no root" and allow submission to proceed.
        try {
            const pingRes = await fetch(API_BASE_URL, { method: 'GET' });
            if (!pingRes.ok && pingRes.status !== 404) {
                // Non-404 HTTP errors: warn user but allow submit (server may still accept POST)
                showAlert('Network Warning', `API ping returned ${pingRes.status}. Proceeding to submit.`, 'warning');
            }
        } catch (pingErr) {
            // Network-level failures (DNS, unreachable) should stop submission
            showAlert('Network Error', `Unable to reach API at ${API_BASE_URL}: ${String(pingErr)}`, 'error');
            return;
        }

        try {
            await saveProfile(formData).unwrap();
        } catch (err) { /* handled by useApiFeedback */ }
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

    return (
        <View style={{ flex: 1 }}>
            <View style={styles.mainContainer}>
                <Loader visible={isLoading} />
                <View style={styles.container}>
                    <Header
                        title="Setup Topper Profile"
                        onBack={handleBack}
                    />
                    <AppText style={styles.subTitleHeader}>Share your academic details to build trust.</AppText>
                    <Stepper currentStep={3} totalSteps={4} />


                    <KeyboardAwareScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        enableOnAndroid={true}
                        extraScrollHeight={150}
                    >

                        {/* Profile Photo */}
                        <View style={styles.profileSection}>
                            <TouchableOpacity onPress={pickImage} style={styles.avatarContainer}>
                                <Image
                                    source={image ? { uri: image } : require('../../../assets/topper.png')}
                                    style={styles.avatar}
                                />
                                <View style={styles.cameraIcon}>
                                    <Ionicons name="camera" size={14} color="white" />
                                </View>
                            </TouchableOpacity>
                        </View>

                        {/* Names */}
                        <View style={styles.rowBetween}>
                            <View style={styles.halfWidth}>
                                <FormField
                                    label="First Name"
                                    required
                                    placeholder="Enter First Name"
                                    value={firstName}
                                    onChangeText={(t) => {
                                        setFirstName(t);
                                        if (submitted) setErrors(prev => ({ ...prev, firstName: t.trim() ? null : 'First name is required' }));
                                    }}
                                />
                            </View>
                            <View style={styles.halfWidth}>
                                <FormField
                                    label="Last Name"
                                    required
                                    placeholder="Enter Last Name"
                                    value={lastName}
                                    onChangeText={(t) => {
                                        setLastName(t);
                                        if (submitted) setErrors(prev => ({ ...prev, lastName: t.trim() ? null : 'Last name is required' }));
                                    }}
                                />
                            </View>
                        </View>

                        {/* Short Bio */}
                        <FormField
                            label="Short Bio"
                            placeholder="Tell students about your study techniques..."
                            value={shortBio}
                            onChangeText={setShortBio}
                            multiline
                            numberOfLines={3}
                            inputStyle={styles.textArea}
                            textAlignVertical="top"
                        />

                        {/* Expertise Class */}
                        <FormField label="Expertise Class" required error={errors.expertiseClass}>
                            <CustomDropdown
                                options={CLASSES}
                                selectedValue={expertiseClass}
                                onSelect={(v) => {
                                    setExpertiseClass(v);
                                    if (submitted) setErrors(prev => ({ ...prev, expertiseClass: v ? null : 'Please select a class' }));
                                }}
                                placeholder="Select your class (e.g. Class 12)"
                            />
                        </FormField>

                        {/* Stream (Conditionally for Class 11 & 12) */}
                        {(expertiseClass === '11' || expertiseClass === '12') && (
                            <FormField label="Stream" required error={errors.stream}>
                                <CustomDropdown
                                    options={STREAMS}
                                    selectedValue={stream}
                                    onSelect={(v) => {
                                        setStream(v);
                                        if (submitted) setErrors(prev => ({ ...prev, stream: v ? null : 'Please select a stream' }));
                                    }}
                                    placeholder="Select Stream"
                                />
                            </FormField>
                        )}

                        {/* Board */}
                        <FormField label="Education Board" required error={errors.board}>
                            <CustomDropdown
                                options={BOARDS}
                                selectedValue={board}
                                onSelect={(v) => {
                                    setBoard(v);
                                    if (submitted) setErrors(prev => ({ ...prev, board: v ? null : 'Please select a board' }));
                                }}
                                placeholder="Select Board (e.g. CBSE)"
                            />
                        </FormField>

                        {/* Core Subjects */}
                        {displayedSubjects.length > 0 && (
                            <View style={styles.formGroup}>
                                <View style={styles.labelRow}>
                                    <AppText style={styles.label}>Core Subjects</AppText>
                                    <AppText style={styles.required}> *</AppText>
                                </View>
                                <AppText style={styles.subLabel}>Select all subjects you teach.</AppText>
                                <View style={[styles.subjectsGrid, errors.subjects && styles.errorGroupBorder]}>
                                    {displayedSubjects.map((sub) => {
                                        const isSelected = selectedSubjects.includes(sub.id);
                                        return (
                                            <TouchableOpacity
                                                key={sub.id}
                                                style={[styles.subjectChip, isSelected && styles.subjectChipSelected]}
                                                onPress={() => toggleSubject(sub.id)}
                                            >
                                                <Ionicons name={sub.icon} size={16} color={isSelected ? "white" : "#a0aec0"} />
                                                <AppText style={[styles.subjectText, isSelected && styles.subjectTextSelected]}>
                                                    {sub.name}
                                                </AppText>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                        {/* Achievements */}
                        <View style={styles.formGroup}>
                            <View style={styles.labelRowBetween}>
                                <View style={styles.labelRow}>
                                    <Ionicons name="trophy" size={16} color="#4377d8ff" style={{ marginRight: 5 }} />
                                    <AppText style={styles.label}>Topper Achievements</AppText>
                                    <AppText style={styles.required}> *</AppText>
                                </View>
                                <AppText style={styles.hint}>Add at least one</AppText>
                            </View>

                            <View style={styles.chipsContainer}>
                                {achievements.map((ach, index) => (
                                    <View key={index} style={styles.chip}>
                                        <AppText style={styles.chipText}>{ach}</AppText>
                                        <TouchableOpacity onPress={() => removeAchievement(index)}>
                                            <Ionicons name="close" size={16} color={theme.colors.primary} />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>

                            <View style={[styles.addInputContainer, errors.achievements && styles.errorGroupBorder]}>
                                <TextInput
                                    style={styles.addInput}
                                    placeholder="e.g. Gold Medal in Math Olympiad"
                                    placeholderTextColor="#666"
                                    value={newAchievement}
                                    onChangeText={setNewAchievement}
                                    onSubmitEditing={addAchievement}
                                />
                                <TouchableOpacity onPress={addAchievement} style={[styles.addButton, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}>
                                    <Ionicons name="add" size={24} color={theme.colors.textInverse} />
                                </TouchableOpacity>
                            </View>
                        </View>

                        <ReusableButton
                            title="Proceed to Verification"
                            loading={isSaving}
                            loadingText="Saving..."
                            onPress={handleSave}
                            icon="arrow-forward"
                            style={styles.saveButton}
                        />

                    </KeyboardAwareScrollView>
                </View>
            </View>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    mainContainer: { flex: 1, backgroundColor: theme.colors.background },
    container: { flex: 1, paddingHorizontal: theme.layout.screenPadding, backgroundColor: 'transparent' },

    subTitleHeader: { color: theme.colors.textMuted, fontSize: 14, marginTop: 10, marginBottom: 20, textAlign: 'center' },
    scrollContent: { paddingBottom: 40 },
    profileSection: { alignItems: 'center', marginVertical: 20 },
    avatarContainer: { position: 'relative' },
    avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: theme.colors.card },
    cameraIcon: { position: 'absolute', bottom: 0, right: 0, backgroundColor: theme.colors.primary, padding: 6, borderRadius: 15, borderWidth: 2, borderColor: theme.colors.background },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    halfWidth: { width: '48%' },
    formGroup: { marginBottom: 20 },
    labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    labelRowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    label: { fontSize: 14, fontWeight: '600', color: theme.colors.text },
    required: { fontSize: 15, color: theme.colors.danger, fontWeight: '700' },
    hint: { fontSize: 12, color: theme.colors.textMuted },
    subLabel: { fontSize: 12, color: theme.colors.textMuted, marginBottom: 10 },
    textArea: { height: 100 },
    subjectsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 4 },
    errorGroupBorder: { borderRadius: 12, borderWidth: 1.5, borderColor: theme.colors.danger, padding: 8 },
    errorText: { fontSize: 12, color: theme.colors.danger, marginTop: 5 },
    subjectChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, paddingVertical: 10, paddingHorizontal: 15, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.border, gap: 8 },

    subjectChipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    subjectText: { color: theme.colors.textMuted, fontSize: 14 },
    subjectTextSelected: { color: theme.colors.textInverse, fontWeight: '600' },
    chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
    chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.border, gap: 8 },
    chipText: { color: theme.colors.primary, fontSize: 14, fontWeight: '600' },
    addInputContainer: { flexDirection: 'row', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
    addInput: { flex: 1, backgroundColor: theme.colors.modalItem, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 15, color: theme.colors.text, fontSize: 14, borderWidth: 1, borderColor: theme.colors.border },

    addButton: { backgroundColor: theme.colors.card, width: 50, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border },
    saveButton: { marginTop: 10, marginBottom: 30, backgroundColor: theme.colors.primary },
});

export default TopperProfileSetup;
