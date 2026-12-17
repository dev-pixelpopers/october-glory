<?php

namespace App\Http\Requests;

use App\Models\Appointment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateAppointmentStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Route-level middleware restricts this to workers/admins;
        // ownership is enforced in the controller.
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'in:checked_in,in_progress,completed,no_show'],
        ];
    }

    /**
     * A no-show can only be recorded for a booking that is still scheduled
     * (the client never checked in) and whose start time has passed.
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                $appointment = $this->route('appointment');

                if ($this->input('status') !== Appointment::STATUS_NO_SHOW || ! $appointment instanceof Appointment) {
                    return;
                }

                if ($appointment->status !== Appointment::STATUS_SCHEDULED) {
                    $validator->errors()->add('status', 'Only a scheduled booking can be marked as a no-show.');
                } elseif ($appointment->start_time->isFuture()) {
                    $validator->errors()->add('status', 'A booking can only be marked as a no-show after its start time has passed.');
                }
            },
        ];
    }
}
