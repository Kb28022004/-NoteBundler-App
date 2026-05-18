import React, { useMemo } from 'react';
import {
    View,
    FlatList,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import AppText from '../AppText';
import useTheme from '../../hooks/useTheme';
import { NoteStripSkeleton } from '../skeletons/HomeSkeletons';

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
    PUBLISHED: { label: 'Approved', bg: 'rgba(16,185,129,0.18)', color: '#10B981' },
    REJECTED: { label: 'Rejected', bg: 'rgba(239,68,68,0.18)', color: '#EF4444' },
    UNDER_REVIEW: { label: 'Pending', bg: 'rgba(245,158,11,0.18)', color: '#F59E0B' },
};
const getStatus = (s) => STATUS_CONFIG[s] ?? STATUS_CONFIG.UNDER_REVIEW;

// ─── Individual card ──────────────────────────────────────────────────────────
const ContentCard = React.memo(({ item, type }) => {
    const { theme } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation = useNavigation();
    const s = getStatus(item.status);
    // Sales endpoint returns 'totalSales'; My Notes endpoint returns 'salesCount'
    const extractSalesFromStats = (s) => {
        if (s == null) return 0;
        if (typeof s === 'number') return s;
        if (typeof s === 'string') {
            // Try to parse JSON-like strings, otherwise give up
            try {
                const parsed = JSON.parse(s);
                return extractSalesFromStats(parsed);
            } catch (e) {
                return 0;
            }
        }
        if (Array.isArray(s)) {
            const first = s[0];
            return extractSalesFromStats(first);
        }
        if (typeof s === 'object') {
            return s.soldCount ?? s.totalSales ?? s.salesCount ?? 0;
        }
        return 0;
    };



    const salesCount = item.totalSales ?? item.salesCount ?? extractSalesFromStats(item.stats) ?? 0;
    const hasSales = salesCount > 0;

    const isLecture = type === 'Lecture' || !!item.lectureId || !!item.isLecture;
    const contentId = item._id || item.lectureId || item.noteId || item.id;
    const idParam = isLecture ? { lectureId: contentId } : { noteId: contentId };
    const routeName = isLecture ? 'TopperLectureDetails' : 'TopperNoteDetails';
    const iconName = isLecture ? "play-circle-outline" : "document-text-outline";

    const handlePress = () => {
        if (!contentId) {
            return;
        }

        const parentNavigation = navigation.getParent?.();
        const targetNavigation = parentNavigation ?? navigation;
        targetNavigation.navigate(routeName, idParam);
    };

    return (
        <TouchableOpacity
            style={styles.card}
            activeOpacity={0.7}
            onPress={handlePress}
        >
            {/* Icon + status badge */}
            <View style={styles.cardTop}>
                <View style={styles.iconBox}>
                    <Ionicons name={iconName} size={22} color="#00B1FC" />
                </View>
                <View style={[styles.badge, { backgroundColor: s.bg }]}>
                    <AppText style={[styles.badgeText, { color: s.color }]}>{s.label}</AppText>
                </View>
            </View>

            {/* Content */}
            <AppText style={styles.title} numberOfLines={2} weight="bold">
                {item.chapterName || item.subject}
            </AppText>
            <AppText style={styles.sub} numberOfLines={1}>
                {item.subject} • Cl {item.class}
            </AppText>
        

            {/* Footer — price + sold indicator */}
            <View style={styles.footer}>
                <AppText style={styles.price}>₹{item.price}</AppText>

                {/* Purchased-style sold pill */}
                <View style={[
                    styles.soldPill,
                    { backgroundColor: hasSales ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.12)' }
                ]}>
                    <Ionicons
                        name={hasSales ? 'checkmark-circle' : 'book-outline'}
                        size={13}
                        color={hasSales ? '#10B981' : '#64748B'}
                    />
                    <AppText style={[styles.soldCount, { color: hasSales ? '#10B981' : '#64748B' }]}>
                        {hasSales ? `${salesCount} sold` : 'No sales'}
                    </AppText>
                </View>
            </View>
        </TouchableOpacity>
    );
});

// ─── Main component ───────────────────────────────────────────────────────────
const NoteStrip = ({
    title,
    notes = [],
    isLoading = false,
    onSeeAll,
    emptyMessage = 'Nothing here yet.',
    accentColor = '#00B1FC',
    type = 'Note',
}) => {
    const { theme } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);


    return (
        <View style={styles.wrapper}>
            {/* Section header */}
            <View style={styles.header}>
                <AppText style={styles.sectionTitle} weight="bold">{title}</AppText>
                {onSeeAll && (
                    <TouchableOpacity onPress={onSeeAll}>
                        <AppText style={[styles.seeAll, { color: accentColor }]}>See all</AppText>
                    </TouchableOpacity>
                )}
            </View>

            {isLoading ? (
                <View style={{ flexDirection: 'row', paddingHorizontal: 20, gap: 12 }}>
                    {[...Array(4)].map((_, i) => (
                        <NoteStripSkeleton key={i} />
                    ))}
                </View>
            ) : notes.length === 0 ? (
                <View style={styles.emptyBox}>
                    <Ionicons name={type === 'Lecture' ? "play-circle-outline" : "document-text-outline"} size={28} color={theme.colors.textSubtle} />
                    <AppText style={styles.emptyText}>{emptyMessage}</AppText>
                </View>
            ) : (
                <FlatList
                    data={notes}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(item) => (item._id || item.noteId || item.lectureId)?.toString()}
                    renderItem={({ item }) => <ContentCard item={item} type={type} />}
                    contentContainerStyle={styles.listContent}
                />
            )}
        </View>
    );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const CARD_WIDTH = 160;

const createStyles = (theme) => StyleSheet.create({
    wrapper: {
        marginBottom: 28,
        height: 220,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginBottom: 14,
    },
    sectionTitle: {
        fontSize: 17,
        color: theme.colors.text,
    },
    seeAll: {
        fontSize: 13,
    },
    loader: {
        marginVertical: 20,
    },
    listContent: {
        paddingHorizontal: 20,
        gap: 12,
    },

    // Empty state
    emptyBox: {
        marginHorizontal: 20,
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        paddingVertical: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 12,
    },
    emptyText: {
        color: theme.colors.textSubtle,
        fontSize: 14,
        textAlign: 'center',
        paddingHorizontal: 16,
    },

    // Card
    card: {
        width: CARD_WIDTH,
        backgroundColor: theme.colors.card,
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        justifyContent: 'space-between',
    },
    cardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    iconBox: {
        width: 38,
        height: 38,
        borderRadius: 10,
        backgroundColor: '#00B1FC12',
        justifyContent: 'center',
        alignItems: 'center',
    },
    badge: {
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 6,
    },
    badgeText: {
        fontSize: 9,
        fontWeight: 'bold',
    },
    title: {
        color: theme.colors.text,
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 4,
    },
    sub: {
        color: theme.colors.textSubtle,
        fontSize: 11,
        marginBottom: 12,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    price: {
        color: '#00B1FC',
        fontSize: 13,
        fontWeight: 'bold',
    },
    salesRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    sales: {
        color: theme.colors.textSubtle,
        fontSize: 11,
    },
    // Sold pill
    soldPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 20,
        gap: 4,
    },
    soldCount: {
        fontSize: 11,
        fontWeight: '600',
    },
});

export default NoteStrip;
