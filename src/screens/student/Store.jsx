import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
    View,
    StyleSheet,
    Image,
    TouchableOpacity,
    FlatList,
    Dimensions,
    ActivityIndicator,
    RefreshControl,
    StatusBar,
} from 'react-native';

import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useGetAllToppersQuery } from '../../features/api/topperApi';
import { useGetNotesQuery } from '../../features/api/noteApi';
import { useGetLecturesQuery } from '../../features/api/lectureApi';
import { useGetProfileQuery } from '../../features/api/studentApi';

import useDebounceSearch from '../../hooks/useDebounceSearch';
import useRefresh from '../../hooks/useRefresh';

import AppText from '../../components/AppText';
import NoteCard from '../../components/NoteCard';
import SearchBar from '../../components/SearchBar';
import CategoryFilters from '../../components/CategoryFilters';
import NoDataFound from '../../components/NoDataFound';
import SortModal from '../../components/SortModal';
import ScreenLoader from '../../components/ScreenLoader';
import PageHeader from '../../components/PageHeader';
import useTheme from '../../hooks/useTheme';
import { capitalize } from '../../helpers/capitalize';

import { StoreNoteSkeleton, TopperSkeleton } from '../../components/skeletons/HomeSkeletons';

const { width } = Dimensions.get('window');

