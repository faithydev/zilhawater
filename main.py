import asyncio
import logging
import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import uvicorn
from contextlib import asynccontextmanager

# Import bot and dispatcher from existing bot.py
# Note: We need to make sure bot.py doesn't start polling when imported
from bot import dp, bot

# Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start the Telegram bot
    logger.info("🚀 Starting Telegram Bot in polling mode...")
    # Run polling in the background task so it doesn't block the web server
    polling_task = asyncio.create_task(dp.start_polling(bot, skip_updates=True))
    
    yield
    
    # Shutdown: Stop the Telegram bot
    logger.info("🛑 Stopping Telegram Bot...")
    polling_task.cancel()
    try:
        await polling_task
    except asyncio.CancelledError:
        logger.info("Bot polling task cancelled successfully.")
    await bot.session.close()

app = FastAPI(title="Zilha Water Server", lifespan=lifespan)

# Static files should be mounted AFTER other routes or handled specifically
# Serve the public directory
app.mount("/public", StaticFiles(directory="public"), name="public")

@app.get("/")
async def read_index():
    return FileResponse("public/index.html")

# Serve other files in public if they are requested at the root (like style.css, app.js)
@app.get("/{file_path:path}")
async def serve_static_or_index(file_path: str):
    full_path = os.path.join("public", file_path)
    if os.path.isfile(full_path):
        return FileResponse(full_path)
    # Default to index.html for unknown routes (SPA support)
    return FileResponse("public/index.html")

if __name__ == "__main__":
    # You can change the port if needed. Default is 8000.
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
