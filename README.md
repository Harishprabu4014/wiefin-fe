# Wisefin Report Command Center (Live DO API Frontend)

Standalone **Vite + React 18 + TypeScript + Tailwind CSS** dashboard connected directly to the **Wisefin DO Django Backend**.

## 1. Start the Local DO Django Backend
```powershell
cd d:\Github\wisefin-be\wisefin
D:\Github\vbhc-hrms-be\.venv\Scripts\python.exe manage.py runserver 8080
```

## 2. Start the Report Dashboard Frontend
```powershell
cd d:\Github\wisefin-be\report-dashboard-fe
npm install
npm run dev
```

Open `http://localhost:5173`. Sign in using your **DO Employee Code / Username & Password** (`POST /usrserv/auth_token`) or paste an active **Knox Token** directly.

> To target a different Django host/port without editing code:
> ```powershell
> $env:VITE_API_TARGET="http://127.0.0.1:8080"; npm run dev
> ```

## Production Build
```powershell
npm run build
```
