import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, StatusBar, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Ionicons } from "@expo/vector-icons";
import AppText from '../../components/AppText';
import PageHeader from '../../components/PageHeader';
import ReusableButton from '../../components/ReausableButton';
import FormField from '../../components/FormField';
import CustomDropdown from '../../components/CustomDropdown';
import { useGetProfileQuery, useUpdateProfileMutation } from '../../features/api/studentApi';
import Loader from '../../components/Loader';
import { useAlert } from '../../context/AlertContext';
import useTheme from '../../hooks/useTheme';
import { useMemo } from 'react';

const CLASSES = ['6', '7', '8', '9', '10', '11', '12'];
const BOARDS = ['CBSE', 'ICSE', 'State Board'];
const STREAMS = ['Science (PCM)', 'Science (PCB)', 'Science (PCMB)', 'Commerce', 'Arts'];

const EditAcademicProfile = ({ navigation }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { showAlert } = useAlert();
    const { data: profile, isLoading: isFetchingProfile } = useGetProfileQuery();
    const [updateProfile, { isLoading: isUpdating }] = useUpdateProfileMutation();

    const [selectedClass, setSelectedClass] = useState('');
    const [selectedBoard, setSelectedBoard] = useState('');
    const [selectedStream, setSelectedStream] = useState('');
    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);

    useEffect(() => {
        if (profile) {
            setSelectedClass(profile.class || '');
            setSelectedBoard(profile.board || '');
            setSelectedStream(profile.stream || '');
        }
    }, [profile]);

    const handleSave = async () => {
        setSubmitted(true);
        const e = {};
        if (!selectedClass) e.class = 'Please select your class';
        if (!selectedBoard) e.board = 'Please select your board';
        if (['11', '12'].includes(selectedClass) && !selectedStream) e.stream = 'Please select your stream';
        setErrors(e);
        if (Object.keys(e).length > 0) {
            showAlert("Missing Fields", "Please fill all required fields marked with *", "warning");
            return;
        }
        try {
            await updateProfile({ class: selectedClass, board: selectedBoard, stream: selectedStream }).unwrap();
            // showAlert("Success", "Academic profile updated successfully!", "success");
            navigation.goBack();
        } catch {
            showAlert("Error", "Failed to update profile", "error");
        }
    };

    if (isFetchingProfile) return <Loader visible />;

    const isHigherSecondary = ['11', '12'].includes(selectedClass);

    return (
        <View style={styles.container}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            <View style={{ flex: 1 }}>

                <PageHeader
                    title="Academic Profile"
                    onBackPress={() => navigation.goBack()}
                    iconName="chevron-back"
                />

                <KeyboardAwareScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    enableOnAndroid={true}
                    extraScrollHeight={80}
                >
                    <AppText style={styles.infoText}>
                        Update your academic details to see notes relevant to your current class and board.
                    </AppText>

                    {/* Class Selection */}
                    <View style={styles.formGroup}>
                        <View style={styles.labelRow}>
                            <AppText style={styles.label}>Class</AppText>
                            <AppText style={styles.required}> *</AppText>
                        </View>
                        <View style={[styles.chipRow, submitted && !selectedClass && styles.errorGroupBorder]}>
                            {CLASSES.map((cls) => (
                                <TouchableOpacity
                                    key={cls}
                                    style={[styles.chip, selectedClass === cls && styles.chipSelected]}
                                    onPress={() => {
                                        setSelectedClass(cls);
                                        if (!['11', '12'].includes(cls)) setSelectedStream('');
                                        if (submitted) setErrors(prev => ({ ...prev, class: null }));
                                    }}
                                >
                                    <AppText style={[styles.chipText, selectedClass === cls && styles.chipTextSelected]}>
                                        {cls}
                                    </AppText>
                                </TouchableOpacity>
                            ))}
                        </View>
                        {submitted && !selectedClass && <AppText style={styles.errorText}>{errors.class}</AppText>}
                    </View>

                    {/* Board Selection */}
                    <FormField label="Board" required error={errors.board}>
                        <CustomDropdown
                            options={BOARDS}
                            selectedValue={selectedBoard}
                            onSelect={(v) => {
                                setSelectedBoard(v);
                                if (submitted) setErrors(prev => ({ ...prev, board: null }));
                            }}
                            placeholder="Select Board"
                        />
                    </FormField>

                    {/* Stream (Conditional) */}
                    {isHigherSecondary && (
                        <FormField label="Stream" required error={errors.stream}>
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

                    <View style={{ marginTop: 20 }}>
                        <ReusableButton
                            title="Save Changes"
                            loading={isUpdating}
                            loadingText="Saving..."
                            onPress={handleSave}
                        />
                    </View>

                </KeyboardAwareScrollView>
            </View>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    scrollContent: {
        padding: 24,
    },
    infoText: {
        color: theme.colors.textMuted,
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 30,
        textAlign: 'center',
    },
    formGroup: {
        marginBottom: 25,
    },
    label: {
        fontSize: 14,
        color: theme.colors.textSubtle,
        marginBottom: 12,
        fontWeight: 'bold',
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    required: {
        fontSize: 15,
        color: theme.colors.danger,
        fontWeight: '700',
    },
    errorText: {
        fontSize: 12,
        color: theme.colors.danger,
        marginTop: 5,
    },
    errorGroupBorder: {
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: theme.colors.danger,
        padding: 8,
    },
    chipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    chip: {
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: theme.colors.card,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    chipSelected: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    chipText: {
        color: theme.colors.textMuted,
        fontSize: 15,
        fontWeight: 'bold',
    },
    chipTextSelected: {
        color: theme.colors.textInverse,
    },
});

export default EditAcademicProfile;
