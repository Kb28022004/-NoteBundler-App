import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DOWNLOADS_KEY = 'offline_downloads';

export const downloadNote = async (note, onProgress) => {
    try {
        const { id, _id, pdfUrl, title, subject, topper, thumbnail, thumbnailUrl, pageCount, previewImages } = note;
        // prefer thumbnailUrl over thumbnail; fallback to first preview image if available
        const remoteThumbnail = thumbnailUrl || thumbnail || (Array.isArray(previewImages) && previewImages.length ? previewImages[0] : null);
        const noteId = id || _id;
        
        if (!pdfUrl) {
            const keys = Object.keys(note || {}).join(', ');
            throw new Error(`No PDF URL provided. Available fields: ${keys}`);
        }
        if (!noteId) throw new Error("No note ID provided");

        const fileUri = `${FileSystem.documentDirectory}note_${noteId}.pdf`;
        
        // --- Download Thumbnail Locally (if available) ---
        let localThumbnailUri = null;
        if (remoteThumbnail) {
            try {
                const extMatch = remoteThumbnail.match(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i);
                const ext = extMatch ? extMatch[1] : 'jpg';
                const thumbFileUri = `${FileSystem.documentDirectory}thumb_${noteId}.${ext}`;
                const thumbDownload = FileSystem.createDownloadResumable(remoteThumbnail, thumbFileUri);
                const thumbResult = await thumbDownload.downloadAsync();
                if (thumbResult.status === 200) localThumbnailUri = thumbResult.uri || thumbFileUri;
            } catch (err) {
                console.log("Offline Thumbnail Download Failed (Continuing without it):", err);
            }
        }

        // --- Download all preview images locally (so offline shows all pages) ---
        let localPreviewImages = [];
        if (Array.isArray(previewImages) && previewImages.length) {
            for (let i = 0; i < previewImages.length; i++) {
                const remote = previewImages[i];
                if (!remote) continue;
                try {
                    const extMatch = remote.match(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i);
                    const ext = extMatch ? extMatch[1] : 'jpg';
                    const previewFileUri = `${FileSystem.documentDirectory}preview_${noteId}_${i}.${ext}`;
                    const dl = FileSystem.createDownloadResumable(remote, previewFileUri);
                    const res = await dl.downloadAsync();
                    if (res.status === 200) {
                        localPreviewImages.push(res.uri || previewFileUri);
                    } else {
                        // fallback to remote uri if download failed
                        localPreviewImages.push(remote);
                    }
                } catch (err) {
                    console.log(`Preview image ${i} download failed for note ${noteId}:`, err);
                    localPreviewImages.push(remote);
                }
            }
        }
        // ------------------------------------------------
        
        const downloadResumable = FileSystem.createDownloadResumable(
            pdfUrl,
            fileUri,
            {},
            (downloadProgress) => {
                const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
                if (onProgress) onProgress(progress);
            }
        );

        const result = await downloadResumable.downloadAsync();
        
        if (result.status !== 200) {
            console.error(`Download failed with status: ${result.status} for URL: ${pdfUrl}`);
            throw new Error(`Download failed with status ${result.status}`);
        }

        // Save metadata locally
        const downloadsStr = await AsyncStorage.getItem(DOWNLOADS_KEY);
        const downloads = downloadsStr ? JSON.parse(downloadsStr) : [];
        
            const newDownload = {
            id: noteId,
            localUri: fileUri,
            title,
            subject,
                topperName: topper?.name || note.topperName || 'Topper',
                thumbnail: remoteThumbnail,
                previewFallback: (Array.isArray(previewImages) && previewImages.length) ? previewImages[0] : null,
                // store local previews (if downloaded) so offline viewer can show all pages
                previewImages: localPreviewImages.length ? localPreviewImages : (Array.isArray(previewImages) ? previewImages : []),
                localThumbnail: localThumbnailUri, // Attach local fallback
            pageCount,
            downloadedAt: new Date().toISOString()
        };

        const updatedDownloads = [newDownload, ...downloads.filter(d => d.id !== noteId)];
        await AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(updatedDownloads));
        
        return newDownload;
    } catch (error) {
        console.error("Download Error:", error);
        throw error;
    }
};

export const getDownloadedNotes = async () => {
    try {
        const downloadsStr = await AsyncStorage.getItem(DOWNLOADS_KEY);
        const raw = downloadsStr ? JSON.parse(downloadsStr) : [];
        // Normalize older entries: ensure `thumbnail` field exists (may have been `thumbnailUrl` before)
        const normalized = raw.map(d => ({
            ...d,
            thumbnail: d.thumbnail || d.thumbnailUrl || null,
            previewFallback: d.previewFallback || null,
            localThumbnail: d.localThumbnail || null,
            // displayThumbnail picks local thumbnail, then any previewImages first entry, then thumbnail or fallback
            displayThumbnail: d.localThumbnail || ((Array.isArray(d.previewImages) && d.previewImages.length) ? d.previewImages[0] : d.thumbnail) || d.previewFallback || d.thumbnailUrl || null,
        }));
        return normalized;
    } catch (error) {
        console.error("Get Downloads Error:", error);
        return [];
    }
};

export const deleteDownloadedNote = async (noteId) => {
    try {
        const fileUri = `${FileSystem.documentDirectory}note_${noteId}.pdf`;
        await FileSystem.deleteAsync(fileUri, { idempotent: true });

        const downloadsStr = await AsyncStorage.getItem(DOWNLOADS_KEY);
        if (downloadsStr) {
            const downloads = JSON.parse(downloadsStr);
            const foundNote = downloads.find(d => d.id === noteId);

            // Cleanup local thumbnail if exists
            if (foundNote?.localThumbnail) {
                await FileSystem.deleteAsync(foundNote.localThumbnail, { idempotent: true });
            }

            // Cleanup downloaded preview images if present and appear to be local files
            if (Array.isArray(foundNote?.previewImages) && foundNote.previewImages.length) {
                for (const p of foundNote.previewImages) {
                    try {
                        if (typeof p === 'string' && p.startsWith(FileSystem.documentDirectory)) {
                            await FileSystem.deleteAsync(p, { idempotent: true });
                        }
                    } catch (err) {
                        // continue cleanup even if one fails
                        console.log('Failed to delete preview file', p, err);
                    }
                }
            }

            const updatedDownloads = downloads.filter(d => d.id !== noteId);
            await AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(updatedDownloads));
        }
    } catch (error) {
        console.error("Delete Download Error:", error);
    }
};

export const isNoteDownloaded = async (noteId) => {
    try {
        const downloads = await getDownloadedNotes();
        return downloads.some(d => d.id === noteId);
    } catch (error) {
        return false;
    }
};
