# CloudPulse Lite

CloudPulse Lite is a cloud-resource dashboard that combines manually entered inventory with live EC2 instance information from one configured personal AWS account. It displays instance state, CloudWatch CPU history, resource statistics, and monitoring alerts while keeping AWS credentials on the backend.

## Features

- Private user accounts with bcrypt password hashing and HTTP-only JWT session cookies.
- Per-user resource inventory for AWS, Azure, and GCP, with search and provider/status filters. Manually entered resources can be edited and deleted; AWS-synced EC2 resources are read-only.
- Dashboard totals, status counts, average CPU and known memory usage, and attention reasons. Resources without memory data display `—` and are excluded from the memory average.
- Attention rules for Error resources; Running resources above 80% CPU or known memory (warning) and above 95% (critical); and Running resources below 10% CPU.
- Responsive interface with loading, empty, error, and success states.
- Backend-only AWS SDK v3 clients with EC2 discovery and inventory sync. AWS sync, metric, monitoring, and alert APIs are limited to the CloudPulse user configured by `AWS_OWNER_EMAIL`.
- CloudWatch CPU history collection, a five-minute scheduler, and an authenticated manual trigger. The scheduler writes only for the configured owner and avoids overlapping runs within one backend process.
- Active alert generation for high/critical CPU, stopped instances, and monitoring failures, with acknowledgement and resolution.
- Dashboard EC2 monitor with CloudWatch CPU history chart, instance states, alert severity/actions, and one-click sync.

## Stack

- **Backend:** JavaScript, Node.js, Express, Mongoose, MongoDB, JWT, bcryptjs, Zod, Helmet, CORS, cookie-parser, dotenv, nodemon, AWS SDK v3, node-cron.
- **Frontend:** JavaScript, React, Vite, Tailwind CSS, React Router, Axios, Lucide.
- **Tests:** Jest, Supertest, mongodb-memory-server.

## Architecture

The backend follows `route → middleware → controller → model`. Routes connect request validation and authentication middleware to controllers; controllers use the Mongoose models directly. Shared helpers in `backend/utils/` hold attention rules and error/async helpers. The frontend separates pages, reusable components, API access, and authentication state.

```text
backend/
  config/       Environment validation, MongoDB, and AWS clients
  controllers/  Authentication, resources, dashboard, AWS, metrics, alerts
  middleware/   Authentication, AWS-owner authorization, validation, errors
  models/       User, Resource, Metric, and Alert
  routes/       Auth, resource, dashboard, AWS, metrics, monitoring, alert APIs
  jobs/         Five-minute monitoring scheduler
  services/     EC2, CloudWatch, monitoring, and alert logic
  tests/        API, scheduler, and alert-rule tests
  utils/        Errors, async handler, owner checks, attention and alert rules
  validators/   Zod request schemas
frontend/
  src/
    api/ context/ components/ pages/
```

## Setup

Use Node.js 18 or later and npm. MongoDB Atlas can be configured later; backend tests use an in-memory MongoDB and do not require Atlas.

1. Install dependencies:

   ```sh
   npm install --prefix backend
   npm install --prefix frontend
   ```

2. Copy `backend/.env.example` to `backend/.env` and set the variables below, including `AWS_OWNER_EMAIL` to the CloudPulse account that should own AWS access. Use a private random secret of at least 32 characters for local development; never commit `.env`.
3. Start the API and frontend in separate terminals:

   ```sh
   npm --prefix backend run dev
   npm --prefix frontend run dev
   ```

   Vite serves the frontend and proxies `/api` requests to `http://localhost:5000`.

4. Run automated tests and create the frontend production build:

   ```sh
   npm --prefix backend test
   npm --prefix frontend run build
   ```

The backend exits with an explicit configuration error if `MONGO_URI` is missing. To run the server, supply a MongoDB connection string; tests start their own temporary MongoDB instance.

### AWS credentials (local development)

AWS clients are created on the backend only. Set `AWS_REGION` in `backend/.env` and let the AWS SDK use its standard credential provider chain. One local option is to configure a named profile with the AWS CLI, which prompts for credentials without writing them into this repository:

```sh
aws configure --profile cloudpulse
```

Then set `AWS_PROFILE=cloudpulse` in the environment used to start the backend (for PowerShell: `$env:AWS_PROFILE = "cloudpulse"`). Alternatively, the SDK can read credentials from environment variables or the machine's standard AWS credential files. Do not put access keys in React, commit them, or send them in API requests. In hosted environments, prefer an attached IAM role. Grant only the read actions required for the enabled monitoring features: EC2 discovery requires `ec2:DescribeInstances`, and CPU metrics require `cloudwatch:GetMetricData`.

