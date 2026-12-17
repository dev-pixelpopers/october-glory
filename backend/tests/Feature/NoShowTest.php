<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\User;
use Carbon\CarbonInterface;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NoShowTest extends TestCase
{
    use RefreshDatabase;

    protected User $worker;

    protected User $client;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        $this->seed(DatabaseSeeder::class);
        $this->worker = User::query()->where('role', User::ROLE_WORKER)->firstOrFail();
        $this->client = User::query()->where('email', 'client@example.com')->firstOrFail();
    }

    protected function booking(CarbonInterface $start, string $status = Appointment::STATUS_SCHEDULED, ?User $worker = null): Appointment
    {
        static $n = 0;
        $n++;

        return Appointment::query()->create([
            'booking_reference' => 'OG-NS'.$n,
            'client_id' => $this->client->id,
            'worker_id' => ($worker ?? $this->worker)->id,
            'start_time' => $start,
            'end_time' => $start->copy()->addHour(),
            'total_duration_minutes' => 60,
            'subtotal_amount' => 50,
            'total_amount' => 50,
            'payment_method' => 'pay_upon_arrival',
            'status' => $status,
        ]);
    }

    protected function markNoShow(Appointment $appointment)
    {
        return $this->patchJson("/api/appointments/{$appointment->id}/status", ['status' => 'no_show']);
    }

    public function test_worker_can_mark_their_past_booking_as_no_show(): void
    {
        $appointment = $this->booking(now()->subMinutes(20));
        Sanctum::actingAs($this->worker, ['*']);

        $this->markNoShow($appointment)->assertOk()->assertJsonPath('data.status', 'no_show');
        $this->assertSame(Appointment::STATUS_NO_SHOW, $appointment->fresh()->status);
    }

    public function test_admin_can_mark_any_past_booking_as_no_show(): void
    {
        $appointment = $this->booking(now()->subDay());
        Sanctum::actingAs(User::query()->where('email', 'admin@octoberglory.com')->firstOrFail(), ['*']);

        $this->markNoShow($appointment)->assertOk()->assertJsonPath('data.status', 'no_show');
    }

    public function test_no_show_is_refused_before_the_start_time(): void
    {
        $appointment = $this->booking(now()->addMinutes(30));
        Sanctum::actingAs($this->worker, ['*']);

        $this->markNoShow($appointment)
            ->assertStatus(422)
            ->assertJsonValidationErrors('status');
        $this->assertSame(Appointment::STATUS_SCHEDULED, $appointment->fresh()->status);
    }

    public function test_no_show_is_refused_once_the_client_checked_in(): void
    {
        $appointment = $this->booking(now()->subMinutes(20), Appointment::STATUS_CHECKED_IN);
        Sanctum::actingAs($this->worker, ['*']);

        $this->markNoShow($appointment)->assertStatus(422);
        $this->assertSame(Appointment::STATUS_CHECKED_IN, $appointment->fresh()->status);
    }

    public function test_worker_cannot_mark_another_workers_booking(): void
    {
        $other = User::query()->where('role', User::ROLE_WORKER)->whereKeyNot($this->worker->id)->first()
            ?? User::factory()->create(['role' => User::ROLE_WORKER]);
        $appointment = $this->booking(now()->subHour(), worker: $other);
        Sanctum::actingAs($this->worker, ['*']);

        $this->markNoShow($appointment)->assertForbidden();
    }

    public function test_clients_cannot_mark_no_shows(): void
    {
        $appointment = $this->booking(now()->subHour());
        Sanctum::actingAs($this->client, ['*']);

        $this->markNoShow($appointment)->assertForbidden();
    }
}
