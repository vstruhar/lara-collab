<?php

namespace App\Mcp\Tools;

class StartTask extends WorkflowTool
{
    protected string $description = 'Begin requested work in the configured work column. Continue if the move is skipped. Use the returned task version for later writes.';
}
