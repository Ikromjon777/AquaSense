# AquaSense — Render orqali internetga chiqarish

## ZIP ichida deploy uchun tayyor
- `render.yaml` — Render web service sozlamalari
- `requirements.txt` — Python kutubxonalari
- `api/main.py` — FastAPI backend va statik sayt serveri
- `.gitignore` — virtual environment va vaqtinchalik fayllarni GitHub'ga yubormaslik
- `Procfile` — start command

## Deploy qilish
1. ZIP'ni kompyuteringizga yuklab oling va arxivdan chiqaring.
2. Ichidagi AquaSense papkasidagi fayllarni GitHub repository'ga yuklang (ZIP faylning o'zini emas).
3. Render.com saytida hisob oching.
4. `New` → `Blueprint` ni tanlang va GitHub repository'ni ulang. Render `render.yaml` ni aniqlab sozlamalarni o'qiydi.
   Agar Blueprint varianti ishlatilmasa: `New` → `Web Service` tanlang; Build Command: `pip install -r requirements.txt`; Start Command: `uvicorn api.main:app --host 0.0.0.0 --port $PORT`.
5. Deploy tugashini kuting. `https://<service-name>.onrender.com` manzilida sayt ochiladi.
6. Tekshirish: `/api/health` va `/docs` sahifalarini ochib ko'ring.

## Eslatma
- Firebase frontend config loyihada avvalgidek qolgan. Qurilma ma'lumotlari Firebase Realtime Database'dan kelishi uchun Firebase Rules va auth sozlamalari internetdan kirishga ruxsat berishi kerak.
- Render Free xizmatlari faol bo'lmaganda uxlab qolishi mumkin; qayta ochilganda biroz kutish talab qilinadi.
- Bu ZIP deploy sozlamalari bilan tayyorlandi; GitHub/Render akkauntiga yuklash va internetdagi real deploy foydalanuvchining o'zi tomonidan bajariladi.