Set `AWS_OWNER_EMAIL` to the email address of the CloudPulse account that owns this AWS connection. The `/api/aws`, `/api/metrics`, `/api/monitoring`, and `/api/alerts` endpoints are limited to that account. The scheduled job also looks up that account and scopes every metric/resource/alert write to its user ID; without this setting, the scheduler does not start and AWS endpoints reject access.

## Environment variables

| Variable | Description |
| --- | --- |
| `MONGO_URI` | MongoDB connection string. Required to start the API. |
| `JWT_SECRET` | Secret used to sign session tokens; provide at least 32 characters. |
| `PORT` | API port (default `5000`). |
| `CLIENT_URL` | Allowed frontend origin for credentialed CORS (local default `http://localhost:5173`). |
| `NODE_ENV` | `development`, `test`, or `production`. |
| `AWS_REGION` | AWS region for the backend SDK clients (default `us-east-1`). |
| `AWS_OWNER_EMAIL` | Email of the app user allowed to use AWS sync, metrics, and alerts; required for AWS monitoring endpoints and the scheduler. |

`AWS_PROFILE` is an optional AWS SDK credential-chain setting; it is not an application secret or a frontend setting.
Set `AWS_OWNER_EMAIL` to the same email address used by the one CloudPulse account that owns this personal AWS connection. The scheduler resolves that user by email and writes metrics and alerts only for that account.

## API

All routes are prefixed with `/api`. Authenticated routes use the HTTP-only `token` cookie. Responses use JSON; resource ownership is limited to the signed-in user.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/register` | Create an account (`name`, `email`, `password`) |
| `POST` | `/auth/login` | Sign in (`email`, `password`) |
| `POST` | `/auth/logout` | Clear the session cookie |
| `GET` | `/auth/me` | Get the current user |
| `POST` | `/resources` | Create a resource |
| `GET` | `/resources` | List resources; optional `search`, `provider`, and `status` query parameters |
| `GET` | `/resources/:id` | Get one owned resource |
| `PUT` | `/resources/:id` | Update an owned resource |
| `PATCH` | `/resources/:id/status` | Change status |
| `DELETE` | `/resources/:id` | Delete an owned resource |
| `GET` | `/dashboard/stats` | Get totals, status counts, averages, and attention list |
| `GET` | `/aws/instances` | List EC2 instances from the configured AWS region |
| `POST` | `/aws/sync` | Sync EC2 instance metadata into the signed-in user's inventory |
| `POST` | `/metrics/sync` | Retrieve and save available five-minute average CPU readings for running EC2 instances |
| `GET` | `/metrics` | Read this user's metric history; optional `instanceId` and `limit` (1–500) |
| `POST` | `/monitoring/run` | Manually trigger a monitoring run for the signed-in user's synced EC2 instances |
| `GET` | `/alerts` | List this user's alerts, newest first |
| `PATCH` | `/alerts/:id/acknowledge` | Acknowledge an active alert |
| `PATCH` | `/alerts/:id/resolve` | Resolve an active or acknowledged alert |

Resource fields include `name`, `provider` (`AWS`, `Azure`, `GCP`), `region`, `instanceType`, `status` (`Running`, `Stopped`, `Error`), and CPU/memory usage from 0–100 when known. Memory is optional because EC2 memory metrics are not collected without installing and configuring the CloudWatch Agent. Synced EC2 fields include instance ID, exact AWS state, availability zone, and available IP addresses; these records are read-only in the app.

EC2 sync stores the instance ID, exact AWS state, availability zone, and available IP addresses alongside the existing resource fields. The app's three-state `status` is a summary: `running`/`pending`/`rebooting` map to `Running`, `stopped`/`stopping`/`shutting-down` map to `Stopped`, and unrecognized states map to `Error`. The exact AWS state remains available separately. AWS discovery requires `ec2:DescribeInstances`; denied permissions and credential/region configuration failures return safe, actionable API messages.

CPU sync uses CloudWatch namespace `AWS/EC2`, dimension `InstanceId`, statistic `Average`, and a 300-second period over the previous 15 minutes. CloudWatch may not have a datapoint for every instance yet; absent values are reported in `noDataInstanceIds` and are not saved or substituted with zero. CPU sync and history require `cloudwatch:GetMetricData` and return only resources/metrics owned by the authenticated user.

The backend starts a `node-cron` job after MongoDB connects and the HTTP server starts. It monitors on five-minute cron boundaries; AWS outages are logged without preventing API startup. `POST /api/monitoring/run` can trigger an authenticated, user-scoped run for testing. The scheduler prevents overlap and duplicate starts within one Node.js process. Run a single backend replica with scheduling enabled; multiple replicas would each run their own scheduler because this version does not use a distributed lock.

The alert engine creates warning alerts above 80% CPU, critical alerts above 95% CPU, warning alerts when an EC2 instance is stopped, and warning alerts when AWS monitoring fails. A unique active-condition key prevents duplicate unresolved alerts; acknowledgement keeps the condition active, while resolving releases the key so a later breach creates a new alert. CPU alerts are resolved automatically when a later available CPU reading no longer breaches the threshold. No email, SMS, or push notifications are sent. AWS sync, metrics, monitoring, and alert endpoints require login as the user whose email matches `AWS_OWNER_EMAIL`; other signed-in users cannot access them.

### Verify EC2 access

After configuring the local profile, run `npm --prefix backend run dev`. In Postman or Thunder Client, register or log in first and keep the session cookie. Call `GET http://localhost:5000/api/aws/instances` to inspect the EC2 fields; then call `POST http://localhost:5000/api/aws/sync` and `GET http://localhost:5000/api/resources?provider=AWS` to confirm the instances were added to that user's inventory. Calling either AWS endpoint without the login cookie should return `401`. These requests need a working profile/role with `ec2:DescribeInstances`; the automated tests mock AWS and do not verify a live AWS account.

