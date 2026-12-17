<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'service_ids' => ['required_without:package_id', 'array'],
            'service_ids.*' => ['integer', 'exists:services,id'],
            'package_id' => ['nullable', 'integer', 'exists:packages,id'],
            'worker_id' => ['nullable', 'integer', 'exists:users,id'],
            'start_time' => ['required', 'date'],
            'payment_method' => ['required', 'in:card,pay_upon_arrival'],
            // Single-use card token from the Square Web Payments SDK.
            'payment_token' => ['nullable', 'string', 'max:512'],
            'loyalty_points_used' => ['sometimes', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
