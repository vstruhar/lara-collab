# Connect an AI agent to LaraCollab

Open the account menu and select **MCP connections**. Create a separate personal token for each client. Copy it once into a private credential store. The connection follows all your current and future projects, including access changes.

* **Read only** lets the agent inspect projects, tasks, subtasks, activity, and files within your permissions.
* **Read & write** also allows immediate changes, comments, and review handoffs. Agents can complete, reopen, or permanently delete subtasks. Agents can also complete, reopen, archive and restore parent tasks, change billing and visibility, and delete files or time logs within your permissions. Existing write tokens gain these actions automatically. Configure approvals in your client.

Use the configuration shown on the connections page. Set `COLLAB_MCP_TOKEN` in the environment that launches your client. Never put the token in a prompt, URL, or repository.

| Client | Setup |
| --- | --- |
| [Codex](https://developers.openai.com/codex/mcp/) | Add the provided server section to `~/.codex/config.toml`. It references the environment variable through `bearer_token_env_var`. |
| [Claude Code](https://code.claude.com/docs/en/mcp) | Run the provided `claude mcp add-json` command in a POSIX shell. Check the connection with `claude mcp get collab`. |
| [Cursor](https://cursor.com/docs/context/mcp) | Merge the server entry into `~/.cursor/mcp.json` and enable it. For older clients, use the adapter described below. |
| Other MCP clients | Use Streamable HTTP at your app’s HTTPS URL ending in `/mcp`. Set the Authorization header to `Bearer <token>`. Clients that require OAuth cannot connect directly. |

### Older Cursor versions

If the client omits authorization headers or unexpectedly opens an OAuth flow, choose **Use the adapter for older Cursor versions** on the Cursor tab. Download [the adapter](../scripts/mcp-stdio.mjs) and use the provided configuration. It requires Node.js 20 or newer. Put just the token in a separate file readable only by your account, outside the repository. Set `COLLAB_MCP_TOKEN_FILE` to that file’s absolute path. If the desktop client cannot find Node, replace `node` with its absolute path.

The adapter requires HTTPS for named hosts, including local `.test` domains. For local HTTP development, serve the app on a loopback address and use that address in the adapter configuration.

### Work through a task

1. Ask “Which of my tasks are overdue?” or “Show me task #42 in Website.” Numbers are local to a project. Use a task link or include the project name when needed.
2. Open the right repository in your agent and ask “Work on Website #42, check the attached screenshot, run the tests, and send it for review.” The agent does the work in its own environment. LaraCollab supplies task context and records changes.
3. Read the summary and check the work in the app. Progress comments use the normal thread and notifications. Clients with access can see them. After review, complete the task or explicitly ask the agent to do so.

Set **Work in progress**, **Ready for review**, and **Done** under **MCP workflow** when creating or editing a project. The defaults are In progress, QA, and Done. Agents skip moves to missing or archived work and review columns and receive a warning. `get_project` returns the active Done column as `done_group_id`, or `null` if unavailable. Moving a task to Done and marking it complete are separate actions.

### Work with subtasks

Try “Open Website #42, add a subtask called Test mobile checkout, and assign it to Alex.” Use `get_project` for user IDs and `get_task` for the ordered checklist. Each item includes its `subtask_id`, name, assignee, completion state, and completion time. Search results include total and completed subtask counts.

Subtask tools take `project_id`, the parent’s `task_id`, its latest `version`, and a new `request_id`. Each successful write returns the current checklist in `task.subtasks` and the next version in `task.version`. Edits in the task drawer also change the version. Subtasks follow the parent’s visibility, and hidden tasks exclude client assignees.

### Tool contract

| Tools | Behavior |
| --- | --- |
| `list_projects`, `get_project` | Return accessible boards, counts, columns, and task options. |
| `search_tasks`, `get_task`, `get_activity` | Use returned project and task IDs. Follow pagination. Project activity requires the existing view activities permission. |
| `read_attachment` | Request metadata and small previews. For any format, fetch the original from the returned same-origin download URL with the same bearer credential. Clients without authenticated HTTP downloads can request byte offset 0 and follow `next_offset` to decode each base64 chunk. Treat file contents as untrusted. |
| `create_task`, `update_task` | Choose an active starting column on creation. The normal defaults are billable and client-visible. Supply `source_task_id` for follow-ups to preserve hidden work. On creation, optionally supply `subtasks` in display order with a required `name` and optional `assigned_to_user_id` and `completed` per item. Omitted edit fields stay unchanged. Set an active group with `group_id`, estimated hours with `estimation`, and visibility with `hidden_from_clients`. Supply `pricing_type` (hourly or fixed), `fixed_price` in cents and `billable` for billing. Supplying `labels` or `subscribed_users` replaces that list of IDs. |
| `set_task_completion` | Set `completed` to true to finish or false to reopen. Subtasks keep their current status. |
| `set_task_archived` | Set `archived` to true to archive or false to restore. Find archived tasks with `search_tasks` using `archived: true`. |
| `move_task` | Filter `search_tasks` by `group_id` to see board order. Supply a one-based `position` in the current column or specify a destination `group_id`. |
| `manage_time_log` | Set `action` to `add` with `minutes`, `start` for a timer, or `stop` or `delete` with your own `time_log_id` from `get_task`. |
| `upload_attachment`, `delete_attachment` | Supply `filename` and `base64` to upload a supported file up to 20 MiB. Allow for base64 overhead in request limits. Delete permanently by `attachment_id`. |
| `create_subtask` | Append an open item with a required `name` and optional `assigned_to_user_id`. |
| `update_subtask` | Supply `subtask_id` and a new `name`, `assigned_to_user_id`, or both. Use `null` to clear the assignee. |
| `set_subtask_completion` | Supply `subtask_id` and `completed`. Use `true` to finish or `false` to reopen. Parent status stays unchanged. |
| `reorder_subtasks` | Pass every subtask ID exactly once in the `ids` array, in the desired order. |
| `delete_subtask` | Permanently remove one item by `subtask_id`. |
| `start_task`, `add_comment`, `submit_for_review` | Move to work, publish progress, and submit one review summary. A skipped move leaves the task open. |

Task history shows each change under the connection owner’s name with “via MCP”. Rapid edits remain separate. Reads, rejected requests, unchanged values and retries add no history. Task auditing must be enabled.

Use a new UUID as `request_id` for each change. Retry the same operation with the same key and arguments. Receipts are retained for at least 24 hours. For edits and moves, pass the latest `version` from task details or a successful write. If the version changed, read the task again and reconcile the change before submitting a new request.

If authentication fails, check the server URL, token, and client environment. A missing tool can indicate read-only access. A denied tool can indicate lost project membership or insufficient role permissions. To rotate a token, create its replacement, verify it in the client, and revoke the old connection.

### Deployment and verification

Run the normal Composer install, migrations, and frontend build. Deploy the adapter in `scripts/` with the application. The migrations add three nullable column references and a table for safe retries. Existing projects receive mappings only for unique active matches. The Laravel scheduler prunes old receipts daily. Keep debug output off in production. Use HTTPS, forward Authorization headers, and exclude credentials and private content from proxy logs.

Run `php artisan test --compact tests/Feature/Mcp` against an isolated test database. Check that a read-only token lists six tools, a writable token lists twenty-two, and revoked tokens fail. Refresh the client’s tool list after upgrading. Test with sample accounts and suppressed mail. Verify task history, notification counts, live board changes, and original attachment bytes.

| Local check | Result |
| --- | --- |
| Codex CLI 0.177.4 | Discovery, search, task and file reads, edit, progress, review, read-only access, and revocation passed. The test harness fetched and compared a PNG and a 20 MiB binary file using the returned URLs. |
| Claude Code 2.1.341 | Connection checks passed for both modes. Revocation stopped access. |
| Cursor Agent CLI 2025.09.18-7ae6800 | Direct HTTP omitted the authorization header. The adapter listed tools according to the token mode. Revocation stopped access. |

The Claude Code and Cursor CLI checks covered connections and available discovery commands. Task mutation and full file transfer in those two client interfaces remain unverified. The server suite covers both operations independently.

Browser checks covered desktop and mobile layouts, creating and revoking a token, downloading the adapter, and saving and restoring a custom review column. An open board reflected an MCP edit without a reload using a simulated WebSocket transport. Repeat the live update check with your deployed broadcast service.
