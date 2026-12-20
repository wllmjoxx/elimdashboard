import { Head } from '@inertiajs/react';
import { Fragment } from 'react';
import { nav } from '@/modules/landing/nav';
import { renderSection } from '@/modules/landing/render-section';
import type { BackgroundFields } from '@/modules/landing/section-background';
import { SectionBackground } from '@/modules/landing/section-background';
import { HomeHighlights } from '@/modules/landing/sections/highlights';
import { SiteFooter } from '@/modules/landing/site-footer';
import type { ScheduleGroup, Section } from '@/modules/landing/types';

type Props = {
    sections: Section[];
    scheduleGroups: ScheduleGroup[];
};

/**
 * Homepage, laid out like gms.church: theme slider, wide image segments
 * set by Admin, and short teasers that lead to the other pages.
 */
export default function Home({ sections, scheduleGroups }: Props) {
    const devotional = sections.find((section) => section.key === 'devotional');
    const hasSchedule = sections.some((section) => section.key === 'schedule');
    // The devotional and schedule teasers share one row, placed where the
    // first of the two comes in the admin-defined order.
    const highlightsAt = sections.findIndex(
        (section) => section.key === 'devotional' || section.key === 'schedule',
    );

    return (
        <>
            <Head title="Beranda" />

            {sections.map((section, index) => {
                if (
                    section.key === 'devotional' ||
                    section.key === 'schedule'
                ) {
                    return index === highlightsAt ? (
                        <SectionBackground
                            key="highlights"
                            content={background(section)}
                        >
                            <HomeHighlights
                                devotional={
                                    devotional?.key === 'devotional'
                                        ? devotional.content
                                        : undefined
                                }
                                groups={
                                    hasSchedule ? scheduleGroups : undefined
                                }
                            />
                        </SectionBackground>
                    ) : null;
                }

                return (
                    <Fragment key={section.key}>
                        <SectionBackground content={background(section)}>
                            {renderSection(section, scheduleGroups)}
                        </SectionBackground>
                    </Fragment>
                );
            })}

            <SiteFooter />
        </>
    );
}

/** Background picture fields every homepage section may carry. */
function background(section: Section): BackgroundFields {
    return section.content as BackgroundFields;
}

Home.layout = { nav };
