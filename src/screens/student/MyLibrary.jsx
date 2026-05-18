import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    Image,
    TouchableOpacity,
    RefreshControl,
    ActivityIndicator,
    Dimensions,
    StatusBar,
    ScrollView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useGetPurchasedNotesQuery, useGetFavoriteNotesQuery } from '../../features/api/noteApi';
import { useGetPurchasedLecturesQuery, useGetFavoriteLecturesQuery } from '../../features/api/lectureApi';
import useRefresh from '../../hooks/useRefresh';
import useDebounceSearch from '../../hooks/useDebounceSearch';
import { getDownloadedNotes, deleteDownloadedNote } from '../../helpers/downloadService';
import AppText from '../../components/AppText';
import SearchBar from '../../components/SearchBar';
import NoDataFound from '../../components/NoDataFound';
import Loader from '../../components/Loader';
import PageHeader from '../../components/PageHeader';
import useTheme from '../../hooks/useTheme';
import { useAlert } from '../../context/AlertContext';
import { LinearGradient } from 'expo-linear-gradient';
import SortModal from '../../components/SortModal';
import { LibraryNoteSkeleton } from '../../components/skeletons/HomeSkeletons';

const { width } = Dimensions.get('window');

const MyLibrary = ({ navigation, route }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { showAlert } = useAlert();
    const { searchQuery, localSearch, setLocalSearch } = useDebounceSearch('', 500);
    const [activeTab, setActiveTab] = useState(route.params?.initialTab || 'Purchases'); // 'Purchases', 'Favorites', or 'Downloaded'
    const [activeContentType, setActiveContentType] = useState('Notes'); // 'Notes' or 'Lectures'
    const [sortBy, setSortBy] = useState('newest');
    const [isSortModalVisible, setIsSortModalVisible] = useState(false);
    const TABS = ['Purchases', 'Favorites', 'Downloaded'];
    const scrollRef = useRef(null);

    useEffect(() => {
        if (route.params?.initialTab) {
            const initial = route.params.initialTab;
            setActiveTab(initial);
            // Delay native scroll mapping slightly for first mount layout calculation
            setTimeout(() => {
                const index = TABS.indexOf(initial);
                if (index > 0) scrollRef.current?.scrollTo({ x: index * width, animated: false });
            }, 100);
        }
    }, [route.params?.initialTab]);

    const handleTabPress = (tabName) => {
        setActiveTab(tabName);
        const index = TABS.indexOf(tabName);
        scrollRef.current?.scrollTo({ x: index * width, animated: true });
    };

    const handleScrollEnd = (e) => {
        const x = e.nativeEvent.contentOffset.x;
        const index = Math.round(x / width);
        if (TABS[index] && TABS[index] !== activeTab) {
            setActiveTab(TABS[index]);
        }
    };

    // ─── Purchases ────────────────────────────────────────
    const [page, setPage] = useState(1);

    const {
        data: purchasedData,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetPurchasedNotesQuery({
        search: searchQuery,
        sortBy,
        page,
        limit: 10
    });

    // ─── Favorites ────────────────────────────────────────
    const [favoritesPage, setFavoritesPage] = useState(1);

    const {
        data: favoritesData,
        isLoading: isFavoritesLoading,
        isFetching: isFavoritesFetching,
        refetch: refetchFavorites
    } = useGetFavoriteNotesQuery({
        search: searchQuery,
        sortBy,
        page: favoritesPage,
        limit: 10
    }, {
        skip: activeTab !== 'Favorites' || activeContentType !== 'Notes'
    });

    // ─── Purchased Lectures ────────────────────────────────
    const [lecturesPage, setLecturesPage] = useState(1);
    const {
        data: purchasedLecturesData,
        isLoading: isLecturesLoading,
        isFetching: isLecturesFetching,
        refetch: refetchPurchasedLectures
    } = useGetPurchasedLecturesQuery({
        search: searchQuery,
        page: lecturesPage,
        limit: 10
    }, {
        skip: activeTab !== 'Purchases' || activeContentType !== 'Lectures'
    });

    // ─── Favorite Lectures ─────────────────────────────────
    const [favLecturesPage, setFavLecturesPage] = useState(1);
    const {
        data: favLecturesData,
        isLoading: isFavLecturesLoading,
        isFetching: isFavLecturesFetching,
        refetch: refetchFavoriteLectures
    } = useGetFavoriteLecturesQuery({
        search: searchQuery,
        page: favLecturesPage,
        limit: 10
    }, {
        skip: activeTab !== 'Favorites' || activeContentType !== 'Lectures'
    });

    // ─── Derived pagination state (from RTK Query cache) ──
    const hasMore = (purchasedData?.pagination?.page || 0) < (purchasedData?.pagination?.totalPages || 0);
    const hasMoreFavorites = (favoritesData?.pagination?.page || 0) < (favoritesData?.pagination?.totalPages || 0);
    const hasMoreLectures = (purchasedLecturesData?.pagination?.page || 0) < (purchasedLecturesData?.pagination?.totalPages || 0);
    const hasMoreFavLectures = (favLecturesData?.pagination?.page || 0) < (favLecturesData?.pagination?.totalPages || 0);

    // Reset pages when search or sort changes
    useEffect(() => {
        setPage(1);
        setFavoritesPage(1);
        setLecturesPage(1);
        setFavLecturesPage(1);
    }, [searchQuery, sortBy, activeContentType]);

    // Reset pages when tab changes (so stale pages don't carry over)
    useEffect(() => {
        setPage(1);
        setFavoritesPage(1);
        setLecturesPage(1);
        setFavLecturesPage(1);
    }, [activeTab]);

    const [downloadedNotes, setDownloadedNotes] = useState([]);



    const fetchDownloads = useCallback(async () => {
        const downloads = await getDownloadedNotes();
        setDownloadedNotes(downloads);
    }, []);


    const { refreshing, onRefresh } = useRefresh(async () => {
        if (activeTab === 'Purchases') {
            if (activeContentType === 'Notes') {
                setPage(1);
                await refetch();
            } else {
                setLecturesPage(1);
                await refetchPurchasedLectures();
            }
        } else if (activeTab === 'Favorites') {
            if (activeContentType === 'Notes') {
                setFavoritesPage(1);
                await refetchFavorites();
            } else {
                setFavLecturesPage(1);
                await refetchFavoriteLectures();
            }
        } else {
            await fetchDownloads();
        }
    });

    useFocusEffect(
        useCallback(() => {
            fetchDownloads();
            if (activeTab === 'Purchases') {
                activeContentType === 'Notes' ? refetch() : refetchPurchasedLectures();
            }
            if (activeTab === 'Favorites') {
                activeContentType === 'Notes' ? refetchFavorites() : refetchFavoriteLectures();
            }
        }, [refetch, refetchFavorites, refetchPurchasedLectures, refetchFavoriteLectures, fetchDownloads, activeTab, activeContentType])
    );

    useEffect(() => {
        if (isError && activeTab === 'Purchases') {
            showAlert("Error", error?.data?.message || "Failed to load library", "error");
        }
    }, [isError, error, activeTab]);

    const handleLoadMore = () => {
        if (activeTab === 'Purchases') {
            if (activeContentType === 'Notes' && !isFetching && hasMore) {
                setPage(prev => prev + 1);
            } else if (activeContentType === 'Lectures' && !isLecturesFetching && hasMoreLectures) {
                setLecturesPage(prev => prev + 1);
            }
        } else if (activeTab === 'Favorites') {
            if (activeContentType === 'Notes' && !isFavoritesFetching && hasMoreFavorites) {
                setFavoritesPage(prev => prev + 1);
            } else if (activeContentType === 'Lectures' && !isFavLecturesFetching && hasMoreFavLectures) {
                setFavLecturesPage(prev => prev + 1);
            }
        }
    };

    const handleDeleteDownload = (id) => {
        showAlert(
            "Remove Download",
            "This will only delete the offline copy. You can download it again any time.",
            "warning",
            {
                showCancel: true,
                confirmText: "Remove",
                onConfirm: async () => {
                    await deleteDownloadedNote(id);
                    fetchDownloads();
                }
            }
        );
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

            <View style={styles.header}>
                <PageHeader
                    title="My Library"
                    subtitle="STUDENT DASHBOARD"
                    onBackPress={() => navigation.goBack()}
                    rightComponent={
                        <TouchableOpacity style={styles.configBtn} onPress={() => navigation.navigate('TransactionHistory')}>
                            <Feather name="clock" size={20} color={theme.colors.textMuted} />
                        </TouchableOpacity>
                    }
                />

                <SearchBar
                    value={localSearch}
                    onChangeText={setLocalSearch}
                    placeholder={`Search in your ${activeContentType}...`}
                    onFilterPress={() => setIsSortModalVisible(true)}
                    isFilterActive={sortBy !== 'newest'}
                    containerStyle={styles.searchBar}
                />

                {/* {activeTab !== 'Downloaded' && (
                    <View style={styles.contentTypeWrapper}>
                        <TouchableOpacity
                            style={[styles.contentTypeBtn, activeContentType === 'Notes' && styles.activeContentTypeBtn]}
                            onPress={() => setActiveContentType('Notes')}
                        >
                            <Ionicons name="document-text" size={14} color={activeContentType === 'Notes' ? 'white' : theme.colors.textMuted} />
                            <AppText style={[styles.contentTypeText, activeContentType === 'Notes' && styles.activeContentTypeText]}>Notes</AppText>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.contentTypeBtn, activeContentType === 'Lectures' && styles.activeContentTypeBtn]}
                            onPress={() => setActiveContentType('Lectures')}
                        >
                            <Ionicons name="videocam" size={14} color={activeContentType === 'Lectures' ? 'white' : theme.colors.textMuted} />
                            <AppText style={[styles.contentTypeText, activeContentType === 'Lectures' && styles.activeContentTypeText]}>Lectures</AppText>
                        </TouchableOpacity>
                    </View>
                )} */}

                <View style={styles.tabsWrapper}>
                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'Purchases' && styles.activeTabItem]}
                        onPress={() => handleTabPress('Purchases')}
                    >
                        <AppText style={[styles.tabLabel, activeTab === 'Purchases' && styles.activeTabLabel]} weight="bold">PURCHASES</AppText>
                        {activeTab === 'Purchases' && <View style={styles.activeLine} />}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'Favorites' && styles.activeTabItem]}
                        onPress={() => handleTabPress('Favorites')}
                    >
                        <AppText style={[styles.tabLabel, activeTab === 'Favorites' && styles.activeTabLabel]} weight="bold">FAVORITES</AppText>
                        {activeTab === 'Favorites' && <View style={styles.activeLine} />}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'Downloaded' && styles.activeTabItem]}
                        onPress={() => handleTabPress('Downloaded')}
                    >
                        <AppText style={[styles.tabLabel, activeTab === 'Downloaded' && styles.activeTabLabel]} weight="bold">OFFLINE</AppText>
                        {activeTab === 'Downloaded' && <View style={styles.activeLine} />}
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleScrollEnd}
                scrollEventThrottle={16}
            >
                {TABS.map((tab) => {
                    const data = tab === 'Purchases'
                        ? (activeContentType === 'Notes' ? (purchasedData?.notes || []) : (purchasedLecturesData?.lectures || []))
                        : tab === 'Favorites'
                            ? (activeContentType === 'Notes' ? (favoritesData?.notes || []) : (favLecturesData?.lectures || []))
                            : downloadedNotes;

                    const isTabLoading = tab === 'Purchases'
                        ? (activeContentType === 'Notes' ? (isLoading || (isFetching && page === 1)) : (isLecturesLoading || (isLecturesFetching && lecturesPage === 1)))
                        : tab === 'Favorites'
                            ? (activeContentType === 'Notes' ? (isFavoritesLoading || (isFavoritesFetching && favoritesPage === 1)) : (isFavLecturesLoading || (isFavLecturesFetching && favLecturesPage === 1)))
                            : false;

                    const totalItems = tab === 'Purchases'
                        ? (activeContentType === 'Notes' ? (purchasedData?.pagination?.total || 0) : (purchasedLecturesData?.pagination?.total || 0))
                        : tab === 'Favorites'
                            ? (activeContentType === 'Notes' ? (favoritesData?.pagination?.total || 0) : (favLecturesData?.pagination?.total || 0))
                            : downloadedNotes.length;

                    const dynamicNoteCount = data.length > 0 ? data.length : 4;

                    return (
                        <View key={tab} style={{ width }}>
                            <FlatList
                                data={isTabLoading ? [] : data}
                                renderItem={({ item }) => {
                                    const isOffline = tab === 'Downloaded' || downloadedNotes.some(d => d.id === item._id || d.id === item.id);
                                    return (
                                        <TouchableOpacity
                                            style={styles.card}
                                            activeOpacity={0.9}
                                                onPress={() => {
                                                    if (activeContentType === 'Lectures') {
                                                        navigation.navigate('StudentLectureDetails', { lectureId: item._id || item.id });
                                                    } else {
                                                        // For downloaded items, open the pages-only preview (NotePreview)
                                                        // Purchases also open NotePreview; Favorites open full details
                                                        const targetScreen = tab === 'Favorites' ? 'StudentNoteDetails' : 'NotePreview';
                                                        navigation.navigate(targetScreen, { noteId: item._id || item.id, isLocal: tab === 'Downloaded' });
                                                    }
                                                }}
                                        >
                                            <View style={styles.cardCover}>
                                                <Image
                                                    source={
                                                        // Prefer a unified displayThumbnail for offline items
                                                        tab === 'Downloaded'
                                                            ? (item.displayThumbnail ? { uri: item.displayThumbnail } : require('../../../assets/topper.png'))
                                                            : (item.localThumbnail ? { uri: item.localThumbnail } : (item.thumbnailUrl || item.thumbnail) ? { uri: (item.thumbnailUrl || item.thumbnail) } : require('../../../assets/topper.png'))
                                                    }
                                                    style={styles.coverImage}
                                                />
                                                {activeContentType === 'Lectures' && (
                                                    <View style={styles.playOverlay}>
                                                        <MaterialCommunityIcons name="play-circle" size={40} color="rgba(255,255,255,0.8)" />
                                                    </View>
                                                )}
                                                {isOffline && (
                                                    <View style={styles.downloadIndicator}>
                                                        <Ionicons name="cloud-done" size={16} color={theme.colors.success} />
                                                    </View>
                                                )}
                                            </View>

                                            <View style={styles.cardInfo}>
                                                <View style={styles.infoTop}>
                                                    <AppText style={styles.noteSubject} weight="bold">{item.subject?.toUpperCase()}</AppText>
                                                    <AppText style={styles.noteTitle} weight="medium" numberOfLines={2}>{item.title || item.chapterName}</AppText>
                                                    <AppText style={styles.authorBadge}>By {item.topperId?.fullName || item.topperName || 'Verified Topper'}</AppText>
                                                </View>

                                                <View style={styles.infoBottom}>
                                                    <View style={styles.actionRow}>
                                                        <View style={styles.primaryAction}>
                                                            <Feather name={activeContentType === 'Lectures' ? "play-circle" : "book-open"} size={14} color={theme.colors.primary} />
                                                            <AppText style={styles.actionText} weight="bold">{activeContentType === 'Lectures' ? 'WATCH' : 'READ'}</AppText>
                                                        </View>

                                                        {item.duration && (
                                                            <AppText style={styles.durationLabel}>{item.duration}</AppText>
                                                        )}

                                                        {tab === 'Downloaded' && (
                                                            <TouchableOpacity
                                                                style={styles.deleteIcon}
                                                                onPress={() => handleDeleteDownload(item.id)}
                                                            >
                                                                <Feather name="trash-2" size={18} color={theme.colors.danger} />
                                                            </TouchableOpacity>
                                                        )}
                                                    </View>
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                }}
                                keyExtractor={(item, index) => `${item._id || item.id}-${index}`}
                                contentContainerStyle={styles.listContainer}
                                numColumns={2}
                                onEndReached={handleLoadMore}
                                onEndReachedThreshold={0.5}
                                removeClippedSubviews={true}
                                maxToRenderPerBatch={4}
                                windowSize={5}
                                initialNumToRender={4}
                                refreshControl={
                                    <RefreshControl
                                        refreshing={refreshing}
                                        onRefresh={onRefresh}
                                        tintColor={theme.colors.primary}
                                        backgroundColor="transparent"
                                    />
                                }
                                ListHeaderComponent={() => (
                                    <View style={styles.libraryStats}>
                                        <View style={styles.libStatBox}>
                                            <AppText style={styles.statVal} weight="bold">{isTabLoading ? '...' : totalItems}</AppText>
                                            <AppText style={styles.statLab}>Total Resources</AppText>
                                        </View>
                                        <View style={styles.statDivider} />
                                        <View style={styles.libStatBox}>
                                            <AppText style={styles.statVal} weight="bold">{downloadedNotes.length}</AppText>
                                            <AppText style={styles.statLab}>Offline Books</AppText>
                                        </View>
                                    </View>
                                )}
                                ListEmptyComponent={
                                    isTabLoading ? (
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }}>
                                            {[...Array(dynamicNoteCount)].map((_, i) => (
                                                <LibraryNoteSkeleton key={i} />
                                            ))}
                                        </View>
                                    ) : (
                                        <NoDataFound
                                            message={tab === 'Purchases' ? "No books found in your library." : (tab === 'Favorites' ? "No favorite notes yet." : "No offline downloads yet.")}
                                            icon={tab === 'Purchases' ? 'library-outline' : (tab === 'Favorites' ? 'heart-outline' : 'cloud-download-outline')}
                                            containerStyle={{ marginTop: 40 }}
                                        />
                                    )
                                }
                                ListFooterComponent={
                                    ((isFetching && page > 1 && tab === 'Purchases' && activeContentType === 'Notes') || 
                                     (isLecturesFetching && lecturesPage > 1 && tab === 'Purchases' && activeContentType === 'Lectures') ||
                                     (isFavoritesFetching && favoritesPage > 1 && tab === 'Favorites' && activeContentType === 'Notes') ||
                                     (isFavLecturesFetching && favLecturesPage > 1 && tab === 'Favorites' && activeContentType === 'Lectures')) ? (
                                        <ActivityIndicator size="small" color={theme.colors.primary} style={{ marginVertical: 20 }} />
                                    ) : <View style={{ height: 100 }} />
                                }
                            />
                        </View>
                    );
                })}
            </ScrollView>

            <SortModal
                visible={isSortModalVisible}
                onClose={() => setIsSortModalVisible(false)}
                selectedSort={sortBy}
                onSelectSort={setSortBy}
                sortOptions={[
                    { label: 'Recently Purchased', value: 'newest', icon: 'clock-outline' },
                    { label: 'Oldest Purchased', value: 'oldest', icon: 'history' },
                    { label: 'Subject: A to Z', value: 'a-z', icon: 'sort-alphabetical-ascending' },
                    { label: 'Subject: Z to To A', value: 'z-a', icon: 'sort-alphabetical-descending' },
                ]}
                timeOptions={[]}
            />
        </View >
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
        backgroundColor: theme.colors.surface ,
        paddingBottom: 5,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    configBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: theme.colors.card,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    searchBar: {
        paddingHorizontal: theme.layout.screenPadding,
        marginBottom: 10,
    },
    contentTypeWrapper: {
        flexDirection: 'row',
        paddingHorizontal: theme.layout.screenPadding,
        gap: 12,
        marginBottom: 15,
        marginTop: 5,
    },
    contentTypeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 15,
        backgroundColor: theme.colors.card,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 6,
    },
    activeContentTypeBtn: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    contentTypeText: {
        fontSize: 11,
        color: theme.colors.textMuted,
        fontWeight: 'bold',
    },
    activeContentTypeText: {
        color: 'white',
    },
    tabsWrapper: {
        flexDirection: 'row',
        gap: 30,
        paddingHorizontal: theme.layout.screenPadding,
    },
    tabItem: {
        paddingVertical: 12,
        position: 'relative',
    },
    tabLabel: {
        fontSize: 13,
        color: theme.colors.textMuted,
        letterSpacing: 0.5,
    },
    activeTabLabel: {
        color: theme.colors.primary,
    },
    activeLine: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 3,
        backgroundColor: theme.colors.primary,
        borderTopLeftRadius: 3,
        borderTopRightRadius: 3,
    },
    listContainer: {
        paddingHorizontal: theme.layout.screenPadding,
        paddingTop: 20,
    },
    libraryStats: {
        flexDirection: 'row',
        backgroundColor: theme.colors.card + '60',
        marginHorizontal: 0,
        borderRadius: 20,
        paddingVertical: 15,
        marginBottom: 25,
        borderWidth: 1,
        borderColor: theme.colors.border + '30',
        alignItems: 'center',
    },
    libStatBox: {
        flex: 1,
        alignItems: 'center',
    },
    statVal: {
        fontSize: 18,
        color: theme.colors.text,
    },
    statLab: {
        fontSize: 10,
        color: theme.colors.textMuted,
        marginTop: 2,
    },
    statDivider: {
        width: 1,
        height: '60%',
        backgroundColor: theme.colors.border,
    },
    card: {
        flex: 1,
        margin: 5,
        backgroundColor: theme.colors.card,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 15,
    },
    cardCover: {
        width: '100%',
        height: 160,
        backgroundColor: theme.colors.surface + '40',
        position: 'relative',
    },
    coverImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    downloadIndicator: {
        position: 'absolute',
        top: 10,
        right: 10,
        backgroundColor: theme.colors.background + 'dd',
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    playOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.2)',
    },
    cardInfo: {
        padding: 12,
        flex: 1,
        justifyContent: 'space-between',
    },
    infoTop: {
        marginBottom: 10,
    },
    noteSubject: {
        fontSize: 9,
        color: theme.colors.primary,
        letterSpacing: 1,
        marginBottom: 4,
    },
    noteTitle: {
        fontSize: 14,
        color: theme.colors.text,
        lineHeight: 18,
        marginBottom: 6,
    },
    authorBadge: {
        fontSize: 11,
        color: theme.colors.textMuted,
    },
    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 5,
    },
    primaryAction: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.primary + '15',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        gap: 6,
    },
    actionText: {
        fontSize: 10,
        color: theme.colors.primary,
    },
    durationLabel: {
        fontSize: 10,
        color: theme.colors.textMuted,
    },
    deleteIcon: {
        padding: 5,
    },
    centerBox: {
        marginTop: 60,
        alignItems: 'center',
    }
});

export default MyLibrary;
