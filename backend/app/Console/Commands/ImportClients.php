<?php

namespace App\Console\Commands;

use App\Services\CustomerImportService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use InvalidArgumentException;

/**
 * Same code path as the admin dashboard's "Import customers" form.
 *
 *   php artisan clients:import "C:\path\Customers.xlsx" --dry-run
 *   php artisan clients:import "C:\path\Customers.xlsx" --no-email-out="C:\path\Customers-no-email.xlsx"
 */
#[Signature('clients:import
    {file : Path to the customer export (.xlsx or .csv)}
    {--dry-run : Preview the counts without saving anything}
    {--no-email-out= : Write the rows that have no email to this .xlsx/.csv file}')]
#[Description('Import a customer export as passwordless guest clients (sends no emails)')]
class ImportClients extends Command
{
    public function handle(CustomerImportService $importer): int
    {
        $file = (string) $this->argument('file');

        if (! is_file($file)) {
            $this->error("File not found: {$file}");

            return self::FAILURE;
        }

        try {
            $result = $importer->import($file, pathinfo($file, PATHINFO_EXTENSION), (bool) $this->option('dry-run'));
        } catch (InvalidArgumentException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->info($result['dry_run'] ? 'Dry run — nothing was saved.' : 'Import finished.');
        $this->table(['Outcome', 'Rows'], [
            ['Customer rows read', $result['total_rows']],
            ['Imported (new guests)', $result['imported']],
            ['Updated (blanks filled on existing guests)', $result['updated']],
            ['Unchanged (already imported)', $result['unchanged']],
            ['Skipped — no email', $result['skipped_no_email']],
            ['Skipped — email belongs to a full account', $result['skipped_existing_account']],
            ['Errors', count($result['errors'])],
            ['Summary rows ignored', $result['ignored_summary_rows']],
        ]);

        foreach ($result['errors'] as $error) {
            $this->warn("Row {$error['row']} ({$error['email']}): {$error['message']}");
        }

        if ($out = $this->option('no-email-out')) {
            $importer->writeRows($out, $result['headers'], $result['no_email_rows']);
            $this->info(count($result['no_email_rows'])." row(s) without an email written to {$out}");
        }

        return self::SUCCESS;
    }
}
