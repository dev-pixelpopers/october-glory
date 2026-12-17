<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Reader\CSV\Reader as CsvReader;
use OpenSpout\Reader\XLSX\Reader as XlsxReader;
use OpenSpout\Writer\CSV\Writer as CsvWriter;
use OpenSpout\Writer\XLSX\Writer as XlsxWriter;
use Throwable;

/**
 * Imports a customer export (the previous booking system's "Customers" xlsx,
 * or a CSV with the same headers) as passwordless guest clients.
 *
 * Shared by `php artisan clients:import` and POST /api/admin/clients/import.
 *
 * - Matches existing users on email, case-insensitively; re-running never duplicates.
 * - Existing passwordless guests only get their empty fields filled in.
 * - Full accounts (a password, or a staff role) are never touched.
 * - Rows without an email are skipped and handed back for follow-up.
 * - Sends nothing: no notification, OTP or email of any kind.
 */
class CustomerImportService
{
    /** Normalized header => field. Headers are lower-cased with non-alphanumerics removed. */
    protected const HEADER_MAP = [
        'firstname' => 'first_name',
        'first' => 'first_name',
        'lastname' => 'last_name',
        'last' => 'last_name',
        'surname' => 'last_name',
        'name' => 'name',
        'fullname' => 'name',
        'customername' => 'name',
        'email' => 'email',
        'emailaddress' => 'email',
        'mobile' => 'phone',
        'mobilephone' => 'phone',
        'phone' => 'phone',
        'phonenumber' => 'phone',
        'birthdate' => 'birthdate',
        'birthday' => 'birthdate',
        'dateofbirth' => 'birthdate',
        'dob' => 'birthdate',
        'gender' => 'gender',
        'address' => 'address',
        'creditcard' => 'card',
        'cardonfile' => 'card',
        'noshowscancel' => 'no_shows',
        'noshows' => 'no_shows',
        'noshow' => 'no_shows',
    ];

    /** Cell values the export uses for "empty". */
    protected const BLANKS = ['', '-', '--', '---', 'n/a', 'none', 'null'];

    /** Fields copied onto a user, in "fill blanks" order. */
    protected const PROFILE_FIELDS = ['name', 'phone', 'birthdate', 'gender', 'address', 'card_on_file'];

    public const MAX_ROWS = 10000;

    /**
     * @param  string  $extension  xlsx or csv (uploads keep their client extension, so pass it in)
     * @param  bool  $dryRun  run everything inside a transaction and roll it back: an exact preview
     * @return array{
     *     headers: list<string>,
     *     total_rows: int,
     *     imported: int,
     *     updated: int,
     *     unchanged: int,
     *     skipped_no_email: int,
     *     skipped_existing_account: int,
     *     ignored_summary_rows: int,
     *     errors: list<array{row: int, email: ?string, message: string}>,
     *     no_email_rows: list<array{row: int, values: list<string>}>,
     *     dry_run: bool,
     * }
     */
    public function import(string $path, string $extension, bool $dryRun = false): array
    {
        [$headers, $rows] = $this->read($path, $extension);
        $columns = $this->mapColumns($headers);

        $result = [
            'headers' => $headers,
            'total_rows' => 0,
            'imported' => 0,
            'updated' => 0,
            'unchanged' => 0,
            'skipped_no_email' => 0,
            'skipped_existing_account' => 0,
            'ignored_summary_rows' => 0,
            'errors' => [],
            'no_email_rows' => [],
            'dry_run' => $dryRun,
        ];

        $run = function () use ($rows, $columns, &$result) {
            $seen = [];

            foreach ($rows as $rowNumber => $values) {
                $data = $this->extract($values, $columns);

                if ($this->isSummaryRow($data)) {
                    $result['ignored_summary_rows']++;

                    continue;
                }

                $result['total_rows']++;

                if ($data['email'] === null) {
                    $result['skipped_no_email']++;
                    $result['no_email_rows'][] = ['row' => $rowNumber, 'values' => $values];

                    continue;
                }

                $email = Str::lower($data['email']);

                if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255) {
                    $result['errors'][] = ['row' => $rowNumber, 'email' => $data['email'], 'message' => 'Not a valid email address.'];

                    continue;
                }

                if (isset($seen[$email])) {
                    $result['errors'][] = ['row' => $rowNumber, 'email' => $email, 'message' => "Duplicate of row {$seen[$email]} in this file; skipped."];

                    continue;
                }
                $seen[$email] = $rowNumber;

                try {
                    $outcome = $this->upsert($email, $data);
                } catch (Throwable $e) {
                    report($e);
                    $result['errors'][] = ['row' => $rowNumber, 'email' => $email, 'message' => 'Could not be saved.'];

                    continue;
                }

                $result[$outcome]++;
            }
        };

