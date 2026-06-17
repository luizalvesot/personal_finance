<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Goal extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'name', 'target_amount', 'saved_amount', 'target_date'];

    protected function casts(): array
    {
        return [
            'target_date'   => 'date',
            'target_amount' => 'decimal:2',
            'saved_amount'  => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
