<?php

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;

class SubmitForReview extends WorkflowTool
{
    protected const bool REVIEW = true;

    protected string $description = 'Post a client-friendly summary of actual work and checks, and move to the configured review column if available. Leave completion to a human.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['summary' => $schema->string()->required()];
    }
}