        if ($dryRun) {
            DB::beginTransaction();
            try {
                $run();
            } finally {
                DB::rollBack();
            }
        } else {
            DB::transaction($run);
        }

        return $result;
    }

    /**
     * Write rows (e.g. the no-email rows) with the original headers.
     *
     * @param  list<string>  $headers
     * @param  list<array{row: int, values: list<string>}>  $rows
     */
    public function writeRows(string $path, array $headers, array $rows): void
    {
        $writer = Str::lower(pathinfo($path, PATHINFO_EXTENSION)) === 'csv' ? new CsvWriter : new XlsxWriter;
        $writer->openToFile($path);
        $writer->addRow(Row::fromValues($headers));
        foreach ($rows as $row) {
            $writer->addRow(Row::fromValues(array_pad($row['values'], count($headers), '')));
        }
        $writer->close();
    }

    /* ------------------------------------------------------------------------ */

    /** @return 'imported'|'updated'|'unchanged'|'skipped_existing_account' */
    protected function upsert(string $email, array $data): string
    {
        $profile = [
            'name' => $data['name'] ?? Str::before($email, '@'),
            'phone' => $data['phone'],
            'birthdate' => $data['birthdate'],
            'gender' => $data['gender'],
            'address' => $data['address'],
            'card_on_file' => $data['card'],
        ];

        $existing = User::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->lockForUpdate()
            ->first();

        if (! $existing) {
            User::query()->create([
                ...$profile,
                'email' => $email,
                'password' => null,
                'role' => User::ROLE_CLIENT,
                'is_guest' => true,
                'is_active' => true,
                'legacy_no_show_count' => $data['no_shows'] ?? 0,
                'imported_at' => now(),
            ]);

            return 'imported';
        }

        if (! $existing->isPasswordlessGuest()) {
            return 'skipped_existing_account';
        }

        // Fill blanks only: never overwrite what the guest (or a past import) already has.
        foreach (self::PROFILE_FIELDS as $field) {
            if (blank($existing->{$field}) && filled($profile[$field])) {
                $existing->{$field} = $profile[$field];
            }
        }
        // The legacy count is frozen once set; only fill it if it was never recorded.
        if ($existing->imported_at === null && (int) $existing->legacy_no_show_count === 0 && ($data['no_shows'] ?? 0) > 0) {
            $existing->legacy_no_show_count = $data['no_shows'];
        }

        if (! $existing->isDirty()) {
            return 'unchanged';
        }

        $existing->imported_at ??= now();
        $existing->save();

        return 'updated';
    }

    /** @return array{0: list<string>, 1: array<int, list<string>>} headers, and rows keyed by spreadsheet row number */
    protected function read(string $path, string $extension): array
    {
        $extension = Str::lower($extension);
        $reader = match ($extension) {
            'xlsx' => new XlsxReader,
            'csv', 'txt' => new CsvReader,
            default => throw new InvalidArgumentException('Upload an .xlsx or .csv file.'),
        };

        $headers = null;
        $rows = [];

        try {
            $reader->open($path);
            foreach ($reader->getSheetIterator() as $sheet) {
                $rowNumber = 0;
                foreach ($sheet->getRowIterator() as $row) {
                    $rowNumber++;
                    $values = array_map(fn ($v) => $this->stringify($v), $row->toArray());

                    if ($headers === null) {
                        if (array_filter($values, fn ($v) => $v !== '') === []) {
                            continue;
                        }
                        $headers = $values;

                        continue;
                    }

                    if (array_filter($values, fn ($v) => $v !== '') === []) {
                        continue;
                    }

                    if (count($rows) >= self::MAX_ROWS) {
                        throw new InvalidArgumentException('The file has more than '.self::MAX_ROWS.' rows; split it up.');
                    }

                    $rows[$rowNumber] = array_pad($values, count($headers), '');
                }
                break; // first sheet only
            }
        } catch (InvalidArgumentException $e) {
            throw $e;
        } catch (Throwable $e) {
            throw new InvalidArgumentException('The file could not be read as '.strtoupper($extension).'.', previous: $e);
        } finally {
            $reader->close();
        }

        if ($headers === null) {
            throw new InvalidArgumentException('The file is empty.');
        }

        // Strip a UTF-8 BOM some CSV exports put before the first header.
        $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', $headers[0]);

        return [$headers, $rows];
    }

    /** @return array<string, int> field => column index */
    protected function mapColumns(array $headers): array
    {
        $columns = [];
        foreach ($headers as $i => $header) {
            $key = preg_replace('/[^a-z0-9]/', '', Str::lower($header));
            $field = self::HEADER_MAP[$key] ?? null;
            if ($field !== null && ! isset($columns[$field])) {
                $columns[$field] = $i;
            }
        }

        if (! isset($columns['email'])) {
            throw new InvalidArgumentException('No "Email" column found in the header row.');
        }
        if (! isset($columns['first_name']) && ! isset($columns['name'])) {
            throw new InvalidArgumentException('No "First Name" (or "Name") column found in the header row.');
        }

        return $columns;
    }

    protected function extract(array $values, array $columns): array
    {
        $get = function (string $field) use ($values, $columns): ?string {
            if (! isset($columns[$field])) {
                return null;
            }
            $value = trim($values[$columns[$field]] ?? '');

            return in_array(Str::lower($value), self::BLANKS, true) ? null : $value;
        };

        $first = $this->cleanNamePart($get('first_name'));
        $last = $this->cleanNamePart($get('last_name'));
        $name = trim(($first ?? '').' '.($last ?? '')) ?: $this->cleanNamePart($get('name'));

        return [
            'first_name' => $first,
            'last_name' => $last,
            'name' => $name !== null ? Str::limit(preg_replace('/\s+/', ' ', $name), 255, '') : null,
            'email' => $get('email'),
            'phone' => ($phone = $get('phone')) !== null ? Str::limit($phone, 50, '') : null,
            'birthdate' => $this->parseDate($get('birthdate')),
            'gender' => ($gender = $get('gender')) !== null ? Str::limit(Str::ucfirst(Str::lower($gender)), 20, '') : null,
            'address' => ($address = $get('address')) !== null ? Str::limit($address, 500, '') : null,
            'card' => $this->maskedCard($get('card')),
            'no_shows' => ($n = $get('no_shows')) !== null && ctype_digit($n) ? min((int) $n, 100000) : null,
        ];
    }

    /** The export ends with a "Total" row whose other cells are all "-". */
    protected function isSummaryRow(array $data): bool
    {
        return $data['email'] === null
            && $data['last_name'] === null
            && Str::lower((string) ($data['first_name'] ?? $data['name'])) === 'total';
    }

    /** Names the old system couldn't encode come through as "?"; drop those. */
    protected function cleanNamePart(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $value = trim($value);

        return $value === '' || trim($value, '?') === '' ? null : $value;
    }

    protected function parseDate(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        try {
            $date = is_numeric($value) && (float) $value > 59 && (float) $value < 2958466
                ? CarbonImmutable::create(1899, 12, 30)->addDays((int) $value) // Excel serial date
                : CarbonImmutable::parse($value);
        } catch (Throwable) {
            return null;
        }

        return $date->year >= 1900 && $date->isPast() ? $date->toDateString() : null;
    }

    /**
     * Keep only a masked summary like "Visa ending in 1234". Anything that could
     * hold more of a card number is dropped rather than stored.
     */
    protected function maskedCard(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        return preg_match('/^[A-Za-z][A-Za-z .]{0,30} ending in \d{4}$/', $value) === 1 ? $value : null;
    }

    protected function stringify(mixed $value): string
    {
        return match (true) {
            $value === null => '',
            $value instanceof DateTimeInterface => $value->format('Y-m-d'),
            is_bool($value) => $value ? 'TRUE' : 'FALSE',
            is_float($value) && floor($value) === $value => (string) (int) $value,
            default => trim((string) $value),
        };
    }
}
