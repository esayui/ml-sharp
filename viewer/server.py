"""
FastAPI backend — accepts images, runs SHARP, serves PLY files for Supersplat.
Usage: python server.py
"""
import os
import sys
import shutil
import subprocess
import uuid
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

app = FastAPI(title="仁谷3D图像生成器 API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Persistent PLY output — served statically for supersplat to load
PLY_DIR = Path(__file__).parent / "ply_output"
PLY_DIR.mkdir(exist_ok=True)

# Mount static files for PLY access
app.mount("/ply", StaticFiles(directory=str(PLY_DIR)), name="ply")

# Temp workspace
WORK_DIR = Path(__file__).parent / ".predictions"
WORK_DIR.mkdir(exist_ok=True)

# Supersplat URL
SUPERSPLAT_URL = os.environ.get("SUPERSPLAT_URL", "http://localhost:3000")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    ext = Path(file.filename).suffix.lower()
    if ext not in ('.jpg', '.jpeg', '.png', '.heic', '.heif', '.bmp', '.webp', '.tiff', '.tif'):
        raise HTTPException(400, f"Unsupported image format: {ext}")

    job_id = uuid.uuid4().hex[:8]
    job_dir = WORK_DIR / job_id
    input_dir = job_dir / "input"
    output_dir = job_dir / "output"
    input_dir.mkdir(parents=True)
    output_dir.mkdir(parents=True)

    try:
        # Save uploaded image
        image_path = input_dir / file.filename
        content = await file.read()
        image_path.write_bytes(content)
        print(f"Saved image: {image_path} ({len(content)} bytes)")

        # Run SHARP predict
        sharp_exe = Path(sys.executable).parent / "Scripts" / "sharp.exe"
        print(f"Running SHARP on {input_dir}...")
        result = subprocess.run(
            [str(sharp_exe), "predict", "-i", str(input_dir), "-o", str(output_dir)],
            capture_output=True, text=True, timeout=300
        )
        if result.returncode != 0:
            raise RuntimeError(f"SHARP failed (rc={result.returncode}): {result.stderr[:300]}")

        # Find generated PLY
        ply_files = list(output_dir.glob("*.ply"))
        if not ply_files:
            raise RuntimeError("No PLY generated")

        ply_path = ply_files[0]
        print(f"Generated PLY: {ply_path} ({ply_path.stat().st_size} bytes)")

        # Copy to persistent directory for supersplat access
        ply_name = f"{Path(file.filename).stem}_{job_id}.ply"
        dest = PLY_DIR / ply_name
        shutil.copy2(ply_path, dest)
        print(f"Saved PLY: {dest}")

        # Cleanup temp
        shutil.rmtree(job_dir, ignore_errors=True)

        # Return redirect URL to supersplat
        supersplat_url = f"{SUPERSPLAT_URL}/?load=http://localhost:8765/ply/{ply_name}&filename={ply_name}&bgClr.r=1&bgClr.g=1&bgClr.b=1&bgClr.a=1"
        return JSONResponse({
            "status": "ok",
            "job_id": job_id,
            "ply_url": f"http://localhost:8765/ply/{ply_name}",
            "supersplat_url": supersplat_url,
        })

    except subprocess.TimeoutExpired:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise HTTPException(500, "Prediction timed out (5 min limit)")
    except RuntimeError as e:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise HTTPException(500, str(e))
    except Exception as e:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise HTTPException(500, f"Server error: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8765))
    print(f"仁谷3D图像生成器 API: http://localhost:{port}")
    print(f"Supersplat: {SUPERSPLAT_URL}")
    uvicorn.run(app, host="0.0.0.0", port=port)
