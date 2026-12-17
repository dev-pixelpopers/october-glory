<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'name', 'email', 'password', 'phone', 'avatar_url', 'role', 'is_active', 'is_guest',
    'birthdate', 'gender', 'address', 'card_on_file', 'legacy_no_show_count', 'imported_at',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use Auditable, HasApiTokens, HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';

    public const ROLE_WORKER = 'worker';

    public const ROLE_CLIENT = 'client';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'is_guest' => 'boolean',
            'birthdate' => 'date',
            'legacy_no_show_count' => 'integer',
            'imported_at' => 'datetime',
        ];
    }

    /**
     * Passwordless guest account (guest checkout or customer import). Anything
     * else — a password set, or a non-client role — is a full account.
     */
    public function isPasswordlessGuest(): bool
    {
        return $this->is_guest && $this->password === null && $this->role === self::ROLE_CLIENT;
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    /**
     * True for password-authenticated sessions (token abilities ['*']) and
     * session/cookie auth (TransientToken). False for ability-scoped
     * "guest-session" tokens issued to full accounts without a password check
     * — those may book, but not touch loyalty, history, or role-gated areas.
     */
    public function hasFullSession(): bool
    {
        return $this->tokenCan('full');
    }

    public function isWorker(): bool
    {
        return $this->role === self::ROLE_WORKER;
    }

    public function workerProfile(): HasOne
    {
        return $this->hasOne(WorkerProfile::class);
    }

    public function appointmentsAsClient(): HasMany
    {
        return $this->hasMany(Appointment::class, 'client_id');
    }

    public function appointmentsAsWorker(): HasMany
    {
        return $this->hasMany(Appointment::class, 'worker_id');
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(UserMembership::class);
    }

    /** The membership in force right now: active, started, and not yet ended. */
    public function activeMembership(): HasOne
    {
        return $this->hasOne(UserMembership::class)
            ->where('status', 'active')
            ->where('starts_at', '<=', now())
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()))
            ->latest('starts_at');
    }

    /** Members get the member discount on every booking. */
    public function isMember(): bool
    {
        return $this->relationLoaded('activeMembership')
            ? $this->activeMembership !== null
            : $this->activeMembership()->exists();
    }

    public function loyaltyTransactions(): HasMany
    {
        return $this->hasMany(LoyaltyTransaction::class);
    }

    public function reviewsReceived(): HasMany
    {
        return $this->hasMany(Review::class, 'worker_id');
    }

    public function appNotifications(): HasMany
    {
        return $this->hasMany(AppNotification::class);
    }

    public function loyaltyBalance(): int
    {
        return (int) $this->loyaltyTransactions()->sum('amount');
    }

    public function wishlistItems(): HasMany
    {
        return $this->hasMany(Wishlist::class);
    }

    public function wishlistProducts()
    {
        return $this->belongsToMany(Product::class, 'wishlists')->withTimestamps();
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}
