<?php

namespace App\Modules\Backup\Support;

use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use PDO;
use RuntimeException;

/**
 * Writes the database as SQL that phpMyAdmin can import. In plain PHP,
 * because shared hosting often forbids calling mysqldump.
 */
class Dump
{
    private const ROWS = 200;

    /**
     * @param  list<string>  $withoutRows
     */
    public function write(string $path, array $withoutRows): void
    {
        $db = DB::connection();
        $file = fopen($path, 'xb');

        if ($file === false) {
            throw new RuntimeException('Backup: the file cannot be written.');
        }

        chmod($path, 0600);
        $put = function (string $text) use ($file): void {
            // A full disk must not end in half a copy that looks fine.
            if (fwrite($file, $text) !== strlen($text)) {
                throw new RuntimeException('Backup: the disk is full.');
            }
        };
        $mysql = in_array($db->getDriverName(), ['mysql', 'mariadb'], true);

        try {
            if ($mysql) {
                // One moment for all tables, while the site stays in use.
                $db->statement('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
                $db->unprepared('START TRANSACTION WITH CONSISTENT SNAPSHOT');
                $put("SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\nSET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\nSET TIME_ZONE='".$db->scalar('select @@session.time_zone')."';\n\n");
            } else {
                $put("PRAGMA foreign_keys=OFF;\n\n");
            }

            foreach ($this->tables($db, $mysql) as $table => $create) {
                $name = $this->name($table, $mysql);
                $put("DROP TABLE IF EXISTS {$name};\n{$create};\n");

                if (! in_array($table, $withoutRows, true)) {
                    $this->rows($db, $table, $name, $mysql, $put);
                }

                $put("\n");
            }

            $put(($mysql ? 'SET FOREIGN_KEY_CHECKS=1;' : 'PRAGMA foreign_keys=ON;')."\n-- selesai\n");
        } finally {
            if ($mysql) {
                $db->unprepared('COMMIT');
            }

            fclose($file);
        }
    }

    /**
     * @return array<string, string> the statement that makes each table
     */
    private function tables(Connection $db, bool $mysql): array
    {
        if (! $mysql) {
            return collect($db->select("select name, sql from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name"))
                ->pluck('sql', 'name')->all();
        }

        $tables = [];

        foreach ($db->select("show full tables where Table_type = 'BASE TABLE'") as $row) {
            $table = (string) array_values((array) $row)[0];
            $tables[$table] = (string) array_values((array) $db->selectOne('show create table '.$this->name($table, true)))[1];
        }

        return $tables;
    }

    /**
     * @param  callable(string): void  $put
     */
    private function rows(Connection $db, string $table, string $name, bool $mysql, callable $put): void
    {
        $pdo = $db->getPdo();
        $lines = [];
        $head = null;

        foreach ($db->table($table)->cursor() as $row) {
            $row = (array) $row;
            $head ??= "INSERT INTO {$name} (".implode(', ', array_map(fn (string $column) => $this->name($column, $mysql), array_keys($row))).") VALUES\n";
            $lines[] = '('.implode(', ', array_map(fn (mixed $value) => $this->value($pdo, $value), $row)).')';

            if (count($lines) === self::ROWS) {
                $put($head.implode(",\n", $lines).";\n");
                $lines = [];
            }
        }

        if ($lines !== []) {
            $put($head.implode(",\n", $lines).";\n");
        }
    }

    private function value(PDO $pdo, mixed $value): string
    {
        return match (true) {
            $value === null => 'NULL',
            is_bool($value) => $value ? '1' : '0',
            is_int($value), is_float($value) => (string) json_encode($value),
            // Bytes that are not text.
            ! mb_check_encoding((string) $value, 'UTF-8') => "X'".bin2hex((string) $value)."'",
            default => (string) $pdo->quote((string) $value),
        };
    }

    private function name(string $name, bool $mysql): string
    {
        return $mysql ? '`'.str_replace('`', '``', $name).'`' : '"'.str_replace('"', '""', $name).'"';
    }
}
