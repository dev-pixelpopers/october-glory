<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ServiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'category_id' => $this->category_id,
            'category' => new ServiceCategoryResource($this->whenLoaded('category')),
            'name' => $this->name,
            // Matches the site page (/services/<category slug>/<slug>) when one exists.
            'slug' => $this->slug,
            'sort_order' => $this->sort_order,
            'description' => $this->description,
            'image' => $this->image,
            'duration_minutes' => $this->duration_minutes,
            'is_active' => $this->is_active,
            // When true, current_price is 0.00 and the stylist quotes at consultation.
            'price_by_consultation' => (bool) $this->price_by_consultation,
            // The consultation service (Pro Consult): booked on its own only.
            'is_consultation' => (bool) $this->is_consultation,
            'current_price' => (string) ($this->currentPrice?->price ?? '0.00'),
            // False when no price has been set (none in the ledger, or $0):
            // the site shows the service as unavailable and booking refuses it.
            'has_price' => $this->resource->hasPrice(),
        ];
    }
}
