import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    Notice,
    Panel,
    RowIcon,
    Screen,
    Select,
    TrashButton,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import {
    confirm,
    errorText,
    kelola,
    pickPicture,
    type Saved,
} from '@/lib/kelola';
import {
    type FieldSpec,
    SECTION_FIELDS,
    type TextField,
} from '@/lib/landing-fields';
import { radius, space, usePalette } from '@/theme';

type Content = Record<string, unknown>;
type Row = Record<string, string | null | undefined>;

type Data = {
    section: {
        key: string;
        label: string;
        place: string | null;
        content: Content;
        photoUrl: string | null;
        background: {
            url: string | null;
            overlay: number;
            rules: {
                recommended: string;
                maxKb: number;
                minWidth: number;
                minHeight: number;
            };
        } | null;
    };
};

const KEYBOARDS = {
    url: 'url',
    email: 'email-address',
    phone: 'phone-pad',
} as const;

/** One landing section: its text, and its picture where it has one. */
export default function SectionEditorScreen() {
    const c = usePalette();
    const { key } = useLocalSearchParams<{ key: string }>();
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['kelola', 'landing', key],
        queryFn: () => kelola<Data>(`/landing/bagian/${key}`),
    });
    const [content, setContent] = useState<Content>({});
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const fields = SECTION_FIELDS[key] ?? [];

    useEffect(() => {
        if (query.data) setContent(query.data.section.content);
    }, [query.data]);

    const run = async (what: string, fn: () => Promise<Saved>) => {
        setBusy(what);
        setFailure(null);
        setError(null);
        try {
            const saved = await fn();
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'landing'],
            });
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length) {
                setError(e);
                setFailure('Ada isian yang perlu diperbaiki.');
            } else setFailure(errorText(e));
        } finally {
            setBusy(null);
        }
    };

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (query.isError)
        return (
            <ErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
            />
        );
    const section = query.data.section;

    return (
        <Screen>
            <Stack.Screen options={{ title: section.label }} />
            {section.place ? (
                <View style={{ marginHorizontal: space.lg }}>
                    <Body muted size={13}>
                        Tampil di: {section.place}
                    </Body>
                </View>
            ) : null}

            {key === 'pastor' ? (
                <PastorPhoto url={section.photoUrl} busy={busy} run={run} />
            ) : null}

            {fields.some((spec) => spec.kind === 'text') ? (
                <Panel>
                    {fields
                        .filter((spec) => spec.kind === 'text')
                        .map((spec) => (
                            <SpecField
                                key={spec.key}
                                spec={spec}
                                content={content}
                                setContent={setContent}
                                error={error}
                            />
                        ))}
                </Panel>
            ) : null}
            {fields
                .filter((spec) => spec.kind !== 'text')
                .map((spec) => (
                    <SpecField
                        key={spec.key}
                        spec={spec}
                        content={content}
                        setContent={setContent}
                        error={error}
                    />
                ))}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {message ? <Notice tone="success">{message}</Notice> : null}
            <Button
                title="Simpan"
                loading={busy === 'text'}
                onPress={() =>
                    void run('text', () =>
                        kelola<Saved>(`/landing/bagian/${key}`, {
                            method: 'PUT',
                            body: Object.fromEntries(
                                fields.map((f) => [
                                    f.key,
                                    content[f.key] ?? null,
                                ]),
                            ),
                        }),
                    )
                }
            />

            {section.background ? (
                <Background
                    sectionKey={key}
                    background={section.background}
                    busy={busy}
                    run={run}
                />
            ) : null}
        </Screen>
    );
}

