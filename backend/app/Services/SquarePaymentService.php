<?php

namespace App\Services;

use App\Exceptions\PaymentFailedException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Thin client for the Square Payments + Refunds APIs.
 *
 * The browser tokenizes the card with the Web Payments SDK (card data never
 * reaches this server); we charge that single-use token for an amount the
 * server calculated itself.
 */
class SquarePaymentService
{
    /** Buyer-facing messages for the decline codes Square returns. */
    protected const DECLINE_MESSAGES = [
        'CARD_DECLINED' => 'Your card was declined. Please try another card.',
        'GENERIC_DECLINE' => 'Your card was declined. Please try another card.',
        'INSUFFICIENT_FUNDS' => 'Your card has insufficient funds.',
        'CVV_FAILURE' => 'The security code (CVV) is incorrect.',
        'ADDRESS_VERIFICATION_FAILURE' => 'The postal code does not match your card.',
        'INVALID_EXPIRATION' => 'The card expiration date is invalid.',
        'INVALID_CARD' => 'The card details are invalid.',
        'INVALID_CARD_DATA' => 'The card details are invalid.',
        'CARD_EXPIRED' => 'Your card has expired.',
        'CARD_NOT_SUPPORTED' => 'This card type is not supported.',
        'TRANSACTION_LIMIT' => 'This charge exceeds your card limit.',
        'VOICE_FAILURE' => 'Your card issuer declined the charge. Please contact them.',
        'PAN_FAILURE' => 'The card number is invalid.',
        'EXPIRATION_FAILURE' => 'The card expiration date is invalid.',
        'CARD_DECLINED_VERIFICATION_REQUIRED' => 'Your bank requires extra verification. Please try again.',
        'CARD_TOKEN_USED' => 'This card entry was already used. Please re-enter your card.',
        'CARD_TOKEN_EXPIRED' => 'Your card entry expired. Please re-enter your card.',
        'TEMPORARY_ERROR' => 'The payment service is temporarily unavailable. Please try again.',
    ];

    public function environment(): string
    {
        return config('square.environment');
    }

    /** @return array{base_url: string, sdk_url: string, application_id: ?string, access_token: ?string, location_id: ?string} */
    public function credentials(): array
    {
        return config('square.environments.'.$this->environment());
    }

    public function isConfigured(): bool
    {
        $c = $this->credentials();

        return filled($c['application_id']) && filled($c['access_token']) && filled($c['location_id']);
    }

    /** Public values the browser needs to render the card form. Never includes the access token. */
    public function publicConfig(): array
    {
        $c = $this->credentials();

        return [
            'enabled' => $this->isConfigured(),
            'environment' => $this->environment(),
            'application_id' => $c['application_id'],
            'location_id' => $c['location_id'],
            'sdk_url' => $c['sdk_url'],
            'currency' => config('square.currency'),
        ];
    }

    /**
     * Charge a Web Payments SDK token. Returns Square's Payment object.
     *
     * @throws PaymentFailedException when the card is declined or Square errors
     */
    public function charge(
        float $amount,
        string $sourceId,
        string $referenceId,
        string $note,
        ?string $buyerEmail = null,
        ?string $idempotencyKey = null,
    ): array {
        $this->ensureConfigured();

        $body = array_filter([
            'idempotency_key' => $idempotencyKey ?? (string) Str::uuid(),
            'source_id' => $sourceId,
            'amount_money' => [
                'amount' => $this->toMinorUnits($amount),
                'currency' => config('square.currency'),
            ],
            'location_id' => $this->credentials()['location_id'],
            'autocomplete' => true,
            'reference_id' => Str::limit($referenceId, 40, ''),
            'note' => Str::limit($note, 500, ''),
            'buyer_email_address' => $buyerEmail,
        ], fn ($v) => $v !== null);

        try {
            $response = $this->client()->post('/v2/payments', $body);
        } catch (ConnectionException $e) {
            logger()->error('Square charge connection failed', ['reference' => $referenceId, 'error' => $e->getMessage()]);
            throw new PaymentFailedException('We could not reach the payment service. Your card was not charged — please try again.');
        }

        $payment = $response->json('payment');

        if ($response->successful() && in_array($payment['status'] ?? null, ['COMPLETED', 'APPROVED'], true)) {
            return $payment;
        }

        $error = $response->json('errors.0') ?? [];
        $code = $error['code'] ?? ($payment['status'] ?? 'UNKNOWN');

        logger()->warning('Square charge failed', [
            'reference' => $referenceId,
            'http_status' => $response->status(),
            'code' => $code,
            'detail' => $error['detail'] ?? null,
        ]);

        throw new PaymentFailedException(
            self::DECLINE_MESSAGES[$code] ?? 'Your payment could not be processed. Your card was not charged.',
            $code,
        );
    }

    /**
     * Full refund of a payment. Used to undo a charge when the purchase it
     * paid for could not be saved. Never throws — failures are logged loudly
     * for manual follow-up in the Square Dashboard.
     */
    public function refund(string $paymentId, float $amount, string $reason): ?array
    {
        try {
            $response = $this->client()->post('/v2/refunds', [
                'idempotency_key' => 'refund-'.$paymentId,
                'payment_id' => $paymentId,
                'amount_money' => [
                    'amount' => $this->toMinorUnits($amount),
                    'currency' => config('square.currency'),
                ],
                'reason' => Str::limit($reason, 192, ''),
            ]);

            if ($response->successful()) {
                return $response->json('refund');
            }

            logger()->critical('Square refund FAILED — refund manually in the Square Dashboard', [
                'payment_id' => $paymentId,
                'errors' => $response->json('errors'),
            ]);
        } catch (\Throwable $e) {
            logger()->critical('Square refund FAILED — refund manually in the Square Dashboard', [
                'payment_id' => $paymentId,
                'error' => $e->getMessage(),
            ]);
        }

        return null;
    }

    protected function client(): PendingRequest
    {
        $c = $this->credentials();

        return Http::baseUrl($c['base_url'])
            ->withToken($c['access_token'])
            ->withHeaders(['Square-Version' => config('square.api_version')])
            ->acceptJson()
            ->asJson()
            ->connectTimeout(10)
            ->timeout(30);
    }

    protected function ensureConfigured(): void
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException(
                'Square is not configured for the "'.$this->environment().'" environment. '
                .'Set the application ID, access token and location ID in backend/.env.'
            );
        }
    }

    /** Dollars → cents without float drift. */
    protected function toMinorUnits(float $amount): int
    {
        return (int) round($amount * 100);
    }
}
