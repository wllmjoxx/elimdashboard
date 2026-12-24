<?php

namespace App\Modules\AppDownload\Support;

use ZipArchive;

/**
 * Reads versionName from an APK's binary AndroidManifest.xml, so an admin
 * cannot type a version that differs from the app inside the file.
 * Returns null when the file cannot be read; callers then skip the check.
 */
class ApkManifest
{
    private const VERSION_NAME_ID = 0x0101021C;

    public static function versionName(string $apkPath): ?string
    {
        if (! class_exists(ZipArchive::class)) {
            return null;
        }

        $zip = new ZipArchive;

        if ($zip->open($apkPath) !== true) {
            return null;
        }

        $xml = $zip->getFromName('AndroidManifest.xml');
        $zip->close();

        return is_string($xml) ? self::fromBinaryXml($xml) : null;
    }

    public static function fromBinaryXml(string $xml): ?string
    {
        $length = strlen($xml);

        if ($length < 8 || self::u16($xml, 0) !== 0x0003) {
            return null;
        }

        $strings = [];
        $resourceIds = [];
        $offset = self::u16($xml, 2);

        while ($offset + 8 <= $length) {
            $type = self::u16($xml, $offset);
            $headerSize = self::u16($xml, $offset + 2);
            $size = self::u32($xml, $offset + 4);

            if ($size < 8 || $offset + $size > $length) {
                return null;
            }

            if ($type === 0x0001) {
                $strings = self::strings($xml, $offset);
            } elseif ($type === 0x0180) {
                for ($i = $offset + $headerSize; $i + 4 <= $offset + $size; $i += 4) {
                    $resourceIds[] = self::u32($xml, $i);
                }
            } elseif ($type === 0x0102) {
                $name = $strings[self::u32($xml, $offset + 20)] ?? null;

                if ($name === 'manifest') {
                    return self::versionAttribute($xml, $offset, $headerSize, $strings, $resourceIds);
                }
            }

            $offset += $size;
        }

        return null;
    }

    /**
     * @param  list<string>  $strings
     * @param  list<int>  $resourceIds
     */
    private static function versionAttribute(string $xml, int $offset, int $headerSize, array $strings, array $resourceIds): ?string
    {
        $body = $offset + $headerSize;
        $start = self::u16($xml, $body + 8);
        $attributeSize = self::u16($xml, $body + 10) ?: 20;
        $count = self::u16($xml, $body + 12);

        for ($i = 0; $i < $count; $i++) {
            $at = $body + $start + $i * $attributeSize;
            $nameIndex = self::u32($xml, $at + 4);
            $isVersion = ($strings[$nameIndex] ?? null) === 'versionName'
                || ($resourceIds[$nameIndex] ?? null) === self::VERSION_NAME_ID;

            if (! $isVersion) {
                continue;
            }

            $raw = self::u32($xml, $at + 8);
            $dataType = ord($xml[$at + 15]);
            $data = self::u32($xml, $at + 16);
            $value = $strings[$raw] ?? ($dataType === 0x03 ? ($strings[$data] ?? null) : null);

            return is_string($value) && $value !== '' ? trim($value) : null;
        }

        return null;
    }

    /** @return list<string> */
    private static function strings(string $xml, int $offset): array
    {
        $count = self::u32($xml, $offset + 8);
        $utf8 = (self::u32($xml, $offset + 16) & 0x100) !== 0;
        $start = $offset + self::u32($xml, $offset + 20);
        $headerSize = self::u16($xml, $offset + 2);
        $strings = [];

        for ($i = 0; $i < min($count, 100000); $i++) {
            $at = $start + self::u32($xml, $offset + $headerSize + $i * 4);

            if ($utf8) {
                $at += ord($xml[$at]) & 0x80 ? 2 : 1;
                $bytes = ord($xml[$at]);
                $at++;

                if ($bytes & 0x80) {
                    $bytes = (($bytes & 0x7F) << 8) | ord($xml[$at]);
                    $at++;
                }

                $strings[] = substr($xml, $at, $bytes);
            } else {
                $chars = self::u16($xml, $at);
                $at += 2;

                if ($chars & 0x8000) {
                    $chars = (($chars & 0x7FFF) << 16) | self::u16($xml, $at);
                    $at += 2;
                }

                $strings[] = (string) mb_convert_encoding(substr($xml, $at, $chars * 2), 'UTF-8', 'UTF-16LE');
            }
        }

        return $strings;
    }

    private static function u16(string $xml, int $at): int
    {
        return $at + 2 <= strlen($xml) ? unpack('v', $xml, $at)[1] : 0;
    }

    private static function u32(string $xml, int $at): int
    {
        return $at + 4 <= strlen($xml) ? unpack('V', $xml, $at)[1] : 0;
    }
}
