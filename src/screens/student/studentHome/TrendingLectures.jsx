import React, { useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AppText from '../../../components/AppText';
import NoDataFound from '../../../components/NoDataFound';
import useTheme from '../../../hooks/useTheme';
import { LectureSkeleton } from '../../../components/skeletons/HomeSkeletons';
import { API_BASE_URL } from '../../../config';

const { width } = Dimensions.get('window');

const HomeLectureCard = ({ item, onNavigate, onToggleFavorite, theme, styles, isDarkMode }) => {
    const resolveUri = (uri) => {
        if (!uri) return null;
        if (uri.startsWith('http://') || uri.startsWith('https://')) return uri;
        // If API_BASE_URL contains /api/v1, strip the path to get origin
        const origin = API_BASE_URL.replace(/\/api\/v\d+$/, '').replace(/\/$/, '');
        return `${origin}${uri.startsWith('/') ? '' : '/'}${uri}`;
    };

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

    const thumb = resolveUri(item?.thumbnailUrl) || null;
    const authorPic = resolveUri(item?.topperId?.profilePhoto) || null;

    return (
        console.log(item),
        <TouchableOpacity
            activeOpacity={0.9}
            style={styles.noteCard}
            onPress={() => onNavigate('StudentLectureDetails', { lectureId: item._id })}
        >
            <View style={styles.imageContainer}>
                <Image
                    source={thumb ? { uri: thumb } : require('../../../../assets/topper.png')}
                    style={styles.noteImage}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                />
                <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.6)']}
                    style={styles.imageGradient}
                />

                <View style={styles.playOverlay}>
                    <Ionicons name="play" size={24} color="white" />
                </View>

                <TouchableOpacity
                    style={styles.saveBtnHome}
                    onPress={() => onToggleFavorite(item._id)}
                >
                    <Ionicons
                        name={item.isFavorite ? "heart" : "heart-outline"}
                        size={18}
                        color={item.isFavorite ? theme.colors.danger : "white"}
                    />
                </TouchableOpacity>

                <View style={styles.durationBadge}>
                    <AppText style={styles.durationText}>{formatDuration(item.duration)}</AppText>
                </View>
            </View>

            <View style={styles.noteDetails}>
                <AppText style={styles.noteTitle} weight="bold" numberOfLines={1}>{item.subject} • {item.chapterName || item.title}</AppText>
                <View style={styles.authorRow}>
                    <Image
                        source={authorPic ? { uri: authorPic } : require('../../../../assets/topper.png')}
                        style={styles.authorAvatar}
                    />
                    <AppText style={styles.authorName} numberOfLines={1}>{item.topperId?.fullName || 'Topper'}</AppText>
                    <MaterialCommunityIcons name="check-decagram" size={14} color={theme.colors.primary} />
                </View>
                <View style={styles.priceRow}>
                    <AppText style={styles.price} weight="bold">₹{item.price}</AppText>
                    <View style={[styles.addButton, { backgroundColor: item.isPurchased ? theme.colors.success + '20' : theme.colors.primary + '20' }]}> 
                        <Ionicons
                            name={item.isPurchased ? "checkmark-circle" : "arrow-forward"}
                            size={16}
                            color={item.isPurchased ? theme.colors.success : theme.colors.primary}
                        />
                    </View>
                </View>
            </View>
        </TouchableOpacity>
    );
}

const TrendingLectures = ({ lectures, loading, fetching, navigation, onToggleFavorite }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const showLoading = loading || fetching;
    const lecturesCount = lectures?.length > 0 ? lectures.length : 3;

    return (
        <View style={styles.container}>
            <View style={styles.sectionHeader}>
                <View>
                    <AppText style={styles.sectionTitle} weight="bold">Trending Video Lectures</AppText>
                    <AppText style={styles.sectionSub}>Learn with expert video guides</AppText>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Store', { initialTab: 'Lectures' })}>
                    <AppText style={styles.seeAllText}>See All</AppText>
                </TouchableOpacity>
            </View>

            {showLoading ? (
                <View style={[styles.notesList, { flexDirection: 'row' }]}> 
                    {[...Array(lecturesCount)].map((_, i) => (
                        <LectureSkeleton key={i} />
                    ))}
                </View>
            ) : (
                <FlatList
                    data={lectures}
                    renderItem={({ item }) => (
                        <HomeLectureCard
                            item={item}
                            onNavigate={navigation.navigate}
                            onToggleFavorite={onToggleFavorite}
                            theme={theme}
                            styles={styles}
                            isDarkMode={isDarkMode}
                        />
                    )}
                    keyExtractor={(item) => item._id}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.notesList}
                    initialNumToRender={5}
                    windowSize={5}
                    maxToRenderPerBatch={5}
                    removeClippedSubviews={true}
                    ListEmptyComponent={
                        <NoDataFound
                            message="No trending lectures yet."
                            icon="videocam-outline"
                            containerStyle={{ width: width - 40 }}
                        />
                    }
                />
            )}
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        marginBottom: 25,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginBottom: 18,
    },
    sectionTitle: {
        fontSize: 18,
        color: theme.colors.text,
    },
    sectionSub: {
        fontSize: 12,
        color: theme.colors.textMuted,
        marginTop: 2,
    },
    seeAllText: {
        fontSize: 14,
        color: theme.colors.primary,
        fontWeight: 'bold',
    },
    notesList: {
        paddingLeft: 20,
        paddingRight: 10,
        paddingBottom: 10,
    },
    noteCard: {
        width: 180,
        backgroundColor: theme.colors.card,
        borderRadius: 24,
        marginRight: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        overflow: 'hidden',
    },
    imageContainer: {
        width: '100%',
        height: 135,
        position: 'relative',
    },
    noteImage: {
        width: '100%',
        height: '100%',
    },
    imageGradient: {
        ...StyleSheet.absoluteFillObject,
    },
    playOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
    },
    saveBtnHome: {
        position: 'absolute',
        top: 12,
        left: 12,
        backgroundColor: 'rgba(0,0,0,0.3)',
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1,
    },
    durationBadge: {
        position: 'absolute',
        bottom: 10,
        right: 10,
        backgroundColor: 'rgba(0,0,0,0.7)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    durationText: {
        color: 'white',
        fontSize: 10,
        fontWeight: 'bold',
    },
    noteDetails: {
        padding: 15,
    },
    noteTitle: {
        fontSize: 15,
        color: theme.colors.text,
        marginBottom: 8,
    },
    authorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 8,
    },
    authorAvatar: {
        width: 20,
        height: 20,
        borderRadius: 10,
    },
    authorName: {
        fontSize: 12,
        color: theme.colors.textMuted,
        flexShrink: 1,
    },
    priceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    price: {
        fontSize: 18,
        color: theme.colors.text,
    },
    addButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default TrendingLectures;
