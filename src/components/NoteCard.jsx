import React, { memo, useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AppText from './AppText';
import useTheme from '../hooks/useTheme';
import { API_BASE_URL } from '../config';

import { useToggleFavoriteNoteMutation } from '../features/api/noteApi';
import { useToggleFavoriteLectureMutation } from '../features/api/lectureApi';
import { useAlert } from '../context/AlertContext';

const { width } = Dimensions.get('window');

const NoteCard = memo(({ note, onPress, contentType = 'NOTE' }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    
    const [toggleFavoriteNote] = useToggleFavoriteNoteMutation();
    const [toggleFavoriteLecture] = useToggleFavoriteLectureMutation();
    const [isFav, setIsFav] = useState(!!note?.isFavorite);
    
    const { showAlert } = useAlert();

    const isLecture = contentType === 'LECTURE' || !!note?.videoUrl;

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

    useEffect(() => {
        setIsFav(!!note?.isFavorite);
    }, [note?.isFavorite]);

    const handleToggleFavorite = useCallback(async () => {
        const prev = isFav;
        // Optimistic UI update
        setIsFav(!prev);
        try {
            if (isLecture) {
                await toggleFavoriteLecture(note?._id || note?.id).unwrap();
            } else {
                await toggleFavoriteNote(note?._id || note?.id).unwrap();
            }
        } catch (error) {
            console.error("Favorite Error:", error);
            // Revert UI on error
            setIsFav(prev);
            showAlert("Error", "Failed to update favorite status", "error");
        }
    }, [toggleFavoriteNote, toggleFavoriteLecture, note?._id, note?.id, isLecture, isFav, showAlert]);

    return (
        <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
            <View style={styles.imageWrapper}>
                <Image
                    source={(note?.thumbnail || note?.thumbnailUrl) ? { uri: resolveUri(note?.thumbnail || note?.thumbnailUrl) || (note?.thumbnail || note?.thumbnailUrl) } : require('../../assets/topper.png')}
                    style={styles.image}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                />
                <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.6)']}
                    style={styles.gradient}
                />
                
                {isLecture && (
                    <View style={styles.playOverlay}>
                        <MaterialCommunityIcons name="play-circle" size={32} color="rgba(255,255,255,0.8)" />
                    </View>
                )}

                <TouchableOpacity
                    style={styles.saveBtn}
                    onPress={handleToggleFavorite}
                    activeOpacity={0.7}
                >
                    <Ionicons
                        name={isFav ? "heart" : "heart-outline"}
                        size={18}
                        color={isFav ? "#F43F5E" : "white"}
                    />
                </TouchableOpacity>

                <View style={styles.ratingBox}>
                    <Ionicons name="star" size={10} color="#FBBF24" />
                    <AppText style={styles.ratingVal}>{(note?.stats?.ratingAvg || 0).toFixed(1)}</AppText>
                </View>

                {isLecture && note?.duration && (
                    <View style={styles.durationBadge}>
                        <AppText style={styles.durationText}>{formatDuration(note.duration)}</AppText>
                    </View>
                )}

                {!isLecture && (
                    <View style={styles.classTag}>
                        <AppText style={styles.classTagText}>CL-{note?.class}</AppText>
                    </View>
                )}
            </View>

            <View style={styles.details}>
                <AppText style={styles.subjectText} weight="bold">{note?.subject?.toUpperCase()}</AppText>
                <AppText style={styles.titleText} numberOfLines={2} weight="medium">
                    {note?.chapterName || note?.title}
                </AppText>

                <View style={styles.footerRow}>
                    <AppText style={styles.priceText} weight="bold">₹{typeof note?.price === 'object' ? note.price.current : (note?.price || '0')}</AppText>
                    <View style={[styles.statusIndicator, { backgroundColor: note?.isPurchased ? '#10B98120' : theme.colors.primary + '20' }]}>
                        <Ionicons
                            name={note?.isPurchased ? (isLecture ? "play" : "checkmark-circle") : "chevron-forward"}
                            size={14}
                            color={note?.isPurchased ? '#10B981' : theme.colors.primary}
                        />
                    </View>
                </View>
            </View>
        </TouchableOpacity>
    );
});

const createStyles = (theme) => StyleSheet.create({
    card: {
        flex: 0.5,
        backgroundColor: theme.colors.card,
        borderRadius: 20,
        overflow: 'hidden',
        marginBottom: 20,
        marginHorizontal: 6,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    imageWrapper: {
        height: 130,
        position: 'relative',
        backgroundColor: '#000',
    },
    image: {
        width: '100%',
        height: '100%',
        opacity: 0.9,
    },
    gradient: {
        ...StyleSheet.absoluteFillObject,
    },
    playOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
    },
    ratingBox: {
        position: 'absolute',
        top: 8,
        right: 8,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        paddingHorizontal: 6,
        paddingVertical: 3,
        borderRadius: 8,
        gap: 3,
    },
    saveBtn: {
        position: 'absolute',
        top: 8,
        left: 8,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        width: 30,
        height: 30,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1,
    },
    ratingVal: {
        color: 'white',
        fontSize: 9,
    },
    durationBadge: {
        position: 'absolute',
        bottom: 8,
        right: 8,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    durationText: {
        color: 'white',
        fontSize: 8,
        fontWeight: 'bold',
    },
    classTag: {
        position: 'absolute',
        bottom: 8,
        left: 8,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    classTagText: {
        color: 'white',
        fontSize: 8,
        fontWeight: 'bold',
    },
    details: {
        padding: 12,
    },
    subjectText: {
        fontSize: 9,
        color: theme.colors.primary,
        letterSpacing: 1,
        marginBottom: 4,
    },
    titleText: {
        color: theme.colors.text,
        fontSize: 13,
        height: 36,
        lineHeight: 18,
    },
    footerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 10,
    },
    priceText: {
        color: theme.colors.text,
        fontSize: 15,
    },
    statusIndicator: {
        width: 26,
        height: 26,
        borderRadius: 13,
        justifyContent: 'center',
        alignItems: 'center',
    }
});

export default NoteCard;
