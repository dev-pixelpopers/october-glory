<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A client as the admin Clients tab sees them, with membership status and no-show history. */
class ClientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $legacyNoShows = (int) $this->legacy_no_show_count;
        $markedNoShows = (int) ($this->no_show_appointments_count ?? 0);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'birthdate' => $this->birthdate?->toDateString(),
            'gender' => $this->gender,
            'address' => $this->address,
            'card_on_file' => $this->card_on_file,
            'is_guest' => (bool) $this->is_guest,
            'is_member' => $this->isMember(),
            'membership_since' => $this->activeMembership?->starts_at?->toIso8601String(),
            'membership_ends_at' => $this->activeMembership?->ends_at?->toIso8601String(),
            'appointments_count' => (int) ($this->appointments_as_client_count ?? 0),
            // Imported "No Shows/Cancel" total (frozen) + no-shows marked on bookings here.
            'legacy_no_show_count' => $legacyNoShows,
            'no_show_appointments_count' => $markedNoShows,
            'no_show_count' => $legacyNoShows + $markedNoShows,
            'imported_at' => $this->imported_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
