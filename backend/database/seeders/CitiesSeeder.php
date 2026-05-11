<?php

namespace Database\Seeders;

use App\Models\City;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CitiesSeeder extends Seeder
{
    public function run(): void
    {
        $path = $this->resolveSourcePath();

        if (!$path) {
            $this->command?->warn('CitiesSeeder: XLSX file not found. Place file at backend/storage/app/cities.xlsx or workspace root City list with distric (2) (1).xlsx');
            return;
        }

        $rows = $this->parseXlsx($path);

        if (empty($rows)) {
            $this->command?->warn("CitiesSeeder: no rows parsed from {$path}");
            return;
        }

        $payload = [];
        $seen = [];
        foreach ($rows as $row) {
            $city = trim((string) ($row['city'] ?? ''));
            $district = trim((string) ($row['district'] ?? ''));

            if ($city === '' || $district === '') {
                continue;
            }

            $key = mb_strtolower($city) . '|' . mb_strtolower($district);
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;

            $payload[] = [
                'city' => $city,
                'district' => $district,
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }

        if (empty($payload)) {
            $this->command?->warn("CitiesSeeder: parsed file {$path}, but no valid city/district rows found.");
            return;
        }

        DB::transaction(function () use ($payload) {
            City::upsert($payload, ['city', 'district'], ['updated_at']);
        });

        $this->command?->info('CitiesSeeder: imported/updated ' . count($payload) . ' city rows.');
    }

    private function resolveSourcePath(): ?string
    {
        $candidates = [
            storage_path('app/cities.xlsx'),
            storage_path('app/City list with distric (2) (1).xlsx'),
            base_path('City list with distric (2) (1).xlsx'),
            dirname(base_path()) . DIRECTORY_SEPARATOR . 'City list with distric (2) (1).xlsx',
        ];

        foreach ($candidates as $path) {
            if (is_file($path)) {
                return $path;
            }
        }

        return null;
    }

    private function parseXlsx(string $path): array
    {
        $zip = new \ZipArchive();
        if ($zip->open($path) !== true) {
            return [];
        }

        $sharedStrings = $this->readSharedStrings($zip);
        $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();

        if (!$sheetXml) {
            return [];
        }

        $xml = @simplexml_load_string($sheetXml);
        if (!$xml || !isset($xml->sheetData->row)) {
            return [];
        }

        $rows = [];
        foreach ($xml->sheetData->row as $row) {
            $cells = [];
            foreach ($row->c as $cell) {
                $ref = (string) ($cell['r'] ?? '');
                $col = preg_replace('/\d+/', '', $ref);
                if ($col === '') {
                    continue;
                }
                $idx = $this->columnNameToIndex($col);
                $cells[$idx] = $this->readCellValue($cell, $sharedStrings);
            }

            if (!empty($cells)) {
                ksort($cells);
                $rows[] = $cells;
            }
        }

        if (count($rows) < 2) {
            return [];
        }

        $header = array_shift($rows);
        $headerMap = [];
        foreach ($header as $idx => $name) {
            $headerMap[$idx] = strtolower(trim((string) $name));
        }

        $cityIndex = $this->findHeaderIndex($headerMap, ['city', 'city_name']);
        $districtIndex = $this->findHeaderIndex($headerMap, ['district', 'district_name', 'disctrict_name', 'disctric_name']);

        if ($cityIndex === null || $districtIndex === null) {
            // Fallback to first two columns if headers are not identifiable.
            $cityIndex = array_key_first($headerMap);
            $districtIndex = array_keys($headerMap)[1] ?? null;
        }

        if ($cityIndex === null || $districtIndex === null) {
            return [];
        }

        $parsed = [];
        foreach ($rows as $row) {
            $parsed[] = [
                'city' => trim((string) ($row[$cityIndex] ?? '')),
                'district' => trim((string) ($row[$districtIndex] ?? '')),
            ];
        }

        return $parsed;
    }

    private function readSharedStrings(\ZipArchive $zip): array
    {
        $sharedXml = $zip->getFromName('xl/sharedStrings.xml');
        if (!$sharedXml) {
            return [];
        }

        $xml = @simplexml_load_string($sharedXml);
        if (!$xml || !isset($xml->si)) {
            return [];
        }

        $strings = [];
        foreach ($xml->si as $si) {
            if (isset($si->t)) {
                $strings[] = (string) $si->t;
                continue;
            }

            if (isset($si->r)) {
                $text = '';
                foreach ($si->r as $run) {
                    $text .= (string) ($run->t ?? '');
                }
                $strings[] = $text;
                continue;
            }

            $strings[] = '';
        }

        return $strings;
    }

    private function readCellValue(\SimpleXMLElement $cell, array $sharedStrings): string
    {
        $type = (string) ($cell['t'] ?? '');

        if ($type === 's') {
            $idx = (int) ($cell->v ?? 0);
            return (string) ($sharedStrings[$idx] ?? '');
        }

        if ($type === 'inlineStr') {
            return (string) ($cell->is->t ?? '');
        }

        return trim((string) ($cell->v ?? ''));
    }

    private function columnNameToIndex(string $col): int
    {
        $col = strtoupper($col);
        $len = strlen($col);
        $num = 0;

        for ($i = 0; $i < $len; $i++) {
            $num = $num * 26 + (ord($col[$i]) - ord('A') + 1);
        }

        return $num - 1;
    }

    private function findHeaderIndex(array $headerMap, array $needles): ?int
    {
        foreach ($headerMap as $idx => $header) {
            foreach ($needles as $needle) {
                if ($header === $needle || str_contains($header, $needle)) {
                    return $idx;
                }
            }
        }

        return null;
    }
}
