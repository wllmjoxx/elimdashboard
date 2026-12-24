import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import {
    Body,
    ErrorState,
    Heading,
    Label,
    Loading,
    MenuItem,
    MenuList,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { ScheduleGroup } from '@/lib/types';
import { space, usePalette } from '@/theme';

const titles: Record<string, string> = {
    about: 'Tentang',
    schedule: 'Jadwal Ibadah',
    contact: 'Kontak',
    privacy: 'Kebijakan Privasi',
};

interface Page {
    sections: { key: string; content: Record<string, unknown> }[];
    scheduleGroups: ScheduleGroup[];
}

/**
 * Landing sections as plain text: every string field becomes a paragraph,
 * lists become bullet points. Keeps the app in step with whatever Admin
 * edits, without a screen per section.
 */
export default function InfoPage() {
    const c = usePalette();
    const { page } = useLocalSearchParams<{ page: string }>();
    const query = useQuery({
        queryKey: ['page', page],
        queryFn: () => api<Page>(`/pages/${page}`),
    });

    return (
        <Screen>
            <Stack.Screen options={{ title: titles[page] ?? '' }} />
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {query.data?.sections.map((section, index) => (
                <Section
                    key={section.key}
                    section={section}
                    lead={index === 0}
                />
            ))}
            {query.data?.scheduleGroups.map((group) => (
                <MenuList key={group.category} title={group.label}>
                    {group.items.map((item) => (
                        <MenuItem
                            key={item.id}
                            title={item.name}
                            detail={item.location ?? undefined}
                            value={`${item.day} ${item.time}`}
                        />
                    ))}
                </MenuList>
            ))}
        </Screen>
    );
}

const hidden = new Set([
    'title',
    'photo_url',
    'image_url',
    'maps_query',
    'button_url',
    'url',
    'layout',
]);

function Content({ value }: { value: unknown }): React.ReactNode {
    if (typeof value === 'string') {
        return value.startsWith('http') ? null : <Body>{value}</Body>;
    }

    if (Array.isArray(value)) {
        return value.map((item, index) => <Content key={index} value={item} />);
    }

    if (value && typeof value === 'object') {
        return Object.entries(value as Record<string, unknown>)
            .filter(([key]) => !hidden.has(key))
            .map(([key, item]) => <Content key={key} value={item} />);
    }

    return null;
}

type SectionData = { key: string; content: Record<string, unknown> };
type Point = { heading?: string; body?: string };
type Milestone = { year?: string; text?: string };

const text = (value: unknown) =>
    typeof value === 'string' && value.trim() !== '' ? value : null;

/**
 * One landing section, laid out for its kind; unknown kinds as text. The
 * first section drops its heading (it repeated the screen title).
 */
function Section({
    section,
    lead = false,
}: {
    section: SectionData;
    /** First section: the screen title already says it. */
    lead?: boolean;
}) {
    const c = usePalette();
    const v = section.content;
    const title = text(v.title);
    const heading =
        title && !lead ? (
            <View style={{ marginHorizontal: space.xs }}>
                <Heading size={22}>{title}</Heading>
            </View>
        ) : null;

    if (section.key === 'contact') {
        const phone = text(v.whatsapp);
        const address = text(v.address);
        const maps = text(v.maps_query) ?? address;

        return (
            <View style={{ gap: space.sm }}>
                {heading}
                <MenuList>
                    {address ? (
                        <MenuItem
                            icon="location"
                            tone="success"
                            eyebrow="Alamat"
                            title={address}
                            onPress={
                                maps
                                    ? () =>
                                          void Linking.openURL(
                                              `https://maps.google.com/?q=${encodeURIComponent(maps)}`,
                                          )
                                    : undefined
                            }
                        />
                    ) : null}
                    {phone ? (
                        <MenuItem
                            icon="logo-whatsapp"
                            tone="success"
                            eyebrow="WhatsApp"
                            title={phone}
                            onPress={() =>
                                void Linking.openURL(
                                    `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '62')}`,
                                )
                            }
                        />
                    ) : null}
                    {text(v.hours) ? (
                        <MenuItem
                            icon="time"
                            tone="sky"
                            eyebrow="Jam operasional"
                            title={text(v.hours)!}
                        />
                    ) : null}
                </MenuList>
            </View>
        );
    }

    if (section.key === 'privacy') {
        const points = (Array.isArray(v.points) ? v.points : []) as Point[];

        return (
            <View style={{ gap: space.md }}>
                {heading}
                <Panel>
                    {text(v.effective) ? (
                        <Body muted size={14}>
                            Berlaku sejak {text(v.effective)}
                        </Body>
                    ) : null}
                    {text(v.intro) ? <Body>{text(v.intro)}</Body> : null}
                </Panel>
                {points.map((point, index) => (
                    <View key={index} style={{ gap: space.sm }}>
                        {point.heading ? (
                            <View style={{ marginHorizontal: space.xs }}>
                                <Heading size={17}>{point.heading}</Heading>
                            </View>
                        ) : null}
                        {point.body ? (
                            <Panel>
                                <Body>{point.body}</Body>
                            </Panel>
                        ) : null}
                    </View>
                ))}
            </View>
        );
    }

    const paragraphs = Array.isArray(v.paragraphs)
        ? (v.paragraphs as unknown[]).map(text).filter(Boolean)
        : [];
    const milestones = (
        Array.isArray(v.milestones) ? v.milestones : []
    ) as Milestone[];
    const known = new Set([
        ...hidden,
        'paragraphs',
        'milestones',
        'text',
        'verse',
        'reference',
        'background_url',
        'background_overlay',
    ]);
    const rest = Object.fromEntries(
        Object.entries(v).filter(([key]) => !known.has(key)),
    );

    return (
        <View style={{ gap: space.sm }}>
            {heading}
            {paragraphs.length || text(v.text) || text(v.verse) ? (
                <Panel>
                    {paragraphs.map((paragraph, index) => (
                        <Body key={index}>{paragraph}</Body>
                    ))}
                    {text(v.text) ? <Body>{text(v.text)}</Body> : null}
                    {text(v.verse) ? (
                        <View
                            style={{
                                borderLeftWidth: 2,
                                borderLeftColor: c.flame,
                                paddingLeft: space.md,
                                gap: 2,
                            }}
                        >
                            <Body>“{text(v.verse)}”</Body>
                            {text(v.reference) ? (
                                <Label color={c.flame}>
                                    {text(v.reference)!}
                                </Label>
                            ) : null}
                        </View>
                    ) : null}
                </Panel>
            ) : null}
            {milestones.length ? (
                <MenuList title="Perjalanan">
                    {milestones.map((item, index) => (
                        <MenuItem
                            key={index}
                            eyebrow={item.year}
                            title={item.text ?? ''}
                        />
                    ))}
                </MenuList>
            ) : null}
            {Object.keys(rest).length ? (
                <Panel>
                    <Content value={rest} />
                </Panel>
            ) : null}
        </View>
    );
}
