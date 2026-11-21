from fastapi import FastAPI

app = FastAPI(title="Staytour API")


@app.get("/health")
def health():
    return {"status": "ok", "service": "staytour-api", "version": "0.1.0"}