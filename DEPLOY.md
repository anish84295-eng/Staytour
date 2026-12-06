# Putting Staytour online (all free)

Order: GitHub -> Render (backend) -> Vercel (frontend) -> link them -> UptimeRobot + daily job.
Passwords and secrets are typed ONLY into the Render / Vercel / GitHub websites. Never put them in code, chat or screenshots.

## 1. GitHub (private repository)
1. github.com -> New repository -> name `staytour` -> **Private** -> do NOT add README -> Create.
2. In PowerShell:
```
cd C:\dev\Staytour
git add .
git commit -m "Staytour"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/staytour.git
git push -u origin main
```
Check on GitHub that there is no `.env` file in the repository.

## 2. Backend on Render
1. render.com -> New -> Web Service -> connect GitHub -> pick `staytour`.
2. Root Directory `backend` · Runtime Python 3 · Instance type Free.
3. Build command: `pip install -r requirements.txt`
4. Start command: `python -m alembic upgrade head && python -m app.seed && python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   (`app.seed` does nothing if data already exists, so it is safe on every start.)
5. Environment variables: `DATABASE_URL` (your Neon string), `JWT_SECRET` (long random), `JOB_KEY` (another long random), `CORS_ORIGINS` (set after step 3), `PYTHON_VERSION` = `3.12.7`.
6. Deploy. Open `https://YOUR-API.onrender.com/health` -> should show `"status":"ok"`.

## 3. Frontend on Vercel
1. vercel.com -> Add New -> Project -> import `staytour`.
2. Root Directory `frontend` · Framework Vite.
3. Environment variable `VITE_API_URL` = your Render address (no slash at the end). Add the two `VITE_CLOUDINARY_*` ones too.
4. Deploy. Copy the Vercel address.

## 4. Link them
Render -> Environment -> `CORS_ORIGINS` = your Vercel address (no slash at the end) -> save (it redeploys).

## 5. Keep it awake and fresh
- UptimeRobot (uptimerobot.com, free): New monitor -> HTTP(s) -> URL `https://YOUR-API.onrender.com/health` -> every 5 minutes.
- GitHub repo -> Settings -> Secrets and variables -> Actions -> add `API_URL` (Render address) and `JOB_KEY` (same as Render). The daily job in `.github/workflows/refresh-demo.yml` then keeps demo dates current. Test it once: Actions -> Refresh demo dates -> Run workflow.

## 6. Final check
Open the Vercel address on your phone: log in as guest, book, pay with the test card; log in as owner and see the booking on the dashboard.