## Deployment

This project is not currently deployed. The following settings are deployment guidance only; the Render/Vercel rewrite contains a placeholder hostname until a real backend is intentionally configured.

### Backend on Render

- Create a Web Service for this repository and set its **Root Directory** to `backend`.
- Use `npm install` as the build command and `npm start` as the start command.
- Configure `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV=production`, `AWS_REGION`, and `AWS_OWNER_EMAIL` in the Render service's environment settings. Render supplies `PORT`.
- Supply AWS credentials only through a protected backend environment/identity mechanism; never add them to the repository or Vercel. The AWS identity needs `ec2:DescribeInstances` and `cloudwatch:GetMetricData`.
- Keep one backend replica while its in-process monitoring scheduler is enabled. Multiple replicas each start their own scheduler.

### Frontend on Vercel

- Import the repository and keep the project root at the repository root. `vercel.json` installs/builds the `frontend/` app and publishes `frontend/dist`.
- Replace `your-render-service` in the rewrite destination with the real Render service hostname before deployment. The rewrite proxies `/api/*` to that backend.
- Set Render's `CLIENT_URL` to the deployed Vercel origin. The application must be deployed to both providers and the browser login/API flow tested before considering the live deployment verified.

No live deployment URLs are configured yet. Keep `.env` and AWS credentials out of Git; use each provider's protected environment-variable settings.

## Known limitations

- AWS integration currently supports EC2 discovery and CloudWatch CPU only; it does not support billing, memory metrics, or infrastructure actions.
- Non-AWS resources use manually entered usage snapshots. EC2 memory monitoring is not included; missing memory values are shown as unavailable.
- A MongoDB service is required to run the API; no Atlas credentials or real deployment URLs are included.
- Resource lists are intentionally simple and do not include pagination or historical metrics.

## Screenshots
## Dashboard
![Dashboard](./image.png)
The CloudPulse Lite dashboard gives a quick overview of your cloud resources, showing the total, running, stopped and error counts. Its EC2 monitoring section syncs real AWS instances with their state, type and availability zone, and charts CPU usage from CloudWatch five-minute averages. It also keeps an alert history, so you can spot servers that need attention.

## Resources Tab
![Resources](./image-1.png)
The Resources page is a single inventory of cloud servers, showing each one's provider, region, instance type, status, CPU and memory. Users can add resources manually and search or filter by provider and status. AWS-synced instances are marked read-only so their details can't be edited by hand, and memory shows "—" because it isn't collected from AWS.
## Add Resource
![Add Resource](./image-2.png)

## AI experience

AI was used as a coding assistant and mentor to help implement the backend API, AWS EC2 and CloudWatch integration, monitoring scheduler, alert lifecycle, and React dashboard. It also helped explain the architecture, review edge cases, and create tests for account ownership, missing metrics, alert thresholds, duplicate prevention, and read-only AWS resources.

The implementation was checked with the backend Jest/Supertest suite and the Vite production build. AWS access was also exercised against the configured EC2 account and CloudWatch metrics during development. AWS credentials were configured locally and were not added to source code. The AI-generated changes were reviewed and adjusted during implementation.
