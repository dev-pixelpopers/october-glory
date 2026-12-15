<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AvailabilityRequest;
use App\Services\AvailabilityService;
use App\Services\ConsultationService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;

class AvailabilityController extends Controller
{
    public function __construct(
        protected AvailabilityService $availability,
        protected ConsultationService $consultation,
    ) {}

    public function index(AvailabilityRequest $request): JsonResponse
    {
        $serviceIds = array_map('intval', $request->validated('service_ids', []));
        if (empty($serviceIds) && $request->filled('package_id')) {
            $package = \App\Models\Package::with('services')->findOrFail((int) $request->validated('package_id'));
            $serviceIds = $package->services->pluck('id')->all();
        }

        // A consultation on its own is shorter when it's the signed-in
        // client's free follow-up. The route is public, so the user is
        // optional: without one it's the paid consultation's length.
        $duration = null;
        if (! $request->filled('package_id') && $this->consultation->isConsultationOnly($serviceIds)) {
            $duration = $this->consultation->quote($request->user('sanctum'))['duration_minutes'];
        }

        $slots = $this->availability->slots(
            CarbonImmutable::parse($request->validated('date'), config('app.timezone'))->startOfDay(),
            $serviceIds,
            $request->validated('worker_id') !== null ? (int) $request->validated('worker_id') : null,
            $duration,
        );

        return response()->json(['data' => $slots]);
    }
}
