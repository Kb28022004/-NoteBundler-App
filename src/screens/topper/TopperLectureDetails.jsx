import React, { useState, useMemo, useEffect } from 'react';
import {
    View,
    StyleSheet,
    Image,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    FlatList,
    RefreshControl,
    StatusBar,
    Share
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppText from '../../components/AppText';
import BottomSheet from '../../components/BottomSheet';
import {
    useGetLectureDetailsQuery,
    useGetMyLectureSalesDetailsQuery,
    useDeleteLectureMutation
} from '../../features/api/lectureApi';
import { useAlert } from '../../context/AlertContext';
import useRefresh from '../../hooks/useRefresh';
import useTheme from '../../hooks/useTheme';
import { NoteDetailsSkeleton } from '../../components/skeletons/HomeSkeletons';
// import { VideoView, createVideoPlayer } from 'expo-video';
import { API_BASE_URL } from '../../config';

const { width } = Dimensions.get('window');

const TopperLectureDetails = ({ route, navigation }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { lectureId } = route.params;

    const { data: lecture, isLoading, isError, refetch: refetchLecture } = useGetLectureDetailsQuery(lectureId);
    const { data: salesDetails, isLoading: isSalesLoading, refetch: refetchSales } = useGetMyLectureSalesDetailsQuery(lectureId);
    const [deleteLecture, { isLoading: isDeleting }] = useDeleteLectureMutation();

    const { refreshing, onRefresh } = useRefresh(async () => {
        await Promise.all([refetchLecture(), refetchSales()]);
    });



    const { showAlert } = useAlert();
    const [optionsModalVisible, setOptionsModalVisible] = useState(false);

    // ─── Loading State ────────────────────────────────────────────────────────
    if (isLoading || isSalesLoading) return (
        <View style={styles.container}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                    <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
                </TouchableOpacity>
                <AppText style={styles.headerTitle} weight="bold">Lecture Insights</AppText>
                <View style={{ width: 40 }} />
            </View>
            <NoteDetailsSkeleton />
        </View>
    );

    // ─── Error State ──────────────────────────────────────────────────────────
    if (isError || !lecture) return (
        <View style={styles.center}>
            <AppText style={{ color: '#EF4444' }}>Failed to load lecture details</AppText>
            <TouchableOpacity
                onPress={() => { refetchLecture(); refetchSales(); }}
                style={styles.retryBtn}
            >
                <AppText style={{ color: 'white' }}>Retry</AppText>
            </TouchableOpacity>
        </View>
    );

    // ─── Data Extraction ──────────────────────────────────────────────────────
    const {
        chapterName,
        subject,
        thumbnailUrl,
        price,
        description,
        status,
        adminRemark,
        duration,
        stats = {},
        reviews = []
    } = lecture;

    const buyers = salesDetails?.data?.buyers || [];
    const salesCount = buyers.length || stats.soldCount || 0;
    const totalRevenue = salesCount * (price || 0);

    // Video player for topper (play full video)
    const playerRef = React.useRef(null);
    const [playerInstance, setPlayerInstance] = useState(null);

    const resolveUri = (uri) => {
        if (!uri) return null;
        if (uri.startsWith('http://') || uri.startsWith('https://')) return uri;
        const origin = API_BASE_URL.replace(/\/api\/v\d+$/, '').replace(/\/$/, '');
        return `${origin}${uri.startsWith('/') ? '' : '/'}${uri}`;
    };

    useEffect(() => {
        let mounted = true;
        if (lecture?.videoUrl) {
            try {
                const src = resolveUri(lecture.videoUrl) || lecture.videoUrl;
                // const player = createVideoPlayer(src);
                player.loop = false;
                playerRef.current = player;
                if (mounted) setPlayerInstance(player);
            } catch (e) {
                console.warn('Topper player creation failed', e);
            }
        }

        return () => {
            mounted = false;
            if (playerRef.current) {
                try { playerRef.current.release(); } catch (e) {}
                playerRef.current = null;
            }
            setPlayerInstance(null);
        };
    }, [lecture?.videoUrl]);

    const normalizedStatus = status ? status.toUpperCase() : 'UNDER_REVIEW';

    const STATUS_MAP = (() => {
        switch (normalizedStatus) {
            case 'PUBLISHED':
            case 'APPROVED':
                return { label: 'Approved', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)' };
            case 'UNDER_REVIEW':
                return { label: 'Pending Review', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)' };
            case 'REJECTED':
                return { label: 'Rejected', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.1)' };
            default:
                return { label: 'Unknown', color: '#64748B', bg: 'rgba(100, 116, 139, 0.1)' };
        }
    })();

    const currentStatus = STATUS_MAP;

    // ─── Handlers ─────────────────────────────────────────────────────────────
    const handleShare = async () => {
        setOptionsModalVisible(false);
        try {
            await Share.share({ message: `Check out my video lecture on ToppersNote: ${chapterName}` });
        } catch (error) {
            console.log(error.message);
        }
    };

    const handleDelete = async () => {
        try {
            await deleteLecture(lectureId).unwrap();
            showAlert('Success', 'Lecture deleted successfully', 'success');
            navigation.goBack();
        } catch (error) {
            showAlert('Error', 'Failed to delete lecture', 'error');
        }
    };

    // ─── Review Item Renderer ─────────────────────────────────────────────────
    const renderReviewItem = ({ item }) => (
        <View style={styles.reviewCard}>
            <View style={styles.reviewHeader}>
                {item.studentId?.profilePhoto ? (
                    <Image source={{ uri: item.studentId.profilePhoto }} style={styles.reviewerAvatar} />
                ) : (
                    <View style={[styles.reviewerAvatar, { backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center' }]}>
                        <AppText style={styles.avatarText}>{item.studentId?.fullName?.charAt(0) || 'S'}</AppText>
                    </View>
                )}
                <View style={{ flex: 1 }}>
                    <AppText style={styles.reviewerName} weight="bold">{item.studentId?.fullName || 'Student'}</AppText>
                    <AppText style={styles.reviewDate}>
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recently'}
                    </AppText>
                </View>
                <View style={styles.ratingRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons key={star} name={star <= item.rating ? 'star' : 'star-outline'} size={12} color="#FFD700" />
                    ))}
                </View>
            </View>
            <AppText style={styles.reviewComment}>{item.comment}</AppText>
        </View>
    );

    const isApprovedAndBought = (normalizedStatus === 'PUBLISHED' || normalizedStatus === 'APPROVED') && salesCount > 0;

    // ─── Main Render ──────────────────────────────────────────────────────────
    return (
        <View style={styles.container}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                    <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
                </TouchableOpacity>
                <AppText style={styles.headerTitle} weight="bold">Lecture Insights</AppText>
                <TouchableOpacity onPress={() => setOptionsModalVisible(true)} style={styles.iconBtn}>
                    <Ionicons name="ellipsis-vertical" size={20} color={theme.colors.text} />
                </TouchableOpacity>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} backgroundColor="transparent" />}
            >
                {/* Status Banner */}
                <View style={[styles.statusBanner, { backgroundColor: currentStatus.bg }]}>
                    <View style={styles.statusDotRow}>
                        <View style={[styles.statusDot, { backgroundColor: currentStatus.color }]} />
                        <AppText style={[styles.statusLabel, { color: currentStatus.color }]} weight="bold">
                            {currentStatus.label}
                        </AppText>
                    </View>
                    {normalizedStatus === 'REJECTED' && adminRemark && (
                        <View style={styles.remarkBox}>
                            <AppText style={styles.remarkTitle} weight="bold">Admin Feedback:</AppText>
                            <AppText style={styles.remarkText}>{adminRemark}</AppText>
                        </View>
                    )}
                </View>

                {/* Performance Stats */}
                <View style={styles.statsCard}>
                    <View style={styles.statItem}>
                        <AppText style={styles.statVal} weight="bold">{salesCount}</AppText>
                        <AppText style={styles.statLab}>Total Sales</AppText>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <AppText style={[styles.statVal, { color: '#10B981' }]} weight="bold">₹{totalRevenue}</AppText>
                        <AppText style={styles.statLab}>Revenue</AppText>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <View style={styles.ratingRowSmall}>
                            <AppText style={styles.statVal} weight="bold">
                                {stats.ratingAvg ? stats.ratingAvg.toFixed(1) : '0.0'}
                            </AppText>
                            <Ionicons name="star" size={14} color="#FFD700" style={{ marginLeft: 4 }} />
                        </View>
                        <AppText style={styles.statLab}>{stats.ratingCount || 0} Reviews</AppText>
                    </View>
                </View>

                {/* Full Video Player for Topper */}
                {/* <View style={styles.previewContainer}>
                    {playerInstance ? (
                        <VideoView
                            style={styles.previewImage}
                            player={playerInstance}
                            allowsFullscreen
                            allowsPictureInPicture
                        />
                    ) : (
                        thumbnailUrl ? (
                            <Image source={{ uri: resolveUri(thumbnailUrl) || thumbnailUrl }} style={styles.previewImage} resizeMode="cover" />
                        ) : (
                            <View style={[styles.previewImage, { backgroundColor: theme.colors.card, justifyContent: 'center', alignItems: 'center' }]}>
                                <MaterialCommunityIcons name="video-outline" size={60} color={theme.colors.textMuted} />
                            </View>
                        )
                    )}
                </View> */}

                {/* Content Details */}
                <View style={styles.contentBody}>
                    <AppText style={styles.title} weight="bold">{chapterName || 'Untitled Lecture'}</AppText>
                    <AppText style={styles.noteSub}>
                        {subject} • Class {lecture.class} • {lecture.board}
                    </AppText>

                    {/* Metadata Grid */}
                    <View style={styles.metaGrid}>
                        <View style={styles.metaItem}>
                            <Ionicons name="time-outline" size={20} color="#3B82F6" />
                            <AppText style={styles.metaText}>{duration || 'N/A'}</AppText>
                        </View>
                        <View style={styles.metaItem}>
                            <Ionicons name="school-outline" size={20} color="#3B82F6" />
                            <AppText style={styles.metaText}>{lecture.board || 'N/A'}</AppText>
                        </View>
                        <View style={styles.metaItem}>
                            <Ionicons name="pricetag-outline" size={20} color="#10B981" />
                            <AppText style={styles.metaText}>₹{price}</AppText>
                        </View>
                    </View>

                    {/* Description */}
                    <AppText style={styles.sectionTitle} weight="bold">Description</AppText>
                    <AppText style={styles.descriptionText}>{description || 'No description provided.'}</AppText>

                    {/* Buyers Section */}
                    <TouchableOpacity
                        style={styles.rowBetween}
                        onPress={() => navigation.navigate('AllLectureReviews', { lectureId })}
                    >
                        <AppText style={styles.sectionTitle} weight="bold">Who Purchased</AppText>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <AppText style={styles.badgeTextCount}>{buyers.length} Students</AppText>
                            <Ionicons name="chevron-forward" size={16} color="#3B82F6" />
                        </View>
                    </TouchableOpacity>

                    {buyers && buyers.length > 0 ? (
                        <View style={styles.buyersList}>
                            {buyers.slice(0, 3).map((buyer, idx) => (
                                <TouchableOpacity
                                    key={idx}
                                    style={styles.buyerCard}
                                    onPress={() => navigation.navigate('StudentProfileDetail', { studentId: buyer.studentId })}
                                >
                                    {buyer.profilePhoto ? (
                                        <Image source={{ uri: buyer.profilePhoto }} style={styles.buyerAvatar} />
                                    ) : (
                                        <View style={[styles.buyerAvatar, { justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.border }]}>
                                            <AppText style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>
                                                {buyer.studentName?.charAt(0) || 'S'}
                                            </AppText>
                                        </View>
                                    )}
                                    <View style={{ flex: 1 }}>
                                        <AppText style={styles.buyerName} weight="bold">{buyer.studentName}</AppText>
                                        <AppText style={styles.buyerMeta}>
                                            Purchased on {new Date(buyer.purchasedAt).toLocaleDateString()}
                                        </AppText>
                                    </View>
                                    <View style={styles.successBadge}>
                                        <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                                        <AppText style={styles.successText}>PAID</AppText>
                                    </View>
                                </TouchableOpacity>
                            ))}
                            {buyers.length > 3 && (
                                <TouchableOpacity style={styles.seeMoreBuyers}>
                                    <AppText style={styles.seeMoreText}>View all {buyers.length} buyers</AppText>
                                </TouchableOpacity>
                            )}
                        </View>
                    ) : (
                        <View style={styles.emptySmallBox}>
                            <AppText style={styles.noDataText}>No purchases yet.</AppText>
                        </View>
                    )}

                    {/* Reviews Section */}
                    <TouchableOpacity
                        style={[styles.rowBetween, { marginTop: 25 }]}
                        onPress={() => navigation.navigate('AllLectureReviews', { lectureId })}
                    >
                        <AppText style={styles.sectionTitle} weight="bold">Recent Reviews</AppText>
                        <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </TouchableOpacity>

                    {reviews && reviews.length > 0 ? (
                        <>
                            <FlatList
                                data={reviews.slice(0, 3)}
                                renderItem={renderReviewItem}
                                keyExtractor={(item, index) => index.toString()}
                                scrollEnabled={false}
                                contentContainerStyle={{ gap: 12 }}
                            />
                            {reviews.length > 3 && (
                                <TouchableOpacity
                                    style={styles.seeMoreBuyers}
                                    onPress={() => navigation.navigate('AllLectureReviews', { lectureId })}
                                >
                                    <AppText style={styles.seeMoreText}>View all {reviews.length} reviews</AppText>
                                </TouchableOpacity>
                            )}
                        </>
                    ) : (
                        <View style={styles.emptyReviewBox}>
                            <Ionicons name="chatbox-outline" size={24} color="#334155" />
                            <AppText style={styles.noReviewsText}>No student reviews yet.</AppText>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* Options Bottom Sheet */}
            <BottomSheet
                visible={optionsModalVisible}
                onClose={() => setOptionsModalVisible(false)}
            >
                <View style={[styles.modalHeader, { paddingBottom: 15 }]}>
                    <AppText style={styles.modalTitle} weight="bold">Lecture Options</AppText>
                    <TouchableOpacity onPress={() => setOptionsModalVisible(false)}>
                        <Ionicons name="close" size={24} color="#64748B" />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.optionBtn} onPress={handleShare}>
                    <View style={styles.optionIconContainer}>
                        <Ionicons name="share-social-outline" size={22} color="white" />
                    </View>
                    <AppText style={styles.optionText} weight="medium">Share Lecture</AppText>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.optionBtn}
                    onPress={() => {
                        setOptionsModalVisible(false);
                        navigation.navigate('EditLecture', { lectureId });
                    }}
                >
                    <View style={styles.optionIconContainer}>
                        <Ionicons name="create-outline" size={22} color="white" />
                    </View>
                    <AppText style={styles.optionText} weight="medium">Edit Details</AppText>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.optionBtn, styles.deleteOptionBtn, isApprovedAndBought && { opacity: 0.4 }]}
                    onPress={() => {
                        if (isApprovedAndBought) {
                            setOptionsModalVisible(false);
                            showAlert('Cannot Delete', 'You cannot delete a lecture that has already been purchased by students. Contact support for further assistance.', 'error');
                            return;
                        }
                        setOptionsModalVisible(false);
                        showAlert(
                            'Delete Lecture',
                            'Are you sure you want to delete this lecture? This action cannot be undone.',
                            'error',
                            { showCancel: true, confirmText: 'Delete', onConfirm: handleDelete }
                        );
                    }}
                >
                    <View style={[styles.optionIconContainer, { backgroundColor: isApprovedAndBought ? 'rgba(100,116,139,0.1)' : 'rgba(239,68,68,0.1)' }]}>
                        <Ionicons name="trash-outline" size={22} color={isApprovedAndBought ? '#64748B' : '#EF4444'} />
                    </View>
                    <View>
                        <AppText style={[styles.optionText, { color: isApprovedAndBought ? '#94A3B8' : '#EF4444' }]} weight="medium">
                            Delete Lecture
                        </AppText>
                        {isApprovedAndBought && (
                            <AppText style={{ color: '#64748B', fontSize: 12, marginTop: 2 }}>Cannot delete purchased lectures</AppText>
                        )}
                    </View>
                </TouchableOpacity>
            </BottomSheet>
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
        backgroundColor: theme.colors.background,
    },
    retryBtn: {
        marginTop: 20,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 15,
        backgroundColor: theme.colors.background,
        zIndex: 10,
    },
    headerTitle: {
        color: theme.colors.text,
        fontSize: 18,
    },
    iconBtn: { padding: 5 },
    scrollContent: { paddingBottom: 40 },

    // Status Banner
    statusBanner: { margin: 20, padding: 16, borderRadius: 16 },
    statusDotRow: { flexDirection: 'row', alignItems: 'center' },
    statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
    statusLabel: { fontSize: 14 },
    remarkBox: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border + '40',
    },
    remarkTitle: { color: theme.colors.danger, fontSize: 12, marginBottom: 4 },
    remarkText: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 18 },

    // Stats Card
    statsCard: {
        flexDirection: 'row',
        backgroundColor: theme.colors.card,
        marginHorizontal: 20,
        marginBottom: 25,
        borderRadius: 20,
        paddingVertical: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    statItem: { flex: 1, alignItems: 'center' },
    statVal: { fontSize: 18, color: theme.colors.text },
    statLab: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
    statDivider: { width: 1, height: '60%', backgroundColor: theme.colors.border, alignSelf: 'center' },
    ratingRowSmall: { flexDirection: 'row', alignItems: 'center' },

    // Thumbnail Preview
    previewContainer: {
        height: 220,
        width: width - 40,
        marginHorizontal: 20,
        borderRadius: 20,
        overflow: 'hidden',
        position: 'relative',
        backgroundColor: theme.colors.card,
        marginBottom: 25,
    },
    previewImage: { width: '100%', height: '100%' },
    playOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    previewBtn: {
        position: 'absolute',
        bottom: 15,
        right: 15,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.overlay || 'rgba(0,0,0,0.6)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight || 'rgba(255,255,255,0.2)',
    },
    previewBtnText: { color: 'white', fontSize: 13, fontWeight: 'bold' },

    // Content
    contentBody: { paddingHorizontal: 20 },
    title: { fontSize: 22, color: theme.colors.text, marginBottom: 6 },
    noteSub: { fontSize: 14, color: theme.colors.textMuted, marginBottom: 20 },
    metaGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 25, gap: 15 },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        gap: 8,
        borderWidth: 1,
        borderColor: theme.colors.border + '40',
    },
    metaText: { color: theme.colors.text, fontSize: 14 },
    sectionTitle: { fontSize: 18, color: theme.colors.text, marginBottom: 12 },
    descriptionText: {
        fontSize: 14,
        color: theme.colors.textMuted,
        lineHeight: 22,
        marginBottom: 30,
    },

    // Buyers
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    badgeTextCount: {
        color: theme.colors.primary,
        fontSize: 13,
        fontWeight: 'bold',
        backgroundColor: theme.colors.primary + '15',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
    },
    buyersList: { gap: 12 },
    buyerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.card,
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    buyerAvatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
    buyerName: { color: theme.colors.text, fontSize: 14, marginBottom: 2 },
    buyerMeta: { color: theme.colors.textSubtle || theme.colors.textMuted, fontSize: 11 },
    successBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#10B98115',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 4,
    },
    successText: { fontSize: 10, color: '#10B981', fontWeight: 'bold' },
    seeMoreBuyers: { alignItems: 'center', paddingVertical: 10 },
    seeMoreText: { color: theme.colors.primary, fontSize: 13, fontWeight: '600' },
    emptySmallBox: {
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        padding: 20,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    noDataText: { color: theme.colors.textSubtle || theme.colors.textMuted, fontSize: 13 },

    // Reviews
    reviewCard: {
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: theme.colors.border + '40',
    },
    reviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    reviewerAvatar: { width: 32, height: 32, borderRadius: 16, marginRight: 10 },
    avatarText: { color: 'white', fontSize: 14, fontWeight: 'bold' },
    reviewerName: { color: theme.colors.text, fontSize: 14 },
    reviewDate: { color: theme.colors.textSubtle || theme.colors.textMuted, fontSize: 11 },
    ratingRow: { flexDirection: 'row', gap: 2 },
    reviewComment: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 },
    emptyReviewBox: {
        alignItems: 'center',
        paddingVertical: 30,
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        gap: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    noReviewsText: { color: theme.colors.textSubtle || theme.colors.textMuted, fontSize: 13 },

    // Bottom Sheet
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    modalTitle: { fontSize: 18, color: theme.colors.text },
    optionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border + '40',
        gap: 15,
    },
    optionIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    optionText: { fontSize: 16, color: theme.colors.text },
    deleteOptionBtn: { borderBottomWidth: 0 },
});

export default TopperLectureDetails;
