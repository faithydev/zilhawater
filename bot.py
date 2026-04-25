#!/usr/bin/env python3
"""
ZILHA WATER Telegram Bot
========================
Framework : Aiogram 3.x
Languages : Uzbek | Russian | English
Flow      : /start → language select → promo photo → name → contact → order button
"""

import asyncio
import logging
import os
import json
import urllib.parse

from aiogram import Bot, Dispatcher, F, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import CommandStart, Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import (
    CallbackQuery,
    Contact,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    Message,
    ReplyKeyboardMarkup,
    ReplyKeyboardRemove,
    WebAppInfo,
    FSInputFile,
)

from config import BOT_TOKEN, PROMO_IMAGE, WEBAPP_URL, ADMIN_ID
from languages import TEXTS

# ──────────────────────────────────────────────
# Logging
# ──────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────
# Bot & Dispatcher
# ──────────────────────────────────────────────
bot = Bot(token=BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
storage = MemoryStorage()
dp = Dispatcher(storage=storage)
router = Router()
dp.include_router(router)

# ──────────────────────────────────────────────
# FSM States
# ──────────────────────────────────────────────
class OrderFlow(StatesGroup):
    choosing_lang = State()
    waiting_name = State()
    waiting_contact = State()


# ──────────────────────────────────────────────
# Persistent User Storage
# ──────────────────────────────────────────────
USER_DATA_FILE = "user_data.json"

def get_user_data(user_id: int) -> dict:
    """Load user data from JSON file."""
    if os.path.exists(USER_DATA_FILE):
        try:
            with open(USER_DATA_FILE, "r", encoding="utf-8") as f:
                return json.load(f).get(str(user_id), {})
        except Exception as e:
            logger.error("Error loading user data: %s", e)
    return {}

def save_user_data(user_id: int, name: str, phone: str):
    """Save user data to JSON file."""
    data = {}
    if os.path.exists(USER_DATA_FILE):
        try:
            with open(USER_DATA_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            pass
    
    data[str(user_id)] = {"name": name, "phone": phone}
    
    try:
        with open(USER_DATA_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=4)
    except Exception as e:
        logger.error("Error saving user data: %s", e)

def get_webapp_url(name: str = "", phone: str = "") -> str:
    """Generate Web App URL with pre-filled parameters."""
    if not name and not phone:
        return WEBAPP_URL
    
    params = {}
    if name: params["name"] = name
    if phone: params["phone"] = phone
    
    query = urllib.parse.urlencode(params)
    return f"{WEBAPP_URL}?{query}"


# ──────────────────────────────────────────────
# Helper keyboards
# ──────────────────────────────────────────────

def lang_keyboard() -> InlineKeyboardMarkup:
    """Inline keyboard for language selection."""
    buttons = [
        [
            InlineKeyboardButton(text=TEXTS["uz"]["lang_name"], callback_data="lang_uz"),
            InlineKeyboardButton(text=TEXTS["ru"]["lang_name"], callback_data="lang_ru"),
            InlineKeyboardButton(text=TEXTS["en"]["lang_name"], callback_data="lang_en"),
        ]
    ]
    return InlineKeyboardMarkup(inline_keyboard=buttons)


def promo_keyboard(lang: str) -> InlineKeyboardMarkup:
    """Inline keyboard shown under the promo photo."""
    t = TEXTS[lang]
    buttons = [
        [InlineKeyboardButton(text=t["btn_start"], callback_data=f"start_order_{lang}")]
    ]
    return InlineKeyboardMarkup(inline_keyboard=buttons)


def contact_keyboard(lang: str) -> ReplyKeyboardMarkup:
    """Reply keyboard with share-contact button."""
    t = TEXTS[lang]
    kb = ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t["btn_share_contact"], request_contact=True)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )
    return kb


def order_keyboard(lang: str, name: str = "", phone: str = "") -> ReplyKeyboardMarkup:
    """Reply keyboard with Web App order button."""
    t = TEXTS[lang]
    url = get_webapp_url(name, phone)
    kb = ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(
                    text=t["btn_order"],
                    web_app=WebAppInfo(url=url),
                )
            ]
        ],
        resize_keyboard=True,
    )
    return kb


