import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    TextInput,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { PDFDocument } from 'pdf-lib';
import AppText from '../../components/AppText';
import ReusableButton from '../../components/ReausableButton';
import CustomDropdown from '../../components/CustomDropdown';
import Header from '../../components/Header';
import PageHeader from '../../components/PageHeader';
import Loader from '../../components/Loader';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../../config';
import { useUploadNoteMutation, useUpdateNoteMutation, useGetNoteDetailsQuery, noteApi } from '../../features/api/noteApi';
import { useDispatch } from 'react-redux';
import { useGetProfileQuery } from '../../features/api/topperApi';
import useApiFeedback from '../../hooks/useApiFeedback';
import { useAlert } from '../../context/AlertContext';
import useTheme from '../../hooks/useTheme';
import useInitialLoad from '../../hooks/useInitialLoad';

const UploadNotes = ({ navigation, route }) => {
    const { showAlert } = useAlert();
    const MAX_PRICE = 499; // maximum allowed price enforced by backend
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const [currentStep, setCurrentStep] = useState(1);
    const [file, setFile] = useState(null);
    const isLoading = useInitialLoad(1000);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadPercent, setUploadPercent] = useState(null);
    const [details, setDetails] = useState({
        subject: '',
        class: '',
        chapterName: '',
        board: '',
        price: '',
        description: '',
        tableOfContents: [{ title: '', pageNumber: '' }]
    });
    const isResume = route?.params?.isResume || false;
    const [validationErrors, setValidationErrors] = useState([]);
    const { data: profile } = useGetProfileQuery();
    const dispatch = useDispatch();
    const [uploadNote, { isLoading: uploadLoading, isError, error, isSuccess, data }] = useUploadNoteMutation();
    const [updateNote, { isLoading: updateLoading }] = useUpdateNoteMutation();
    const isEdit = route?.params?.isEdit || false;
    const editNote = route?.params?.note || null; // allow passing note object to prefill
    const [isRestrictedEdit, setIsRestrictedEdit] = useState(Boolean(isEdit && editNote && ['APPROVED', 'PUBLISHED'].includes((editNote.status || '').toUpperCase())));

    const noteIdParam = route?.params?.noteId;
    const { data: fetchedNote, isLoading: isNoteLoading } = useGetNoteDetailsQuery(noteIdParam, { skip: !(isEdit && !editNote && noteIdParam) });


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

    // If editing, prefill from passed note or fetched note
    useEffect(() => {
        const source = editNote || fetchedNote;
        if (isEdit && source) {
            setDetails({
                subject: source.subject || '',
                class: source.class || profile?.data?.expertiseClass || '',
                chapterName: source.chapterName || source.title || '',
                board: source.board || profile?.data?.board || '',
                price: (source.price && source.price.current) ? String(source.price.current) : (source.price ? String(source.price) : ''),
                description: source.description || '',
                tableOfContents: source.tableOfContents && source.tableOfContents.length > 0 ? source.tableOfContents : [{ title: '', pageNumber: '' }]
            });
            // do not set file; editing details does not replace PDF by default
            setCurrentStep(2);

            const status = (source.status || '').toUpperCase();
            setIsRestrictedEdit(['APPROVED', 'PUBLISHED'].includes(status));
        }
    }, [isEdit, editNote, fetchedNote, profile]);

    // Wait for profile auto-fill

    useApiFeedback(
        isSuccess,
        data,
        isError,
        error,
        () => navigation.goBack(),
        "Notes submitted for review!"
    );

    const pickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'application/pdf',
                copyToCacheDirectory: true,
            });
            // DocumentPicker may return different shapes depending on SDK/platform:
            // - { type: 'success', uri, name, size, mimeType }
            // - { canceled: false, assets: [{ uri, name, size, mimeType }] } (image-picker shape)
            let selectedFile = null;

            if (result && result.assets && result.assets.length > 0) {
                selectedFile = result.assets[0];
            } else if (result && result.type === 'success') {
                selectedFile = result;
            }

            if (selectedFile) {
                // Ensure we have the file size; if missing, try to query via FileSystem
                let fileSize = selectedFile.size;
                if (!fileSize && selectedFile.uri && FileSystem && FileSystem.getInfoAsync) {
                    try {
                        const info = await FileSystem.getInfoAsync(selectedFile.uri, { size: true });
                        fileSize = info.size;
                    } catch (e) {
                        console.log('Failed to get file info:', e);
                    }
                }

                const MAX_SIZE_MB = 20;
                if (fileSize && fileSize > MAX_SIZE_MB * 1024 * 1024) {
                    showAlert('File Too Large', `The selected PDF is too large (${(fileSize / (1024 * 1024)).toFixed(1)}MB). Max limit is ${MAX_SIZE_MB}MB.`, 'error');
                    return;
                }

                setIsProcessing(true);
                try {
                    if (!FileSystem || !FileSystem.readAsStringAsync) {
                        throw new Error("FileSystem module not available.");
                    }

                    const encoding = FileSystem.EncodingType?.Base64 || 'base64';
                    const fileBase64 = await FileSystem.readAsStringAsync(selectedFile.uri, { encoding });

                    if (!fileBase64) {
                        throw new Error("Failed to read file content.");
                    }

                    // PDFDocument.load expects bytes/ArrayBuffer; convert base64 -> Uint8Array
                    let pdfBytes;
                    try {
                        if (typeof atob === 'function') {
                            const binary = atob(fileBase64);
                            const len = binary.length;
                            const bytes = new Uint8Array(len);
                            for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
                            pdfBytes = bytes;
                        } else if (typeof Buffer !== 'undefined') {
                            pdfBytes = Uint8Array.from(Buffer.from(fileBase64, 'base64'));
                        } else {
                            // Last resort: try using FileSystem to read as bytes (not widely supported)
                            throw new Error('No base64 decoder available in this environment');
                        }
                    } catch (convErr) {
                        throw new Error('Failed to decode PDF data: ' + (convErr.message || convErr));
                    }

                    let pdfDoc;
                    try {
                        pdfDoc = await PDFDocument.load(pdfBytes);
                    } catch (loadErr) {
                        // If PDF is encrypted, retry with ignoreEncryption
                        const msg = String(loadErr?.message || loadErr || '').toLowerCase();
                        if (msg.includes('encrypted')) {
                            try {
                                pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
                                showAlert('Warning', 'The PDF you uploaded is encrypted; loading with relaxed checks.', 'warning');
                            } catch (retryErr) {
                                throw retryErr;
                            }
                        } else {
                            throw loadErr;
                        }
                    }
                    const pageCount = pdfDoc.getPageCount();

                    if (pageCount < 5) {
                        showAlert('Invalid PDF', `This document has only ${pageCount} pages. A minimum of 5 pages is required.`, 'error');
                        setIsProcessing(false);
                        return;
                    }

                    setFile({
                        uri: selectedFile.uri,
                        name: selectedFile.name,
                        size: fileSize,
                        pageCount: pageCount
                    });
                    setCurrentStep(2);
                } catch (err) {
                    console.log("PDF Validation Error Details:", err);
                    showAlert('Error', `Could not validate PDF: ${err.message || 'Unknown error'}`, 'error');
                } finally {
                    setIsProcessing(false);
                }
            }
        } catch (err) {
            console.log("Document Picker Error:", err);
            showAlert('Error', 'Failed to pick document', 'error');
        }
    };

    const addTocItem = () => {
        setDetails(prev => ({
            ...prev,
            tableOfContents: [...prev.tableOfContents, { title: '', pageNumber: '' }]
        }));
    };

    const updateTocItem = (index, field, value) => {
        const newToc = [...details.tableOfContents];
        newToc[index][field] = value;
        setDetails(prev => ({ ...prev, tableOfContents: newToc }));
    };

    const removeTocItem = (index) => {
        if (details.tableOfContents.length > 1) {
            setDetails(prev => ({
                ...prev,
                tableOfContents: prev.tableOfContents.filter((_, i) => i !== index)
            }));
        }
    };

    const handleContinue = () => {
        if (currentStep === 2) {
            const errors = [];
            if (!details.subject) errors.push('subject');
            if (!details.chapterName) errors.push('chapterName');
            if (!details.description) errors.push('description');

            // Check if at least the first TOC title is filled
            if (!details.tableOfContents[0]?.title) errors.push('toc_title_0');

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
        // Skip price validation when editing an approved/published note (restricted edit)
        if (!isRestrictedEdit) {
            if (!isResume && !details.price) {
                setValidationErrors(['price']);
                showAlert('Price Required', 'Please set a price for your notes.', 'error');
                return;
            }

            if (!isResume) {
                const numericPrice = Number(details.price);
                if (isNaN(numericPrice) || numericPrice < 0) {
                    setValidationErrors(['price']);
                    showAlert('Invalid Price', 'Please enter a valid numeric price.', 'error');
                    return;
                }

                if (numericPrice > MAX_PRICE) {
                    setValidationErrors(['price']);
                    showAlert('Price Too High', `Maximum allowed price is ₹${MAX_PRICE}.`, 'error');
                    return;
                }
            }
        }

        let payload;

        if (isRestrictedEdit) {
            // Only allow chapterName (title) and description for approved/published notes
            payload = {};
            if (typeof details.chapterName !== 'undefined') payload.chapterName = details.chapterName;
            if (typeof details.description !== 'undefined') payload.description = details.description;
        } else if (file) {
            // When uploading a new PDF include multipart form data
            const fd = new FormData();
            fd.append('subject', details.subject);
            fd.append('class', details.class);
            fd.append('chapterName', details.chapterName);
            fd.append('board', details.board);
            if (!isResume && details.price) fd.append('price', details.price);
            fd.append('description', details.description);
            const validToc = details.tableOfContents.filter(item => item.title.trim());
            fd.append('tableOfContents', JSON.stringify(validToc));
            fd.append('pdf', {
                uri: file.uri,
                name: file.name,
                type: 'application/pdf',
            });
            payload = fd;
        } else {
            // Regular edit/create without file -> send JSON
            payload = {
                subject: details.subject,
                class: details.class,
                chapterName: details.chapterName,
                board: details.board,
                price: (!isResume && details.price) ? details.price : undefined,
                description: details.description,
                tableOfContents: JSON.stringify(details.tableOfContents.filter(item => item.title.trim()))
            };
        }

        try {
            if (isEdit) {
                const noteIdToUse = route?.params?.noteId || editNote?._id || editNote?.id;
                if (!noteIdToUse) throw new Error('Missing note id for edit');
                    const res = await updateNote({ noteId: noteIdToUse, formData: payload }).unwrap();
                // Show user feedback depending on whether change requires re-verification
                try {
                    const serverMsg = res?.message || null;
                    if (serverMsg) showAlert('Success', serverMsg, 'success');
                    else if (isRestrictedEdit) showAlert('Success', 'Changes saved', 'success');
                    else showAlert('Success', 'Changes submitted for review', 'success');
                } catch (e) {
                    // ignore UI alert errors
                }
                    // Ensure cached note data is invalidated/refetched so UI reflects changes
                    try {
                        dispatch(noteApi.util.invalidateTags([{ type: 'Notes', id: noteIdToUse }, { type: 'Notes', id: 'LIST' }]));
                    } catch (e) {
                        // ignore dispatch errors
                    }
                    navigation.goBack();
            } else {
                // Creating a new note; payload must be FormData for PDF upload
                const toSend = payload instanceof FormData ? payload : (() => {
                    const fd = new FormData();
                    fd.append('subject', payload.subject || '');
                    fd.append('class', payload.class || '');
                    fd.append('chapterName', payload.chapterName || '');
                    if (payload.price) fd.append('price', payload.price);
                    fd.append('description', payload.description || '');
                    fd.append('tableOfContents', payload.tableOfContents || '[]');
                    if (file) fd.append('pdf', { uri: file.uri, name: file.name, type: 'application/pdf' });
                    return fd;
                })();

                // If there's a file, prefer presigned direct upload to S3 and lightweight API call
                if (file) {
                    try {
                        setIsUploading(true);
                        setUploadPercent(5);
                        const token = await AsyncStorage.getItem('token');

                        // 1) Request a presigned PUT URL from backend
                        const presRes = await fetch(`${API_BASE_URL}/notes/presign`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                ...(token ? { Authorization: `Bearer ${token}` } : {})
                            },
                            body: JSON.stringify({ filename: file.name, contentType: 'application/pdf' })
                        });

                        if (!presRes.ok) {
                            const bodyText = await presRes.text();
                            throw new Error(`Presign failed: ${presRes.status} ${bodyText}`);
                        }

                        const { url: presignedUrl, key: s3Key } = await presRes.json();
                        setUploadPercent(20);

                        // 2) Upload file directly to presigned URL
                        // Read local file as blob and PUT it
                        const fileResp = await fetch(file.uri);
                        const blob = await fileResp.blob();

                        const putRes = await fetch(presignedUrl, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/pdf' },
                            body: blob
                        });

                        if (!putRes.ok) {
                            const text = await putRes.text();
                            throw new Error(`Upload to storage failed: ${putRes.status} ${text}`);
                        }

                        setUploadPercent(70);

                        // 3) Notify backend to create Note record referencing the uploaded S3 key
                        const validToc = details.tableOfContents.filter(item => item.title.trim());
                        const body = {
                            subject: details.subject,
                            class: details.class,
                            chapterName: details.chapterName,
                            board: details.board,
                            price: (!isResume && details.price) ? details.price : undefined,
                            description: details.description,
                            tableOfContents: JSON.stringify(validToc),
                            s3Key
                        };

                        const createRes = await fetch(`${API_BASE_URL}/notes/from-s3`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                ...(token ? { Authorization: `Bearer ${token}` } : {})
                            },
                            body: JSON.stringify(body)
                        });

                        const createJson = await createRes.json().catch(() => null);
                        setIsUploading(false);
                        setUploadPercent(null);

                        if (!createRes.ok) {
                            // If backend returned validation errors, throw them so catch block handles
                            throw createJson || new Error(`Create note failed: ${createRes.status}`);
                        }

                                                // Success: backend accepted for processing (202)
                                                // showAlert('Success', createJson?.message || 'Notes accepted for processing', 'success');

                                                // If backend returned a noteId, poll for previews and invalidate cache when ready
                                                const createdNoteId = createJson?.noteId;
                                                if (createdNoteId) {
                                                    (async () => {
                                                        let attempts = 0;
                                                        const maxAttempts = 12; // ~1 minute
                                                        const delay = (ms) => new Promise(r => setTimeout(r, ms));
                                                        const token = await AsyncStorage.getItem('token');
                                                        while (attempts < maxAttempts) {
                                                            attempts++;
                                                            try {
                                                                const res = await fetch(`${API_BASE_URL}/notes/${createdNoteId}`, {
                                                                    headers: {
                                                                        'Content-Type': 'application/json',
                                                                        ...(token ? { Authorization: `Bearer ${token}` } : {})
                                                                    }
                                                                });
                                                                const body = await res.json().catch(() => null);
                                                                const noteData = body?.data || null;
                                                                if (noteData && Array.isArray(noteData.previewImages) && noteData.previewImages.length > 0) {
                                                                    // Invalidate RTK Query cache for this note so UI updates instantly
                                                                    try {
                                                                        dispatch(noteApi.util.invalidateTags([{ type: 'Notes', id: createdNoteId }, { type: 'Notes', id: 'LIST' }]));
                                                                    } catch (e) {}
                                                                    showAlert('Previews Ready', 'PDF preview images are now available.', 'success');
                                                                    break;
                                                                }
                                                            } catch (e) {
                                                                // ignore transient errors and retry
                                                            }
                                                            await delay(5000);
                                                        }
                                                    })();
                                                }

                                                navigation.goBack();
                    } catch (e) {
                        setIsUploading(false);
                        setUploadPercent(null);
                        // Fall back to legacy upload if presign flow fails for some reason
                        console.log('Presign/direct-upload failed, falling back:', e);
                        try {
                            // Try original multipart XHR fallback
                            setIsUploading(true);
                            setUploadPercent(0);
                            await new Promise((resolve, reject) => {
                                const xhr = new XMLHttpRequest();
                                xhr.open('POST', `${API_BASE_URL}/notes`);
                                if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                                xhr.upload.onprogress = (event) => {
                                    try {
                                        const total = (event.lengthComputable && event.total) ? event.total : (file?.size || 0);
                                        if (total > 0) {
                                            let p = Math.round((event.loaded / total) * 100);
                                            if (!isFinite(p)) p = 0;
                                            p = Math.max(0, Math.min(99, p));
                                            setUploadPercent(p);
                                        } else {
                                            setUploadPercent(prev => (typeof prev === 'number' ? Math.min(prev + 5, 99) : 5));
                                        }
                                    } catch (ex) {}
                                };
                                xhr.onload = () => {
                                    if (xhr.status >= 200 && xhr.status < 300) {
                                        setUploadPercent(100);
                                        setIsUploading(false);
                                        resolve(xhr.responseText);
                                    } else {
                                        setIsUploading(false);
                                        setUploadPercent(null);
                                        try { reject(xhr.responseText ? JSON.parse(xhr.responseText) : new Error(`Upload failed: ${xhr.status}`)); }
                                        catch (ee) { reject(new Error(`Upload failed: ${xhr.status}`)); }
                                    }
                                };
                                xhr.onerror = () => { setIsUploading(false); setUploadPercent(null); reject(new Error('Network error during upload')); };
                                xhr.send(toSend);
                            });
                            // showAlert('Success', 'Notes uploaded for review!', 'success');
                            navigation.goBack();
                        } catch (fallbackErr) {
                            setIsUploading(false);
                            setUploadPercent(null);
                            throw fallbackErr;
                        }
                    }
                } else {
                    await uploadNote(toSend).unwrap();
                }
            }
        } catch (err) {
            console.log("Upload/Edit Error:", err);
                // Prefer structured backend validation errors when available
                try {
                    const backend = err?.data || err || null;

                    if (backend && backend.fieldErrors) {
                        // Map fieldErrors keys to validationErrors state for inline highlighting
                        const keys = Object.keys(backend.fieldErrors || {});
                        setValidationErrors(keys);
                        // Show joined messages
                        const allMsgs = keys.flatMap(k => backend.fieldErrors[k] || []).join('\n');
                        showAlert('Validation Error', allMsgs || 'Validation failed', 'error');
                        return;
                    }

                    if (backend && Array.isArray(backend.errors) && backend.errors.length > 0) {
                        setValidationErrors([]);
                        showAlert('Validation Error', backend.errors.join('\n'), 'error');
                        return;
                    }

                    // If err looks like parsed XHR response with message
                    if (backend && (backend.message || backend.msg)) {
                        showAlert('Error', backend.message || backend.msg, 'error');
                        return;
                    }

                } catch (e) {
                    // fallthrough to generic
                }

                showAlert('Error', err?.data?.message || err?.message || 'Failed to submit changes', 'error');
        }
    };

    const renderStep1 = () => (
        <View style={styles.stepContainer}>
            <AppText style={styles.stepTitle}>Upload your PDF</AppText>
            <AppText style={styles.stepSubtitle}>Handwritten or digital notes are both welcome.</AppText>

            <TouchableOpacity style={styles.uploadBox} onPress={pickDocument}>
                <View style={styles.iconCircle}>
                    <MaterialCommunityIcons name="file-pdf-box" size={40} color="#00B1FC" />
                </View>
                <AppText style={styles.uploadText} weight="bold">Tap to choose PDF</AppText>
                <AppText style={styles.uploadSubtext}>Min 5 Pages • Max 20MB • PDF format only</AppText>
            </TouchableOpacity>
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
                    <MaterialCommunityIcons name="file-pdf-box" size={30} color="#EF4444" />
                </View>
                <View style={styles.fileInfo}>
                    <AppText style={styles.fileName} numberOfLines={1}>{file?.name}</AppText>
                    <AppText style={styles.fileSize}>
                        {(file?.size / (1024 * 1024)).toFixed(1)} MB • {file?.pageCount} Pages • PDF
                    </AppText>
                </View>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
            </View>
            {isRestrictedEdit ? (
                <>
                    <AppText style={[styles.sectionTitle, { marginTop: 20 }]}>Edit Title & Description</AppText>

                    <View style={styles.formGroup}>
                        <AppText style={styles.label}>Title</AppText>
                        <TextInput
                            style={[styles.input, validationErrors.includes('chapterName') && styles.inputError]}
                            placeholder="e.g. Electrostatics & Fields"
                            placeholderTextColor="#64748B"
                            value={details.chapterName}
                            onChangeText={(val) => {
                                setDetails({ ...details, chapterName: val });
                                setValidationErrors(prev => prev.filter(e => e !== 'chapterName'));
                            }}
                        />
                    </View>

                    <View style={styles.formGroup}>
                        <AppText style={styles.label}>Description</AppText>
                        <TextInput
                            style={[styles.input, styles.textArea, validationErrors.includes('description') && styles.inputError]}
                            placeholder="Describe what's special about these notes..."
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
                </>
            ) : (
                <>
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
                            placeholder="e.g. Electrostatics & Fields"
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
                            placeholder="Describe what's special about these notes..."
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

                    <View style={styles.formGroup}>
                        <View style={styles.rowBetweenNoMargin}>
                            <AppText style={styles.label}>Table of Contents</AppText>
                            <TouchableOpacity onPress={addTocItem}>
                                <AppText style={styles.addBtnText}>+ Add Item</AppText>
                            </TouchableOpacity>
                        </View>

                        {details.tableOfContents.map((item, index) => (
                            <View key={index} style={styles.tocRow}>
                                <TextInput
                                    style={[
                                        styles.input,
                                        styles.tocTitleInput,
                                        validationErrors.includes(`toc_title_${index}`) && styles.inputError
                                    ]}
                                    placeholder="Key Points"
                                    placeholderTextColor="#64748B"
                                    value={item.title}
                                    onChangeText={(val) => {
                                        updateTocItem(index, 'title', val);
                                        if (val.trim()) {
                                            setValidationErrors(prev => prev.filter(e => e !== `toc_title_${index}`));
                                        }
                                    }}
                                />
                                {details.tableOfContents.length > 1 && (
                                    <TouchableOpacity onPress={() => removeTocItem(index)} style={styles.removeIcon}>
                                        <Ionicons name="trash-outline" size={20} color="#EF4444" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ))}
                    </View>
                </>
            )}

            <View style={styles.footer}>
                <TouchableOpacity style={styles.backBtn} onPress={() => setCurrentStep(1)}>
                    <AppText style={styles.backText}>Back</AppText>
                </TouchableOpacity>
                {isRestrictedEdit ? (
                    <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
                        <AppText style={styles.submitText}>Save</AppText>
                        <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity style={styles.submitBtn} onPress={handleContinue}>
                        <AppText style={styles.submitText}>Next</AppText>
                        <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );

    const renderStep3 = () => (
        <View style={styles.stepContainer}>
            {/* Summary of Step 1 & 2 */}
            <View style={styles.summaryCard}>
                <View style={[styles.sectionHeader, { marginBottom: 10 }]}>
                    <AppText style={styles.fileNameSmall}>{file?.name}</AppText>
                    <TouchableOpacity onPress={() => setCurrentStep(1)}>
                        <AppText style={styles.editBtn}>Edit</AppText>
                    </TouchableOpacity>
                </View>
                <AppText style={styles.summaryDetails}>Class {details.class} • {details.subject}</AppText>
                <AppText style={styles.summaryDetails}>{details.board}</AppText>
            </View>

            <AppText style={styles.sectionTitleLarge}>Set your price</AppText>
            <AppText style={styles.priceDescription}>
                Choose a fair price for your notes. Higher prices may reduce sales volume.
            </AppText>

            <View style={styles.priceInputWrapper}>
                <AppText style={styles.currency}>₹</AppText>
                <TextInput
                    style={[styles.priceInput, validationErrors.includes('price') && { color: '#EF4444' }]}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#64748B"
                    value={details.price}
                    editable={!isResume}
                    onChangeText={(val) => {
                        if (isResume) return;
                        // sanitize input to digits only
                        const cleaned = val.replace(/[^0-9]/g, '');
                        if (cleaned === '') {
                            setDetails({ ...details, price: '' });
                            setValidationErrors(prev => prev.filter(e => e !== 'price'));
                            return;
                        }

                        const numeric = parseInt(cleaned, 10);
                        if (numeric > MAX_PRICE) {
                            showAlert('Price Limit', `Maximum allowed price is ₹${MAX_PRICE}.`, 'error');
                            setDetails({ ...details, price: String(MAX_PRICE) });
                            setValidationErrors(prev => prev.filter(e => e !== 'price'));
                            return;
                        }

                        setDetails({ ...details, price: String(numeric) });
                        setValidationErrors(prev => prev.filter(e => e !== 'price'));
                    }}
                />
            </View>

            {isResume && (
                <AppText style={{ color: '#94A3B8', fontSize: 13, marginTop: 8 }}>
                    Price cannot be changed while resuming an upload.
                </AppText>
            )}

            <View style={styles.footer}>
                <TouchableOpacity style={styles.backBtn} onPress={() => setCurrentStep(2)}>
                    <AppText style={styles.backText}>Back</AppText>
                </TouchableOpacity>
                <TouchableOpacity disabled={uploadLoading || isUploading} style={styles.submitBtn} onPress={handleSubmit}>
                    <AppText style={styles.submitText}>{(uploadLoading || isUploading) ? "Submitting..." : "Submit for Review"}</AppText>
                    <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <Loader visible={isLoading || isProcessing || isUploading} percent={uploadPercent} message={isUploading ? `Uploading ${uploadPercent ?? 0}%` : undefined} />
            <PageHeader
                title="Upload Notes"
                iconName="close"
                onBackPress={() => navigation.goBack()}
                paddingTop={45}
                rightComponent={
                    <TouchableOpacity>
                        <AppText style={styles.helpBtn}>Help</AppText>
                    </TouchableOpacity>
                }
            />

            {/* Stepper UI */}
            <View style={styles.stepperWrapper}>
                <View style={styles.stepperHeader}>
                    <AppText style={styles.stepCount}>Step {currentStep} of 3</AppText>
                    <AppText style={styles.stepModule}>{currentStep === 3 ? 'Pricing' : currentStep === 2 ? 'Details' : 'Select File'}</AppText>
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
    helpBtn: {
        color: theme.colors.textMuted,
        fontSize: 14,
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
    rowBetweenNoMargin: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    addBtnText: {
        color: '#00B1FC',
        fontSize: 14,
        fontWeight: 'bold',
    },
    tocRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 10,
        alignItems: 'center',
    },
    tocTitleInput: {
        flex: 3,
    },
    tocPageInput: {
        flex: 1.5,
    },
    removeIcon: {
        padding: 5,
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

export default UploadNotes;
