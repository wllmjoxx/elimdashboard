/**
 * The fields of each landing section, matching the website's validation
 * rules (Landing SectionEditor). The app renders its editor from this.
 */
export type TextField = {
    key: string;
    label: string;
    max: number;
    multiline?: boolean;
    placeholder?: string;
    keyboard?: 'url' | 'email' | 'phone';
};

export type FieldSpec =
    | ({ kind: 'text' } & TextField)
    | { kind: 'group'; key: string; label: string; fields: TextField[] }
    | {
          kind: 'list';
          key: string;
          label: string;
          item: string;
          max: number;
          min: number;
          fields: TextField[] | null; // null: a list of plain paragraphs
          paragraphMax?: number;
      };

const text = (
    key: string,
    label: string,
    max: number,
    extra: Partial<TextField> = {},
): FieldSpec => ({
    kind: 'text',
    key,
    label,
    max,
    ...extra,
});

const link: Partial<TextField> = {
    placeholder: '/halaman atau https://…',
    keyboard: 'url',
};

const button = (key: string, label: string): FieldSpec => ({
    kind: 'group',
    key,
    label,
    fields: [
        { key: 'label', label: 'Teks tombol', max: 40 },
        { key: 'href', label: 'Tautan', max: 255, ...link },
    ],
});

const verse = [
    text('verse', 'Ayat (opsional)', 400, { multiline: true }),
    text('reference', 'Rujukan ayat', 60, { placeholder: 'Mis. Yohanes 3:16' }),
];

export const SECTION_FIELDS: Record<string, FieldSpec[]> = {
    hero: [
        text('headline', 'Judul besar', 40),
        text('subheadline', 'Subjudul', 120),
        {
            kind: 'list',
            key: 'slides',
            label: 'Slide',
            item: 'Slide',
            min: 1,
            max: 5,
            fields: [
                { key: 'eyebrow', label: 'Label kecil', max: 40 },
                { key: 'title', label: 'Judul', max: 120 },
                { key: 'text', label: 'Teks', max: 300, multiline: true },
                { key: 'verse', label: 'Ayat', max: 400, multiline: true },
                { key: 'reference', label: 'Rujukan ayat', max: 60 },
            ],
        },
        button('primary_cta', 'Tombol utama'),
        button('secondary_cta', 'Tombol kedua'),
    ],
    about: [
        text('title', 'Judul', 120),
        {
            kind: 'list',
            key: 'paragraphs',
            label: 'Paragraf',
            item: 'Paragraf',
            min: 1,
            max: 8,
            fields: null,
            paragraphMax: 1500,
        },
        {
            kind: 'list',
            key: 'milestones',
            label: 'Perjalanan',
            item: 'Tonggak',
            min: 0,
            max: 8,
            fields: [
                { key: 'year', label: 'Tahun', max: 20 },
                { key: 'text', label: 'Keterangan', max: 200 },
            ],
        },
    ],
    mission: [
        text('title', 'Judul', 60),
        text('text', 'Teks', 300, { multiline: true }),
        ...verse,
    ],
    devotional: [text('label', 'Label', 40)],
    schedule: [
        text('title', 'Judul', 120),
        text('subtitle', 'Keterangan', 200),
    ],
    prayer: [
        text('title', 'Judul', 120),
        text('text', 'Teks', 400, { multiline: true }),
        ...verse,
    ],
    gallery: [text('title', 'Judul', 120)],
    testimonies: [
        text('title', 'Judul', 120),
        text('text', 'Teks', 300, { multiline: true }),
    ],
    contact: [
        text('title', 'Judul', 120),
        text('address', 'Alamat', 300, { multiline: true }),
        text('whatsapp', 'WhatsApp', 30, { keyboard: 'phone' }),
        text('email', 'Email', 120, { keyboard: 'email' }),
        text('hours', 'Jam buka', 120),
        text('maps_query', 'Cari di Google Maps', 200),
    ],
    events: [text('title', 'Judul', 120), text('subtitle', 'Keterangan', 200)],
    pastor: [
        text('label', 'Label', 40),
        text('name', 'Nama', 80),
        {
            kind: 'list',
            key: 'paragraphs',
            label: 'Bio',
            item: 'Paragraf',
            min: 1,
            max: 4,
            fields: null,
            paragraphMax: 1000,
        },
        text('more_label', 'Teks tombol', 40),
        text('more_href', 'Tautan tombol', 255, link),
        text('social_name', 'Nama akun', 60),
        text('instagram', 'Instagram', 255, {
            keyboard: 'url',
            placeholder: 'https://instagram.com/…',
        }),
        text('youtube', 'YouTube', 255, {
            keyboard: 'url',
            placeholder: 'https://youtube.com/…',
        }),
        text('facebook', 'Facebook', 255, {
            keyboard: 'url',
            placeholder: 'https://facebook.com/…',
        }),
    ],
    privacy: [
        text('title', 'Judul', 120),
        text('effective', 'Berlaku sejak', 60),
        text('intro', 'Pengantar', 1500, { multiline: true }),
        {
            kind: 'list',
            key: 'points',
            label: 'Poin',
            item: 'Poin',
            min: 1,
            max: 15,
            fields: [
                { key: 'heading', label: 'Judul poin', max: 120 },
                { key: 'body', label: 'Isi', max: 3000, multiline: true },
            ],
        },
    ],
};
