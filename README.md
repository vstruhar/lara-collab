![LaraCollab — Projects, time tracking and invoicing for software teams](resources/docs/banner.jpg)

# LaraCollab

LaraCollab is a self-hosted project management app for software teams that bill clients. Plan work on a Kanban board, track time on each task, then use those same records to prepare invoices and review project profitability.

Built with Laravel 13, React 19, TypeScript, Inertia.js 3 and Mantine 9.

[Product tour](#product-tour) · [Local setup](#local-setup) · [Configuration](#configuration) · [Connect an AI agent](docs/mcp.md) · [Testing](#testing) · [Deployment](#deployment)

## Product tour

The screenshots follow a fictional team working on Atlas Storefront. Select any image to see it at full size.

### Plan client work

Use the dashboard to spot overdue assignments and recent comments. Open Projects to compare progress, pin favorites and see who has access. You can share a project with clients and keep individual tasks private to your team.

| Light | Dark |
| --- | --- |
| **Dashboard**<br>[![Upcoming deadlines, project progress and recent comments in light mode](resources/docs/screenshots/dashboard-light.jpeg)](resources/docs/screenshots/dashboard-light.jpeg) | **Dashboard**<br>[![Upcoming deadlines, project progress and recent comments in dark mode](resources/docs/screenshots/dashboard-dark.jpeg)](resources/docs/screenshots/dashboard-dark.jpeg) |
| **Projects**<br>[![Active client projects with completion bars and team members in light mode](resources/docs/screenshots/projects-light.jpeg)](resources/docs/screenshots/projects-light.jpeg) | **Projects**<br>[![Active client projects with completion bars and team members in dark mode](resources/docs/screenshots/projects-dark.jpeg)](resources/docs/screenshots/projects-dark.jpeg) |

### Move a task from idea to review

Switch between a list and a Kanban board. Open a task to set its priority, assign a teammate, attach files or discuss a change. Each contributor can log time manually or start a timer.

Select **Add subtask** below the description to break work into steps. Type a title and press Enter to add another step, or select **Add** to finish. Assign each step to a teammate, drag it into order and check it off when it’s done.

Choose **Repeat** on a task to schedule weekly or monthly copies. The original task controls the schedule. Each copy is due on its creation date and starts with an unchecked checklist. If a run is missed, the next run creates one catch-up copy with its original due date.

Track progress in the task’s progress bar or check the completed count in the list and on Kanban cards. Completing the last subtask leaves the parent task’s status unchanged. Open **History** to see who added, renamed, reassigned, reordered, completed, reopened or deleted subtasks.

| Light | Dark |
| --- | --- |
| **Kanban board**<br>[![Atlas Storefront tasks grouped by stage in light mode](resources/docs/screenshots/board-light.jpeg)](resources/docs/screenshots/board-light.jpeg) | **Kanban board**<br>[![Atlas Storefront tasks grouped by stage in dark mode](resources/docs/screenshots/board-dark.jpeg)](resources/docs/screenshots/board-dark.jpeg) |
| **Task details**<br>[![Mobile checkout requirements, labels, timer and discussion in light mode](resources/docs/screenshots/task-light.jpeg)](resources/docs/screenshots/task-light.jpeg) | **Task details**<br>[![Mobile checkout requirements, labels, timer and discussion in dark mode](resources/docs/screenshots/task-dark.jpeg)](resources/docs/screenshots/task-dark.jpeg) |

### Catch up across projects

My tasks groups your assignments by project and lets you filter by deadline. Search Activity for a comment or narrow the feed to one project to see what changed. Press **Cmd/Ctrl + K** to search pages, projects, task titles, task numbers and comments. Selecting a comment opens it in the task discussion.

| Light | Dark |
| --- | --- |
| **My tasks**<br>[![Personal assignments with due dates and priorities in light mode](resources/docs/screenshots/assignments-light.jpeg)](resources/docs/screenshots/assignments-light.jpeg) | **My tasks**<br>[![Personal assignments with due dates and priorities in dark mode](resources/docs/screenshots/assignments-dark.jpeg)](resources/docs/screenshots/assignments-dark.jpeg) |
| **Activity**<br>[![Timeline of comments and task updates in light mode](resources/docs/screenshots/activity-light.jpeg)](resources/docs/screenshots/activity-light.jpeg) | **Activity**<br>[![Timeline of comments and task updates in dark mode](resources/docs/screenshots/activity-dark.jpeg)](resources/docs/screenshots/activity-dark.jpeg) |

### Review costs and bill clients

Compare logged hours, expenses and profit by project and person. Use the daily report to check timesheets or review fixed-price totals by currency. Create invoices from billable tasks, download PDFs and track payment status.

| Light | Dark |
| --- | --- |
| **Logged time**<br>[![Hours, revenue, expenses and profit for completed tasks in light mode](resources/docs/screenshots/report-light.jpeg)](resources/docs/screenshots/report-light.jpeg) | **Logged time**<br>[![Hours, revenue, expenses and profit for completed tasks in dark mode](resources/docs/screenshots/report-dark.jpeg)](resources/docs/screenshots/report-dark.jpeg) |
| **Invoices**<br>[![Client invoices with payment status, due dates and totals in light mode](resources/docs/screenshots/invoices-light.jpeg)](resources/docs/screenshots/invoices-light.jpeg) | **Invoices**<br>[![Client invoices with payment status, due dates and totals in dark mode](resources/docs/screenshots/invoices-dark.jpeg)](resources/docs/screenshots/invoices-dark.jpeg) |

## Local setup

Use PHP 8.4 or later with PDO MySQL, Composer, MySQL 8 or later, and Node.js 22.12 or later with npm.

### 1. Install the application

```sh
git clone https://github.com/vstruhar/lara-collab.git
cd lara-collab
cp .env.example .env
composer install
npm ci
php artisan key:generate
```

### 2. Configure the database and first account

Create an empty MySQL database. Set `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` and `DB_PASSWORD` in `.env`. Set `APP_URL=http://127.0.0.1:8000` if you use the local server below.

Choose how to initialize the workspace **before running the seeder**.

| Workspace | Answer to “Seed development data?” | First sign-in |
| --- | --- | --- |
| Empty workspace | No | Set `ADMIN_NAME`, `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` in `.env` before seeding. Sign in with those credentials. |
| Local demo | Yes | Use `admin@mail.com` and `password`. This creates sample users, clients, projects and tasks. |

Keep demo accounts on a private development machine. The generated sample data will differ from the screenshots.

```sh
php artisan migrate --seed
php artisan storage:link
```

### 3. Start both servers

Run these commands in separate terminals from the project root.

```sh
php artisan serve
```

```sh
npm run dev
```

Open [the sign-in page](http://127.0.0.1:8000/login). For an empty workspace, complete your company details in Settings, add a client company, then create a project.

## Configuration

| Feature | Setup |
| --- | --- |
| Live updates | The dashboard refreshes assignments, project progress and recent comments over the same private connection as notifications. Set `BROADCAST_DRIVER=pusher` and provide the `PUSHER_APP_*` credentials for your Pusher app. For a compatible server, also set the host, port and scheme. Restart Vite or rebuild after changing `VITE_PUSHER_*` values. |
| Email | Configure `MAIL_*` for account invitations and password resets. |
| Google sign-in | Create a web OAuth client and register `https://your-domain.example/callback/google` with your own domain. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and the matching `GOOGLE_REDIRECT_URI`. |
| Background jobs | The default `sync` connection runs jobs immediately. For database queues, set `QUEUE_CONNECTION=database` and supervise `php artisan queue:work --queue=default,email`. |

### Manage tasks with an AI agent

Open **MCP connections** in the account menu and [connect your agent](docs/mcp.md). Choose **Read only** to let it inspect tasks, checklists, discussions and files within your permissions.

**Read & write** lets the agent perform [task actions](docs/mcp.md#tool-contract) your account allows, including managing [subtasks](docs/mcp.md#work-with-subtasks), moving or completing tasks, changing visibility and billing, tracking time and deleting attachments. Existing write connections gain these capabilities automatically.

Changes take effect immediately. Task history shows each change under your name with **via MCP**. Refresh your client’s tool list after upgrading.

## Testing

Run `npm run typecheck` to check the React app, frontend tests and Vite configuration. The production build runs the same strict check before bundling. See the [migration plan](docs/typescript-migration.md) for scope.

Create a **dedicated, disposable MySQL database** named `testing` for the PHP suite. Check [phpunit.xml](phpunit.xml) and your environment before running tests. The feature tests rebuild database tables.

```sh
php artisan test --compact
npm test
npm run lint
npm run build
```

## Deployment

Point the web server at `public/`. Set `APP_ENV=production`, `APP_DEBUG=false` and the HTTPS `APP_URL`. On a new installation, generate an application key once, set unique admin credentials, and create the storage link. Preserve the key across deployments.

```sh
composer install --no-dev --optimize-autoloader
npm ci
npm run build
php artisan migrate --force
```

On the **first deployment only**, run `php artisan db:seed --force` and answer **no** to development data. Run `php artisan optimize` after configuration and migrations. Restart any queue workers with `php artisan queue:restart`.

Add this cron entry with the actual project path to run scheduled jobs. At 00:05 in the application timezone, `tasks:repeat` creates scheduled copies. At 09:00, `tasks:remind` sends inbox notifications to assignees of open tasks due tomorrow or due yesterday. The scheduler also clears expired password resets and prunes old activity and notifications.

```cron
* * * * * cd /path/to/lara-collab && php artisan schedule:run >> /dev/null 2>&1
```

## Roadmap

- Allow permission overrides for individual users.

## Contributing

[Report an issue](https://github.com/vstruhar/lara-collab/issues) with steps to reproduce it, or open a pull request with a description of the change and the checks you ran. For interface changes, include screenshots in both themes.

LaraCollab is released under the MIT license.
