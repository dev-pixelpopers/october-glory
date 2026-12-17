<?php

namespace App\Services;

use App\Exceptions\SlotUnavailableException;
use App\Jobs\SendBookingConfirmationEmail;
use App\Jobs\SendReviewSolicitationEmail;
use App\Models\Appointment;
use App\Models\LoyaltyTransaction;
use App\Models\Package;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BookingService
{
    public function __construct(
        protected AvailabilityService $availability,
        protected LoyaltyService $loyalty,
        protected MembershipService $membership,
        protected SquarePaymentService $payments,
        protected ConsultationService $consultation,
    ) {}

    /**
     * Book a multi-service appointment.
     *
     * All verification runs inside a DB transaction with pessimistic locks
     * (SELECT ... FOR UPDATE) on the worker's overlapping appointment rows,
     * so two concurrent checkouts can never take the same slot.
     *
     * @param  int[]  $serviceIds
     * @param  int|null  $workerUserId  null = "Any Specialist" auto-routing
     * @param  string|null  $paymentToken  Square Web Payments SDK card token (card bookings)
     *
     * Card bookings are charged inside the same transaction, after the slot is
     * locked and the total is known: a declined card rolls the whole booking
     * back, and a charge whose booking then fails to save is refunded.
     */
    public function book(
        User $client,
        array $serviceIds,
        ?int $workerUserId,
        CarbonImmutable $start,
        string $paymentMethod,
        int $loyaltyPointsUsed = 0,
        ?string $notes = null,
        ?int $packageId = null,
        ?string $paymentToken = null,
    ): Appointment {
        $package = null;
        if ($packageId !== null) {
            $package = Package::query()
                ->with(['currentPrice', 'services.currentPrice'])
                ->where('is_active', true)
                ->find($packageId);

            if (! $package) {
                throw ValidationException::withMessages(['package_id' => 'The selected package is unavailable.']);
            }

            if (! $package->currentPrice) {
                throw ValidationException::withMessages(['package_id' => "\"{$package->name}\" has no active price."]);
            }

            if (empty($serviceIds)) {
                $serviceIds = $package->services->pluck('id')->all();
            }

            if (empty($serviceIds)) {
                throw ValidationException::withMessages(['package_id' => "\"{$package->name}\" has no bundled services."]);
            }
        }

        $services = Service::query()
            ->with('currentPrice')
            ->whereIn('id', $serviceIds)
            ->where('is_active', true)
            ->get();

        if ($services->count() !== count(array_unique($serviceIds))) {
            throw ValidationException::withMessages(['service_ids' => 'One or more selected services are unavailable.']);
        }

        foreach ($services as $service) {
            if (! $service->currentPrice) {
                throw ValidationException::withMessages(['service_ids' => "\"{$service->name}\" has no active price."]);
            }

            // Booked on its own, a service needs a real price. Inside a
            // package the package's price is charged, so that's left alone.
            if ($package === null && ! $service->hasPrice()) {
                throw ValidationException::withMessages(['service_ids' => "\"{$service->name}\" is currently unavailable."]);
            }
        }

        // Pro Consult: never next to other services (they include a short
        // consultation already); on its own it is either the paid consultation
        // or, for a client with an upcoming service booking, that booking's
        // one free short follow-up.
        $this->consultation->assertNotCombined($serviceIds, $package !== null);
        $followUp = $package === null && $this->consultation->isConsultationOnly($serviceIds)
            ? $this->consultation->freeFollowUpFor($client)
            : null;

        $duration = $followUp
            ? ConsultationService::FREE_FOLLOW_UP_MINUTES
            : (int) $services->sum('duration_minutes');
        $end = $start->addMinutes($duration);

        if ($start->isPast()) {
            throw ValidationException::withMessages(['start_time' => 'That time is already in the past.']);
        }

        $candidates = $this->candidateWorkers($serviceIds, $workerUserId, $start, $end);
        if ($candidates->isEmpty()) {
            throw new SlotUnavailableException('No qualified specialist works that time window.');
        }

        /** @var array|null $charged Square payment, once the card has been charged */
        $charged = null;

        try {
            return DB::transaction(function () use (
                $client, $services, $package, $candidates, $start, $end, $duration,
                $paymentMethod, $loyaltyPointsUsed, $notes, $paymentToken, $followUp, &$charged,
            ) {
                return $this->bookLocked(
                    $client, $services, $package, $candidates, $start, $end, $duration,
                    $paymentMethod, $loyaltyPointsUsed, $notes, $paymentToken, $followUp, $charged,
                );
            });
        } catch (\Throwable $e) {
            if ($charged !== null) {
                $this->payments->refund(
                    $charged['id'],
                    $charged['amount_money']['amount'] / 100,
                    'Booking could not be completed',
                );
            }

            throw $e;
        }
    }

    protected function bookLocked(
        User $client, $services, ?Package $package, $candidates, CarbonImmutable $start, CarbonImmutable $end,
        int $duration, string $paymentMethod, int $loyaltyPointsUsed, ?string $notes, ?string $paymentToken,
        ?Appointment $followUp, ?array &$charged,
    ): Appointment {
        // Lock the service booking so two requests can't both use its one
        // free follow-up, then make sure it's still unused.
        if ($followUp) {
            $locked = Appointment::query()->whereKey($followUp->id)->lockForUpdate()->first();
            $used = $locked?->freeConsultations()
                ->where('status', '!=', Appointment::STATUS_CANCELLED)
                ->exists();

            if (! $locked || $used) {
                throw ValidationException::withMessages([
                    'service_ids' => 'Your free follow-up consultation was just used. Please try again.',
                ]);
            }
        }

        $worker = $this->lockFreeWorker($candidates, $start, $end);

        if (! $worker) {
            throw new SlotUnavailableException('That slot was just taken — please pick another time.');
        }

        // Dynamic salon-wide concurrency ceiling (N active scheduled workers).
        if (! $this->availability->salonHasCapacity($start, $end)) {
            throw new SlotUnavailableException('The salon is fully booked for that window.');
        }

        // If booked under a package, use the package price; otherwise sum
        // individual services. A free follow-up consultation costs nothing.
        $subtotal = match (true) {
            $followUp !== null => 0.0,
            $package !== null => (float) $package->currentPrice->price,
            default => $services->sum(fn (Service $s) => (float) $s->currentPrice->price),
        };

        // Members' discount comes off first; loyalty points then redeem
        // against what is left, so points never pay for the member saving.
        $memberDiscount = $this->membership->discountFor($client, $subtotal);
        $afterMember = round($subtotal - $memberDiscount, 2);

        [$discount, $pointsUsed] = $this->resolveRedemption($client, $loyaltyPointsUsed, $afterMember);
        $total = round(max(0, $afterMember - $discount), 2);

        $appointment = Appointment::query()->create([
            'booking_reference' => $this->generateReference(),
            'client_id' => $client->id,
            'package_id' => $package?->id,
            'free_consultation_for_id' => $followUp?->id,
            'worker_id' => $worker->id,
            'start_time' => $start,
            'end_time' => $end,
            'total_duration_minutes' => $duration,
            'subtotal_amount' => $subtotal,
            'member_discount_amount' => $memberDiscount,
            'loyalty_points_used' => $pointsUsed,
            'discount_amount' => $discount,
            'total_amount' => $total,
            'payment_method' => $paymentMethod,
            'payment_status' => 'pending',
            'status' => Appointment::STATUS_SCHEDULED,
            'notes' => $notes,
        ]);

        // Immutable line-item snapshots from the active price history rows.
        foreach ($services as $service) {
            $appointment->lineItems()->create([
                'service_id' => $service->id,
                'price_at_booking' => $followUp ? '0.00' : $service->currentPrice->price,
                'duration_at_booking' => $followUp ? $duration : $service->duration_minutes,
            ]);
        }

        if ($pointsUsed > 0) {
            $this->loyalty->record(
                $client,
                -$pointsUsed,
                LoyaltyTransaction::TYPE_REDEMPTION,
                "Redeemed {$pointsUsed} points on booking {$appointment->booking_reference}",
                $appointment,
            );
        }

        // A free follow-up consultation earns no points: it comes with a
        // booking that already earned them.
        $reward = $followUp ? 0 : $this->loyalty->pointsPerBooking();
        if ($reward > 0) {
            $this->loyalty->record(
                $client,
                $reward,
                LoyaltyTransaction::TYPE_BOOKING_REWARD,
                "Earned {$reward} points for booking {$appointment->booking_reference}",
                $appointment,
            );
        }

        if ($paymentMethod === 'card') {
            $this->collectCardPayment($appointment, $client, $paymentToken, $charged);
        }

        // Lifecycle emails: instant confirmation + review ask 15 min after the session.
        SendBookingConfirmationEmail::dispatch($appointment);
        SendReviewSolicitationEmail::dispatch($appointment)
            ->delay($appointment->end_time->addMinutes(15));

        $loaded = $appointment->load(['client', 'worker', 'lineItems.service', 'package']);
        event(new \App\Events\AppointmentBooked($loaded));

        return $loaded;
    }

    /** Charge the booking total to the tokenized card and mark it paid. */
    protected function collectCardPayment(Appointment $appointment, User $client, ?string $paymentToken, ?array &$charged): void
    {
        $total = (float) $appointment->total_amount;

        // Fully covered by discounts/points — nothing to charge.
        if ($total <= 0) {
            $appointment->update(['payment_status' => 'paid', 'paid_at' => now()]);

            return;
        }

        if (blank($paymentToken)) {
            throw ValidationException::withMessages(['payment_token' => 'Please enter your card details to pay by card.']);
        }

        $charged = $this->payments->charge(
            amount: $total,
            sourceId: $paymentToken,
            referenceId: $appointment->booking_reference,
            note: "October Glory booking {$appointment->booking_reference}",
            buyerEmail: $client->email,
            idempotencyKey: 'booking-'.$appointment->booking_reference,
        );

        $appointment->update([
            'payment_status' => 'paid',
            'square_payment_id' => $charged['id'],
            'payment_receipt_url' => $charged['receipt_url'] ?? null,
            'paid_at' => now(),
        ]);
    }

    /**
     * Qualified workers whose shift covers the window, preferring the
     * least-loaded first for "Any Specialist" routing.
     */
    protected function candidateWorkers(array $serviceIds, ?int $workerUserId, CarbonImmutable $start, CarbonImmutable $end)
    {
        return $this->availability
            ->qualifiedWorkers($serviceIds, $workerUserId)
            ->filter(function ($profile) use ($start, $end) {
                $schedule = $profile->schedules
                    ->where('day_of_week', $start->dayOfWeek)
                    ->where('is_day_off', false)
                    ->first();

                return $schedule
                    && $start->format('H:i:s') >= $schedule->start_time
                    && $end->format('H:i:s') <= $schedule->end_time
                    && $start->isSameDay($end);
            })
            ->sortBy(fn ($profile) => Appointment::query()
                ->where('worker_id', $profile->user_id)
                ->whereDate('start_time', $start)
                ->whereIn('status', Appointment::BLOCKING_STATUSES)
                ->count());
    }

    /**
     * SELECT ... FOR UPDATE on each candidate's overlapping rows; the first
     * worker with zero locked conflicts wins the slot.
     */
    protected function lockFreeWorker($candidates, CarbonImmutable $start, CarbonImmutable $end): ?User
    {
        foreach ($candidates as $profile) {
            $conflicts = Appointment::query()
                ->where('worker_id', $profile->user_id)
                ->overlapping($start, $end)
                ->lockForUpdate()
                ->count();

            if ($conflicts === 0) {
                return $profile->user;
            }
        }

        return null;
    }

    /** @return array{0: float, 1: int} [discount amount, points actually used] */
    protected function resolveRedemption(User $client, int $requestedPoints, float $subtotal): array
    {
        if ($requestedPoints <= 0) {
            return [0.0, 0];
        }

        if ($requestedPoints > $this->loyalty->balance($client)) {
            throw ValidationException::withMessages(['loyalty_points_used' => 'Not enough loyalty points.']);
        }

        $rate = (float) $this->loyalty->conversionRate();
        $maxPoints = $rate > 0 ? (int) floor($subtotal / $rate) : 0;
        $points = min($requestedPoints, $maxPoints);

        return [round($points * $rate, 2), $points];
    }

    protected function generateReference(): string
    {
        do {
            $reference = 'SLN-'.strtoupper(Str::random(6));
        } while (Appointment::query()->where('booking_reference', $reference)->exists());

        return $reference;
    }
}
