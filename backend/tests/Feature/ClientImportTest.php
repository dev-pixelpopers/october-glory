<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\User;
use App\Services\CustomerImportService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\CSV\Writer as CsvWriter;
use OpenSpout\Writer\XLSX\Writer as XlsxWriter;
use Tests\TestCase;

class ClientImportTest extends TestCase
{
    use RefreshDatabase;

    /** The previous system's export header row. */
    protected const HEADERS = [
        'First Name', 'Last Name', 'Customer Since', 'Last Visit', 'Membership', 'Email', 'Birthdate', 'Gender',
        'Address', 'Mobile', 'Referred By', 'Online Booking', 'Credit Card', 'Bank Account Number', 'Tags',
        'App. Booked', 'Classes Booked', 'Check-Ins', 'Points Earned', 'Amount Paid', 'No Shows/Cancel', 'Employees Seen',
    ];

    /** @var list<string> */
    protected array $tempFiles = [];

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        $this->seed(DatabaseSeeder::class);
    }

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    protected function customer(array $overrides = []): array
    {
        $row = array_fill_keys(self::HEADERS, '---');
        $row = array_merge($row, [
            'First Name' => 'Ada',
            'Last Name' => 'Lovelace',
            'Customer Since' => 'Dec 15, 2021',
            'Email' => 'ada@example.com',
            'Birthdate' => 'Mar 29, 1989',
            'Gender' => 'Female',
            'Address' => '1 Main St, Springfield, IL, 62701',
            'Mobile' => '(555) 555-0100',
            'Online Booking' => 'Allow',
            'Credit Card' => 'Visa ending in 4242',
            'App. Booked' => '3',
            'Amount Paid' => '$0.00',
            'No Shows/Cancel' => '2',
            'Employees Seen' => 'Someone Stylist',
        ], $overrides);

        return array_values($row);
    }

    /** @param list<list<string>> $rows */
    protected function makeFile(array $rows, string $extension = 'xlsx'): string
    {
        $path = tempnam(sys_get_temp_dir(), 'imp').'.'.$extension;
        $this->tempFiles[] = $path;
        $writer = $extension === 'csv' ? new CsvWriter : new XlsxWriter;
        $writer->openToFile($path);
        $writer->addRow(Row::fromValues(self::HEADERS));
        foreach ($rows as $row) {
            $writer->addRow(Row::fromValues($row));
        }
        $writer->close();

        return $path;
    }

    protected function import(array $rows, bool $dryRun = false, string $extension = 'xlsx'): array
    {
        return app(CustomerImportService::class)->import($this->makeFile($rows, $extension), $extension, $dryRun);
    }

    protected function summaryRow(): array
    {
        return array_merge(['Total'], array_fill(0, count(self::HEADERS) - 1, '-'));
    }

    protected function admin(): User
    {
        return User::query()->where('email', 'admin@octoberglory.com')->firstOrFail();
    }

    public function test_imports_customers_as_passwordless_guests_and_sends_nothing(): void
    {
        Mail::fake();
        Notification::fake();
        $notificationsBefore = DB::table('notifications')->count();
        $jobsBefore = count(Queue::pushedJobs(), COUNT_RECURSIVE);

        $result = $this->import([
            $this->customer(),
            $this->customer(['First Name' => 'Grace', 'Last Name' => '?', 'Email' => 'Grace@Example.com', 'Credit Card' => '---', 'No Shows/Cancel' => '0']),
            $this->customer(['First Name' => 'Nomail', 'Email' => '---']),
            $this->summaryRow(),
        ]);

        $this->assertSame(3, $result['total_rows']);
        $this->assertSame(2, $result['imported']);
        $this->assertSame(1, $result['skipped_no_email']);
        $this->assertSame(1, $result['ignored_summary_rows']);
        $this->assertSame([], $result['errors']);
        $this->assertCount(1, $result['no_email_rows']);
        $this->assertSame('Nomail', $result['no_email_rows'][0]['values'][0]);
        $this->assertCount(count(self::HEADERS), $result['no_email_rows'][0]['values']);

        $ada = User::query()->where('email', 'ada@example.com')->firstOrFail();
        $this->assertTrue($ada->is_guest);
        $this->assertNull($ada->password);
        $this->assertSame(User::ROLE_CLIENT, $ada->role);
        $this->assertTrue($ada->is_active);
        $this->assertSame('Ada Lovelace', $ada->name);
        $this->assertSame('(555) 555-0100', $ada->phone);
        $this->assertSame('1989-03-29', $ada->birthdate->toDateString());
        $this->assertSame('Female', $ada->gender);
        $this->assertSame('1 Main St, Springfield, IL, 62701', $ada->address);
        $this->assertSame('Visa ending in 4242', $ada->card_on_file);
        $this->assertSame(2, $ada->legacy_no_show_count);
        $this->assertNotNull($ada->imported_at);

        // Emails are stored lower-cased; "?" placeholder surnames are dropped.
        $grace = User::query()->where('email', 'grace@example.com')->firstOrFail();
        $this->assertSame('Grace', $grace->name);
        $this->assertNull($grace->card_on_file);
        $this->assertDatabaseMissing('users', ['name' => 'Nomail Lovelace']);

        Mail::assertNothingSent();
        Notification::assertNothingSent();
        $this->assertSame($jobsBefore, count(Queue::pushedJobs(), COUNT_RECURSIVE));
        $this->assertSame($notificationsBefore, DB::table('notifications')->count());
    }

    public function test_reimport_is_idempotent_and_matches_email_case_insensitively(): void
    {
        $this->import([$this->customer()]);
        $count = User::query()->count();

        $result = $this->import([$this->customer(['Email' => 'ADA@Example.COM'])]);

        $this->assertSame(0, $result['imported']);
        $this->assertSame(1, $result['unchanged']);
        $this->assertSame($count, User::query()->count());
    }

    public function test_existing_guest_only_gets_blank_fields_filled(): void
    {
        $guest = User::query()->create([
            'name' => 'Ada From Checkout',
            'email' => 'ada@example.com',
            'phone' => '111',
            'password' => null,
            'role' => User::ROLE_CLIENT,
            'is_guest' => true,
        ]);

        $result = $this->import([$this->customer()]);

        $this->assertSame(1, $result['updated']);
        $guest->refresh();
        $this->assertSame('Ada From Checkout', $guest->name);
        $this->assertSame('111', $guest->phone);
        $this->assertSame('Female', $guest->gender);
        $this->assertSame('Visa ending in 4242', $guest->card_on_file);
        $this->assertSame(2, $guest->legacy_no_show_count);
        $this->assertTrue($guest->is_guest);

        // The frozen legacy count never moves on later imports.
        $this->import([$this->customer(['No Shows/Cancel' => '9'])]);
        $this->assertSame(2, $guest->fresh()->legacy_no_show_count);
    }

    public function test_full_accounts_are_never_touched(): void
    {
        $client = User::query()->where('email', 'client@example.com')->firstOrFail();
        $admin = $this->admin();
        $before = [$client->only(['name', 'phone', 'is_guest', 'password', 'role']), $admin->only(['name', 'phone', 'is_guest', 'password', 'role'])];

        $result = $this->import([
            $this->customer(['Email' => 'CLIENT@example.com', 'First Name' => 'Changed']),
            $this->customer(['Email' => 'admin@octoberglory.com', 'First Name' => 'Changed']),
        ]);

        $this->assertSame(2, $result['skipped_existing_account']);
        $this->assertSame(0, $result['imported'] + $result['updated']);
        $this->assertSame($before, [
            $client->fresh()->only(['name', 'phone', 'is_guest', 'password', 'role']),
            $admin->fresh()->only(['name', 'phone', 'is_guest', 'password', 'role']),
        ]);
        $this->assertNull($client->fresh()->card_on_file);
    }

    public function test_dry_run_saves_nothing(): void
    {
        $count = User::query()->count();

        $result = $this->import([$this->customer()], dryRun: true);

        $this->assertTrue($result['dry_run']);
        $this->assertSame(1, $result['imported']);
        $this->assertSame($count, User::query()->count());
    }

    public function test_invalid_rows_are_reported_and_unsafe_card_data_is_dropped(): void
    {
        $result = $this->import([
            $this->customer(['Credit Card' => '4242424242424242']),
            $this->customer(['First Name' => 'Dup']),
            $this->customer(['Email' => 'not-an-email']),
        ], extension: 'csv');

        $this->assertSame(1, $result['imported']);
        $this->assertCount(2, $result['errors']);
        $this->assertStringContainsString('Duplicate of row 2', $result['errors'][0]['message']);
        $this->assertSame('Not a valid email address.', $result['errors'][1]['message']);
        $this->assertNull(User::query()->where('email', 'ada@example.com')->value('card_on_file'));
    }

    public function test_admin_endpoint_previews_then_imports(): void
    {
        Sanctum::actingAs($this->admin(), ['*']);
        $path = $this->makeFile([$this->customer(), $this->customer(['Email' => '---'])]);
        $upload = fn () => new UploadedFile($path, 'Customers.xlsx', null, null, true);

        $this->post('/api/admin/clients/import', ['file' => $upload(), 'dry_run' => '1'], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.dry_run', true)
            ->assertJsonPath('data.imported', 1)
            ->assertJsonPath('data.skipped_no_email', 1)
            ->assertJsonPath('data.headers.5', 'Email');
        $this->assertDatabaseMissing('users', ['email' => 'ada@example.com']);

        $this->post('/api/admin/clients/import', ['file' => $upload(), 'dry_run' => '0'], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.imported', 1);
        $this->assertDatabaseHas('users', ['email' => 'ada@example.com', 'is_guest' => true]);
    }

    public function test_endpoint_is_admin_only_and_rejects_unusable_files(): void
    {
        $path = $this->makeFile([$this->customer()]);

        Sanctum::actingAs(User::query()->where('email', 'client@example.com')->firstOrFail(), ['*']);
        $this->post('/api/admin/clients/import', ['file' => new UploadedFile($path, 'c.xlsx', null, null, true)], ['Accept' => 'application/json'])
            ->assertForbidden();

        Sanctum::actingAs($this->admin(), ['*']);
        $noEmailColumn = tempnam(sys_get_temp_dir(), 'imp').'.csv';
        $this->tempFiles[] = $noEmailColumn;
        file_put_contents($noEmailColumn, "First Name,Phone\nAda,123\n");
        $this->post('/api/admin/clients/import', ['file' => new UploadedFile($noEmailColumn, 'c.csv', null, null, true)], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('file');

        $this->post('/api/admin/clients/import', ['file' => UploadedFile::fake()->create('c.pdf', 10)], ['Accept' => 'application/json'])
            ->assertStatus(422);
    }

    public function test_artisan_command_imports_and_writes_no_email_rows(): void
    {
        $path = $this->makeFile([$this->customer(), $this->customer(['First Name' => 'Nomail', 'Email' => '---'])]);
        $out = sys_get_temp_dir().DIRECTORY_SEPARATOR.Str::random(8).'-no-email.csv';
        $this->tempFiles[] = $out;

        $this->artisan('clients:import', ['file' => $path, '--no-email-out' => $out])->assertSuccessful();

        $this->assertDatabaseHas('users', ['email' => 'ada@example.com']);
        $lines = array_values(array_filter(array_map('trim', file($out))));
        $this->assertCount(2, $lines);
        $this->assertStringContainsString('First Name', $lines[0]);
        $this->assertStringStartsWith('Nomail', $lines[1]);
    }

    public function test_client_list_adds_marked_no_shows_to_the_imported_count(): void
    {
        $this->import([$this->customer()]);
        $ada = User::query()->where('email', 'ada@example.com')->firstOrFail();
        $worker = User::query()->where('role', User::ROLE_WORKER)->firstOrFail();

        foreach ([Appointment::STATUS_NO_SHOW, Appointment::STATUS_COMPLETED] as $i => $status) {
            Appointment::query()->create([
                'booking_reference' => 'OG-TEST'.$i,
                'client_id' => $ada->id,
                'worker_id' => $worker->id,
                'start_time' => now()->subDays(3 + $i),
                'end_time' => now()->subDays(3 + $i)->addHour(),
                'total_duration_minutes' => 60,
                'subtotal_amount' => 50,
                'total_amount' => 50,
                'payment_method' => 'pay_upon_arrival',
                'status' => $status,
            ]);
        }

        Sanctum::actingAs($this->admin(), ['*']);
        $this->getJson('/api/admin/clients?q=ada@example.com')
            ->assertOk()
            ->assertJsonPath('data.0.legacy_no_show_count', 2)
            ->assertJsonPath('data.0.no_show_appointments_count', 1)
            ->assertJsonPath('data.0.no_show_count', 3)
            ->assertJsonPath('data.0.card_on_file', 'Visa ending in 4242')
            ->assertJsonPath('data.0.birthdate', '1989-03-29');

        $this->getJson('/api/admin/clients?no_shows=1')
            ->assertOk()
            ->assertJsonFragment(['email' => 'ada@example.com'])
            ->assertJsonMissing(['email' => 'client@example.com']);
    }
}
