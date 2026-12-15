<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\Service;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/**
 * The consultation service (Pro Consult) and its three cases:
 *
 * 1. Booked with other services (or a package): a short consultation is
 *    already part of every service visit, so Pro Consult is never added to
 *    one. The site says "Short consultation included".
 * 2. Booked on its own: the paid consultation, at the service's price ($50)
 *    and duration (30 min held, so it never runs into the next client).
 * 3. Booked on its own by a client with an upcoming service booking: each such
 *    booking includes one free, short follow-up consultation (10 min, $0),
 *    linked to it through appointments.free_consultation_for_id.
 */
class ConsultationService
{
    /** A free follow-up consultation's length. */
    public const FREE_FOLLOW_UP_MINUTES = 10;

    /** The consultation service, if one is set up and active. */
    public function service(): ?Service
    {
        return Service::query()
            ->with('currentPrice')
            ->where('is_consultation', true)
            ->where('is_active', true)
            ->orderBy('id')
            ->first();
    }

    /**
     * True when the given services are exactly the consultation on its own.
     *
     * @param  int[]  $serviceIds
     */
    public function isConsultationOnly(array $serviceIds): bool
    {
        $ids = array_values(array_unique($serviceIds));

        return count($ids) === 1
            && Service::query()->whereKey($ids[0])->where('is_consultation', true)->exists();
    }

    /**
     * Refuses the consultation next to other services or a package: those
     * visits already include a short consultation.
     *
     * @param  int[]  $serviceIds
     */
    public function assertNotCombined(array $serviceIds, bool $withPackage): void
    {
        $ids = array_values(array_unique($serviceIds));
        if (count($ids) < 2 && ! $withPackage) {
            return;
        }

        $consultation = Service::query()->whereKey($ids)->where('is_consultation', true)->first();
        if ($consultation) {
            throw ValidationException::withMessages([
                'service_ids' => "A short consultation is already included with your services, so \"{$consultation->name}\" doesn't need to be added.",
            ]);
        }
    }

    /**
     * The client's service booking whose free follow-up consultation is still
     * unused: upcoming (scheduled or checked in, not started yet), not itself
     * a consultation, and with no follow-up booked against it except
     * cancelled ones. The earliest such booking is used first.
     */
    public function freeFollowUpFor(?User $client): ?Appointment
    {
        if ($client === null) {
            return null;
        }

        return Appointment::query()
            ->where('client_id', $client->id)
            ->whereIn('status', [Appointment::STATUS_SCHEDULED, Appointment::STATUS_CHECKED_IN])
            ->where('start_time', '>', now())
            ->whereNull('free_consultation_for_id')
            // A service booking: a package, or at least one non-consultation service.
            ->where(fn ($q) => $q
                ->whereNotNull('package_id')
                ->orWhereHas('lineItems.service', fn ($s) => $s->where('is_consultation', false)))
            ->whereDoesntHave('freeConsultations', fn ($q) => $q->where('status', '!=', Appointment::STATUS_CANCELLED))
            ->orderBy('start_time')
            ->first();
    }

    /**
     * What booking the consultation on its own would cost this client now.
     *
     * @return array{service_id: int|null, free: bool, price: string, duration_minutes: int, for_appointment: Appointment|null}
     */
    public function quote(?User $client): array
    {
        $service = $this->service();
        $followUp = $service ? $this->freeFollowUpFor($client) : null;

        return [
            'service_id' => $service?->id,
            'free' => $followUp !== null,
            'price' => $followUp ? '0.00' : (string) ($service?->currentPrice?->price ?? '0.00'),
            'duration_minutes' => $followUp ? self::FREE_FOLLOW_UP_MINUTES : (int) ($service?->duration_minutes ?? 0),
            'for_appointment' => $followUp,
        ];
    }
}
