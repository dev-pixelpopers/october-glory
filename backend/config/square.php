<?php

/*
|--------------------------------------------------------------------------
| Square Payments
|--------------------------------------------------------------------------
|
| SQUARE_ENVIRONMENT switches every Square call (and the card form the
| frontend loads) between "sandbox" and "production". Each environment has
| its own application ID, access token and location ID; only the active
| environment's set is used.
|
*/

$environment = env('SQUARE_ENVIRONMENT', 'sandbox') === 'production' ? 'production' : 'sandbox';

return [

    'environment' => $environment,

    'currency' => env('SQUARE_CURRENCY', 'USD'),

    // Pinned Square API version (sent as the Square-Version header).
    'api_version' => env('SQUARE_API_VERSION', '2026-12-16'),

    'environments' => [
        'sandbox' => [
            'base_url' => 'https://connect.squareupsandbox.com',
            'sdk_url' => 'https://sandbox.web.squarecdn.com/v1/square.js',
            'application_id' => env('SQUARE_SANDBOX_APP_ID'),
            'access_token' => env('SQUARE_SANDBOX_ACCESS_TOKEN'),
            // SQUARE_LOCATION_ID is the original (sandbox) variable name.
            'location_id' => env('SQUARE_SANDBOX_LOCATION_ID', env('SQUARE_LOCATION_ID')),
        ],
        'production' => [
            'base_url' => 'https://connect.squareup.com',
            'sdk_url' => 'https://web.squarecdn.com/v1/square.js',
            'application_id' => env('SQUARE_PRODUCTION_APP_ID'),
            'access_token' => env('SQUARE_PRODUCTION_ACCESS_TOKEN'),
            'location_id' => env('SQUARE_PRODUCTION_LOCATION_ID'),
        ],
    ],

];
