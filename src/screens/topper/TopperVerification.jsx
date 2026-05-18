import React, { useState, useEffect } from 'react';
import useTheme from '../../hooks/useTheme';

import { View, StyleSheet, TextInput, TouchableOpacity, Image, Alert, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as DocumentPicker from 'expo-document-picker';
import PageHeader from '../../components/PageHeader';
import Stepper from '../../components/Stepper';
import AppText from '../../components/AppText';
import ReusableButton from '../../components/ReausableButton';
import { Ionicons } from "@expo/vector-icons";
import CustomDropdown from '../../components/CustomDropdown';
import { useSubmitVerificationMutation, useGetProfileQuery } from '../../features/api/topperApi';
import useApiFeedback from '../../hooks/useApiFeedback';
import Loader from '../../components/Loader';
import { useAlert } from '../../context/AlertContext';
import ResourcePickerModal from '../../components/ResourcePickerModal';

const SUBJECTS_MAP = {
    '12': {
        'SCIENCE': ['Physics', 'Chemistry', 'Maths'],
        'COMMERCE': ['Accountancy', 'Business Studies', 'Economics'],
        'ARTS': ['History', 'Political Science', 'Geography'],
    },
    '10': ['Maths', 'Science', 'English', 'Social Studies', 'Hindi']
};

const TopperVerification = ({ navigation }) => {
    const _themeCtx = useTheme();
    const theme = (_themeCtx && _themeCtx.theme) ? _themeCtx.theme : require('../../theme/Theme').darkTheme;
    const styles = React.useMemo(() => createStyles(theme), [theme]);
    const { showAlert } = useAlert();

    const [marksheet, setMarksheet] = useState(null);
    const [yearOfPassing, setYearOfPassing] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isPickerVisible, setIsPickerVisible] = useState(false);

    // ─── Validation ───────────────────────────────────────────────────────────
    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);

    const { data: profileData, isLoading: isProfileLoading } = useGetProfileQuery();

    // Subject Marks State
    const [subjectMarks, setSubjectMarks] = useState([]);

    useEffect(() => {
        if (profileData?.data) {
            const { expertiseClass, stream, coreSubjects, subjectMarks: existingMarks, marksheetUrl, yearOfPassing } = profileData.data;

            // Populate marksheet if not already selected by the user
            if (!marksheet && marksheetUrl) {
                setMarksheet({ uri: marksheetUrl, name: 'marksheet' });
            }

            // Populate year if not already selected
            if (!yearOfPassing && profileData.data.yearOfPassing) {
                setYearOfPassing(String(profileData.data.yearOfPassing));
            }

            // If there are saved subject marks, use them. Otherwise derive defaults.
            if ((!subjectMarks || subjectMarks.length === 0) && existingMarks && existingMarks.length > 0) {
                setSubjectMarks(existingMarks.map(s => ({ subject: s.subject, marks: String(s.marks) })));
            } else if (!subjectMarks || subjectMarks.length === 0) {
                let initialSubjects = [];

                if (coreSubjects && coreSubjects.length > 0) {
                    initialSubjects = coreSubjects.map(sub => ({ subject: sub, marks: '' }));
                } else if (expertiseClass === '12' && stream && SUBJECTS_MAP['12'][stream]) {
                    initialSubjects = SUBJECTS_MAP['12'][stream].map(sub => ({ subject: sub, marks: '' }));
                } else if (expertiseClass === '10') {
                    initialSubjects = SUBJECTS_MAP['10'].map(sub => ({ subject: sub, marks: '' }));
                } else {
                    initialSubjects = [
                        { subject: 'Physics', marks: '' },
                        { subject: 'Chemistry', marks: '' },
                        { subject: 'Maths', marks: '' },
                    ];
                }
                setSubjectMarks(initialSubjects);
            }
        }
    }, [profileData]);

    // Generate years (e.g., 2024 down to 2010)
    const currentYear = new Date().getFullYear();
    const YEARS = Array.from({ length: 15 }, (_, i) => (currentYear - i).toString());

    // Custom Hook for initial loading
    useEffect(() => {
        if (!isProfileLoading) {
            const timer = setTimeout(() => {
                setIsLoading(false);
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [isProfileLoading]);

    // Redirect based on existing topper profile status:
    // - If already submitted and pending, show approval pending screen
    // - If already approved, go to Home
    useEffect(() => {
        const status = profileData?.data?.status;
        if (status === 'PENDING') {
            navigation.replace('TopperApprovalPending');
        } else if (status === 'APPROVED') {
            navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
        }
    }, [profileData, navigation]);

    const [submitVerification, { isLoading: isSubmitting, isSuccess, data, isError, error }] = useSubmitVerificationMutation();

    useApiFeedback(
        isSuccess,
        data,
        isError,
        error,
        () => navigation.reset({
            index: 0,
            routes: [{ name: 'TopperApprovalPending' }],
        }),
        "Verification submitted successfully!"
    );

    const pickMarksheet = () => setIsPickerVisible(true);

    const handlePickGallery = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'image/*',
                copyToCacheDirectory: true,
            });
            // Normalize result shapes: { assets: [...] } or { type: 'success', uri, name }
            let selected = null;
            if (result && result.assets && result.assets.length > 0) selected = result.assets[0];
            else if (result && result.type === 'success') selected = result;

            if (selected) {
                const uri = selected.uri;
                const name = selected.name || (uri && uri.split('/').pop()) || 'image';
                const lower = (name || '').toLowerCase();
                const mimeType = selected.mimeType || (lower.endsWith('.png') ? 'image/png' : 'image/jpeg');
                setMarksheet({ uri, name, mimeType });
                if (submitted) setErrors(prev => ({ ...prev, marksheet: null }));
            }
        } catch (e) {
            showAlert("Error", "Failed to pick image", "error");
        }
    };

    const handlePickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['image/*', 'application/pdf'],
                copyToCacheDirectory: true,
            });
            if (result.type === 'success') {
                setMarksheet({ uri: result.uri, name: result.name, mimeType: result.mimeType || (result.name && result.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg') });
                if (submitted) setErrors(prev => ({ ...prev, marksheet: null }));
            }
        } catch (e) {
            showAlert("Error", "Failed to pick document", "error");
        }
    };

    const handleSubjectChange = (text, index, field) => {
        const newMarks = [...subjectMarks];
        newMarks[index][field] = text;
        setSubjectMarks(newMarks);
    };

    const [newSubjectInput, setNewSubjectInput] = useState('');
    const [newMarksInput, setNewMarksInput] = useState('');

    const removeSubjectRow = (index) => {
        const newMarks = subjectMarks.filter((_, i) => i !== index);
        setSubjectMarks(newMarks);
    };

    const addNewSubjectEntry = () => {
        if (!newSubjectInput.trim()) {
            showAlert("Input Required", "Please enter a subject name", "warning");
            return;
        }
        if (!newMarksInput.trim()) {
            showAlert("Input Required", "Please enter marks", "warning");
            return;
        }

        const n = Number(newMarksInput);
        if (n < 90) {
            showAlert("Qualification", "Marks must be 90 or above to qualify as a topper", "warning");
            return;
        }
        if (n > 100) {
            showAlert("Limit Exceeded", "Marks cannot exceed 100", "warning");
            return;
        }

        setSubjectMarks([...subjectMarks, { subject: newSubjectInput.trim(), marks: newMarksInput.trim() }]);
        setNewSubjectInput('');
        setNewMarksInput('');

        // Clear global errors for subjects if they existed
        if (submitted) {
            setErrors(prev => {
                const newErr = { ...prev };
                delete newErr.subjects;
                return newErr;
            });
        }
    };

    const handleSubmit = async () => {
        setSubmitted(true);

        // Check if there's any text in the bottom input that wasn't added
        let currentMarks = [...subjectMarks];
        if (newSubjectInput.trim() || newMarksInput.trim()) {
            // We can either auto-add it or warn them. 
            // Best to just add it if it's valid
            if (newSubjectInput.trim() && newMarksInput.trim()) {
                const n = Number(newMarksInput);
                if (n >= 90 && n <= 100) {
                    currentMarks.push({ subject: newSubjectInput.trim(), marks: newMarksInput.trim() });
                }
            }
        }

        // ── Build error map ──────────────────────────────────────────────────
        const e = {};
        if (!marksheet) e.marksheet = 'Please upload your marksheet';
        if (!yearOfPassing) e.year = 'Please select your year of passing';
        if (currentMarks.length === 0) e.subjects = 'Add at least one subject';

        const badSubject = currentMarks.findIndex(s => !s.subject.trim());
        const badMarks = currentMarks.findIndex(s => !s.marks.trim());
        const lowMarks = currentMarks.findIndex(s => s.marks.trim() && Number(s.marks) < 90);
        const outOfRange = currentMarks.findIndex(s => Number(s.marks) > 100);

        if (badSubject !== -1) e[`subject_${badSubject}`] = 'Subject name required';
        if (badMarks !== -1) e[`marks_${badMarks}`] = 'Marks required';
        if (lowMarks !== -1) e[`marks_${lowMarks}`] = 'Marks must be ≥ 90 to qualify';
        if (outOfRange !== -1) e[`marks_${outOfRange}`] = 'Marks cannot exceed 100';

        setErrors(e);

        if (Object.keys(e).length > 0) {
            showAlert("Missing Fields", "Please fill all required fields marked with *", "warning");
            return;
        }

        const formData = new FormData();
        formData.append("yearOfPassing", yearOfPassing);
        formData.append("subjectMarks", JSON.stringify(currentMarks));

        const uri = marksheet.uri;
        const name = marksheet.name || marksheet.fileName || 'marksheet.jpg';
        const type = marksheet.mimeType || 'image/jpeg';
        formData.append("marksheet", { uri, name, type });

        try {
            await submitVerification(formData).unwrap();
        } catch (err) { /* handled by useApiFeedback */ }
    };

    return (
        <View style={{ flex: 1 }}>
            <View style={styles.mainContainer}>
                <Loader visible={isLoading} />
                <View style={styles.container}>
                    <PageHeader
                        title="Verification"
                        onBackPress={() => navigation.goBack()}
                    // rightComponent={
                    //     <TouchableOpacity onPress={() => navigation.navigate('Home')}>
                    //         <AppText style={styles.skipText}>Skip</AppText>
                    //     </TouchableOpacity>
                    // }
                    />

                    <View style={{ paddingHorizontal: theme.layout.screenPadding }}>

                        <AppText style={styles.headerTitle}>Verify Academic Details</AppText>
                        <AppText style={styles.headerSubtitle}>Please upload proof of your academic achievements.</AppText>

                        <View style={styles.warningContainer}>
                            <Ionicons name="eye-off" size={16} color="#ed8936" />
                            <AppText style={styles.warningText}>Blur sensitive info like address & phone number.</AppText>
                        </View>

                        <Stepper currentStep={4} totalSteps={4} />
                    </View>

                    <KeyboardAwareScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        enableOnAndroid={true}
                        extraScrollHeight={250}
                    >

                        {/* Upload Section */}
                        <View style={styles.sectionLabelRow}>
                            <AppText style={styles.sectionLabel}>
                                <Ionicons name="cloud-upload" size={14} color="#63b3ed" /> Upload Marksheet
                            </AppText>
                            <AppText style={styles.required}> *</AppText>
                        </View>

                        <TouchableOpacity
                            style={[styles.uploadBox, errors.marksheet && styles.uploadBoxError]}
                            onPress={pickMarksheet}
                        >
                            {marksheet ? (
                                <View style={styles.filePreview}>
                                    <Ionicons name="document-text" size={30} color="#63b3ed" />
                                    <AppText style={styles.fileName}>{marksheet.name || 'Selected File'}</AppText>
                                    <Ionicons name="checkmark-circle" size={20} color="#48bb78" />
                                </View>
                            ) : (
                                <>
                                    <View style={styles.iconCircle}>
                                        <Ionicons name="camera" size={24} color={errors.marksheet ? '#EF4444' : '#a0aec0'} />
                                    </View>
                                    <AppText style={[styles.uploadLink, errors.marksheet && { color: '#EF4444' }]}>Tap to upload photo</AppText>
                                    <AppText style={styles.uploadHint}>JPG, PNG or PDF (Max 5MB)</AppText>
                                </>
                            )}
                        </TouchableOpacity>
                        {errors.marksheet && <AppText style={styles.errorText}>{errors.marksheet}</AppText>}


                        {/* Year of Passing */}
                        <View style={styles.sectionLabelRow}>
                            <AppText style={styles.sectionLabel}>
                                <Ionicons name="calendar" size={14} color="#63b3ed" /> Year of Passing
                            </AppText>
                            <AppText style={styles.required}> *</AppText>
                        </View>
                        <View style={errors.year && styles.dropdownError}>
                            <CustomDropdown
                                options={YEARS}
                                selectedValue={yearOfPassing}
                                onSelect={(v) => {
                                    setYearOfPassing(v);
                                    if (submitted) setErrors(prev => ({ ...prev, year: null }));
                                }}
                                placeholder="Select Year"
                            />
                        </View>
                        {errors.year && <AppText style={styles.errorText}>{errors.year}</AppText>}


                        {/* Subject Marks */}
                        <View style={styles.flexRowBetween}>
                            <View style={styles.sectionLabelRow}>
                                <AppText style={styles.sectionLabel}>
                                    <Ionicons name="stats-chart" size={14} color="#63b3ed" /> Subject Marks
                                </AppText>
                                <AppText style={styles.required}> *</AppText>
                            </View>
                            <AppText style={styles.hintText}>Add all subjects</AppText>
                        </View>
                        {errors.subjects && <AppText style={styles.errorText}>{errors.subjects}</AppText>}

                        {subjectMarks.map((item, index) => (
                            <View
                                key={index}
                                style={[
                                    styles.marksRow,
                                    (errors[`subject_${index}`] || errors[`marks_${index}`]) && styles.marksRowError
                                ]}
                            >
                                {/* Subject Icon Circle */}
                                <View style={styles.subjectIcon}>
                                    <AppText style={{ color: '#a0aec0', fontSize: 10, fontWeight: 'bold' }}>
                                        {item.subject ? item.subject.substring(0, 2).toUpperCase() : '??'}
                                    </AppText>
                                </View>

                                <View style={styles.inputsContainer}>
                                    <TextInput
                                        style={[
                                            styles.subjectInput,
                                            errors[`subject_${index}`] && { color: '#EF4444' }
                                        ]}
                                        placeholder="Subject"
                                        placeholderTextColor={errors[`subject_${index}`] ? '#EF4444' : '#666'}
                                        value={item.subject}
                                        onChangeText={(text) => {
                                            handleSubjectChange(text, index, 'subject');
                                            if (submitted && text.trim())
                                                setErrors(prev => ({ ...prev, [`subject_${index}`]: null }));
                                        }}
                                    />
                                    <View style={styles.divider} />
                                    <TextInput
                                        style={[
                                            styles.marksInput,
                                            errors[`marks_${index}`] && { color: '#EF4444' }
                                        ]}
                                        placeholder="Marks"
                                        placeholderTextColor={errors[`marks_${index}`] ? '#EF4444' : '#666'}
                                        keyboardType="numeric"
                                        value={item.marks}
                                        onChangeText={(text) => {
                                            handleSubjectChange(text, index, 'marks');
                                            // Live validation: show error as soon as a complete number < 90 is typed
                                            if (submitted || text.length >= 2) {
                                                const n = Number(text);
                                                const newErr = text.trim() === ''
                                                    ? (submitted ? 'Marks required' : null)
                                                    : n < 90 ? 'Marks must be ≥ 90 to qualify'
                                                        : n > 100 ? 'Marks cannot exceed 100'
                                                            : null;
                                                setErrors(prev => ({ ...prev, [`marks_${index}`]: newErr }));
                                            }
                                        }}
                                        maxLength={3}
                                    />
                                    <AppText style={styles.totalText}>/100 (≥90)</AppText>
                                </View>

                                <TouchableOpacity onPress={() => removeSubjectRow(index)} style={styles.closeButton}>
                                    <Ionicons name="close" size={16} color="#a0aec0" />
                                </TouchableOpacity>
                            </View>
                        ))}

                        {/* Add Button */}
                        <View style={styles.addRowContainer}>
                            <View style={styles.inputsContainer}>
                                <TextInput
                                    style={styles.subjectInput}
                                    placeholder="Add Subject"
                                    placeholderTextColor="#666"
                                    value={newSubjectInput}
                                    onChangeText={setNewSubjectInput}
                                />
                                <View style={styles.divider} />
                                <TextInput
                                    style={styles.marksInput}
                                    placeholder="Marks"
                                    placeholderTextColor="#666"
                                    keyboardType="numeric"
                                    value={newMarksInput}
                                    onChangeText={setNewMarksInput}
                                    maxLength={3}
                                />
                                <AppText style={styles.totalText}>/100</AppText>
                            </View>
                            <TouchableOpacity style={styles.addButton} onPress={addNewSubjectEntry}>
                                <Ionicons name="add" size={24} color="white" />
                            </TouchableOpacity>
                        </View>

                        <ReusableButton
                            title="Submit for Verification"
                            loading={isSubmitting}
                            loadingText="Submitting..."
                            onPress={handleSubmit}
                            icon="checkmark-circle"
                            style={styles.submitButton}
                        />

                    </KeyboardAwareScrollView>
                </View>
            </View>

            <ResourcePickerModal
                visible={isPickerVisible}
                onClose={() => setIsPickerVisible(false)}
                onSelectGallery={handlePickGallery}
                onSelectDocument={handlePickDocument}
            />
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    mainContainer: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },

    container: {
        flex: 1,
        backgroundColor: 'transparent'
    },
    headerRow: {
        marginBottom: 10,
    },
    skipText: {
        color: theme.colors.primary,
        fontWeight: 'bold',
        fontSize: 14,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: theme.colors.text,
        marginBottom: 5,
    },
    headerSubtitle: {
        color: theme.colors.textMuted,
        fontSize: 14,
        marginBottom: 10,
    },
    warningContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 20,
    },
    warningText: {
        color: theme.colors.warning,
        fontSize: 12,
    },
    scrollContent: {
        paddingBottom: 40,
        paddingTop: 10,
        paddingHorizontal: theme.layout.screenPadding,
    },

    sectionLabel: {
        fontSize: 14,
        fontWeight: 'bold',
        color: theme.colors.text,
        marginBottom: 10,
        marginTop: 20,
    },
    sectionLabelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        marginTop: 20,
    },
    required: {
        fontSize: 15,
        color: theme.colors.danger,
        fontWeight: '700',
    },
    errorText: {
        fontSize: 12,
        color: theme.colors.danger,
        marginTop: 4,
        marginBottom: 4,
    },
    uploadBoxError: {
        borderColor: theme.colors.danger,
        backgroundColor: 'rgba(239, 68, 68, 0.05)',
    },
    dropdownError: {
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: theme.colors.danger,
        overflow: 'hidden',
    },
    marksRowError: {
        borderColor: theme.colors.danger,
        borderWidth: 1.5,
        backgroundColor: 'rgba(239, 68, 68, 0.05)',
    },
    uploadBox: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderStyle: 'dashed',
        borderRadius: 12,
        height: 150,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: theme.colors.modalItem,
    },
    iconCircle: {
        backgroundColor: theme.colors.card,
        padding: 10,
        borderRadius: 25,
        marginBottom: 10,
    },
    uploadLink: {
        color: theme.colors.text,
        fontWeight: 'bold',
        fontSize: 14,
    },
    uploadHint: {
        color: theme.colors.textMuted,
        fontSize: 12,
        marginTop: 5,
    },
    filePreview: {
        alignItems: 'center',
        gap: 5
    },
    fileName: {
        color: theme.colors.text,
        fontSize: 14
    },
    flexRowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        marginTop: 20,
        marginBottom: 10,
    },
    hintText: {
        color: theme.colors.textMuted,
        fontSize: 12,
    },
    marksRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        backgroundColor: theme.colors.inputBackground,
        borderRadius: 12,
        padding: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 10,
    },
    subjectIcon: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: theme.colors.card,
        justifyContent: 'center',
        alignItems: 'center',
    },
    inputsContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    subjectInput: {
        flex: 2,
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '600',
    },
    divider: {
        width: 1,
        height: 20,
        backgroundColor: theme.colors.border,
        marginHorizontal: 10,
    },
    marksInput: {
        flex: 1,
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: 'bold',
        textAlign: 'right',
    },
    totalText: {
        color: theme.colors.textMuted,
        fontSize: 12,
        marginLeft: 2,
    },
    closeButton: {
        padding: 5,
    },
    addRowContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 5,
    },
    inputsContainerDisabled: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.inputBackground,
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        height: 50,
    },
    addButton: {
        width: 50,
        height: 50,
        backgroundColor: theme.colors.primary,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    submitButton: {
        marginTop: 30,
        marginBottom: 50,
        backgroundColor: theme.colors.primary,
    },
});

export default TopperVerification;
