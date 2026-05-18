import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    StatusBar,
    ActivityIndicator,
    Image,
    Platform,
    TextInput
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
// import { useVideoPlayer, VideoView, createVideoPlayer } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from '@react-navigation/native';
import AppText from '../../components/AppText';
import Loader from '../../components/Loader';
import BottomSheet from '../../components/BottomSheet';
import { 
    useGetLectureDetailsQuery, 
    useToggleFavoriteLectureMutation, 
    useAddReviewLectureMutation 
} from '../../features/api/lectureApi';
import { useGetProfileQuery as useGetStudentProfileQuery } from '../../features/api/studentApi';
import { useGetProfileQuery as useGetTopperProfileQuery } from '../../features/api/topperApi';
import { useAlert } from '../../context/AlertContext';
import useTheme from '../../hooks/useTheme';
import { API_BASE_URL } from '../../config';
import PageHeader from '../../components/PageHeader';
import { Share } from 'react-native';
import { useCreateOrderMutation, useVerifyPaymentMutation } from '../../features/api/paymentApi';
import { useDispatch } from 'react-redux';
import { lectureApi } from '../../features/api/lectureApi';
import PaymentConfirmationModal from '../../components/PaymentConfirmationModal';

const { width } = Dimensions.get('window');

const StudentLectureDetails = ({ route, navigation }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { lectureId } = route.params;
    const { showAlert } = useAlert();

    const { data: lecture, isLoading, isError, refetch } = useGetLectureDetailsQuery(lectureId);
    const [toggleFavorite] = useToggleFavoriteLectureMutation();
    const [addReview, { isLoading: isReviewLoading }] = useAddReviewLectureMutation();
    const { data: studentProfile } = useGetStudentProfileQuery();
    const { data: topperProfile } = useGetTopperProfileQuery();

    const isPurchased = lecture?.isPurchased;
    const currentUserId = topperProfile?.data?._id || topperProfile?._id || studentProfile?.data?._id || studentProfile?._id;
    const isUploader = !!(currentUserId && lecture?.topperId?._id && currentUserId === lecture.topperId._id);
    const [isPreviewEnded, setIsPreviewEnded] = useState(false);
    const PREVIEW_RATIO = 0.2; // 20% preview
    const [reviewModalVisible, setReviewModalVisible] = useState(false);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');
    const [isPaymentModalVisible, setIsPaymentModalVisible] = useState(false);
    const [createOrder, { isLoading: isCreatingOrder }] = useCreateOrderMutation();
    const [verifyPayment, { isLoading: isVerifyingPayment }] = useVerifyPaymentMutation();
    const dispatch = useDispatch();

    const isFocused = useIsFocused();
    const playerRef = React.useRef(null);
    const [playerInstance, setPlayerInstance] = useState(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [isPlayingState, setIsPlayingState] = useState(false);

    const formatDuration = (d) => {
        if (d === undefined || d === null) return '0:00';
        if (typeof d === 'string') return d;
        const total = Number(d) || 0;
        const hrs = Math.floor(total / 3600);
        const mins = Math.floor((total % 3600) / 60);
        const secs = Math.floor(total % 60);
        if (hrs > 0) return `${hrs}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
        return `${mins}:${String(secs).padStart(2,'0')}`;
    };

    const resolveUri = (uri) => {
        if (!uri) return null;
        if (uri.startsWith('http://') || uri.startsWith('https://')) return uri;
        const origin = API_BASE_URL.replace(/\/api\/v\d+$/, '').replace(/\/$/, '');
        return `${origin}${uri.startsWith('/') ? '' : '/'}${uri}`;
    };

    // Create and manage player only when screen is focused to avoid Android Activity errors
    useEffect(() => {
        let mounted = true;
        if (isFocused && lecture?.videoUrl) {
            try {
                const videoSrc = resolveUri(lecture.videoUrl) || lecture.videoUrl;
                // const player = createVideoPlayer(videoSrc);
                player.loop = false;
                try { player.timeUpdateEventInterval = 0.5; } catch (e) {}

                const statusSub = player.addListener('statusChange', ({ status }) => {
                    if (status === 'readyToPlay') {
                        try { player.play(); } catch (e) {}
                        try { setTimeout(() => {}, 0); } catch (e) {}
                    }
                });

                const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
                    setIsPlayingState(!!isPlaying);
                });

                const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
                    setCurrentTime(currentTime);
                });

                playerRef.current = player;
                if (mounted) setPlayerInstance(player);
            } catch (e) {
                console.warn('Player creation failed', e);
            }
        }

        return () => {
            mounted = false;
            if (playerRef.current) {
                try {
                    playerRef.current.release();
                } catch (e) {}
                playerRef.current = null;
            }
            setPlayerInstance(null);
        };
    }, [isFocused, lecture?.videoUrl]);

    const handleToggleFavorite = async () => {
        try {
            await toggleFavorite(lectureId).unwrap();
        } catch (error) {
            showAlert("Error", "Failed to update favorite status", "error");
        }
    };

    const handlePurchase = () => {
        setIsPaymentModalVisible(true);
    };

    const handleShare = async () => {
        try {
            const origin = API_BASE_URL.replace(/\/api\/v\d+$/, '').replace(/\/$/, '');
            const url = `${origin}/lectures/${lecture._id}`;
            await Share.share({ message: `${lecture.title} - ${url}` });
        } catch (e) {
            console.log('Share error', e);
        }
    };

    const confirmPayment = async () => {
        setIsPaymentModalVisible(false);
        try {
            const orderData = await createOrder({ lectureId }).unwrap();
            const { orderId } = orderData.data || {};

            // Mock a successful payment response for now
            const mockPaymentResponse = {
                razorpay_order_id: orderId,
                razorpay_payment_id: `pay_${Date.now()}`,
                razorpay_signature: 'mock_signature_bypass',
            };

            await verifyPayment(mockPaymentResponse).unwrap();
            showAlert('Success', 'Payment Successful! Lecture unlocked.', 'success');
            try {
                dispatch(lectureApi.util.updateQueryData('getLectureDetails', lectureId, (draft) => {
                    if (!draft) return;
                    draft.isPurchased = true;
                }));
            } catch (e) {}
            try { dispatch(lectureApi.util.invalidateTags([{ type: 'Lecture', id: 'LIST' }])); } catch (e) {}
            refetch();
        } catch (error) {
            console.log('Payment confirm error', error);
            showAlert('Error', error?.data?.message || 'Payment verification failed', 'error');
        }
    };

    useEffect(() => {
        const activePlayer = playerRef.current || playerInstance;
        if (!activePlayer || !lecture) return;
        const isUploader = (topperProfile?._id && lecture?.topperId?._id && topperProfile._id === lecture.topperId._id) ||
            (studentProfile?._id && lecture?.topperId?._id && studentProfile._id === lecture.topperId._id);

        const dur = lecture?.duration ?? (activePlayer.duration ?? 0);
        if (!isPurchased && !isUploader && dur > 0) {
            if (currentTime >= dur * PREVIEW_RATIO) {
                try { activePlayer.pause(); } catch (e) {}
                setIsPreviewEnded(true);
            }
        }
    }, [currentTime, playerInstance, lecture, isPurchased, topperProfile, studentProfile]);

    const handleAddReview = async () => {
        if (!comment.trim()) {
            showAlert("Required", "Please enter a comment", "error");
            return;
        }
        try {
                await addReview({ lectureId, rating, comment }).unwrap();
                // Refresh lecture details so the new review appears immediately
                try { await refetch(); } catch (e) { /* ignore */ }
                setReviewModalVisible(false);
                setComment('');
                setRating(5);
                showAlert("Success", "Review added successfully", "success");
        } catch (error) {
            showAlert("Error", error.data?.message || "Failed to add review", "error");
        }
    };

    if (isLoading) return <Loader />;
    if (isError || !lecture) {
        return (
            <View style={styles.center}>
                <AppText style={{ color: '#EF4444' }}>Failed to load lecture</AppText>
                <TouchableOpacity onPress={refetch} style={styles.retryBtn}>
                    <AppText style={{ color: 'white' }}>Retry</AppText>
                </TouchableOpacity>
            </View>
        );
    }

    const renderReviewItem = ({ item }) => (
        <View style={styles.reviewCard}>
            <View style={styles.reviewHeader}>
                <Image 
                    source={item.studentId?.profilePhoto ? { uri: item.studentId.profilePhoto } : require('../../../assets/topper.png')} 
                    style={styles.reviewerAvatar} 
                />
                <View style={{ flex: 1 }}>
                    <AppText style={styles.reviewerName} weight="bold">{item.studentId?.fullName || 'Student'}</AppText>
                    <View style={styles.ratingRowSmall}>
                        {[1, 2, 3, 4, 5].map((star) => (
                            <Ionicons 
                                key={star} 
                                name={star <= item.rating ? "star" : "star-outline"} 
                                size={12} 
                                color="#FBBF24" 
                            />
                        ))}
                    </View>
                </View>
                <AppText style={styles.reviewDate}>{new Date(item.createdAt).toLocaleDateString()}</AppText>
            </View>
            <AppText style={styles.reviewComment}>{item.comment}</AppText>
        </View>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <View style={styles.header}>
                <PageHeader
                    title="Lecture Details"
                    onBackPress={() => navigation.goBack()}
                    iconName="chevron-back"
                    rightComponent={(
                        <View style={styles.rightIcons}>
                            <TouchableOpacity onPress={handleToggleFavorite} style={styles.iconBtn}>
                                <Ionicons name={lecture.isFavorite ? "heart" : "heart-outline"} size={22} color={lecture.isFavorite ? theme.colors.danger : "white"} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleShare} style={styles.iconBtn}>
                                <Ionicons name="share-social-outline" size={22} color="white" />
                            </TouchableOpacity>
                        </View>
                    )}
                />
            </View>
            
            {/* Video Player Section */}
            {/* <View style={styles.videoContainer}>
                {isPurchased || isUploader ? (
                    <VideoView
                        style={styles.video}
                        player={playerInstance || playerRef.current}
                        allowsFullscreen
                        allowsPictureInPicture
                    />
                ) : (!isPreviewEnded ? (
                    <VideoView
                        style={styles.video}
                        player={playerInstance || playerRef.current}
                        allowsFullscreen
                        allowsPictureInPicture
                    />
                ) : (
                    <View style={styles.lockedPreview}>
                        <Image 
                            source={{ uri: resolveUri(lecture.thumbnailUrl) || lecture.thumbnailUrl }} 
                            style={styles.thumbnail}
                            blurRadius={Platform.OS === 'ios' ? 10 : 5}
                        />
                        <View style={styles.lockedOverlay}>
                            <View style={styles.lockCircle}>
                                <Ionicons name="lock-closed" size={30} color="white" />
                            </View>
                            <AppText style={styles.lockedTitle} weight="bold">Content Locked</AppText>
                            <AppText style={styles.lockedSub}>Purchase this lecture to watch the full video</AppText>
                            <TouchableOpacity style={styles.unlockBtn} onPress={handlePurchase}>
                                <AppText style={styles.unlockBtnText} weight="bold">BUY NOW @ ₹{lecture.price}</AppText>
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
                
                <TouchableOpacity 
                    style={styles.backBtn} 
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="chevron-back" size={24} color="white" />
                </TouchableOpacity>
            </View> */}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <View style={styles.detailsHeader}>
                    <View style={styles.titleRow}>
                        <AppText style={styles.title} weight="bold">{lecture.title}</AppText>
                        <TouchableOpacity onPress={handleToggleFavorite}>
                            <Ionicons 
                                name={lecture.isFavorite ? "heart" : "heart-outline"} 
                                size={26} 
                                color={lecture.isFavorite ? "#F43F5E" : theme.colors.text} 
                            />
                        </TouchableOpacity>
                    </View>
                    
                    <AppText style={styles.subject} weight="medium">{lecture.subject?.toUpperCase()}</AppText>
                    
                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <Ionicons name="time-outline" size={16} color={theme.colors.textMuted} />
                            <AppText style={styles.statText}>{formatDuration(lecture.duration)}</AppText>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Ionicons name="eye-outline" size={16} color={theme.colors.textMuted} />
                            <AppText style={styles.statText}>{lecture.stats?.views || 0} Views</AppText>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Ionicons name="star" size={16} color="#FBBF24" />
                            <AppText style={styles.statText}>{lecture.ratingAvg || '4.5'}</AppText>
                        </View>
                    </View>
                </View>

                {/* Author Section */}
                <TouchableOpacity 
                    style={styles.authorCard}
                    onPress={() => navigation.navigate('PublicTopperProfile', { topperId: lecture.topperId?._id })}
                >
                    <Image 
                        source={lecture.topperId?.profilePhoto ? { uri: lecture.topperId.profilePhoto } : require('../../../assets/topper.png')} 
                        style={styles.authorAvatar} 
                    />
                    <View style={{ flex: 1 }}>
                        <AppText style={styles.authorName} weight="bold">{lecture.topperId?.fullName || 'Unknown Topper'}</AppText>
                        <AppText style={styles.authorTitle}>Verified Topper • {lecture.class}th Grade</AppText>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
                </TouchableOpacity>

                {/* Description */}
                <View style={styles.section}>
                    <AppText style={styles.sectionTitle} weight="bold">About this Lecture</AppText>
                    <AppText style={styles.descriptionText}>{lecture.description}</AppText>
                </View>

                {/* Optional Notes Preview: if lecture links to a note, show preview button */}
                {(lecture.noteId || lecture.note || lecture.relatedNoteId) && (
                    <View style={styles.section}>
                        <TouchableOpacity onPress={() => navigation.navigate('StudentNoteDetails', { noteId: lecture.noteId || lecture.note?._id || lecture.relatedNoteId })} style={{ paddingVertical: 10 }}>
                            <AppText style={{ color: theme.colors.primary, fontWeight: 'bold' }}>Open related notes preview</AppText>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Reviews Section */}
                <View style={styles.section}>
                    <View style={styles.rowBetween}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <AppText style={styles.sectionTitle} weight="bold">Reviews & Ratings</AppText>
                            {lecture.reviews?.length > 0 && (
                                <TouchableOpacity onPress={() => navigation.navigate('AllLectureReviews', { lectureId })}>
                                    <AppText style={styles.seeAllText}>See All</AppText>
                                </TouchableOpacity>
                            )}
                        </View>
                        {isPurchased && (
                            <TouchableOpacity onPress={() => setReviewModalVisible(true)}>
                                <AppText style={styles.writeReviewText}>Write Review</AppText>
                            </TouchableOpacity>
                        )}
                    </View>
                    
                    {lecture.reviews?.length > 0 ? (
                        <View style={{ gap: 15 }}>
                            {lecture.reviews.map((item, index) => (
                                <React.Fragment key={index}>
                                    {renderReviewItem({ item })}
                                </React.Fragment>
                            ))}
                        </View>
                    ) : (
                        <View style={styles.emptySmallBox}>
                            <AppText style={styles.noDataText}>No reviews yet.</AppText>
                        </View>
                    )}
                </View>
                
                <View style={{ height: 100 }} />
            </ScrollView>

            {!isPurchased && !isUploader && (
                <View style={styles.bottomBar}>
                    <View>
                        <AppText style={styles.priceLabel}>Full Access</AppText>
                        <AppText style={styles.priceValue} weight="bold">₹{lecture.price}</AppText>
                    </View>
                    <TouchableOpacity style={styles.buyBtn} onPress={handlePurchase}>
                        <AppText style={styles.buyBtnText} weight="bold">Unlock Now</AppText>
                    </TouchableOpacity>
                </View>
            )}

            {/* Review Bottom Sheet */}
            <BottomSheet
                visible={reviewModalVisible}
                onClose={() => setReviewModalVisible(false)}
            >
                <View style={styles.modalContent}>
                    <AppText style={styles.modalTitle} weight="bold">Write a Review</AppText>
                    <AppText style={styles.modalSub}>Rate your experience with this lecture</AppText>
                    
                    <View style={styles.starRow}>
                        {[1, 2, 3, 4, 5].map((s) => (
                            <TouchableOpacity key={s} onPress={() => setRating(s)}>
                                <Ionicons 
                                    name={s <= rating ? "star" : "star-outline"} 
                                    size={40} 
                                    color="#FBBF24" 
                                />
                            </TouchableOpacity>
                        ))}
                    </View>

                    <TextInput
                        style={styles.reviewInput}
                        placeholder="Write your thoughts here..."
                        placeholderTextColor={theme.colors.textMuted}
                        multiline
                        numberOfLines={4}
                        value={comment}
                        onChangeText={setComment}
                        textAlignVertical="top"
                    />

                    <TouchableOpacity 
                        style={[styles.submitReviewBtn, isReviewLoading && { opacity: 0.7 }]} 
                        onPress={handleAddReview}
                        disabled={isReviewLoading}
                    >
                        {isReviewLoading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <AppText style={styles.submitReviewText} weight="bold">Submit Review</AppText>
                        )}
                    </TouchableOpacity>
                </View>
            </BottomSheet>
            <PaymentConfirmationModal
                visible={isPaymentModalVisible}
                onClose={() => setIsPaymentModalVisible(false)}
                onConfirm={confirmPayment}
                itemName={lecture.title}
                price={typeof lecture.price === 'object' ? lecture.price.current : lecture.price}
                topperName={lecture.topperId?.fullName}
            />
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    retryBtn: {
        marginTop: 20,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    videoContainer: {
        width: width,
        height: width * 9 / 16,
        backgroundColor: '#000',
        position: 'relative',
    },
    video: {
        width: '100%',
        height: '100%',
    },
    backBtn: {
        position: 'absolute',
        top: 40,
        left: 20,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    lockedPreview: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    thumbnail: {
        ...StyleSheet.absoluteFillObject,
    },
    lockedOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    lockCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
    },
    lockedTitle: {
        color: 'white',
        fontSize: 20,
        marginBottom: 5,
    },
    lockedSub: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 20,
    },
    unlockBtn: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 25,
    },
    unlockBtnText: {
        color: 'white',
        fontSize: 14,
    },
    scrollContent: {
        padding: 20,
    },
    detailsHeader: {
        marginBottom: 25,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    title: {
        fontSize: 22,
        color: theme.colors.text,
        flex: 1,
        marginRight: 15,
    },
    subject: {
        fontSize: 14,
        color: theme.colors.primary,
        letterSpacing: 1,
        marginBottom: 15,
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        padding: 12,
        borderRadius: 12,
    },
    statItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statText: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    statDivider: {
        width: 1,
        height: 15,
        backgroundColor: theme.colors.border,
        marginHorizontal: 15,
    },
    authorCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        padding: 15,
        borderRadius: 16,
        marginBottom: 25,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    authorAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        marginRight: 15,
    },
    authorName: {
        fontSize: 16,
        color: theme.colors.text,
        marginBottom: 2,
    },
    authorTitle: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    section: {
        marginBottom: 25,
    },
    sectionTitle: {
        fontSize: 18,
        color: theme.colors.text,
        marginBottom: 10,
    },
    descriptionText: {
        fontSize: 14,
        color: theme.colors.textMuted,
        lineHeight: 22,
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    seeAllText: {
        color: theme.colors.primary,
        fontSize: 14,
        fontWeight: 'bold',
    },
    writeReviewText: {
        color: theme.colors.primary,
        fontSize: 14,
        fontWeight: 'bold',
    },
    reviewCard: {
        backgroundColor: theme.colors.card,
        padding: 15,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    reviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    reviewerAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        marginRight: 10,
    },
    reviewerName: {
        fontSize: 14,
        color: theme.colors.text,
        marginBottom: 2,
    },
    ratingRowSmall: {
        flexDirection: 'row',
        gap: 2,
    },
    reviewDate: {
        fontSize: 11,
        color: theme.colors.textSubtle,
    },
    reviewComment: {
        fontSize: 13,
        color: theme.colors.textMuted,
        lineHeight: 18,
    },
    emptySmallBox: {
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        padding: 30,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    noDataText: {
        color: theme.colors.textSubtle,
        fontSize: 14,
    },
    bottomBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: theme.colors.card,
        padding: 20,
        paddingBottom: 35,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    priceLabel: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    priceValue: {
        fontSize: 24,
        color: theme.colors.text,
    },
    buyBtn: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 30,
        paddingVertical: 15,
        borderRadius: 16,
    },
    buyBtnText: {
        color: 'white',
        fontSize: 16,
    },
    modalContent: {
        paddingVertical: 10,
    },
    modalTitle: {
        fontSize: 20,
        color: theme.colors.text,
        textAlign: 'center',
        marginBottom: 5,
    },
    modalSub: {
        fontSize: 14,
        color: theme.colors.textMuted,
        textAlign: 'center',
        marginBottom: 25,
    },
    starRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 10,
        marginBottom: 30,
    },
    reviewInput: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 15,
        color: theme.colors.text,
        fontSize: 15,
        borderWidth: 1,
        borderColor: theme.colors.border,
        height: 120,
        marginBottom: 25,
    },
    submitReviewBtn: {
        backgroundColor: theme.colors.primary,
        height: 55,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    submitReviewText: {
        color: 'white',
        fontSize: 16,
    }
});

export default StudentLectureDetails;