function SpecField({
    spec,
    content,
    setContent,
    error,
}: {
    spec: FieldSpec;
    content: Content;
    setContent: (fn: (c: Content) => Content) => void;
    error: ApiError | null;
}) {
    if (spec.kind === 'text') {
        return (
            <Input
                field={spec}
                value={(content[spec.key] as string | null) ?? ''}
                onChange={(t) => setContent((c) => ({ ...c, [spec.key]: t }))}
                error={error?.field(spec.key)}
            />
        );
    }

    if (spec.kind === 'group') {
        const group = (content[spec.key] as Row | null) ?? {};

        return (
            <View style={{ gap: space.sm }}>
                <GroupTitle>{spec.label}</GroupTitle>
                <Panel>
                    {spec.fields.map((f) => (
                        <Input
                            key={f.key}
                            field={f}
                            value={group[f.key] ?? ''}
                            onChange={(t) =>
                                setContent((c) => ({
                                    ...c,
                                    [spec.key]: { ...group, [f.key]: t },
                                }))
                            }
                            error={error?.field(`${spec.key}.${f.key}`)}
                        />
                    ))}
                </Panel>
            </View>
        );
    }

    const items = ((content[spec.key] as unknown[] | null) ?? []) as (
        | Row
        | string
    )[];
    const update = (next: (Row | string)[]) =>
        setContent((c) => ({ ...c, [spec.key]: next }));
    const move = (index: number, step: -1 | 1) => {
        const next = [...items];
        next.splice(index + step, 0, ...next.splice(index, 1));
        update(next);
    };

    return (
        <View style={{ gap: space.sm }}>
            <GroupTitle>{spec.label}</GroupTitle>
            {error?.field(spec.key) ? (
                <Notice tone="error">{error.field(spec.key)}</Notice>
            ) : null}
            {items.map((item, index) => (
                <Panel key={index}>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.md,
                        }}
                    >
                        <View style={{ flex: 1 }}>
                            <Heading size={17}>
                                {spec.item} {index + 1}
                            </Heading>
                        </View>
                        <RowIcon
                            icon="arrow-up"
                            label="Naikkan"
                            disabled={index === 0}
                            onPress={() => move(index, -1)}
                        />
                        <RowIcon
                            icon="arrow-down"
                            label="Turunkan"
                            disabled={index === items.length - 1}
                            onPress={() => move(index, 1)}
                        />
                        {items.length > spec.min ? (
                            <TrashButton
                                label={`Hapus ${spec.item.toLowerCase()} ${index + 1}`}
                                onPress={() =>
                                    update(items.filter((_, i) => i !== index))
                                }
                            />
                        ) : null}
                    </View>
                    {spec.fields === null ? (
                        <Field
                            label=""
                            value={item as string}
                            multiline
                            maxLength={spec.paragraphMax}
                            onChangeText={(t) =>
                                update(
                                    items.map((x, i) => (i === index ? t : x)),
                                )
                            }
                            error={error?.field(`${spec.key}.${index}`)}
                        />
                    ) : (
                        spec.fields.map((f) => (
                            <Input
                                key={f.key}
                                field={f}
                                value={(item as Row)[f.key] ?? ''}
                                onChange={(t) =>
                                    update(
                                        items.map((x, i) =>
                                            i === index
                                                ? { ...(x as Row), [f.key]: t }
                                                : x,
                                        ),
                                    )
                                }
                                error={error?.field(
                                    `${spec.key}.${index}.${f.key}`,
                                )}
                            />
                        ))
                    )}
                </Panel>
            ))}
            {items.length < spec.max ? (
                <Button
                    size="sm"
                    variant="outline"
                    icon="add"
                    title={`Tambah ${spec.item.toLowerCase()}`}
                    onPress={() =>
                        update([...items, spec.fields === null ? '' : {}])
                    }
                />
            ) : null}
        </View>
    );
}

function Input({
    field,
    value,
    onChange,
    error,
}: {
    field: TextField;
    value: string;
    onChange: (text: string) => void;
    error?: string;
}) {
    return (
        <Field
            label={field.label}
            value={value}
            onChangeText={onChange}
            placeholder={field.placeholder}
            maxLength={field.max}
            multiline={field.multiline}
            keyboardType={
                field.keyboard ? KEYBOARDS[field.keyboard] : undefined
            }
            autoCapitalize={field.keyboard ? 'none' : undefined}
            error={error}
        />
    );
}

type Run = (what: string, fn: () => Promise<Saved>) => Promise<void>;

