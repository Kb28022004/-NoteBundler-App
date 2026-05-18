import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    Image,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as DocumentPicker from 'expo-document-picker';
import AppText from '../../components/AppText';
import CustomDropdown from '../../components/CustomDropdown';
import PageHeader from '../../components/PageHeader';
import Loader from '../../components/Loader';
import { useUploadLectureMutation } from '../../features/api/lectureApi';
import { useGetProfileQuery } from '../../features/api/topperApi';
import useApiFeedback from '../../hooks/useApiFeedback';
import { useAlert } from '../../context/AlertContext';
import useTheme from '../../hooks/useTheme';
import useInitialLoad from '../../hooks/useInitialLoad';

const UploadLecture = ({ navigation }) => {
    const { showAlert } = useAlert();
    const { theme } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const [currentStep, setCurrentStep] = useState(1);

    // File states
    const [videoFile, setVideoFile] = useState(null);
    const [thumbnailFile, setThumbnailFile] = useState(null);

    const isLoading = useInitialLoad(1000);
    const [isProcessing, setIsProcessing] = useState(false);
    const [details, setDetails] = useState({
        subject: '',
        class: '',
        chapterName: '',
        board: '',
        price: '',
        description: '',
    });

    const [validationErrors, setValidationErrors] = useState([]);
    const { data: profile } = useGetProfileQuery();
    const [uploadLecture, { isLoading: uploadLoading, isError, error, isSuccess, data }] = useUploadLectureMutation();

    // Auto-fill class and board from profile
    useEffect(() => {
        if (profile?.data) {
            setDetails(prev => ({
                ...prev,
                class: profile.data.expertiseClass || '',
                board: profile.data.board || ''
            }));
        }
    }, [profile]);

    useApiFeedback(
        isSuccess,
        data,
        isError,
        error,
        () => navigation.goBack(),
        "Lecture submitted for review!"
    );

    const pickVideo = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'video/*',
                copyToCacheDirectory: true,
            });

            if (result.type === 'success') {
                const selectedFile = result;

                const MAX_SIZE_MB = 100;
                if (selectedFile.size && selectedFile.size > MAX_SIZE_MB * 1024 * 1024) {
                    showAlert('File Too Large', `The selected video is too large (${(selectedFile.size / (1024 * 1024)).toFixed(1)}MB). Max limit is ${MAX_SIZE_MB}MB.`, 'error');
                    return;
                }

                setVideoFile({
                    uri: selectedFile.uri,
                    name: selectedFile.name,
                    size: selectedFile.size,
                    mimeType: selectedFile.mimeType || 'video/mp4'
                });
            }
        } catch (err) {
            console.log("Document Picker Error:", err);
            showAlert('Error', 'Failed to pick video', 'error');
        }
    };

    const pickThumbnail = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'image/*',
                copyToCacheDirectory: true,
            });

            if (result.type === 'success') {
                setThumbnailFile({ uri: result.uri, name: result.name, mimeType: result.mimeType || 'image/jpeg', size: result.size });
            }
        } catch (err) {
            console.log("Image Picker Error:", err);
            showAlert('Error', 'Failed to pick thumbnail', 'error');
        }
    };

    const handleContinueToStep2 = () => {
        if (!videoFile) {
            showAlert('Missing Video', 'Please upload a video lecture first.', 'error');
            return;
        }
        if (!thumbnailFile) {
            showAlert('Missing Thumbnail', 'Please upload a thumbnail for your lecture.', 'error');
            return;
        }
        setCurrentStep(2);
    }

    const handleContinueToStep3 = () => {
        if (currentStep === 2) {
            const errors = [];
            if (!details.subject) errors.push('subject');
            if (!details.chapterName) errors.push('chapterName');
            if (!details.description) errors.push('description');

            if (errors.length > 0) {
                setValidationErrors(errors);
                showAlert('Missing Details', 'Please fill all highlighted fields before proceeding.', 'error');
                return;
            }

            setValidationErrors([]);
            setCurrentStep(3);
        }
    };

    const handleSubmit = async () => {
        if (!details.price) {
            setValidationErrors(['price']);
            showAlert('Price Required', 'Please set a price for your lecture.', 'error');
            return;
        }

        const formData = new FormData();
        formData.append('subject', details.subject);
        formData.append('class', details.class);
        formData.append('chapterName', details.chapterName);
        formData.append('board', details.board);
        formData.append('price', details.price);
        formData.append('description', details.description);

        if (videoFile) {
            formData.append('video', {
                uri: videoFile.uri,
                name: videoFile.name,
                type: videoFile.mimeType,
            });
        }

        if (thumbnailFile) {
            formData.append('thumbnail', {
                uri: thumbnailFile.uri,
                name: thumbnailFile.fileName || 'thumbnail.jpg',
                type: thumbnailFile.mimeType || 'image/jpeg',
            });
        }

        try {
            await uploadLecture(formData).unwrap();
        } catch (err) {
            console.log("Upload Error:", err);
        }
    };

    const renderStep1 = () => (
        <View style={styles.stepContainer}>
            <AppText style={styles.stepTitle}>Upload Video Lecture</AppText>
            <AppText style={styles.stepSubtitle}>Provide a clear video and a catchy thumbnail.</AppText>

            <TouchableOpacity style={styles.uploadBox} onPress={pickVideo}>
                <View style={styles.iconCircle}>
                    {videoFile ? (
                        <MaterialCommunityIcons name="video-check" size={40} color="#10B981" />
                    ) : (
                        <MaterialCommunityIcons name="video-plus-outline" size={40} color="#00B1FC" />
                    )}
                </View>
                {videoFile ? (
                    <AppText style={styles.uploadText} weight="bold">Video Selected</AppText>
                ) : (
                    <AppText style={styles.uploadText} weight="bold">Tap to choose Video</AppText>
                )}
                {videoFile ? (
                    <AppText style={styles.uploadSubtext}>{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</AppText>
                ) : (
                    <AppText style={styles.uploadSubtext}>Max 100MB • Mp4 format</AppText>
                )}
            </TouchableOpacity>

            <TouchableOpacity style={[styles.uploadBox, { marginTop: 20, height: 180 }]} onPress={pickThumbnail}>
                {thumbnailFile ? (
                    <Image source={{ uri: thumbnailFile.uri }} style={{ width: '100%', height: '100%', borderRadius: 20, position: 'absolute' }} />
                ) : (
                    <View style={styles.iconCircle}>
                        <Ionicons name="image-outline" size={30} color="#00B1FC" />
                    </View>
                )}
                {!thumbnailFile && <AppText style={styles.uploadText} weight="bold">Tap to add Thumbnail</AppText>}
                {!thumbnailFile && <AppText style={styles.uploadSubtext}>Required 16:9 ratio</AppText>}
            </TouchableOpacity>

            <View style={[styles.footer, { marginTop: 40 }]}>
                <TouchableOpacity style={styles.submitBtn} onPress={handleContinueToStep2}>
                    <AppText style={styles.submitText}>Next</AppText>
                    <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderStep2 = () => (
        <View style={styles.stepContainer}>
            <View style={styles.sectionHeader}>
                <AppText style={styles.sectionTitle}>1. Uploaded File</AppText>
                <TouchableOpacity onPress={() => setCurrentStep(1)}>
                    <AppText style={styles.editBtn}>Edit</AppText>
                </TouchableOpacity>
            </View>

            <View style={styles.fileCard}>
                <View style={styles.fileIconBox}>
                    <MaterialCommunityIcons name="video-box" size={30} color="#00B1FC" />
                </View>
                <View style={styles.fileInfo}>
                    <AppText style={styles.fileName} numberOfLines={1}>{videoFile?.name}</AppText>
                    <AppText style={styles.fileSize}>
                        {(videoFile?.size / (1024 * 1024)).toFixed(1)} MB • Video
                    </AppText>
                </View>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
            </View>

            <AppText style={[styles.sectionTitle, { marginTop: 20 }]}>2. Details</AppText>

            <View style={styles.rowBetween}>
                <View style={styles.halfWidth}>
                    <AppText style={styles.label}>Subject</AppText>
                    <CustomDropdown
                        options={profile?.data?.coreSubjects || []}
                        selectedValue={details.subject}
                        onSelect={(val) => {
                            setDetails({ ...details, subject: val });
                            setValidationErrors(prev => prev.filter(e => e !== 'subject'));
                        }}
                        placeholder="Select"
                        error={validationErrors.includes('subject')}
                    />
                </View>
                <View style={styles.halfWidth}>
                    <AppText style={styles.label}>Class</AppText>
                    <View style={styles.readOnlyInput}>
                        <AppText style={styles.readOnlyText}>Class {profile?.data?.expertiseClass || 'N/A'}</AppText>
                    </View>
                </View>
            </View>

            <View style={styles.formGroup}>
                <AppText style={styles.label}>Title</AppText>
                <TextInput
                    style={[styles.input, validationErrors.includes('chapterName') && styles.inputError]}
                    placeholder="e.g. Electrostatics & Fields Part 1"
                    placeholderTextColor="#64748B"
                    value={details.chapterName}
                    onChangeText={(val) => {
                        setDetails({ ...details, chapterName: val });
                        setValidationErrors(prev => prev.filter(e => e !== 'chapterName'));
                    }}
                />
            </View>

            <View style={styles.formGroup}>
                <AppText style={styles.label}>Board</AppText>
                <View style={styles.readOnlyInput}>
                    <AppText style={styles.readOnlyText}>{profile?.data?.board || 'Select Board'}</AppText>
                </View>
            </View>

            <View style={styles.formGroup}>
                <AppText style={styles.label}>Description</AppText>
                <TextInput
                    style={[styles.input, styles.textArea, validationErrors.includes('description') && styles.inputError]}
                    placeholder="Describe what's covered in this video lecture..."
                    placeholderTextColor="#64748B"
                    multiline
                    numberOfLines={4}
                    value={details.description}
                    onChangeText={(val) => {
                        setDetails({ ...details, description: val });
                        setValidationErrors(prev => prev.filter(e => e !== 'description'));
                    }}
                    textAlignVertical="top"
                />
            </View>

            <View style={styles.footer}>
                <TouchableOpacity style={styles.backBtn} onPress={() => setCurrentStep(1)}>
                    <AppText style={styles.backText}>Back</AppText>
                </TouchableOpacity>
                <TouchableOpacity style={styles.submitBtn} onPress={handleContinueToStep3}>
                    <AppText style={styles.submitText}>Next</AppText>
                    <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderStep3 = () => (
        <View style={styles.stepContainer}>
            {/* Summary of Step 1 & 2 */}
            <View style={styles.summaryCard}>
                <View style={[styles.sectionHeader, { marginBottom: 10 }]}>
                    <AppText style={styles.fileNameSmall}>{videoFile?.name}</AppText>
                    <TouchableOpacity onPress={() => setCurrentStep(1)}>
                        <AppText style={styles.editBtn}>Edit</AppText>
                    </TouchableOpacity>
                </View>
                <AppText style={styles.summaryDetails}>Class {details.class} • {details.subject}</AppText>
                <AppText style={styles.summaryDetails}>{details.board}</AppText>
            </View>

            <AppText style={styles.sectionTitleLarge}>Set your price</AppText>
            <AppText style={styles.priceDescription}>
                Choose a fair price for your video lecture.
            </AppText>

            <View style={styles.priceInputWrapper}>
                <AppText style={styles.currency}>₹</AppText>
                <TextInput
                    style={[styles.priceInput, validationErrors.includes('price') && { color: '#EF4444' }]}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#64748B"
                    value={details.price}
                    onChangeText={(val) => {
                        setDetails({ ...details, price: val });
                        setValidationErrors(prev => prev.filter(e => e !== 'price'));
                    }}
                />
            </View>

            <View style={styles.footer}>
                <TouchableOpacity style={styles.backBtn} onPress={() => setCurrentStep(2)}>
                    <AppText style={styles.backText}>Back</AppText>
                </TouchableOpacity>
                {/* <TouchableOpacity disabled={uploadLoading} style={styles.submitBtn} onPress={handleSubmit}>
                    <AppText style={styles.submitText}>{uploadLoading ? "Submitting..." : "Submit for Review"}</AppText>
                    <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
                </TouchableOpacity> */}
                   <ReusableButton
                    title="Submit for Review"
                    loading={uploadLoading}
                    loadingText="Submitting"
                    onPress={handleSubmit}
                    style={styles.button}
                                        />
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <Loader visible={isLoading || isProcessing} />
            <PageHeader
                title="Upload Lecture"
                iconName="close"
                onBackPress={() => navigation.goBack()}
                paddingTop={45}
            />

            {/* Stepper UI */}
            <View style={styles.stepperWrapper}>
                <View style={styles.stepperHeader}>
                    <AppText style={styles.stepCount}>Step {currentStep} of 3</AppText>
                    <AppText style={styles.stepModule}>{currentStep === 3 ? 'Pricing' : currentStep === 2 ? 'Details' : 'Upload Media'}</AppText>
                </View>
                <View style={styles.progressContainer}>
                    <View style={[styles.progressBar, { width: `${(currentStep / 3) * 100}%` }]} />
                </View>
            </View>

            <KeyboardAwareScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                enableOnAndroid={true}
                extraScrollHeight={330}
            >
                {currentStep === 1 && renderStep1()}
                {currentStep === 2 && renderStep2()}
                {currentStep === 3 && renderStep3()}
            </KeyboardAwareScrollView>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    stepperWrapper: {
        paddingHorizontal: 20,
        marginBottom: 25,
    },
    stepperHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    stepCount: {
        fontSize: 12,
        color: theme.colors.primary,
    },
    stepModule: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    progressContainer: {
        height: 6,
        backgroundColor: theme.colors.card,
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        backgroundColor: theme.colors.primary,
    },
    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    stepContainer: {
        flex: 1,
    },
    stepTitle: {
        fontSize: 24,
        color: theme.colors.text,
        marginBottom: 8,
    },
    stepSubtitle: {
        fontSize: 14,
        color: theme.colors.textMuted,
        marginBottom: 30,
    },
    uploadBox: {
        height: 250,
        backgroundColor: theme.colors.card,
        borderRadius: 24,
        borderWidth: 2,
        borderColor: theme.colors.border,
        borderStyle: 'dashed',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    iconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(0, 177, 252, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    uploadText: {
        fontSize: 18,
        color: theme.colors.text,
        marginBottom: 8,
    },
    uploadSubtext: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    sectionTitle: {
        fontSize: 16,
        color: theme.colors.text,
        fontWeight: 'bold',
    },
    editBtn: {
        color: '#00B1FC',
        fontSize: 14,
    },
    fileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        padding: 15,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    fileIconBox: {
        width: 45,
        height: 55,
        backgroundColor: theme.colors.surface,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    fileInfo: {
        flex: 1,
    },
    fileName: {
        color: theme.colors.text,
        fontSize: 14,
        marginBottom: 4,
    },
    fileSize: {
        color: theme.colors.textMuted,
        fontSize: 12,
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
        marginTop: 15,
    },
    halfWidth: {
        width: '48%',
    },
    label: {
        fontSize: 14,
        color: theme.colors.textMuted,
        marginBottom: 10,
    },
    formGroup: {
        marginBottom: 20,
    },
    input: {
        backgroundColor: theme.colors.inputBackground || theme.colors.surface,
        borderRadius: 12,
        paddingVertical: 15,
        paddingHorizontal: 15,
        color: theme.colors.text,
        fontSize: 15,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    readOnlyInput: {
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        paddingVertical: 15,
        paddingHorizontal: 15,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    readOnlyText: {
        color: theme.colors.text,
        fontSize: 15,
    },
    textArea: {
        height: 100,
        paddingTop: 15,
    },
    inputError: {
        borderColor: theme.colors.danger,
        backgroundColor: theme.colors.danger + '08',
    },
    summaryCard: {
        backgroundColor: theme.colors.card,
        padding: 20,
        borderRadius: 20,
        marginBottom: 30,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    fileNameSmall: {
        color: theme.colors.text,
        fontSize: 14,
        flex: 1,
    },
    summaryDetails: {
        color: theme.colors.textMuted,
        fontSize: 13,
        marginTop: 4,
    },
    sectionTitleLarge: {
        fontSize: 28,
        color: theme.colors.text,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    priceDescription: {
        fontSize: 14,
        color: theme.colors.textMuted,
        lineHeight: 22,
        marginBottom: 30,
    },
    priceInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        paddingHorizontal: 20,
        height: 80,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 40,
    },
    currency: {
        fontSize: 32,
        color: theme.colors.text,
        marginRight: 10,
    },
    priceInput: {
        flex: 1,
        fontSize: 32,
        color: theme.colors.primary,
        fontWeight: 'bold',
    },
    footer: {
        flexDirection: 'row',
        gap: 15,
    },
    backBtn: {
        flex: 1,
        height: 60,
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    backText: {
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: 'bold',
    },
    submitBtn: {
        flex: 2,
        height: 60,
        backgroundColor: theme.colors.primary,
        borderRadius: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    submitText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold',
    }
});

export default UploadLecture;
