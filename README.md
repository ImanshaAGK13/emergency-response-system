# Emergency Response Management System (PUSL3120)

A distributed, real-time Multi-Agency Emergency Response & Dispatch Management System built for **PUSL3120: Full-Stack Development**.

## 🚑 Agencies Integrated
1. **Police Department** (Incident patrol & criminal response)
2. **Medical & Ambulance** (Emergency medical dispatch & hospital triage)
3. **Fire & Rescue** (Hazard containment & fire engine dispatch)

---

## 🛠️ Tech Stack
- **Frontend:** React + Vite + Tailwind CSS
- **Backend:** Node.js + Express.js
- **Database:** MongoDB (via Mongoose)
- **Real-time:** Socket.IO (WebSockets)
- **DevOps / Containers:** Docker & Docker Compose

---

## 🚀 Getting Started

### Option 1: Run with Docker (Recommended)
Make sure you have [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.

```bash
# Clone the repository
git clone <your-repo-url>
cd emergency-response-system

# Spin up Frontend, Backend, and MongoDB in one command
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`
- MongoDB: `mongodb://localhost:27017/emergency_db`

---

### Option 2: Run Locally (Without Docker)

#### 1. Backend Setup
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

#### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

---

## 🌿 Git Branching Strategy
- **`main`**: Production-ready code only. Protected branch.
- **`dev`**: Integration branch for all team members.
- **Feature Branches**: `feat/<feature-name>-<member>`
  - e.g., `feat/police-dispatch-member2`
  - Submit Pull Requests (PR) targeting `dev`.