function PastorPhoto({
    url,
    busy,
    run,
}: {
    url: string | null;
    busy: string | null;
    run: Run;
}) {
    return (
        <Panel tone="gold">
            <Heading size={16}>Foto gembala</Heading>
            {url ? (
                <Image
                    source={url}
                    style={{
                        width: 140,
                        aspectRatio: 6 / 7,
                        borderRadius: radius.field,
                    }}
                    contentFit="cover"
                />
            ) : null}
            <Actions>
                <Button
                    size="sm"
                    icon="image-outline"
                    title={url ? 'Ganti foto' : 'Pasang foto'}
                    loading={busy === 'photo'}
                    onPress={async () => {
                        const picked = await pickPicture(1200, {
                            aspect: [6, 7],
                        });
                        if (!picked) return;
                        const body = new FormData();
                        body.append('photo', picked.part);
                        await run('photo', () =>
                            kelola<Saved>('/landing/gembala/foto', {
                                method: 'POST',
                                body,
                            }),
                        );
                    }}
                />
                {url ? (
                    <Button
                        size="sm"
                        variant="danger"
                        title="Hapus foto"
                        onPress={() =>
                            confirm(
                                'Hapus foto gembala?',
                                'Fotonya hilang dari website.',
                                'Hapus',
                                () =>
                                    void run('photo', () =>
                                        kelola<Saved>('/landing/gembala/foto', {
                                            method: 'DELETE',
                                        }),
                                    ),
                            )
                        }
                    />
                ) : null}
            </Actions>
            <Body muted size={12}>
                Foto tegak, minimal 600 × 700 px.
            </Body>
        </Panel>
    );
}

function Background({
    sectionKey,
    background,
    busy,
    run,
}: {
    sectionKey: string;
    background: NonNullable<Data['section']['background']>;
    busy: string | null;
    run: Run;
}) {
    const [overlay, setOverlay] = useState(String(background.overlay));
    const path = `/landing/bagian/${sectionKey}/latar`;
    const levels = Array.from({ length: 10 }, (_, i) => ({
        value: String(i * 10),
        label: `${i * 10}%`,
    }));

    const save = async (image?: Blob) => {
        const body = new FormData();
        body.append('overlay', overlay);
        if (image) body.append('image', image);
        await run('background', () =>
            kelola<Saved>(path, { method: 'POST', body }),
        );
    };

    return (
        <Panel tone="iris">
            <Heading size={16}>Gambar latar</Heading>
            {background.url ? (
                <Image
                    source={background.url}
                    style={{
                        width: '100%',
                        aspectRatio: 16 / 9,
                        borderRadius: radius.field,
                    }}
                    contentFit="cover"
                />
            ) : (
                <Body muted size={13}>
                    Belum ada gambar latar.
                </Body>
            )}
            <Select
                label="Kegelapan"
                value={overlay}
                options={levels}
                onChange={setOverlay}
            />
            <Actions>
                <Button
                    size="sm"
                    icon="image-outline"
                    title={background.url ? 'Ganti gambar' : 'Pasang gambar'}
                    loading={busy === 'background'}
                    onPress={async () => {
                        const picked = await pickPicture(1920, {
                            aspect: [16, 9],
                        });
                        if (picked) await save(picked.part);
                    }}
                />
                {background.url ? (
                    <Button
                        size="sm"
                        variant="outline"
                        title="Simpan kegelapan"
                        onPress={() => void save()}
                    />
                ) : null}
                {background.url ? (
                    <Button
                        size="sm"
                        variant="danger"
                        title="Hapus"
                        onPress={() =>
                            confirm(
                                'Hapus gambar latar?',
                                'Bagian ini balik ke warna polos.',
                                'Hapus',
                                () =>
                                    void run('background', () =>
                                        kelola<Saved>(path, {
                                            method: 'DELETE',
                                        }),
                                    ),
                            )
                        }
                    />
                ) : null}
            </Actions>
            <Body muted size={12}>
                Saran {background.rules.recommended}, minimal{' '}
                {background.rules.minWidth} × {background.rules.minHeight} px.
            </Body>
        </Panel>
    );
}

function GroupTitle({ children }: { children: string }) {
    const c = usePalette();

    return (
        <View style={{ marginHorizontal: space.lg, marginTop: space.sm }}>
            <Label>{children}</Label>
        </View>
    );
}
