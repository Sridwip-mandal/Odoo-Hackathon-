# Enterprise Human Resource Management System (HRMS)

A production-ready, dark-themed, glassmorphic Human Resource Management System built from scratch.

This system features a **deep purple-accented dark-modern dashboard** with visual glassmorphic cards, smooth micro-animations, and complete feature coverage across Super Admin, HR Admin, and Employee roles.

---

## 🛠️ Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, TailwindCSS, Framer Motion, React Hook Form, Zod, TanStack Query, Axios.
- **Backend**: Node.js, Express.js, TypeScript, PostgreSQL, Prisma ORM, JWT Authentication (with automatic silent refresh tokens), Multer, Nodemailer, PDFKit, ExcelJS.
- **Storage**: Local uploads folder static routing.
- **Theme**: Dark Modern Dashboard with radial glows, glassmorphism containers, and purple/blue colors.

---

## 🚀 Quick Start Guide

To run the application locally without needing system-wide Node.js or PostgreSQL installations, follow these simple steps:

### Step 1: Automatic Tooling Setup
Open a terminal in the workspace root and run the Python installer script:
```powershell
python setup-tools.py
```
*This downloads and extracts portable Node.js and PostgreSQL, sets up database storage under `.tools/`, and creates environment mappings.*

### Step 2: Boot Services
Start the PostgreSQL database, compile schemas, and launch the dev servers:
```powershell
powershell -ExecutionPolicy Bypass -File .\start-dev.ps1
```
*This script will:*
1. Start the PostgreSQL background server.
2. Synchronize database tables (`npx prisma db push`).
3. Seed sample data (Super Admin, HR Admin, Employee, Salaries, Holidays, Settings).
4. Spawn the Backend server on [http://localhost:5000](http://localhost:5000).
5. Spawn the Frontend server on [http://localhost:3000](http://localhost:3000).

---

## 🔑 Test Credentials

The database is pre-seeded with the following accounts for immediate login:

| Role | Login ID | Password | Name / Details |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `SASUPER20260001` | `Admin@12345` | Global Administrator (System Admin Group) |
| **HR Admin** | `ODHRAD20260001` | `HrAdmin@12345` | Sarah Jenkins (Odoo Tech Solutions) |
| **Employee** | `ODEMSE20260002` | `Employee@12345` | John Doe (Software Engineer - Odoo Tech) |

---

## 📂 Project Directory Structure

```
Odoo-Hackathon-/
├── .tools/                 # Portable Node.js, Postgres binaries and database cluster
├── backend/                # Express.js REST API
│   ├── src/
│   │   ├── controllers/    # Request controllers (Auth, Employee, Attendance, Leaves, Payroll, Reports)
│   │   ├── middlewares/    # Session JWT auth, Zod schemas validations, Rate limiters, Error catchers
│   │   ├── routes/         # Express Router mounts
│   │   ├── services/       # Email notifier (Nodemailer), PDF Compiler (PDFKit)
│   │   ├── utils/          # Shared Prisma client
│   │   └── app.ts          # API App entry point
│   ├── prisma/
│   │   ├── schema.prisma   # PostgreSQL Schema
│   │   └── seed.ts         # Seed script
│   ├── package.json
│   └── tsconfig.json
├── frontend/               # Next.js 15 Web Application
│   ├── src/
│   │   ├── app/            # App Router (login, register, main dashboard)
│   │   ├── components/     # Dynamic Views, custom tables, SVG charting modules
│   │   ├── lib/            # Axios API config, token refresh interceptors
│   │   └── globals.css     # CSS custom scrollbars, animations, glassmorphism tokens
│   ├── package.json
│   └── tailwind.config.ts
├── start-postgres.bat      # Batch script to safely launch Postgres background service
├── start-dev.ps1           # Master PowerShell runner for DB, API, and Web servers
└── README.md
```

---

## 🔒 Security Features

1. **Helmet & CORS**: Active HTTP headers protection and restricted origin whitelist.
2. **Access + Refresh Tokens**: Short-lived JWT access tokens and long-lived database-stored refresh tokens to verify active login sessions.
3. **Audit Logging**: Saves all major user actions (login, employee registration, settings changes) to a dedicated `AuditLog` table.
4. **Input Sanitization**: Built-in Zod runtime schemas check and sanitize all incoming request parameters.
5. **Private Data Isolation**: Salary structures are automatically removed from responses if an Employee requests a profile (visible only to Admin/HR).

---

## 🐳 Docker Deployment (Production Ready)

To run the application in a dockerized production environment, you can use the following standard configurations:

### `backend/Dockerfile`
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 5000
CMD ["npm", "start"]
```

### `frontend/Dockerfile`
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

### `docker-compose.yml`
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: hrms-db
    restart: always
    environment:
      POSTGRES_DB: hrms
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: mysecurepassword
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  backend:
    build: ./backend
    container_name: hrms-backend
    restart: always
    ports:
      - "5000:5000"
    environment:
      - PORT=5000
      - DATABASE_URL=postgresql://postgres:mysecurepassword@postgres:5432/hrms?schema=public
      - JWT_SECRET=supersecrettokenkey123
      - JWT_REFRESH_SECRET=supersecretrefreshkey456
      - FRONTEND_URL=http://localhost:3000
    depends_on:
      - postgres

  frontend:
    build: ./frontend
    container_name: hrms-frontend
    restart: always
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://localhost:5000/api
    depends_on:
      - backend

volumes:
  pgdata:
```
