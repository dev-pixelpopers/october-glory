<x-mail::message>
# You're booked, {{ $appointment->client->name }}!

Your appointment at **October Glory** is confirmed.

**Reference:** {{ $appointment->booking_reference }}<br>
**When:** {{ $appointment->start_time->format('l, F j, Y \a\t g:i A') }} – {{ $appointment->end_time->format('g:i A') }}<br>
**Specialist:** {{ $appointment->worker->name }}

## Services
@foreach ($appointment->lineItems as $item)
- {{ $item->service?->name }} — {{ $item->service?->price_by_consultation ? 'Priced at consultation' : ($appointment->free_consultation_for_id ? 'Free' : '$'.$item->price_at_booking) }}
@endforeach

@if ($appointment->free_consultation_for_id)
This is your free follow-up consultation, included with booking {{ $appointment->freeConsultationFor?->booking_reference }}.
@elseif ($appointment->package_id !== null || $appointment->lineItems->contains(fn ($item) => $item->service && ! $item->service->is_consultation))
Short consultation included.
@endif

@if ((float) $appointment->member_discount_amount > 0)
Member discount: −${{ $appointment->member_discount_amount }}
@endif
@if ((float) $appointment->discount_amount > 0)
Loyalty discount: −${{ $appointment->discount_amount }} ({{ $appointment->loyalty_points_used }} points)
@endif

**Total: ${{ $appointment->total_amount }}** ({{ $appointment->payment_method === 'card' ? 'Card' : 'Pay upon arrival' }})

@if ($appointment->lineItems->contains(fn ($item) => $item->service?->price_by_consultation))
Your custom unit is priced at your consultation — your stylist will confirm the exact price before we begin.
@endif

A calendar invite is attached — see you soon!

It's your time to shine,<br>
October Glory
</x-mail::message>
