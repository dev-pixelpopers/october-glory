<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ConsultationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConsultationController extends Controller
{
    public function __construct(protected ConsultationService $consultation) {}

    /**
     * What booking the consultation on its own costs the signed-in client
     * right now: free and short if they have an upcoming service booking with
     * its follow-up unused, otherwise the paid consultation.
     */
    public function quote(Request $request): JsonResponse
    {
        $quote = $this->consultation->quote($request->user());
        $for = $quote['for_appointment'];

        return response()->json(['data' => [
            'service_id' => $quote['service_id'],
            'free' => $quote['free'],
            'price' => $quote['price'],
            'duration_minutes' => $quote['duration_minutes'],
            'for_booking' => $for ? [
                'booking_reference' => $for->booking_reference,
                'start_time' => $for->start_time->toIso8601String(),
            ] : null,
        ]]);
    }
}