# ──────────────────────────────────────────────
# /start handler
# ──────────────────────────────────────────────
@router.message(CommandStart())
async def cmd_start(message: Message, state: FSMContext):
    await state.clear()
    await state.set_state(OrderFlow.choosing_lang)

    # Ask language first
    await message.answer(
        TEXTS["uz"]["choose_lang"],
        reply_markup=lang_keyboard(),
    )


# ──────────────────────────────────────────────
# Language selection callback
# ──────────────────────────────────────────────
@router.callback_query(F.data.startswith("lang_"))
async def cb_choose_lang(call: CallbackQuery, state: FSMContext):
    lang = call.data.split("_")[1]       # "uz" | "ru" | "en"
    if lang not in TEXTS:
        lang = "uz"

    await state.update_data(lang=lang)
    await call.answer()

    t = TEXTS[lang]

    # Delete the language selection message
    await call.message.delete()

    # Check if we already have this user's data
    user_id = call.from_user.id
    user_data = get_user_data(user_id)
    
    if user_data.get("name") and user_data.get("phone"):
        # We know this user! Show greeting and order button directly.
        name = user_data["name"]
        phone = user_data["phone"]
        greeting = t["greeting"].format(name=name)
        await call.message.answer(
            greeting,
            reply_markup=order_keyboard(lang, name, phone),
            parse_mode=ParseMode.HTML,
        )
        return

    # Send promotional photo with caption + START button
    photo_path = os.path.join(os.path.dirname(__file__), PROMO_IMAGE)

    if os.path.exists(photo_path):
        photo = FSInputFile(photo_path)
        await bot.send_photo(
            chat_id=call.from_user.id,
            photo=photo,
            caption=t["promo_caption"],
            reply_markup=promo_keyboard(lang),
            parse_mode=ParseMode.HTML,
        )
    else:
        # Fallback: send text only if image missing
        logger.warning("Promo image not found: %s", photo_path)
        await call.message.answer(
            t["promo_caption"],
            reply_markup=promo_keyboard(lang),
        )


# ──────────────────────────────────────────────
# START button clicked → ask name
# ──────────────────────────────────────────────
@router.callback_query(F.data.startswith("start_order_"))
async def cb_start_order(call: CallbackQuery, state: FSMContext):
    lang = call.data.split("_")[2]
    await state.update_data(lang=lang)
    await state.set_state(OrderFlow.waiting_name)

    t = TEXTS[lang]
    await call.answer()
    await call.message.answer(t["ask_name"], reply_markup=ReplyKeyboardRemove())


# ──────────────────────────────────────────────
# Receive name → ask contact
# ──────────────────────────────────────────────
@router.message(OrderFlow.waiting_name)
async def receive_name(message: Message, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "uz")
    name = message.text.strip() if message.text else "—"

    await state.update_data(name=name)
    await state.set_state(OrderFlow.waiting_contact)

    t = TEXTS[lang]
    await message.answer(t["ask_contact"], reply_markup=contact_keyboard(lang))


# ──────────────────────────────────────────────
# Receive contact → send greeting + order button
# ──────────────────────────────────────────────
@router.message(OrderFlow.waiting_contact, F.contact)
async def receive_contact(message: Message, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "uz")
    name = data.get("name", message.from_user.first_name or "—")

    contact: Contact = message.contact
    phone = contact.phone_number

    await state.update_data(phone=phone)
    await state.clear()

    # Save user data persistently
    save_user_data(message.from_user.id, name, phone)

    t = TEXTS[lang]

    greeting = t["greeting"].format(name=name)
    await message.answer(
        greeting,
        reply_markup=order_keyboard(lang, name, phone),
        parse_mode=ParseMode.HTML,
    )

    logger.info("New user: name=%s | phone=%s | lang=%s", name, phone, lang)


