<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

/**
 * A card charge was declined or could not be processed. Rendered as 402 so
 * the frontend can keep the buyer on the checkout and let them retry.
 */
class PaymentFailedException extends Exception
{
    public function __construct(string $message, public readonly ?string $squareCode = null)
    {
        parent::__construct($message);
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => 'PAYMENT_FAILED',
            'payment_error' => $this->squareCode,
        ], 402);
    }
}
