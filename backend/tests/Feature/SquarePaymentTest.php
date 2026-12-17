<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\Product;
use App\Models\Service;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class SquarePaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Http::preventStrayRequests();
        $this->seed(DatabaseSeeder::class);

        config([
            'square.environment' => 'sandbox',
            'square.environments.sandbox.application_id' => 'sandbox-test-app',
            'square.environments.sandbox.access_token' => 'test-token',
            'square.environments.sandbox.location_id' => 'TESTLOC',
        ]);
    }

    protected function fakeSquareApproves(): void
    {
        Http::fake([
            'connect.squareupsandbox.com/v2/payments' => fn (Request $r) => Http::response([
                'payment' => [
                    'id' => 'PAY_123',
                    'status' => 'COMPLETED',
                    'amount_money' => $r['amount_money'],
                    'receipt_url' => 'https://squareupsandbox.com/receipt/preview/PAY_123',
                ],
            ]),
        ]);
    }

    protected function fakeSquareDeclines(): void
    {
        Http::fake([
            'connect.squareupsandbox.com/v2/payments' => Http::response([
                'errors' => [['category' => 'PAYMENT_METHOD_ERROR', 'code' => 'CARD_DECLINED', 'detail' => 'Card declined.']],
                'payment' => ['id' => 'PAY_FAIL', 'status' => 'FAILED'],
            ], 400),
        ]);
    }

    protected function bookingPayload(array $overrides = []): array
    {
        return array_merge([
            'service_ids' => [Service::query()->first()->id],
            'worker_id' => null,
            'start_time' => now()->next('Tuesday')->format('Y-m-d').' 11:00:00',
            'payment_method' => 'card',
            'payment_token' => 'cnon:card-nonce-ok',
        ], $overrides);
    }

    protected function orderPayload(Product $product, array $overrides = []): array
    {
        return array_merge([
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'customer_name' => 'Test Buyer',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '5550001111',
            'shipping_address_line1' => '1 Main St',
            'shipping_city' => 'New York',
            'shipping_state' => 'NY',
            'shipping_postal_code' => '10001',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'payment_token' => 'cnon:card-nonce-ok',
        ], $overrides);
    }

    protected function stockedProduct(): Product
    {
        $product = Product::query()->where('is_active', true)->where('price', '>', 0)->firstOrFail();
        $product->update(['stock' => 3]);

        return $product;
    }

    public function test_config_endpoint_exposes_public_values_but_never_the_access_token(): void
    {
        $response = $this->getJson('/api/payments/config')->assertOk();

        $response->assertJsonPath('data.environment', 'sandbox')
            ->assertJsonPath('data.application_id', 'sandbox-test-app')
            ->assertJsonPath('data.location_id', 'TESTLOC')
            ->assertJsonPath('data.sdk_url', 'https://sandbox.web.squarecdn.com/v1/square.js')
            ->assertJsonPath('data.enabled', true);

        $this->assertStringNotContainsString('test-token', $response->getContent());
    }

    public function test_production_environment_switches_credentials_and_sdk(): void
    {
        config([
            'square.environment' => 'production',
            'square.environments.production.application_id' => 'sq0idp-live',
            'square.environments.production.access_token' => 'live-token',
            'square.environments.production.location_id' => 'LIVELOC',
        ]);

        $this->getJson('/api/payments/config')
            ->assertJsonPath('data.environment', 'production')
            ->assertJsonPath('data.application_id', 'sq0idp-live')
            ->assertJsonPath('data.sdk_url', 'https://web.squarecdn.com/v1/square.js');
    }

    public function test_card_booking_charges_the_server_total_and_marks_paid(): void
    {
        $this->fakeSquareApproves();
        $client = User::query()->where('email', 'client@example.com')->first();

        $response = $this->actingAs($client)->postJson('/api/appointments', $this->bookingPayload())->assertCreated();

        $response->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.payment_reference', 'PAY_123');

        $appointment = Appointment::query()->firstOrFail();
        $expectedCents = (int) round((float) $appointment->total_amount * 100);

        Http::assertSent(fn (Request $r) => $r->url() === 'https://connect.squareupsandbox.com/v2/payments'
            && $r->hasHeader('Authorization', 'Bearer test-token')
            && $r['source_id'] === 'cnon:card-nonce-ok'
            && $r['location_id'] === 'TESTLOC'
            && $r['amount_money'] === ['amount' => $expectedCents, 'currency' => 'USD']
            && $r['reference_id'] === $appointment->booking_reference);
    }

    public function test_declined_card_rolls_back_the_booking_and_loyalty_entries(): void
    {
        $this->fakeSquareDeclines();
        $client = User::query()->where('email', 'client@example.com')->first();

        $this->actingAs($client)->postJson('/api/appointments', $this->bookingPayload())
            ->assertStatus(402)
            ->assertJsonPath('code', 'PAYMENT_FAILED')
            ->assertJsonPath('message', 'Your card was declined. Please try another card.');

        $this->assertSame(0, Appointment::query()->count());
        $this->assertSame(0, LoyaltyTransaction::query()->where('user_id', $client->id)->count());
    }

    public function test_pay_upon_arrival_booking_never_calls_square(): void
    {
        Http::fake();
        $client = User::query()->where('email', 'client@example.com')->first();

        $this->actingAs($client)->postJson('/api/appointments', $this->bookingPayload([
            'payment_method' => 'pay_upon_arrival',
            'payment_token' => null,
        ]))->assertCreated()->assertJsonPath('data.payment_status', 'pending');

        Http::assertNothingSent();
    }

    public function test_card_order_charges_including_express_shipping(): void
    {
        $this->fakeSquareApproves();
        $product = $this->stockedProduct();

        $response = $this->postJson('/api/v1/orders', $this->orderPayload($product, ['shipping_method' => 'express']))
            ->assertCreated()
            ->assertJsonPath('order.payment_status', 'paid')
            ->assertJsonPath('order.payment_reference', 'PAY_123');

        $expected = (int) round(((float) $product->price + 35) * 100);
        $this->assertEquals(35, $response->json('order.shipping.cost'));
        Http::assertSent(fn (Request $r) => $r['amount_money']['amount'] === $expected);
        $this->assertSame(2, $product->fresh()->stock);
    }

    public function test_declined_order_restores_stock_and_saves_nothing(): void
    {
        $this->fakeSquareDeclines();
        $product = $this->stockedProduct();

        $this->postJson('/api/v1/orders', $this->orderPayload($product))->assertStatus(402);

        $this->assertSame(0, Order::query()->count());
        $this->assertSame(3, $product->fresh()->stock);
    }

    public function test_card_order_requires_a_payment_token(): void
    {
        Http::fake();
        $product = $this->stockedProduct();

        $this->postJson('/api/v1/orders', $this->orderPayload($product, ['payment_token' => null]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('payment_token');

        Http::assertNothingSent();
    }

    public function test_pay_in_studio_order_is_left_pending(): void
    {
        Http::fake();
        $product = $this->stockedProduct();

        $this->postJson('/api/v1/orders', $this->orderPayload($product, ['payment_method' => 'pickup', 'payment_token' => null]))
            ->assertCreated()
            ->assertJsonPath('order.payment_status', 'pending');

        Http::assertNothingSent();
    }
}
