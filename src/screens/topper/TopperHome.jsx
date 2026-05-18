import React, { useState, useCallback, useMemo } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    Image,
    TouchableOpacity,
    FlatList,
    Dimensions,
    ActivityIndicator,
    RefreshControl,
    StatusBar,
} from 'react-native';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import AppText from '../../components/AppText';
import NoteStrip from '../../components/topper/NoteStrip';
import StatCard from '../../components/topper/StatCard';
import { useGetProfileQuery } from '../../features/api/topperApi';
import { useGetMyNotesQuery, useGetMySalesDetailsQuery } from '../../features/api/noteApi';
import { useGetNotificationsQuery } from '../../features/api/notificationApi';
import { useGetChatsQuery } from '../../features/api/chatApi';
import { useAlert } from '../../context/AlertContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useTheme from '../../hooks/useTheme';
import { getTodayDate, getGreeting } from '../../helpers/dateHelpers';
import { getTopPerformingSubject } from '../../helpers/salesHelpers';
import HomeHeader from '../../components/HomeHeader';
import { StatCardSkeleton } from '../../components/skeletons/HomeSkeletons';
import { useGetMyLecturesQuery } from '../../features/api/lectureApi';

const { width } = Dimensions.get('window');

const TopperHome = ({ navigation }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { showAlert } = useAlert();
    const { data: profile, isLoading: isLoadingProfile, refetch: refetchProfile } = useGetProfileQuery();
    const { data: notesData, isLoading, isFetching: notesFetching, refetch: refetchNotes } = useGetMyNotesQuery({ sortBy: 'newest', page: 1, limit: 5 });
    const { data: lecturesData, isLoading: isLecturesLoading, isFetching: lecturesFetching, refetch: refetchLectures } = useGetMyLecturesQuery({ sortBy: 'newest', page: 1, limit: 5 });

    const { data: salesData, isFetching: salesFetching, refetch: refetchSales } = useGetMySalesDetailsQuery({ page: 1, limit: 5 });
    const { data: notificationsData } = useGetNotificationsQuery({ page: 1, limit: 1 });
    const notificationUnreadCount = notificationsData?.data?.unreadCount || 0;

    const { data: chatData } = useGetChatsQuery({ limit: 50 }, { skip: !profile });
    const unreadMessagesCount = useMemo(() => {
        if (!chatData?.data) return 0;
        return chatData.data.reduce((total, chat) => total + (chat.unreadCount || 0), 0);
    }, [chatData]);

    const [refreshing, setRefreshing] = useState(false);



    useFocusEffect(
        useCallback(() => {
            refetchProfile?.();
            refetchNotes?.();
            refetchSales?.();
            refetchLectures?.();
        }, [refetchProfile, refetchNotes, refetchSales, refetchLectures])
    );

    const onRefresh = React.useCallback(async () => {
        setRefreshing(true);
        try {
            await Promise.all([
                refetchProfile?.(),
                refetchNotes?.(),
                refetchSales?.(),
                refetchLectures?.(),
            ]);
        } catch (err) {
            console.log('Refresh Error:', err);
        } finally {
            setRefreshing(false);
        }
    }, [refetchProfile, refetchNotes, refetchSales, refetchLectures]);

    // Include lecture sales in topper overview stats
    const lectureSalesTotal = (lecturesData?.lectures || []).reduce((sum, l) => {
        return sum + (l?.stats?.soldCount || l?.salesCount || 0);
    }, 0);
    const lectureRevenueTotal = (lecturesData?.lectures || []).reduce((sum, l) => {
        const sold = (l?.stats?.soldCount || l?.salesCount || 0);
        return sum + (sold * (Number(l?.price) || 0));
    }, 0);

    const totalSalesCombined = (salesData?.summary?.totalSales || 0) + lectureSalesTotal;
    const totalRevenueCombined = (Number(salesData?.summary?.totalRevenue) || 0) + lectureRevenueTotal;

    const stats = [
        {
            label: 'Total Sales',
            value: totalSalesCombined || 0,
            icon: 'cart-outline',
            color: '#10B981',
            bg: 'rgba(16, 185, 129, 0.1)',
        },
        {
            label: 'Revenue',
            value: `₹${totalRevenueCombined || 0}`,
            icon: 'wallet-outline',
            color: '#00B1FC',
            bg: 'rgba(0, 177, 252, 0.1)',
        },
        {
            label: 'Followers',
            value: profile?.data?.stats?.followersCount || 0,
            icon: 'people-outline',
            color: '#A855F7',
            bg: 'rgba(168, 85, 247, 0.1)',
        },
        {
            label: 'Rating',
            value: profile?.data?.stats?.rating?.average || '0.0',
            icon: 'star-outline',
            color: '#F59E0B',
            bg: 'rgba(245, 158, 11, 0.1)',
        },
    ];

    const topPerformingSubject = useMemo(() => getTopPerformingSubject(salesData), [salesData]);

    return (
        <View style={styles.container}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

            <HomeHeader
                userProfile={profile?.data}
                userType="topper"
                unreadCount={notificationUnreadCount}
                unreadMessagesCount={unreadMessagesCount}
                onProfilePress={() => navigation.navigate('Home', { screen: 'TopperProfile' })}
                onChatPress={() => navigation.navigate('ChatList')}
                onNotificationPress={() => navigation.navigate('Notifications')}
                isLoading={isLoadingProfile}
            />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor="#00B1FC"
                        colors={["#00B1FC"]}
                        backgroundColor={theme.colors.background}
                    />
                }
            >
                {/* Search / Announcement Banner */}
                <TouchableOpacity style={styles.bannerContainer} activeOpacity={0.9}>
                    <LinearGradient
                        colors={[theme.colors.card, theme.colors.surface]}
                        style={styles.banner}
                    >
                        <View style={styles.bannerContent}>
                            <View style={styles.badge}>
                                <AppText style={styles.badgeText}>COMMUNITY TIP</AppText>
                            </View>
                            <AppText style={styles.bannerTitle} weight="bold">Boost your sales by 30%</AppText>
                            <AppText style={styles.bannerDesc}>Add samples and detailed descriptions to your notes.</AppText>
                        </View>
                        <MaterialCommunityIcons name="rocket-launch-outline" size={40} color="#00B1FC" style={styles.bannerIcon} />
                    </LinearGradient>
                </TouchableOpacity>

                {/* Stats Section */}
                <View style={styles.sectionHeader}>
                    <AppText style={styles.sectionTitle} weight="bold">Account Overview</AppText>
                </View>

                <View style={styles.statsGrid}>
                    {salesFetching ? (
                        [...Array(4)].map((_, i) => (
                            <StatCardSkeleton key={i} />
                        ))
                    ) : (
                        stats.map((stat, index) => (
                            <StatCard
                                key={index}
                                icon={stat.icon}
                                color={stat.color}
                                bg={stat.bg}
                                value={stat.value}
                                label={stat.label}
                            />
                        ))
                    )}
                </View>

                {/* Performance Tip Card */}
                {topPerformingSubject && (
                    <View style={[styles.performanceCard, { marginTop: 10 }]}>
                        <View style={styles.row}>
                            <View style={styles.perfIconBox}>
                                <Feather name="trending-up" size={20} color="#10B981" />
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                                <AppText style={styles.perfTitle} weight="bold">Top Performing Subjects</AppText>
                                <AppText style={styles.perfDesc}>{topPerformingSubject}</AppText>
                            </View>
                        </View>
                    </View>
                )}

                {/* Upload Action */}
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={[styles.actionCardHalf, { marginRight: 10 }]}
                        onPress={() => navigation.navigate('UploadNotes')}
                    >
                        <LinearGradient
                            colors={['#24459fff', '#007FFF']}
                            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                            style={styles.actionGradientHalf}
                        >
                            <View style={styles.addIconCircleHalf}>
                                <Ionicons name="document-text" size={20} color="#00B1FC" />
                            </View>
                            <AppText style={[styles.actionTitleHalf, { color: 'white' }]} weight="bold">Upload Note</AppText>
                        </LinearGradient>
                    </TouchableOpacity>

                    {/* <TouchableOpacity
                        style={[styles.actionCardHalf, { marginLeft: 10 }]}
                        onPress={() => navigation.navigate('UploadLecture')}
                    >
                        <LinearGradient
                            colors={['#8B5CF6', '#6D28D9']}
                            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                            style={styles.actionGradientHalf}
                        >
                            <View style={styles.addIconCircleHalf}>
                                <Ionicons name="play-circle" size={20} color="#8B5CF6" />
                            </View>
                            <AppText style={[styles.actionTitleHalf, { color: 'white' }]} weight="bold">Upload Lecture</AppText>
                        </LinearGradient>
                    </TouchableOpacity> */}
                </View>

                {/* Recent Uploads */}
                <NoteStrip
                    title="Recent Uploaded Notes"
                    notes={(notesData?.notes || []).slice(0, 5)}
                    isLoading={isLoading || notesFetching}
                    onSeeAll={() => navigation.navigate('MyUploads')}
                    emptyMessage="You haven't uploaded anything yet."
                />

                {/* Recent Uploaded Lectures
                <NoteStrip
                    title="Recent Uploaded Lectures"
                    notes={lecturesData?.lectures || []}
                    isLoading={isLecturesLoading || lecturesFetching}
                    onSeeAll={() => navigation.navigate('MyUploads', { initialTab: 'Lectures' })}
                    emptyMessage="You haven't uploaded any lectures yet."
                    type="Lecture"
                /> */}

                {/* Top Sales (include lectures) */}
                <NoteStrip
                    title="Top Sellers"
                    notes={(() => {
                        const noteSellers = salesData?.notes || [];
                        const lectureSellers = (lecturesData?.lectures || []).map(l => ({
                            _id: l._id,
                            lectureId: l._id,
                            chapterName: l.chapterName || l.title,
                            subject: l.subject,
                            class: l.class,
                            price: l.price,
                            totalSales: l?.stats?.soldCount || l?.salesCount || 0,
                        }));
                        return [...noteSellers, ...lectureSellers].slice(0, 5);
                    })()}
                    isLoading={salesFetching || isLecturesLoading}
                    onSeeAll={() => navigation.navigate('MySoldNotes')}
                    emptyMessage="No sales recorded yet."
                />

                {/* Weekly Goal */}
                <View style={styles.goalCard}>
                    <View style={styles.goalHeader}>
                        <AppText style={styles.goalTitle} weight="bold">Weekly Sales Goal</AppText>
                        <AppText style={styles.goalPercent}>60%</AppText>
                    </View>
                    <View style={styles.progressBarBg}>
                        <View style={[styles.progressBarFill, { width: '60%' }]} />
                    </View>
                    <AppText style={styles.goalDesc}>Sell 4 more notes this week to unlock "Pro Seller" badge!</AppText>
                </View>

            </ScrollView>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    bannerContainer: {
        marginHorizontal: 20,
        marginBottom: 25,
    },
    banner: {
        borderRadius: 24,
        padding: 20,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    bannerContent: {
        flex: 1,
    },
    badge: {
        backgroundColor: '#00B1FC20',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        alignSelf: 'flex-start',
        marginBottom: 10,
    },
    badgeText: {
        fontSize: 10,
        color: '#00B1FC',
        fontWeight: 'bold',
    },
    bannerTitle: {
        fontSize: 18,
        color: theme.colors.text,
        marginBottom: 4,
    },
    bannerDesc: {
        fontSize: 12,
        color: theme.colors.textMuted,
        lineHeight: 18,
    },
    bannerIcon: {
        marginLeft: 10,
        opacity: 0.8,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: theme.layout.screenPadding,
        marginBottom: 15,
    },
    sectionTitle: {
        fontSize: 18,
        color: theme.colors.text,
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: theme.layout.screenPadding,
        justifyContent: 'space-between',
    },
    performanceCard: {
        marginHorizontal: 20,
        backgroundColor: theme.colors.card,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 20,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    perfIconBox: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#10B98115',
        justifyContent: 'center',
        alignItems: 'center',
    },
    perfTitle: {
        fontSize: 15,
        color: theme.colors.text,
    },
    perfDesc: {
        fontSize: 12,
        color: theme.colors.textMuted,
        marginTop: 2,
    },
    actionRow: {
        flexDirection: 'row',
        marginHorizontal: 20,
        marginBottom: 30,
    },
    actionCardHalf: {
        flex: 1,
        borderRadius: 20,
        overflow: 'hidden',
    },
    actionGradientHalf: {
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionTitleHalf: {
        fontSize: 16,
        marginTop: 10,
        textAlign: 'center',
    },
    addIconCircleHalf: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
    },
    goalCard: {
        marginHorizontal: 20,
        backgroundColor: theme.colors.card,
        padding: 20,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginTop: 10,
    },
    goalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    goalTitle: {
        fontSize: 15,
        color: theme.colors.text,
    },
    goalPercent: {
        fontSize: 15,
        color: '#00B1FC',
        fontWeight: 'bold',
    },
    progressBarBg: {
        height: 8,
        backgroundColor: theme.colors.background,
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 12,
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: '#00B1FC',
        borderRadius: 4,
    },
    goalDesc: {
        fontSize: 12,
        color: theme.colors.textSubtle,
        lineHeight: 18,
    }
});

export default TopperHome;
