import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
    cancelUpload,
    clearFinished,
    dismissUpload,
    formatBytes,
    getUploads,
    subscribeUploads,
    type UploadJob,
} from '@/lib/uploads';
import { radius, sf, space, usePalette } from '@/theme';

function remaining(job: UploadJob): string {
    if (job.speed <= 0) return 'menghitung…';

    const seconds = Math.ceil((job.total - job.loaded) / job.speed);

    return seconds < 60
        ? `sisa ±${seconds} dtk`
        : `sisa ±${Math.ceil(seconds / 60)} mnt`;
}

/**
 * Upload tray above the tab bar, like Canva's: every running or finished
 * upload with percent, MB sent of the total, speed and time left. Stays
 * while moving between screens; a finished row opens its screen.
 */
export function UploadTray() {
    const jobs = useSyncExternalStore(subscribeUploads, getUploads);
    const c = usePalette();
    const insets = useSafeAreaInsets();
    const [open, setOpen] = useState(true);

    if (jobs.length === 0) return null;

    const running = jobs.filter((job) => job.status === 'uploading');
    const loaded = running.reduce((sum, job) => sum + job.loaded, 0);
    const total = running.reduce((sum, job) => sum + job.total, 0);

    return (
        <View
            pointerEvents="box-none"
            style={{
                position: 'absolute',
                right: space.lg,
                left: space.lg,
                bottom: insets.bottom + 92,
                zIndex: 40,
            }}
        >
            <View
                style={{
                    borderRadius: radius.card,
                    backgroundColor: c.dark
                        ? 'rgba(44,44,48,0.96)'
                        : 'rgba(255,255,255,0.97)',
                    shadowColor: '#000',
                    shadowOpacity: 0.22,
                    shadowRadius: 18,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 10,
                    overflow: 'hidden',
                }}
            >
                <Pressable
                    onPress={() => setOpen((value) => !value)}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.sm,
                        paddingHorizontal: space.lg,
                        paddingVertical: space.md,
                    }}
                >
                    <Ionicons name="cloud-upload" size={18} color={c.flame} />
                    <Text
                        style={{
                            ...sf.uiBold,
                            flex: 1,
                            fontSize: 14,
                            color: c.text,
                        }}
                    >
                        {running.length > 0
                            ? `Mengunggah ${running.length} file · ${total ? Math.floor((loaded / total) * 100) : 0}%`
                            : 'Unggahan selesai'}
                    </Text>
                    <Ionicons
                        name={open ? 'chevron-down' : 'chevron-up'}
                        size={18}
                        color={c.muted}
                    />
                    {running.length === 0 ? (
                        <Pressable
                            accessibilityLabel="Tutup"
                            hitSlop={10}
                            onPress={clearFinished}
                        >
                            <Ionicons name="close" size={20} color={c.muted} />
                        </Pressable>
                    ) : null}
                </Pressable>
                {open
                    ? jobs.map((job) => <Row key={job.id} job={job} />)
                    : null}
            </View>
        </View>
    );
}

function Row({ job }: { job: UploadJob }) {
    const c = usePalette();
    const percent = job.total
        ? Math.min(100, Math.floor((job.loaded / job.total) * 100))
        : 0;
    const done = job.status === 'done';
    const failed = job.status === 'error' || job.status === 'canceled';

    return (
        <Pressable
            disabled={!done}
            onPress={() => {
                dismissUpload(job.id);
                if (job.returnTo) router.push(job.returnTo as Href);
            }}
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingHorizontal: space.lg,
                paddingVertical: space.sm + 2,
                borderTopWidth: 0.5,
                borderTopColor: c.border,
            }}
        >
            <Ionicons
                name={
                    done
                        ? 'checkmark-circle'
                        : failed
                          ? 'alert-circle'
                          : 'arrow-up-circle'
                }
                size={22}
                color={done ? '#34c759' : failed ? c.cross : c.flame}
            />
            <View style={{ flex: 1, gap: 3 }}>
                <Text
                    numberOfLines={1}
                    style={{ ...sf.ui, fontSize: 14, color: c.text }}
                >
                    {job.fileName}
                </Text>
                {job.status === 'uploading' ? (
                    <>
                        <View
                            style={{
                                height: 5,
                                borderRadius: 3,
                                backgroundColor: c.fill,
                                overflow: 'hidden',
                            }}
                        >
                            <View
                                style={{
                                    width: `${percent}%`,
                                    height: 5,
                                    backgroundColor: c.flame,
                                }}
                            />
                        </View>
                        <Text
                            style={{ ...sf.body, fontSize: 11, color: c.muted }}
                        >
                            {percent}% · {formatBytes(job.loaded)} dari{' '}
                            {formatBytes(job.total)}
                            {job.speed > 0
                                ? ` · ${formatBytes(job.speed)}/s · ${remaining(job)}`
                                : ''}
                        </Text>
                    </>
                ) : (
                    <Text
                        style={{
                            ...sf.body,
                            fontSize: 11,
                            color: failed ? c.cross : c.muted,
                        }}
                    >
                        {done
                            ? `${job.label} · selesai, ketuk untuk membuka`
                            : job.status === 'canceled'
                              ? 'Dibatalkan'
                              : job.error}
                    </Text>
                )}
            </View>
            {job.status === 'uploading' ? (
                <Pressable
                    accessibilityLabel={`Batalkan ${job.fileName}`}
                    hitSlop={10}
                    onPress={() => cancelUpload(job.id)}
                >
                    <Ionicons name="close-circle" size={22} color={c.muted} />
                </Pressable>
            ) : failed ? (
                <Pressable
                    accessibilityLabel="Hapus dari daftar"
                    hitSlop={10}
                    onPress={() => dismissUpload(job.id)}
                >
                    <Ionicons name="close" size={20} color={c.muted} />
                </Pressable>
            ) : null}
        </Pressable>
    );
}
