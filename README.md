# CloudPulse Lite

CloudPulse Lite is a small cloud-inventory dashboard for teams that need one place to track which simulated servers are running, stopped, overloaded, idle, or in an error state. The current resource inventory remains manually managed; AWS EC2 integration is being added in phases, starting with backend-only SDK configuration.

## Features

- Private user accounts with bcrypt password hashing and HTTP-only JWT session cookies.
- Per-user resource inventory for AWS, Azure, and GCP, with search, provider/status filters, edits, and deletion.
- Dashboard totals, status counts, average CPU and memory usage, and attention reasons.
- Attention flags for Error resources, Running resources above 85% CPU or memory, and Running resources below 10% CPU.
- Responsive interface with loading, empty, error, and success states.
- Backend-only AWS SDK v3 clients configured for EC2 and CloudWatch. Instance retrieval and monitoring endpoints are not implemented yet.

## Stack

- **Backend:** JavaScript, Node.js, Express, Mongoose, MongoDB, JWT, bcryptjs, Zod, Helmet, CORS, cookie-parser, dotenv, nodemon, AWS SDK v3.
- **Frontend:** JavaScript, React, Vite, Tailwind CSS, React Router, Axios, Lucide.
- **Tests:** Jest, Supertest, mongodb-memory-server.

## Architecture

The backend follows `route → middleware → controller → model`. Routes connect request validation and authentication middleware to controllers; controllers use the Mongoose models directly. Shared helpers in `backend/utils/` hold attention rules and error/async helpers. The frontend separates pages, reusable components, API access, and authentication state.

```text
backend/
  config/       Environment validation and MongoDB connection
  controllers/  Authentication, resources, dashboard
  middleware/   Authentication, validation, errors
  models/       User and Resource
  routes/       API route definitions
  tests/        API and attention-rule tests
  utils/        Errors, async handler, attention rules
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

2. Copy `backend/.env.example` to `backend/.env` and set the variables below. Use a private random secret of at least 32 characters for local development; never commit `.env`.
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

Then set `AWS_PROFILE=cloudpulse` in the environment used to start the backend (for PowerShell: `$env:AWS_PROFILE = "cloudpulse"`). Alternatively, the SDK can read credentials from environment variables or the machine's standard AWS credential files. Do not put access keys in React, commit them, or send them in API requests. In hosted environments, prefer an attached IAM role. Grant only the read actions required for the enabled monitoring features; EC2 discovery requires `ec2:DescribeInstances`. CloudWatch access will be documented when CPU monitoring is implemented.

## Environment variables

| Variable | Description |
| --- | --- |
| `MONGO_URI` | MongoDB connection string. Required to start the API. |
| `JWT_SECRET` | Secret used to sign session tokens; provide at least 32 characters. |
| `PORT` | API port (default `5000`). |
| `CLIENT_URL` | Allowed frontend origin for credentialed CORS (local default `http://localhost:5173`). |
| `NODE_ENV` | `development`, `test`, or `production`. |
| `AWS_REGION` | AWS region for the backend SDK clients (default `us-east-1`). |

`AWS_PROFILE` is an optional AWS SDK credential-chain setting; it is not an application secret or a frontend setting.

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

Resource fields: `name`, `provider` (`AWS`, `Azure`, `GCP`), `region`, `instanceType`, `status` (`Running`, `Stopped`, `Error`), `cpuUsage`, and `memoryUsage` (both 0–100).

EC2 sync stores the instance ID, exact AWS state, availability zone, and available IP addresses alongside the existing resource fields. The app's three-state `status` is a summary: `running`/`pending`/`rebooting` map to `Running`, `stopped`/`stopping`/`shutting-down` map to `Stopped`, and unrecognized states map to `Error`. The exact AWS state remains available separately. AWS discovery requires `ec2:DescribeInstances`; denied permissions and credential/region configuration failures return safe, actionable API messages.

CPU sync uses CloudWatch namespace `AWS/EC2`, dimension `InstanceId`, statistic `Average`, and a 300-second period over the previous 15 minutes. CloudWatch may not have a datapoint for every instance yet; absent values are reported in `noDataInstanceIds` and are not saved or substituted with zero. CPU sync and history require `cloudwatch:GetMetricData` and return only resources/metrics owned by the authenticated user.

### Verify EC2 access

After configuring the local profile, run `npm --prefix backend run dev`. In Postman or Thunder Client, register or log in first and keep the session cookie. Call `GET http://localhost:5000/api/aws/instances` to inspect the EC2 fields; then call `POST http://localhost:5000/api/aws/sync` and `GET http://localhost:5000/api/resources?provider=AWS` to confirm the instances were added to that user's inventory. Calling either AWS endpoint without the login cookie should return `401`. These requests need a working profile/role with `ec2:DescribeInstances`; the automated tests mock AWS and do not verify a live AWS account.

## Deployment

Deploy the backend to Render and configure its environment variables. `vercel.json` forwards `/api` traffic to a Render hostname placeholder; replace `your-render-service` with the actual Render service name before deploying the frontend to Vercel. Set the backend `CLIENT_URL` to the deployed frontend origin.

## Known limitations

- This is a simulation: no cloud APIs, live metrics, alert delivery, billing data, or infrastructure actions are connected.
- CPU and memory readings are manually entered snapshots.
- A MongoDB service is required to run the API; no Atlas credentials or real deployment URLs are included.
- CloudWatch CPU reads, historical metrics, scheduling, and alert management are pending later implementation phases.
- Resource lists are intentionally simple and do not include pagination or historical metrics.

## Screenshots

> Add screenshots of the dashboard, resource inventory, and sign-in flow here.

## Live link

> Add the deployed application URL here.

## AI experience

> Describe which AI tools were used, what they helped with, what you changed or verified yourself, and what you learned.
