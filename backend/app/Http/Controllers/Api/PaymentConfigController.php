<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SquarePaymentService;
use Illuminate\Http\JsonResponse;

class PaymentConfigController extends Controller
{
    /**
     * Public Square settings the browser needs to render the card form:
     * environment, application ID, location ID and SDK URL. The access
     * token never leaves the server.
     */
    public function show(SquarePaymentService $payments): JsonResponse
    {
        return response()->json(['data' => $payments->publicConfig()]);
    }
}