# ──────────────────────────────────────────────
# Handle data from Web App
# ──────────────────────────────────────────────
@router.message(F.web_app_data)
async def handle_webapp_data(message: Message):
    try:
        raw_data = message.web_app_data.data
        payload = json.loads(raw_data)
        
        if payload.get("action") == "order_submit":
            order = payload.get("data", {})
            name = order.get("name", "—")
            phone = order.get("phone", "—")
            address = order.get("address", "—")
            quantity = order.get("quantity", 1)
            total = order.get("total", 0)
            comment = order.get("comment", "")
            lat = order.get("latitude")
            lng = order.get("longitude")

            # Log order
            logger.info("Order received from Web App: name=%s, phone=%s, qty=%s", name, phone, quantity)

            # 1. Simple confirmation for user
            user_data = get_user_data(message.from_user.id)
            user_name = user_data.get("name", name)
            user_phone = user_data.get("phone", phone)
            
            # Detect language (simplified: default to first found if multiple, usually we should track this)
            # In a real app we'd get this from a DB or state, here we'll try to guess or use default
            current_lang = "uz" # Default
            
            user_confirm = (
                f"✅ <b>Buyurtmangiz muvaffaqiyatli qabul qilindi!</b>\n\n"
                f"Tez orada mutaxassisimiz siz bilan bog'lanadi. 💧"
            )
            
            # Order Again Button
            again_url = get_webapp_url(user_name, user_phone)
            again_kb = InlineKeyboardMarkup(inline_keyboard=[
                [InlineKeyboardButton(text="🔄 Yana buyurtma berish", web_app=WebAppInfo(url=again_url))]
            ])
            
            await message.answer(user_confirm, parse_mode=ParseMode.HTML, reply_markup=again_kb)

            # 2. Detailed notification for Admin
            if ADMIN_ID:
                admin_text = (
                    f"🔥 <b>YANGI BUYURTMA!</b>\n"
                    f"━━━━━━━━━━━━━━━━━━\n"
                    f"👤 <b>Mijoz:</b> {name}\n"
                    f"📞 <b>Tel:</b> {phone}\n"
                    f"📍 <b>Manzil:</b> {address}\n"
                )
                
                if lat and lng:
                    admin_text += f"\n📍 <b>Xaritada:</b> <a href='https://www.google.com/maps?q={lat},{lng}'>Google Maps Link</a>\n"
                
                admin_text += (
                    f"\n📦 <b>Mahsulot:</b> Zilha Water 19L\n"
                    f"🔢 <b>Miqdor:</b> {quantity} dona\n"
                    f"💰 <b>Jami:</b> {total:,} so'm\n"
                )
                
                if comment:
                    admin_text += f"💬 <b>Izoh:</b> {comment}\n"
                
                admin_text += f"\n🔗 <b>Telegram:</b> @{message.from_user.username or 'link yoq'}"
                
                try:
                    await bot.send_message(chat_id=ADMIN_ID, text=admin_text, parse_mode=ParseMode.HTML, disable_web_page_preview=False)
                except Exception as e:
                    logger.error("Admin notification failed: %s", e)

    except Exception as e:
        logger.error("Error processing web_app_data: %s", e)
        await message.answer("❌ Xatolik yuz berdi. Iltimos qaytadan urinib ko'ring.")


# ──────────────────────────────────────────────
# Handle text instead of contact
# ──────────────────────────────────────────────
@router.message(OrderFlow.waiting_contact)
async def contact_not_shared(message: Message, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "uz")
    t = TEXTS[lang]
    # Re-prompt with contact button
    await message.answer(t["ask_contact"], reply_markup=contact_keyboard(lang))


# ──────────────────────────────────────────────
# /cancel command
# ──────────────────────────────────────────────
@router.message(Command("cancel"))
async def cmd_cancel(message: Message, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "uz")
    t = TEXTS[lang]

    await state.clear()
    await message.answer(t["cancelled"], reply_markup=ReplyKeyboardRemove())


# ──────────────────────────────────────────────
# Main entry point
# ──────────────────────────────────────────────
async def main():
    logger.info("🚀 ZILHA WATER Bot is starting...")
    await dp.start_polling(bot, skip_updates=True)


if __name__ == "__main__":
    asyncio.run(main())
