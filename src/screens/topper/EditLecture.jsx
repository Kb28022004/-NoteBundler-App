import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import AppText from '../../components/AppText';
import CustomDropdown from '../../components/CustomDropdown';
import PageHeader from '../../components/PageHeader';
import Loader from '../../components/Loader';
import { useGetLectureDetailsQuery, useUpdateLectureMutation } from '../../features/api/lectureApi';
import { useGetProfileQuery } from '../../features/api/topperApi';
import { useAlert } from '../../context/AlertContext';
import useTheme from '../../hooks/useTheme';

const EditLecture = ({ route, navigation }) => {
    const { lectureId } = route.params;
    const { showAlert } = useAlert();
    const { theme } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const { data: lectureResponse, isLoading: fetchLoading } = useGetLectureDetailsQuery(lectureId);
    const { data: profile } = useGetProfileQuery();
    const [updateLecture, { isLoading: updateLoading }] = useUpdateLectureMutation();

    const [details, setDetails] = useState({
        subject: '',
        chapterName: '',
        price: '',
        description: '',
    });

    const [validationErrors, setValidationErrors] = useState([]);

    useEffect(() => {
        if (lectureResponse?.data) {
            const lecture = lectureResponse.data;
            setDetails({
                subject: lecture.subject,
                chapterName: lecture.chapterName || lecture.title,
                price: lecture.price.toString(),
                description: lecture.description,
            });
        }
    }, [lectureResponse]);

    const handleSubmit = async () => {
        const errors = [];
        if (!details.subject) errors.push('subject');
        if (!details.chapterName) errors.push('chapterName');
        if (!details.description) errors.push('description');
        if (!details.price) errors.push('price');

        if (errors.length > 0) {
            setValidationErrors(errors);
            showAlert('Required', 'Please fill all fields', 'error');
            return;
        }

        try {
            await updateLecture({
                lectureId,
                ...details,
                price: parseFloat(details.price)
            }).unwrap();
            showAlert('Success', 'Lecture updated successfully', 'success');
            navigation.goBack();
        } catch (error) {
            showAlert('Error', error.data?.message || 'Failed to update lecture', 'error');
        }
    };

    if (fetchLoading) return <Loader />;

    return (
        <View style={styles.container}>
            <PageHeader
                title="Edit Lecture"
                onBackPress={() => navigation.goBack()}
                paddingTop={45}
            />

            <KeyboardAwareScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                <View style={styles.formGroup}>
                    <AppText style={styles.label}>Subject</AppText>
                    <CustomDropdown
                        options={profile?.data?.coreSubjects || []}
                        selectedValue={details.subject}
                        onSelect={(val) => {
                            setDetails({ ...details, subject: val });
                            setValidationErrors(prev => prev.filter(e => e !== 'subject'));
                        }}
                        placeholder="Select Subject"
                        error={validationErrors.includes('subject')}
                    />
                </View>

                <View style={styles.formGroup}>
                    <AppText style={styles.label}>Title</AppText>
                    <TextInput
                        style={[styles.input, validationErrors.includes('chapterName') && styles.inputError]}
                        placeholder="e.g. Introduction to Physics"
                        placeholderTextColor={theme.colors.textMuted}
                        value={details.chapterName}
                        onChangeText={(val) => {
                            setDetails({ ...details, chapterName: val });
                            setValidationErrors(prev => prev.filter(e => e !== 'chapterName'));
                        }}
                    />
                </View>

                <View style={styles.formGroup}>
                    <AppText style={styles.label}>Price (₹)</AppText>
                    <TextInput
                        style={[styles.input, validationErrors.includes('price') && styles.inputError]}
                        placeholder="0"
                        placeholderTextColor={theme.colors.textMuted}
                        keyboardType="numeric"
                        value={details.price}
                        onChangeText={(val) => {
                            setDetails({ ...details, price: val });
                            setValidationErrors(prev => prev.filter(e => e !== 'price'));
                        }}
                    />
                </View>

                <View style={styles.formGroup}>
                    <AppText style={styles.label}>Description</AppText>
                    <TextInput
                        style={[styles.input, styles.textArea, validationErrors.includes('description') && styles.inputError]}
                        placeholder="Describe your lecture..."
                        placeholderTextColor={theme.colors.textMuted}
                        multiline
                        numberOfLines={6}
                        value={details.description}
                        onChangeText={(val) => {
                            setDetails({ ...details, description: val });
                            setValidationErrors(prev => prev.filter(e => e !== 'description'));
                        }}
                        textAlignVertical="top"
                    />
                </View>

                <TouchableOpacity 
                    style={[styles.submitBtn, updateLoading && { opacity: 0.7 }]} 
                    onPress={handleSubmit}
                    disabled={updateLoading}
                >
                    {updateLoading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <AppText style={styles.submitText} weight="bold">Save Changes</AppText>
                    )}
                </TouchableOpacity>

                <View style={{ height: 40 }} />
            </KeyboardAwareScrollView>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    formGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        color: theme.colors.textMuted,
        marginBottom: 8,
        marginLeft: 4,
    },
    input: {
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        padding: 16,
        color: theme.colors.text,
        fontSize: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    textArea: {
        height: 150,
        paddingTop: 16,
    },
    inputError: {
        borderColor: theme.colors.danger,
    },
    submitBtn: {
        backgroundColor: theme.colors.primary,
        height: 56,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 20,
        shadowColor: theme.colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    submitText: {
        color: 'white',
        fontSize: 16,
    }
});

export default EditLecture;