const Store = ({ navigation, route }) => {
    const { theme, isDarkMode } = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const initialParams = route.params || {};
    const { searchQuery, localSearch, setLocalSearch } = useDebounceSearch(initialParams.search || '');
    const [activeCategory, setActiveCategory] = useState(initialParams.category || 'All');
    const [selectedSubject, setSelectedSubject] = useState(initialParams.subject || null);
    const [selectedTopper, setSelectedTopper] = useState(initialParams.topperId || null);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [sortBy, setSortBy] = useState(initialParams.sortBy || 'newest');
    const [timeRange, setTimeRange] = useState(initialParams.timeRange || 'all');
    const [activeContentType, setActiveContentType] = useState(initialParams.initialTab || 'Notes'); // 'Notes' or 'Lectures'
    const [isSortModalVisible, setIsSortModalVisible] = useState(false);

    // Sync with navigation params when they change
    useEffect(() => {
        if (route.params) {
            const { search, category, subject, sortBy: pSortBy, timeRange: pTimeRange, topperId, initialTab } = route.params;
            if (search !== undefined) setLocalSearch(search);
            if (category !== undefined) setActiveCategory(category);
            if (subject !== undefined) setSelectedSubject(subject);
            if (pSortBy !== undefined) setSortBy(pSortBy);
            if (pTimeRange !== undefined) setTimeRange(pTimeRange);
            if (topperId !== undefined) setSelectedTopper(topperId);
            if (initialTab !== undefined) setActiveContentType(initialTab);
        }
    }, [route.params]);

    useEffect(() => {
        setPage(1);
    }, [activeCategory, searchQuery, selectedTopper, sortBy, timeRange, selectedSubject, activeContentType]);

    // Increase request limit when client-side sorts are selected so we can sort the full set locally
    useEffect(() => {
        const clientSideSorts = ['price_low', 'price_high', 'a-z', 'z-a', 'oldest', 'rating', 'highest_rated'];
        if (clientSideSorts.includes(sortBy)) {
            setLimit(1000);
        } else {
            setLimit(10);
        }
    }, [sortBy]);

    const { data: studentProfile, isLoading: isLoadingProfile, refetch: refetchProfile } = useGetProfileQuery();
    const { data: toppers, isLoading: isLoadingToppers, isFetching: isFetchingToppers, refetch: refetchToppers } = useGetAllToppersQuery(undefined);

    const {
        data: notesResponse,
        isFetching,
        isLoading: isNotesLoading,
        refetch: refetchNotes,
    } = useGetNotesQuery({
        class: activeCategory === 'Class 12' ? '12' : activeCategory === 'Class 10' ? '10' : undefined,
        board: activeCategory === 'CBSE' ? 'CBSE' : undefined,
        subject: selectedSubject || undefined,
        search: searchQuery || undefined,
        topperId: selectedTopper || undefined,
        sortBy: sortBy,
        timeRange: timeRange,
        page: page,
        limit: limit,
    }, { skip: activeContentType !== 'Notes' });

    const {
        data: lecturesResponse,
        isFetching: isLecturesFetching,
        isLoading: isLecturesLoading,
        refetch: refetchLectures,
    } = useGetLecturesQuery({
        class: activeCategory === 'Class 12' ? '12' : activeCategory === 'Class 10' ? '10' : undefined,
        board: activeCategory === 'CBSE' ? 'CBSE' : undefined,
        subject: selectedSubject || undefined,
        search: searchQuery || undefined,
        topperId: selectedTopper || undefined,
        sortBy: sortBy,
        page: page,
        limit: limit,
    }, { skip: activeContentType !== 'Lectures' });

    const currentResponse = activeContentType === 'Notes' ? notesResponse : lecturesResponse;
    const items = activeContentType === 'Notes' ? (notesResponse?.notes || []) : (lecturesResponse?.lectures || []);
    const isLoadingItems = activeContentType === 'Notes' ? isNotesLoading : isLecturesLoading;
    const isFetchingItems = activeContentType === 'Notes' ? isFetching : isLecturesFetching;

    const showPrimaryLoading = (isLoadingItems || isFetchingItems) && page === 1 && !refreshing;

    const handleLoadMore = () => {
        const totalPages = activeContentType === 'Notes' 
            ? (notesResponse?.pagination?.totalPages || 0)
            : (lecturesResponse?.pagination?.totalPages || 0);
        if (page < totalPages && !isFetchingItems) {
            setPage(prev => prev + 1);
        }
    };

    const handleRefresh = async () => {
        try {
            await Promise.all([
                refetchProfile?.(),
                refetchToppers?.(),
                activeContentType === 'Notes' ? refetchNotes?.() : refetchLectures?.()
            ]);
        } catch (error) {
            console.error("Refresh Error:", error);
        }
    };

    const { refreshing, onRefresh } = useRefresh(handleRefresh);

    const categories = ['All', 'Class 12', 'Class 10', 'CBSE'];

    const subjects = useMemo(() => {
        return studentProfile?.subjects?.map((s) => capitalize(s)) || [];
    }, [studentProfile]);

    const renderTopper = ({ item }) => {
        const isSelected = selectedTopper === (item.userId || item.topperId);

        return (
            <TouchableOpacity
                style={[styles.topperItem, isSelected && styles.selectedTopperItem]}
                onPress={() => setSelectedTopper(isSelected ? null : (item.userId || item.topperId))}
            >
                <View style={[styles.avatarContainer, isSelected && styles.selectedAvatarContainer]}>
                    <Image
                        source={item.profilePhoto ? { uri: item.profilePhoto } : require('../../../assets/topper.png')}
                        style={styles.avatar}
                    />
                    {isSelected && (
                        <View style={styles.checkBadge}>
                            <Ionicons name="checkmark-circle" size={16} color={theme.colors.primary} />
                        </View>
                    )}
                </View>
                <AppText style={[styles.topperNameText, isSelected && styles.selectedTopperNameText]} numberOfLines={1}>
                    {item?.name?.split(' ')[0]}
                </AppText>
            </TouchableOpacity>
        );
    };

    const HeaderComponent = useMemo(() => (
        <View style={styles.headerContent}>
            <PageHeader
                title="Resource Hub"
                subtitle="PREMIUM MATERIALS"
                onBackPress={() => navigation.goBack()}
                // rightComponent={
                //     <TouchableOpacity style={styles.cartIconBtn}>
                //         <Feather name="shopping-bag" size={18} color={theme.colors.text} />
                //     </TouchableOpacity>
                // }
            />

            <View style={styles.searchBox}>
                <SearchBar
                    value={localSearch}
                    onChangeText={setLocalSearch}
                    placeholder="Find subjects, topics or toppers..."
                    onFilterPress={() => setIsSortModalVisible(true)}
                    isFilterActive={sortBy !== 'newest' || timeRange !== 'all'}
                />
            </View>

            {/* <View style={styles.contentTypeWrapper}>
                <TouchableOpacity
                    style={[styles.contentTypeBtn, activeContentType === 'Notes' && styles.activeContentTypeBtn]}
                    onPress={() => setActiveContentType('Notes')}
                >
                    <Ionicons name="document-text" size={16} color={activeContentType === 'Notes' ? 'white' : theme.colors.textMuted} />
                    <AppText style={[styles.contentTypeText, activeContentType === 'Notes' && styles.activeContentTypeText]}>Notes</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.contentTypeBtn, activeContentType === 'Lectures' && styles.activeContentTypeBtn]}
                    onPress={() => setActiveContentType('Lectures')}
                >
                    <Ionicons name="videocam" size={16} color={activeContentType === 'Lectures' ? 'white' : theme.colors.textMuted} />
                    <AppText style={[styles.contentTypeText, activeContentType === 'Lectures' && styles.activeContentTypeText]}>Lectures</AppText>
                </TouchableOpacity>
            </View> */}

            <CategoryFilters
                categories={categories}
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
                style={styles.categoryFilters}
            />

            <View style={styles.topperFilterSection}>
                <View style={styles.sectionHeadingRow}>
                    <AppText style={styles.sectionTitle} weight="bold">FILTER BY TOPPERS</AppText>
                    {selectedTopper && (
                        <TouchableOpacity onPress={() => setSelectedTopper(null)}>
                            <AppText style={styles.clearText}>Clear</AppText>
                        </TouchableOpacity>
                    )}
                </View>

                {(isLoadingToppers || (isFetchingToppers && !toppers)) ? (
                    <View style={styles.toppersFlatList}>
                        <View style={{ flexDirection: 'row' }}>
                            {[...Array(toppers?.toppers?.length > 0 ? toppers.toppers.length : 5)].map((_, i) => (
                                <TopperSkeleton key={i} />
                            ))}
                        </View>
                    </View>
                ) : (
                    <FlatList
                        horizontal
                        data={toppers?.toppers || []}
                        keyExtractor={(item) => item.id || item.userId}
                        renderItem={renderTopper}
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.toppersFlatList}
                    />
                )}
            </View>

            <View style={styles.resultsHeader}>
                <AppText style={styles.resultsTitle} weight="bold">Available {activeContentType}</AppText>
                <AppText style={styles.totalCount}>
                    {activeContentType === 'Notes' ? (notesResponse?.pagination?.totalNotes || 0) : (lecturesResponse?.pagination?.total || 0)} items
                </AppText>
            </View>
        </View>
    ), [localSearch, activeCategory, selectedTopper, toppers, isLoadingToppers, isFetchingToppers, sortBy, timeRange, categories, notesResponse, lecturesResponse, activeContentType, theme, styles]);

    const renderItem = useCallback(({ item }) => (
        <NoteCard
            note={item}
            contentType={activeContentType === 'Notes' ? 'NOTE' : 'LECTURE'}
            onPress={() => navigation.navigate(activeContentType === 'Notes' ? 'StudentNoteDetails' : 'StudentLectureDetails', { 
                noteId: item._id || item.id,
                lectureId: item._id || item.id 
            })}
        />
    ), [navigation, activeContentType]);

    const itemsCount = items?.length > 0 ? items.length : 6;

    // Compute client-side sorted items when needed
    const clientSideSorts = ['price_low', 'price_high', 'a-z', 'z-a', 'oldest', 'rating', 'highest_rated'];
    const displayItems = useMemo(() => {
        if (!items || items.length === 0) return items;
        if (!clientSideSorts.includes(sortBy)) return items;

        const copy = [...items];
        const getPrice = (n) => {
            const p = n?.price;
            if (p == null) return 0;
            if (typeof p === 'object') return Number(p.current || 0);
            return Number(p) || 0;
        };
        const getTitle = (n) => (n?.chapterName || n?.title || '').toString().toLowerCase();
        const getRating = (n) => Number(n?.stats?.ratingAvg || n?.rating || 0);
        const getDate = (n) => {
            const d = n?.createdAt || n?.created_at || n?.created || n?.updatedAt;
            return d ? new Date(d).getTime() : 0;
        };

        switch (sortBy) {
            case 'price_low':
                return copy.sort((a,b) => getPrice(a) - getPrice(b));
            case 'price_high':
                return copy.sort((a,b) => getPrice(b) - getPrice(a));
            case 'a-z':
                return copy.sort((a,b) => getTitle(a).localeCompare(getTitle(b)));
            case 'z-a':
                return copy.sort((a,b) => getTitle(b).localeCompare(getTitle(a)));
            case 'oldest':
                return copy.sort((a,b) => getDate(a) - getDate(b));
            case 'rating':
            case 'highest_rated':
                return copy.sort((a,b) => getRating(b) - getRating(a));
            default:
                return items;
        }
    }, [items, sortBy]);

    return (
        <View style={styles.container}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

            <FlatList
                ListHeaderComponent={HeaderComponent}
                data={showPrimaryLoading ? [] : displayItems}
                keyExtractor={(item) => item._id || item.id}
                renderItem={renderItem}
                numColumns={2}
                columnWrapperStyle={styles.gridRow}
                contentContainerStyle={styles.scrollList}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} backgroundColor="transparent" />
                }
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.5}
                removeClippedSubviews={true}
                maxToRenderPerBatch={6}
                windowSize={5}
                initialNumToRender={6}
                ListFooterComponent={
                    showPrimaryLoading ? (
                        <View style={styles.skeletonGrid}>
                            {[...Array(itemsCount)].map((_, i) => (
                                <StoreNoteSkeleton key={i} />
                            ))}
                        </View>
                    ) : (isFetchingItems && page > 1) ? (
                        <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginVertical: 40 }} />
                    ) : (items.length === 0) ? (
                        <NoDataFound
                            message={`We couldn't find any ${activeContentType.toLowerCase()} matching your search.`}
                            containerStyle={{ marginTop: 20, width: width - 40 ,marginLeft: 20}}
                        />
                    ) : <View style={{ height: 100 }} />
                }
            />

            <SortModal
                visible={isSortModalVisible}
                onClose={() => setIsSortModalVisible(false)}
                selectedSort={sortBy}
                onSelectSort={setSortBy}
                selectedTime={timeRange}
                onSelectTime={setTimeRange}
                selectedSubject={selectedSubject}
                onSelectSubject={setSelectedSubject}
                subjects={subjects}
            />
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    cartIconBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: theme.colors.card,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    searchBox: {
        paddingHorizontal: theme.layout.screenPadding,
        marginBottom: 15,
    },
    contentTypeWrapper: {
        flexDirection: 'row',
        paddingHorizontal: theme.layout.screenPadding,
        gap: 12,
        marginBottom: 20,
    },
    contentTypeBtn: {
        width: 170,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: theme.colors.card,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 8,
    },
    activeContentTypeBtn: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    contentTypeText: {
        fontSize: 13,
        color: theme.colors.textMuted,
        fontWeight: 'bold',
    },
    activeContentTypeText: {
        color: 'white',
    },
    categoryFilters: {
        paddingLeft: theme.layout.screenPadding,
        marginBottom: 25,
    },
    topperFilterSection: {
        marginBottom: 30,
    },
    sectionHeadingRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: theme.layout.screenPadding,
        marginBottom: 15,
    },
    sectionTitle: {
        fontSize: 12,
        color: theme.colors.textMuted,
        letterSpacing: 1.5,
    },
    clearText: {
        fontSize: 12,
        color: theme.colors.primary,
        fontWeight: 'bold',
    },
    toppersFlatList: {
        paddingLeft: theme.layout.screenPadding,
        paddingRight: 10,
    },
    topperItem: {
        alignItems: 'center',
        marginRight: 20,
        width: 65,
    },
    avatarContainer: {
        width: 54,
        height: 54,
        borderRadius: 27,
        borderWidth: 2,
        borderColor: theme.colors.border,
        padding: 2,
        marginBottom: 8,
        position: 'relative',
    },
    selectedAvatarContainer: {
        borderColor: theme.colors.primary,
    },
    avatar: {
        width: '100%',
        height: '100%',
        borderRadius: 25,
    },
    checkBadge: {
        position: 'absolute',
        bottom: -2,
        right: -2,
        backgroundColor: theme.colors.background,
        borderRadius: 10,
    },
    topperNameText: {
        fontSize: 11,
        color: theme.colors.textMuted,
    },
    selectedTopperNameText: {
        color: theme.colors.text,
        fontWeight: 'bold',
    },
    resultsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: theme.layout.screenPadding,
        marginBottom: 20,
    },
    resultsTitle: {
        fontSize: 18,
        color: theme.colors.text,
    },
    totalCount: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    gridRow: {
        justifyContent: 'space-between',
        paddingHorizontal: theme.layout.screenPadding,
    },
    skeletonGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        paddingHorizontal: theme.layout.screenPadding,
    },
    scrollList: {
        paddingBottom: 40,
    }
});

export default Store;
